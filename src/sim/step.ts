import { bodyOf, canHit, FOES, struckAt } from './foes.ts'
import { burnLinks, clearSpace, hold, hurtFoe, hurtHero, restore, landHero } from './harm.ts'
import { moveFinds, takeWon } from './finds.ts'
import { type Area, type Exit, isOpen, teacherIn } from './area.ts'
import { moveFoes, moveGroups, startBossAgain } from './horde.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { emit, type Foe, type Hero, type Input, isOver, nearest, type Run, stands, STEP } from './run.ts'
import { casting, whereTo } from './casting.ts'
import { canPay, costOf, refill } from './dust.ts'
import { movePatches } from './patches.ts'
import { moveShocks } from './shocks.ts'
import { signature, unleash } from './signatures.ts'
import { clampUnit, contain, glide, HERO_SIZE, inMire, open, parted, sees, steer, stops, toward, unit } from './space.ts'
import { breakBarrier, breakClutter, heroOver, isLeaving, moveBarriers, STRONG } from './levels.ts'
import { AIR, HERO_UP } from './thrown.ts'
import { moveStrikes } from './strikes.ts'
import type { Tune } from './tune.ts'
import { CAST_PACE, spellOf } from './spells.ts'
import { type Gun, type GunId, GUNS, signatureOf, stepIn, TIP, WEAPONS } from './weapons.ts'

const COMBO_WINDOW = 0.5
/** How fast anyone walks while they aim a heavy attack, as a share of a run. */
const READY_PACE = 0.35
const BUFFER = 0.16
/** A press for anything that dust pays for waits longer, because it is meant. */
const MEANT = 0.4
const HURT_TIME = 0.22
/** A shell cannot be dropped closer or further than this. */
const LOB = [2, 9] as const
/** How long the click of an empty gun takes. */
const EMPTY = 0.3
const HEAL = 14
/** How close to an open exit counts as going through it. */
const DOORWAY = 1.2
/** How close to a way down it can be taken, and how many seconds the choice has to be held. */
export const BRINK = 2.4
export const HOLD = 0.7
/** The share of their health a fallen hero gets up with, and how far off enemies are thrown to make room. */
const LIFTED = 0.5
const ELBOW_ROOM = 3.4
/** How long nothing harms whoever is left standing, once the other has gone down. */
const BREATH = 2

/** Advances the run by one fixed step. `inputs` has one for each hero, in the same order. */
export function step(run: Run, inputs: readonly Input[], tune: Tune) {
  run.events = []
  if (run.left) return
  run.time += STEP
  run.heroes.forEach((h, i) => {
    // Presses during a hit pause still count, otherwise heavy hits would swallow input.
    remember(h, inputs[i])
    if (h.held > 0) { h.held -= STEP; return }
    if (inputs[i].rise && isOver(run)) rise(run, h, tune)
    moveHero(run, h, inputs[i], tune)
  })
  refill(run)
  returnFallen(run, tune)
  moveFoes(run, tune)
  keepOut(run)
  moveStrikes(run, tune)
  moveShocks(run, tune)
  movePatches(run, tune)
  burnLinks(run, tune)
  moveShots(run, tune)
  collectOrbs(run, tune)
  if (isOver(run)) return takeWon(run)
  steady(run)
  moveGroups(run, tune)
  moveBarriers(run, tune)
  moveFinds(run)
  followFight(run)
  if (descends(run, inputs)) {
    // What lies on the floor stays, because they are coming back.
    run.left = 'down'
    return emit(run, { type: 'descend', ...run.area.pit! })
  }
  // One takes everyone along. Nobody leaves while someone is down, because beyond the door there would be no fight left to save them in.
  if (!run.heroes.some((h) => h.action.kind === 'down')) run.left = run.area.exits.find((e) => run.heroes.some((h) => stands(h) && dist(e.at, h) < DOORWAY) && isOpen(run, e)) ?? null
  if (!run.left) return
  takeWon(run)
  emit(run, { type: 'leave', ...(run.left as Exit).at })
}

/** Knows what everyone had when a fight began, and the least since. The only writer of `run.fight`. */
function followFight(run: Run) {
  if (!isFighting(run)) run.fight = null
  else if (!run.fight) run.fight = { heroes: run.heroes.map(({ x, z, hp, ammo, dust }) => ({ x, z, hp, ammo, dust })), from: run.nextId, falls: 0 }
  else run.fight.heroes.forEach((had, i) => {
    had.hp = Math.min(had.hp, run.heroes[i].hp)
    had.ammo = Math.min(had.ammo, run.heroes[i].ammo)
    had.dust = Math.min(had.dust, run.heroes[i].dust)
  })
  if (run.fight) run.fight.falls += run.events.filter((e) => e.type === 'down').length
}

/** Whether there is anyone awake to fight, or on their way. */
const isFighting = (run: Run) => run.groups.some(({ kind }) => kind === 'awake' || kind === 'lull')

/** Whether a hero stands where a way down can be taken. Never with a fight going on, so it is no way out of one. */
export const canDescend = ({ pit, fight, area }: Run, h: Hero) => pit?.now.kind === 'open' && !fight && stands(h) && dist(area.pit!, h) < BRINK

/** Counts how long going down has been held, and says when that is enough. The only writer of `run.pit`. */
function descends(run: Run, inputs: readonly Input[]) {
  if (run.pit?.now.kind !== 'open') return false
  run.pit.now.held = run.heroes.some((h, i) => inputs[i].use && canDescend(run, h)) ? run.pit.now.held + STEP : 0
  return run.pit.now.held >= HOLD
}

/** Someone down gets up where they lie once enough harm is done for them, or there is nothing left to do it to. Until then they stay down, for as long as somebody else stands. */
function returnFallen(run: Run, tune: Tune) {
  if (isOver(run)) return
  run.heroes.forEach((h, hero) => {
    if (h.action.kind !== 'down' || (h.action.done < h.action.need && isFighting(run))) return
    Object.assign(h, { vx: 0, vz: 0, hp: tune.health * LIFTED, safe: 2, action: { kind: 'free' } })
    clearSpace(run, h, ELBOW_ROOM, 16)
    emit(run, { type: 'up', hero, x: h.x, z: h.z })
  })
}

/** Whoever is left when someone goes down gets a moment before the whole crowd is on them: it is thrown back, and nothing harms them for as long. */
function steady(run: Run) {
  if (run.events.some((e) => e.type === 'down')) for (const h of run.heroes) if (stands(h)) {
    h.safe = Math.max(h.safe, BREATH)
    clearSpace(run, h, ELBOW_ROOM, 16)
  }
}

/** Back to the start of the floor. No player can: whoever falls wakes at home. It is for bots that measure how far someone would get. */
function rise(run: Run, h: Hero, tune: Tune) {
  startBossAgain(run)
  // Whatever is still awake is a new fight to someone back on their feet.
  run.fight = null
  Object.assign(h, run.area.start, { vx: 0, vz: 0, hp: tune.health, safe: 2, action: { kind: 'free' } })
}

/** How much room a teacher takes. */
const TEACHER = 0.7
/** Nobody on their feet can stand where a boss does, or a teacher. Walls have the last word. */
function keepOut(run: Run) {
  const teacher = teacherIn(run)
  const solid = [...run.foes.flatMap(bodyOf), ...(teacher ? [{ ...teacher, r: TEACHER }] : [])]
  if (solid.length) for (const h of run.heroes) if (stands(h)) {
    for (const o of solid) {
      const d = dist(o, h) || 1e-3
      const by = o.r + HERO_SIZE - d
      if (by <= 0) continue
      h.x += ((h.x - o.x) / d) * by
      h.z += ((h.z - o.z) / d) * by
    }
    contain(h, HERO_SIZE, run.area)
  }
}

function remember(h: Hero, input: Input) {
  if (input.dash) h.buffer = { want: 'dash', t: BUFFER }
  else if (input.cast && (input.equip ?? h.loadout).spell) h.buffer = { want: 'cast', t: MEANT, to: input.cast }
  else if (input.heavy) h.buffer = { want: 'heavy', t: MEANT }
  // Mashing never takes the place of anything else that was asked for.
  else if (input.attack && (!h.buffer || h.buffer.want === 'attack')) h.buffer = { want: 'attack', t: BUFFER }
}

// ------------------------------------------------------------------ hero

function moveHero(run: Run, h: Hero, input: Input, tune: Tune) {
  const hero = run.heroes.indexOf(h)
  h.safe = Math.max(0, h.safe - STEP)
  h.dashWait -= STEP
  h.combo.t -= STEP
  if (h.buffer && (h.buffer.t -= STEP) <= 0) h.buffer = null

  const aim = toward(h, input.aim) ?? { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  let want = clampUnit(input.move)
  if (!want.x && !want.z && input.goto && dist(h, input.goto) > 0.15) want = steer(h, input.goto, run.area, HERO_SIZE)
  /** Nobody runs in mire, though a dash goes straight over it. */
  const pace = tune.moveSpeed * (inMire(run.area, h) ? tune.mire : 1)
  const moving = Math.hypot(want.x, want.z) > 0.1

  if (h.action.kind === 'free') {
    if (input.equip) h.loadout = input.equip
    if (input.strength) h.strength = input.strength
  }
  const { swings, drift } = WEAPONS[h.loadout.weapon]
  const act = h.action
  const loose = act.kind === 'free' || act.kind === 'swing' || act.kind === 'shoot'
  /** A heavy attack or a spell has come far enough for something else to follow it. */
  const done = (act.kind === 'cast' && act.t >= spellOf(act.spell).chain) || (act.kind === 'signature' && act.t >= signatureOf(act.signature).chain)
  // A spell that was asked for leaves the hand first. A dash pressed too early waits for that.
  const canDash = loose || done || (act.kind === 'cast' && act.t >= spellOf(act.spell).at)
  /** The cut in hand has come far enough for something else to follow it. */
  const chains = act.kind === 'swing' && act.t >= swings[act.n].chain
  const ready = act.kind === 'free' || chains || done
  if (h.buffer?.want === 'dash' && canDash && h.dashWait <= 0) {
    const d = moving ? unit(want) : aim
    h.action = { kind: 'dash', t: 0, dir: d }
    h.buffer = null
    emit(run, { type: 'dash', hero, x: h.x, z: h.z })
  } else if ((h.buffer?.want === 'heavy' || h.buffer?.want === 'cast') && !canPay(h, costOf(h, h.buffer.want, tune))) {
    h.buffer = null
    emit(run, { type: 'unready', hero, x: h.x, z: h.z })
  // Both at once, out of anything a dash gets out of.
  } else if (h.buffer?.want === 'heavy' && (loose || done)) {
    h.buffer = null
    unleash(run, h, aim, input.aim, tune)
  } else if (h.buffer?.want === 'cast' && h.loadout.spell && (loose || done)) {
    const { spell } = h.loadout
    if (act.kind === 'swing') h.combo = { next: act.n + 1, t: COMBO_WINDOW }
    h.action = { kind: 'cast', spell: spell.id, level: spell.level, at: whereTo(run, h, spell, h.buffer.to, tune), t: 0 }
    h.buffer = null
  } else if (h.buffer?.want === 'attack' && (ready || act.kind === 'shoot')) {
    const n = (act.kind === 'swing' ? act.n + 1 : h.combo.t > 0 ? h.combo.next : 0) % swings.length
    h.action = { kind: 'swing', n, t: 0, hit: [] }
    h.buffer = null
    h.facing = Math.atan2(aim.x, aim.z)
    emit(run, { type: 'swing', hero, x: h.x, z: h.z, weapon: h.loadout.weapon, n, facing: h.facing })
  } else if (input.shoot && (act.kind === 'free' || (act.kind === 'shoot' && act.t >= 1))) raise(run, h, h.loadout.gun, aim)
  else if (act.kind === 'shoot' && act.t >= 1) h.action = { kind: 'free' }

  switch (h.action.kind) {
    case 'dash':
      h.action.t += STEP
      h.vx = h.action.dir.x * tune.dashSpeed
      h.vz = h.action.dir.z * tune.dashSpeed
      h.facing = Math.atan2(h.vx, h.vz)
      if (h.action.t >= tune.dashTime) {
        h.action = { kind: 'free' }
        h.dashWait = tune.dashCooldown * h.strength.dashWait
        h.vx = want.x * pace
        h.vz = want.z * pace
      }
      break
    case 'swing': {
      const cut = h.action
      const { leap, active } = swings[cut.n]
      swing(run, h, cut, aim, tune)
      if (!leap || cut.t > active[0]) glide(h, want, pace * drift)
      break
    }
    case 'signature':
      signature(run, h, h.action, aim, { want, pace }, tune)
      break
    case 'shoot': {
      const { action } = h
      const gun = GUNS[action.gun]
      const before = action.t
      action.t += STEP / (action.live ? gun.gap * tune.shotGap : EMPTY)
      h.facing = turn(h.facing, Math.atan2(aim.x, aim.z), STEP * 14)
      glide(h, want, pace * gun.pace)
      if (action.live && before <= gun.fires && action.t > gun.fires) fire(run, h, action.gun, input.aim)
      break
    }
    case 'cast':
      glide(h, want, pace * CAST_PACE)
      casting(run, h, h.action, tune)
      break
    case 'hurt':
      h.action.t += STEP
      glide(h, { x: 0, z: 0 }, 0, 0.35)
      if (h.action.t >= HURT_TIME) h.action = { kind: 'free' }
      break
    case 'thrown': {
      const { t } = h.action
      h.action.t += STEP
      if (h.action.t < AIR) break
      if (t < AIR) landHero(run, h, tune)
      glide(h, { x: 0, z: 0 }, 0, 0.35)
      if (h.action.t >= HERO_UP) h.action = { kind: 'free' }
      break
    }
    case 'down':
    case 'dead':
      h.action.t += STEP
      glide(h, { x: 0, z: 0 }, 0)
      break
    case 'free':
      h.readies = input.readies && canPay(h, costOf(h, 'heavy', tune)) ? { x: input.aim.x, z: input.aim.z } : null
      glide(h, want, h.readies ? pace * READY_PACE : pace)
      if (input.points || h.readies) h.facing = turn(h.facing, Math.atan2(aim.x, aim.z), STEP * 18)
      else if (moving) h.facing = turn(h.facing, Math.atan2(want.x, want.z), STEP * 18)
  }
  if (h.action.kind !== 'free') h.readies = null
  h.points = h.action.kind === 'free' && !!input.points && !h.readies
  h.x += h.vx * STEP
  h.z += h.vz * STEP
  heroOver(run, h)
  if (!isLeaving(h)) contain(h, HERO_SIZE, run.area)
}

function raise(run: Run, h: Hero, gun: GunId, aim: Vec) {
  h.facing = Math.atan2(aim.x, aim.z)
  const live = h.ammo >= GUNS[gun].cost
  h.action = { kind: 'shoot', gun, t: 0, live }
  if (!live) emit(run, { type: 'empty', hero: run.heroes.indexOf(h), x: h.x, z: h.z })
}

/** Where a shell comes down. The mark that shows it before firing asks here too. */
export function landing(h: Vec, facing: number, aim: Vec, area: Area): Vec {
  const far = Math.min(LOB[1], Math.max(LOB[0], dist(h, aim)))
  const land = { x: h.x + Math.sin(facing) * far, z: h.z + Math.cos(facing) * far }
  contain(land, 0.2, area)
  return land
}

function fire(run: Run, h: Hero, id: GunId, aim: Vec) {
  const hero = run.heroes.indexOf(h)
  const gun = GUNS[id]
  h.ammo -= gun.cost
  const a = h.facing + (random(run) - 0.5) * 2 * gun.spread
  const [s, c] = [Math.sin(a), Math.cos(a)]
  const [x, z] = [h.x + s * gun.muzzle, h.z + c * gun.muzzle]
  let [vx, vz] = [s * gun.speed, c * gun.speed]
  if (gun.blast) {
    const land = landing(h, a, aim, run.area)
    vx = (land.x - x) / gun.life
    vz = (land.z - z) / gun.life
  }
  run.shots.push({ id: run.nextId++, x, z, vx, vz, life: gun.life, from: id, by: hero, hit: [] })
  h.vx -= s * gun.kick
  h.vz -= c * gun.kick
  emit(run, { type: 'shot', hero, x, z, gun: id, facing: a })
}

function swing(run: Run, h: Hero, s: { n: number; t: number; hit: number[]; breach?: number }, aim: Vec, tune: Tune) {
  const hero = run.heroes.indexOf(h)
  const { weapon } = h.loadout
  const spec = WEAPONS[weapon].swings[s.n]
  const before = s.t
  s.t += (STEP / spec.time) * tune.swingSpeed
  const [from, to] = spec.active
  const go = stepIn(spec)
  if (before <= go) {
    h.facing = turn(h.facing, Math.atan2(aim.x, aim.z), STEP * 14)
    if (s.t > go) {
      h.vx = Math.sin(h.facing) * tune.lunge * spec.lunge
      h.vz = Math.cos(h.facing) * tune.lunge * spec.lunge
    }
  }
  if (before < from && s.t >= from) {
    emit(run, { type: 'sweep', hero, x: h.x, z: h.z, weapon, n: s.n, facing: h.facing })
    const { ground } = spec
    if (ground) emit(run, { type: 'slam', hero, x: h.x + Math.sin(h.facing) * ground.ahead, z: h.z + Math.cos(h.facing) * ground.ahead, size: ground.size })
  }
  const meets = (at: Vec, size: number) => dist(h, at) <= tune.reach * spec.reach + size && (dist(h, at) <= 0.9 || Math.abs(wrap(Math.atan2(at.x - h.x, at.z - h.z) - h.facing)) <= spec.arc)
  if (s.t >= from && s.t <= to) {
    const missed = !s.hit.length
    breakClutter(run, h, meets, tune.knockback * spec.push, tune.brittleness)
    for (const f of [...run.foes]) {
      if (s.hit.includes(f.id) || !canHit(f)) continue
      const on = struckAt(f, meets)
      if (!on || parted(run.area, h, on)) continue
      const d = dist(h, on)
      s.hit.push(f.id)
      h.ammo = Math.min(tune.ammo, h.ammo + tune.ammoPerHit)
      const tip = spec.tip && d > tune.reach * spec.reach * TIP ? spec.tip : 1
      hurtFoe(run, f, toward(h, on) ?? { x: 0, z: 1 }, spec.damage * tip * tune.damage, tune.knockback * spec.push, tune.hitstop * spec.stop * tip, spec.blow, tune, h.strength.weapon, hero, on)
    }
    // One short beat for the whole swing, as the blade first bites. However many it goes on to hit or kill, the hero is never held again.
    if (missed && s.hit.length) hold(h, tune.hitstop)
  }
  // Only once it is through, because a swing makes one gap, and whoever it caught may have been thrown at the barrier already.
  if (before <= to && s.t > to && s.breach === undefined && STRONG.includes(spec.blow)) breakBarrier(run, h, meets, tune.knockback * spec.push, tune.brittleness)
  if (s.t >= 1) {
    h.combo = { next: s.n + 1, t: COMBO_WINDOW }
    h.action = { kind: 'free' }
  }
}

// ------------------------------------------------------------------ shots, orbs

function moveShots(run: Run, tune: Tune) {
  for (const s of run.shots) {
    s.x += s.vx * STEP
    s.z += s.vz * STEP
    s.life -= STEP
    if (s.from === 'foe' || !GUNS[s.from].blast) breakClutter(run, s, (p, size) => dist(s, p) < size + 0.15, 7, tune.brittleness)
    if (s.from !== 'foe' && GUNS[s.from].blast) {
      if (s.life <= 0) explode(run, s, GUNS[s.from], tune, s.by)
    } else if (stops(run.area, s)) {
      s.life = 0
      emit(run, { type: 'spark', x: s.x, z: s.z })
    } else if (s.from === 'foe') {
      if (run.heroes.some((h) => dist(s, h) < 0.6 && hurtHero(run, h, s, FOES.acolyte.damage, tune))) s.life = 0
    } else {
      const at = (o: Foe) => struckAt(o, (p, size) => dist(p, s) < size + 0.25)
      const f = run.foes.find((o) => canHit(o) && !s.hit?.includes(o.id) && at(o))
      if (f) {
        const gun = GUNS[s.from]
        s.hit?.push(f.id)
        if ((s.hit?.length ?? 0) > gun.pierce) s.life = 0
        hurtFoe(run, f, toward({ x: 0, z: 0 }, { x: s.vx, z: s.vz })!, tune.boltDamage * gun.damage, gun.push, tune.hitstop * gun.stop, 'bolt', tune, shotPower(run, f, s.by), s.by, at(f)!)
      }
    }
  }
  // Swinging through an orb cuts it out of the air.
  for (const h of run.heroes) {
    const spec = h.action.kind === 'swing' ? WEAPONS[h.loadout.weapon].swings[h.action.n] : null
    if (h.action.kind === 'swing' && spec && h.action.t > stepIn(spec) && h.action.t < spec.active[1])
      for (const s of run.shots)
        if (s.from === 'foe' && s.life > 0 && dist(s, h) < tune.reach * spec.reach) {
          s.life = 0
          emit(run, { type: 'spark', x: s.x, z: s.z })
        }
  }
  run.shots = run.shots.filter((s) => s.life > 0)
}

function explode(run: Run, at: Vec, { blast = 0, damage, push, stop }: Gun, tune: Tune, hero = 0) {
  emit(run, { type: 'blast', hero, x: at.x, z: at.z, size: blast })
  for (const f of [...run.foes]) {
    const on = canHit(f) && struckAt(f, (p, size) => dist(p, at) < blast + size)
    if (on) hurtFoe(run, f, toward(at, f) ?? { x: 0, z: 1 }, tune.boltDamage * damage, push, tune.hitstop * stop, 'blast', tune, shotPower(run, f, hero), hero, on)
  }
}

/** What the gear of whoever fired multiplies a shot at this enemy by. */
function shotPower(run: Run, f: Foe, hero = 0) {
  const { gun, gunOnHurt } = run.heroes[hero].strength
  return gun * (f.hp < f.full ? gunOnHurt : 1)
}

function collectOrbs(run: Run, tune: Tune) {
  // Whoever is hurt has the first claim.
  const hurt = (h: Hero) => stands(h) && h.hp < tune.health
  const claims = run.heroes.some(hurt) ? hurt : stands
  run.orbs = run.orbs.filter((o) => {
    o.t += STEP
    const h = nearest(run.heroes, o, claims)
    if (!h || o.t < 0.4 || (o.rests && h.hp >= tune.health)) return true
    const d = dist(o, h)
    if (d < 0.6) {
      restore(run, h, HEAL, tune)
      emit(run, { type: 'heal', hero: run.heroes.indexOf(h), x: o.x, z: o.z })
      return false
    }
    if (d < 3.5) {
      const pull = (STEP * 9) / Math.max(0.5, d)
      o.x += (h.x - o.x) * pull
      o.z += (h.z - o.z) * pull
    }
    return true
  })
}
