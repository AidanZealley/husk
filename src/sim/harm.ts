import { guarding, heldBy, specOf } from './foes.ts'
import { dist, random, type Vec, wrap } from './math.ts'
import { type Blow, emit, type Foe, type FoeKind, type Hero, isOver, type Run, stands } from './run.ts'
import { toward } from './space.ts'
import type { Tune } from './tune.ts'
import { WEAPONS } from './weapons.ts'

/** Everything that takes health, from either side. */

const SAFE_TIME = 0.8

/** Stops one body for a moment on impact, which is what gives a blow its weight. Everyone else carries on. */
export const hold = (o: { held: number }, seconds: number) => { o.held = Math.max(o.held, seconds) }

export function hurtHero(run: Run, h: Hero, from: Vec, damage: number, tune: Tune) {
  if (h.safe > 0 || !stands(h) || isOver(run)) return false
  const d = toward(from, h) ?? { x: 0, z: 1 }
  h.hp = Math.max(0, h.hp - damage * tune.enemyDamage * h.strength.taken)
  h.safe = SAFE_TIME
  if (h.hp <= 0 || h.action.kind !== 'swing' || !WEAPONS[h.loadout.weapon].steady) {
    h.vx = d.x * 9
    h.vz = d.z * 9
    h.buffer = null
    h.action = h.hp > 0 ? { kind: 'hurt', t: 0 } : fallen(run, h, tune)
  }
  hold(h, h.hp > 0 ? 0.07 : 0.25)
  const hero = run.heroes.indexOf(h)
  emit(run, stands(h) ? { type: 'hurt', hero, x: h.x, z: h.z, dx: d.x, dz: d.z } : { type: h.action.kind === 'down' ? 'down' : 'dead', hero, x: h.x, z: h.z })
  return true
}

/** How much more it takes to save someone for each fall before theirs in the same fight. */
const HARDER = 1.5
/** What harm to an elite is worth towards saving someone. A swing through a crowd strikes several at once, and an elite is often alone. */
const PRIZED = 5

/** What becomes of a hero with no health left. They are down if anyone is standing to save them, and dead if not. */
const fallen = (run: Run, h: Hero, tune: Tune): Hero['action'] => run.heroes.some((o) => o !== h && stands(o))
  ? { kind: 'down', t: 0, done: 0, need: tune.harmToSave * HARDER ** (run.fight?.falls ?? 0) }
  : { kind: 'dead', t: 0 }

/** Takes health from an enemy. What a hero takes also goes towards saving everyone else who is down. */
function wound(run: Run, f: Foe, damage: number, hero?: number) {
  // No more than there was to take, so that one great blow to something small is not worth a crowd.
  const harm = Math.min(damage, Math.max(0, f.hp))
  if (hero !== undefined) run.heroes.forEach(({ action }, i) => { if (action.kind === 'down' && i !== hero) action.done += harm * (f.elite ? PRIZED : 1) })
  f.hp -= harm
}

/** Blows heavy enough to knock a shield aside. */
const BREAKS_GUARD: Blow[] = ['slam', 'heave', 'blast', 'burst']
/** The most damage a shield soaks up entirely. Half of any stronger blow gets through: a piercing shot, or the far end of a staff. */
const SOAKS = 1.2
/** How long an enemy whose guard was broken stays helpless. */
const BROKEN = 2.2
/** How long the death of a choir stuns everyone it was singing to. */
const SILENCED = 1.2

/** `hero` is who struck, and nobody when another enemy burst. `power` is what gear multiplies the damage by. A shield doesn't care for it, so tempering never changes which blows get through. */
export function hurtFoe(run: Run, f: Foe, dir: Vec, damage: number, push: number, stop: number, blow: Blow, power = 1, hero?: number) {
  const spec = specOf(f)
  const at = { id: f.id, x: f.x, z: f.z, dx: dir.x, dz: dir.z, foe: f.kind, blow, hero }
  // Whoever struck and whoever was struck stop for a moment, and nobody else.
  const clash = (seconds: number) => { hold(f, seconds); if (hero !== undefined) hold(run.heroes[hero], seconds) }
  const shielded = guarding(f) && Math.abs(wrap(Math.atan2(-dir.x, -dir.z) - f.facing)) < spec.guard
  if (shielded && !BREAKS_GUARD.includes(blow)) {
    f.vx += dir.x * push * 0.12
    f.vz += dir.z * push * 0.12
    clash(stop * 0.6)
    emit(run, { type: 'block', ...at })
    if (damage > SOAKS) {
      wound(run, f, (damage * power) / 2, hero)
      f.flash = 0.09
      if (f.hp <= 0) slay(run, f, at, stop)
    }
    return
  }
  // At no health and still here, its fuse is burning. It can be knocked about but not put out.
  const lit = f.hp <= 0
  const held = heldBy(run, f)
  wound(run, f, damage * power * (held ? 0.5 : 1), hero)
  f.flash = 0.09
  f.vx = dir.x * push * spec.give
  f.vz = dir.z * push * spec.give
  clash(stop)
  if (f.hp <= 0 && !spec.blast) {
    slay(run, f, at, stop)
    return
  }
  emit(run, { type: 'hit', ...at })
  if (shielded) {
    f.action = { kind: 'daze', t: 0, time: BROKEN }
    emit(run, { type: 'break', ...at })
  } else if (f.hp > 0) {
    if (spec.give > 0.3 && !held && f.action.kind !== 'daze') f.action = { kind: 'stagger', t: 0 }
  } else if (!lit) {
    f.action = { kind: 'windup', t: 0 }
    emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind })
  }
}

function slay(run: Run, f: Foe, at: Vec & { id: number; dx: number; dz: number; foe: FoeKind; blow: Blow; hero?: number }, stop: number) {
  const held = stop * 1.5
  if (at.hero !== undefined) hold(run.heroes[at.hero], held)
  run.foes = run.foes.filter((o) => o !== f)
  run.kills++
  if (f.kind === 'brute' || f.elite || random(run) < 0.09) run.orbs.push({ id: run.nextId++, x: f.x, z: f.z, t: 0 })
  emit(run, { type: 'kill', ...at, held })
  for (const o of run.foes)
    if (f.holds?.includes(o.id) && o.hp > 0) {
      o.action = { kind: 'daze', t: 0, time: SILENCED }
      emit(run, { type: 'snap', x: o.x, z: o.z })
    }
}

/** Throws back everyone near a point without hurting them, and breaks off whatever the lighter ones were doing. */
export function clearSpace(run: Run, at: Vec, reach: number, push: number) {
  for (const f of run.foes) {
    const d = dist(f, at)
    const spec = specOf(f)
    if (f.action.kind === 'rise' || d > reach + spec.size) continue
    const dir = toward(at, f) ?? { x: 0, z: 1 }
    f.vx = dir.x * push * spec.give
    f.vz = dir.z * push * spec.give
    if (f.hp > 0 && spec.give > 0.3 && f.action.kind !== 'daze') f.action = { kind: 'stagger', t: 0 }
  }
}

/** Goes off, hurting everyone near it. Others like it are lit in turn, so they go one after another. */
export function burst(run: Run, f: Foe, tune: Tune) {
  const spec = specOf(f)
  slay(run, f, { id: f.id, x: f.x, z: f.z, dx: 0, dz: 0, foe: f.kind, blow: 'burst' }, 0.04)
  for (const h of run.heroes) if (dist(f, h) < spec.reach) hurtHero(run, h, f, spec.damage, tune)
  for (const o of [...run.foes])
    if (o.action.kind !== 'rise' && dist(f, o) < spec.reach + specOf(o).size) hurtFoe(run, o, toward(f, o) ?? { x: 0, z: 1 }, spec.blast, 11, 0, 'burst')
}
