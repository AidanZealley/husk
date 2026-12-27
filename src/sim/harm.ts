import { canHit, covered, heldBy, isBoss, isGreat, isLit, isWarded, specOf, struckAt, type Struck as Place } from './foes.ts'
import { dist, random, type Vec, wrap } from './math.ts'
import { type Blow, emit, type Foe, type FoeKind, type Hero, isOver, type Run, stands } from './run.ts'
import { FIRST_REGION, REGIONS } from './regions.ts'
import { toward } from './space.ts'
import { breakClutter } from './levels.ts'
import { AIR } from './thrown.ts'
import type { Tune } from './tune.ts'
import { isSure } from './signatures.ts'
import { WEAPONS } from './weapons.ts'
import { release } from './dust.ts'
import { BURNS, burnsAt, sharers } from './trios.ts'

/** Everything that takes health, from either side. */

const SAFE_TIME = 0.8

/** Stops one body for a moment on impact, which is what gives a blow its weight. Everyone else carries on. Whoever is struck stops here, and whoever struck stops in `swing`, once for each swing. */
export const hold = (o: { held: number }, seconds: number) => { o.held = Math.max(o.held, seconds) }

/** Whether a wound does not put them out of what they are doing. */
const isSteady = ({ action: { kind }, loadout }: Hero) => !!WEAPONS[loadout.weapon].steady && (kind === 'swing' || kind === 'signature')

/**
 * Gives a hero health back, as much as would undo so much harm to someone with nothing on in the first region. So it is always worth the same number
 * of blows, however good the armour and wherever they are, and armour does not count twice.
 */
export function restore(run: Run, h: Hero, health: number, tune: Tune) {
  h.hp = Math.min(tune.health, h.hp + health * h.strength.taken * (run.harder.damage / REGIONS[FIRST_REGION].foes.damage))
}

/** `throws` is how fast it sends them flying, whatever they were doing. */
export function hurtHero(run: Run, h: Hero, from: Vec, damage: number, tune: Tune, { throws = 0 } = {}) {
  if (h.safe > 0 || isSure(h) || !stands(h) || isOver(run)) return false
  const d = toward(from, h) ?? { x: 0, z: 1 }
  h.hp = Math.max(0, h.hp - damage * run.harder.damage * tune.enemyDamage * h.strength.taken)
  h.safe = SAFE_TIME
  if (throws || h.hp <= 0 || !isSteady(h)) {
    h.vx = d.x * (throws || 9)
    h.vz = d.z * (throws || 9)
    h.buffer = null
    h.action = h.hp > 0 ? { kind: 'hurt', t: 0 } : fallen(run, h, tune)
  }
  hold(h, h.hp > 0 ? 0.07 : 0.25)
  const hero = run.heroes.indexOf(h)
  emit(run, stands(h) ? { type: 'hurt', hero, x: h.x, z: h.z, dx: d.x, dz: d.z } : { type: h.action.kind === 'down' ? 'down' : 'dead', hero, x: h.x, z: h.z })
  return true
}

/** How much more it takes to save someone for each fall before theirs in the same fight. */
const HARDER = 1.25
/** What harm to an elite or a boss is worth towards saving someone. A swing through a crowd strikes several at once, and an elite is often alone. */
const PRIZED = 5

/** What becomes of a hero with no health left. They are down if anyone is standing to save them. If not they are dead, and so is everyone who was waiting for them. */
function fallen(run: Run, h: Hero, tune: Tune): Hero['action'] {
  const others = run.heroes.filter((o) => o !== h)
  if (others.some(stands)) return { kind: 'down', t: 0, done: 0, need: tune.harmToSave * HARDER ** (run.fight?.falls ?? 0) }
  for (const o of others) o.action = { kind: 'dead', t: 0 }
  return { kind: 'dead', t: 0 }
}

/** A boss gives health back each time it has lost another of this many parts of its own. */
const PIECES = 2

/** Takes health from an enemy. What a hero takes also goes towards saving everyone else who is down. */
function wound(run: Run, f: Foe, damage: number, tune: Tune, on: Vec, hero?: number) {
  if (f.kind === 'dummy') return
  // No more than there was to take, so that one great blow to something small is not worth a crowd.
  const harm = Math.min(damage, Math.max(0, f.hp))
  if (hero !== undefined) run.heroes.forEach(({ action }, i) => { if (action.kind === 'down' && i !== hero) action.done += harm * (f.elite || isBoss(f) ? PRIZED : 1) })
  const quarter = () => Math.ceil((f.hp / f.full) * PIECES)
  const [before, had] = [quarter(), f.hp]
  f.hp -= harm
  release(run, f, had, f.hp, tune, on)
  // Health comes out of a boss as it comes apart, because there is nobody else in the fight to get any from.
  if (isBoss(f)) for (let i = quarter(); i < before && f.hp > 0; i++) run.orbs.push({ id: run.nextId++, x: f.x + (random(run) - 0.5) * 3, z: f.z + (random(run) - 0.5) * 3, t: 0 })
}

/** Deals what a blow comes to, to whoever was struck or to all who share it. Those are hurt and may die of it, but nothing pushes them or stops what they are doing. */
function deal(run: Run, f: Foe, damage: number, at: Struck, stop: number, tune: Tune, hero?: number) {
  const all = sharers(run, f)
  for (const o of all) {
    wound(run, o, damage / all.length, tune, o === f ? at : o, hero)
    o.flash = 0.09
    if (o !== f && o.hp <= 0) fell(run, o, { ...at, id: o.id, x: o.x, z: o.z, foe: o.kind }, stop, tune)
  }
}

/** Blows heavy enough to knock a shield aside. */
const BREAKS_GUARD: Blow[] = ['slam', 'heave', 'signature', 'blast', 'burst']
/** Blows that stop an attack that has begun. Not a heave: every blow of the heavy sword is one, so nothing would ever get to strike it. */
const STOPS: Blow[] = ['slam', 'signature', 'blast', 'burst']
/** The most damage a shield soaks up entirely. Half of any stronger blow gets through: a piercing shot, or the far end of a staff. */
const SOAKS = 1.5
/** How much more harm someone takes while stuck. */
export const STUCK_HARM = 2
/** Already unable to do anything for longer than a blow would stop it for. */
const isHelpless = ({ action }: Foe) => action.kind === 'daze' || action.kind === 'stuck' || action.kind === 'thrown'
/** How long an enemy whose guard was broken stays helpless. */
const BROKEN = 2.2
/** How long the death of a choir stuns everyone it was singing to, and one it gave the whole song. */
const SILENCED = [1.2, 2.4]
/** How far a blow pushes someone it did not stop, as a share of the usual. */
const BRACED = 0.3
/** The chance that stopping an attack shakes some health loose. */
const REWARD = 0.25

/** Whether an attack has gone too far for a light blow to stop it. */
const isSet = ({ action, ...f }: Foe, tune: Tune) =>
  action.kind === 'strike' || (action.kind === 'windup' && action.t >= specOf({ ...f, action }).windup * tune.warning * tune.flinch)

/** Sets off its fuse, which nothing puts out. */
export function light(run: Run, f: Foe) {
  if (isLit(f)) return
  f.action = { kind: 'windup', t: 0 }
  emit(run, { type: 'windup', id: f.id, x: f.x, z: f.z, foe: f.kind })
}

const drop = (run: Run, { x, z }: Vec) => run.orbs.push({ id: run.nextId++, x, z, t: 0 })

/** `hero` is who struck, and nobody when another enemy burst. `power` is what gear multiplies the damage by. A shield doesn't care for it, so tempering never changes which blows get through. `on` is where on it the blow landed. */
export function hurtFoe(run: Run, f: Foe, dir: Vec, damage: number, push: number, stop: number, blow: Blow, tune: Tune, power = 1, hero?: number, on: Place = { x: f.x, z: f.z, worth: 1 }) {
  // It may have died in this very moment, of what somebody it is linked to was dealt.
  if (!canHit(f) || f.hp <= 0) return
  const spec = specOf(f)
  const at = { ...(run.area.terrain && { push }), id: f.id, x: on.x, z: on.z, dx: dir.x, dz: dir.z, foe: f.kind, blow, hero, ...(on.worth > 1 && { rich: true as const }), ...(on.leg && { leg: true as const }) }
  const stops = STOPS.includes(blow)
  const shove = (share: number) => {
    f.vx = f.vx * (1 - share) + dir.x * push * spec.give * share
    f.vz = f.vz * (1 - share) + dir.z * push * spec.give * share
  }
  if (isWarded(run, f)) {
    hold(f, stop * 0.4)
    return emit(run, { type: 'ward', ...at })
  }
  if (spec.blast) {
    // It is never held still, as others are by a blow, because that would hold up its fuse for as long as somebody keeps striking.
    f.flash = 0.09
    shove(1)
    emit(run, { type: 'hit', ...at })
    return light(run, f)
  }
  /** Too slight to make anyone flinch, and from below, where there is no shield. An echo makes nobody flinch either. */
  const slight = blow === 'burn'
  const shielded = !slight && covered(f, wrap(Math.atan2(-dir.x, -dir.z) - f.facing))
  // What nothing can push, nothing can knock aside.
  if (shielded && !(spec.give && BREAKS_GUARD.includes(blow))) {
    f.vx += dir.x * push * 0.12
    f.vz += dir.z * push * 0.12
    hold(f, stop * 0.6)
    emit(run, { type: 'block', ...at })
    if (damage > SOAKS) {
      deal(run, f, (damage * power * on.worth) / 2, at, stop, tune, hero)
      if (f.hp <= 0) fell(run, f, at, stop, tune)
    }
    return
  }
  const held = heldBy(run, f)
  const set = isSet(f, tune)
  const braced = set && !stops
  deal(run, f, damage * power * on.worth * (held ? 0.5 : 1) * (f.action.kind === 'stuck' ? STUCK_HARM : 1), at, stop, tune, hero)
  shove(braced ? BRACED : 1)
  hold(f, stop)
  // Where the risk is, so is the health.
  if (set && stops && !isBoss(f) && random(run) < REWARD) drop(run, f)
  if (f.hp <= 0) return fell(run, f, at, stop, tune)
  emit(run, { type: 'hit', ...at })
  if (shielded) {
    f.action = { kind: 'daze', t: 0, time: BROKEN }
    emit(run, { type: 'break', ...at })
  } else if (slight || blow === 'echo') return
  else if (braced) {
    if (!isBoss(f)) emit(run, { type: 'resist', ...at })
  } else if (spec.give > 0.3 && !held && !isHelpless(f)) f.action = { kind: 'stagger', t: 0 }
}

/** Leaves someone helpless for a while, if anything can. */
export function daze(run: Run, f: Foe, time: number) {
  if (f.hp <= 0 || !canHit(f) || isBoss(f) || isWarded(run, f) || specOf(f).blast || isHelpless(f)) return
  f.action = { kind: 'daze', t: 0, time }
}

type Struck = Vec & { id: number; dx: number; dz: number; foe: FoeKind; blow: Blow; hero?: number; rich?: true; leg?: true }

/** What the last blow does: most are gone at once, and a boss takes its time. */
function fell(run: Run, f: Foe, at: Struck, stop: number, tune: Tune) {
  if (!isBoss(f)) return slay(run, f, at, stop, tune.healthDrops, tune)
  f.action = { kind: 'dying', t: 0 }
  hold(f, stop * 3)
  emit(run, { type: 'hit', ...at })
  // Whoever it called goes with it.
  for (const o of run.foes) if (o !== f && o.group === f.group) slay(run, o, { ...at, id: o.id, x: o.x, z: o.z, foe: o.kind }, 0, 0, tune)
}

/** The end of a boss that was dying. */
export const fade = (run: Run, f: Foe, tune: Tune) => slay(run, f, { id: f.id, x: f.x, z: f.z, dx: Math.sin(f.facing), dz: Math.cos(f.facing), foe: f.kind, blow: 'blast' }, 0, 1, tune)

/** `drops` is the chance that someone ordinary leaves health behind. */
function slay(run: Run, f: Foe, at: Struck, stop: number, drops: number, tune: Tune) {
  // What a wound has not set free already: something that bursts goes with its health still in it.
  release(run, f, f.hp, 0, tune)
  run.foes = run.foes.filter((o) => o !== f)
  run.kills++
  if (specOf(f).heals || f.elite || random(run) < drops) drop(run, f)
  emit(run, { type: 'kill', ...at, held: stop * 1.5 })
  for (const o of run.foes)
    if (f.holds?.includes(o.id) && o.hp > 0) {
      o.action = { kind: 'daze', t: 0, time: SILENCED[isGreat(o) ? 1 : 0] }
      emit(run, { type: 'snap', x: o.x, z: o.z })
    }
}

/** What a fall costs a hero, which never kills. */
const FALL = 12
/** The share of its health that a fall takes from an enemy, but at least so much, and from one with a crown. */
const [DASHED, LEAST, CROWNED] = [0.4, 3, 0.18]
/** How much of its speed a body rolls on with, and how fast one has to roll to knock somebody over, who takes this much of it along. */
const [ROLLS, BOWLS, PASSED] = [0.6, 2.5, 0.75]
/** The end of a flight over an edge. */
export function landHero(run: Run, h: Hero, tune: Tune) {
  h.hp = Math.min(h.hp, Math.max(1, h.hp - FALL * tune.enemyDamage * h.strength.taken))
  Object.assign(h, { vx: h.vx * ROLLS, vz: h.vz * ROLLS })
  emit(run, { type: 'fall', x: h.x, z: h.z, size: 1 })
}
/** Takes the small ones out, and the large roll on. */
export function landFoe(run: Run, f: Foe, tune: Tune) {
  const { size, blast } = specOf(f)
  const at = { id: f.id, x: f.x, z: f.z, dx: Math.sin(f.facing), dz: Math.cos(f.facing), foe: f.kind, blow: 'burst' as const }
  Object.assign(f, { vx: f.vx * ROLLS, vz: f.vz * ROLLS })
  emit(run, { type: 'fall', x: f.x, z: f.z, size })
  // Even one that dies of it knocks over whoever it came down on.
  for (const o of run.foes) if (dist(o, f) < size + specOf(o).size + 0.3) bowl(run, f, o)
  if (blast) return light(run, f)
  deal(run, f, Math.max(LEAST, f.full * (f.elite ? CROWNED : DASHED)), at, 0, tune)
  if (f.hp <= 0) fell(run, f, at, 0, tune)
}
/** A body that comes rolling takes others off their feet, if they are light enough. */
export function bowl(run: Run, f: Foe, o: Foe) {
  const speed = Math.hypot(f.vx, f.vz)
  const { give, flies, blast } = specOf(o)
  if (o === f || speed < BOWLS || give <= 0.3 || flies || blast || !canHit(o) || isBoss(o) || o.hp <= 0 || isHelpless(o) || heldBy(run, o)) return
  const to = toward(f, o) ?? { x: f.vx / speed, z: f.vz / speed }
  // Half the way it was going, and half out of its way.
  const [x, z] = [f.vx / speed + to.x, f.vz / speed + to.z]
  const l = Math.hypot(x, z) || 1
  Object.assign(o, { vx: (x / l) * speed * PASSED, vz: (z / l) * speed * PASSED, action: { kind: 'thrown', t: AIR, way: Math.atan2(x, z), free: 0 }, held: 0 })
}

/** Throws back everyone near a point without hurting them, and breaks off whatever the lighter ones were doing. */
export function clearSpace(run: Run, at: Vec, reach: number, push: number) {
  for (const f of run.foes) {
    const d = dist(f, at)
    const spec = specOf(f)
    if (!canHit(f) || d > reach + spec.size) continue
    const dir = toward(at, f) ?? { x: 0, z: 1 }
    f.vx = dir.x * push * spec.give
    f.vz = dir.z * push * spec.give
    if (!isLit(f) && spec.give > 0.3 && !isHelpless(f)) f.action = { kind: 'stagger', t: 0 }
  }
}

/** Goes off, hurting everyone near it. Others like it are lit in turn, so they go one after another. */
export function burst(run: Run, f: Foe, tune: Tune) {
  const spec = specOf(f)
  breakClutter(run, f, (p, size) => dist(f, p) < spec.reach + size, 11, tune.toughness)
  slay(run, f, { id: f.id, x: f.x, z: f.z, dx: 0, dz: 0, foe: f.kind, blow: 'burst' }, 0.04, tune.healthDrops, tune)
  for (const h of run.heroes) if (dist(f, h) < spec.reach) hurtHero(run, h, f, spec.damage, tune)
  for (const o of [...run.foes])
    if (canHit(o)) {
      const on = struckAt(o, (at, size) => dist(f, at) < spec.reach + size)
      if (on) hurtFoe(run, o, toward(f, o) ?? { x: 0, z: 1 }, spec.blast, 11, 0, 'burst', tune, 1, undefined, on)
    }
}

/** Hurts whoever touches a burning link and is not dashing through it. */
export function burnLinks(run: Run, tune: Tune) {
  for (const h of run.heroes) {
    const at = h.action.kind !== 'dash' && burnsAt(run, h)
    if (at) hurtHero(run, h, at, BURNS, tune)
  }
}
