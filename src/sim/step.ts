import { FOES, specOf } from './foes.ts'
import { hurtFoe, hurtHero } from './harm.ts'
import { moveFinds, takeWon } from './finds.ts'
import { type Area, isOpen } from './area.ts'
import { moveFoes, moveGroups } from './horde.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { emit, type Foe, type Input, type Run, STEP } from './run.ts'
import { clampUnit, contain, glide, HERO_SIZE, steer, stops, toward, unit } from './space.ts'
import type { Tune } from './tune.ts'
import { type Gun, GUNS, stepIn, TIP, WEAPONS } from './weapons.ts'

const COMBO_WINDOW = 0.5
const BUFFER = 0.16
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

/** Advances the run by one fixed step. */
export function step(run: Run, input: Input, tune: Tune) {
  run.events = []
  if (run.left) return
  if (run.freeze > 0) {
    // Presses during the freeze still count, otherwise heavy hits would swallow input.
    remember(run, input)
    run.freeze -= STEP
    return
  }
  run.time += STEP
  remember(run, input)
  if (input.rise && run.hero.action.kind === 'dead') rise(run, tune)
  moveHero(run, input, tune)
  moveFoes(run, tune)
  moveShots(run, tune)
  collectOrbs(run, tune)
  if (run.hero.action.kind === 'dead') return takeWon(run)
  moveGroups(run, tune)
  moveFinds(run)
  followFight(run)
  if (descends(run, input)) {
    // What lies on the floor stays, because the hero is coming back.
    run.left = 'down'
    return emit(run, { type: 'descend', x: run.hero.x, z: run.hero.z })
  }
  run.left = run.area.exits.find((e) => dist(e.at, run.hero) < DOORWAY && isOpen(run, e)) ?? null
  if (!run.left) return
  takeWon(run)
  emit(run, { type: 'leave', x: run.hero.x, z: run.hero.z })
}

/** Knows what the hero had when a fight began, and the least since. The only writer of `run.fight`. */
function followFight(run: Run) {
  const { x, z, hp, ammo } = run.hero
  if (!run.groups.some(({ kind }) => kind === 'awake' || kind === 'lull')) run.fight = null
  else if (!run.fight) run.fight = { x, z, hp, ammo, from: run.nextId }
  else Object.assign(run.fight, { hp: Math.min(run.fight.hp, hp), ammo: Math.min(run.fight.ammo, ammo) })
}

/** Whether the hero stands where a way down can be taken. Never with a fight going on, so it is no way out of one. */
export const canDescend = ({ pit, fight, hero, area }: Run) => pit?.now.kind === 'open' && !fight && dist(area.pit!, hero) < BRINK

/** Counts how long going down has been held, and says when that is enough. The only writer of `run.pit`. */
function descends(run: Run, input: Input) {
  if (run.pit?.now.kind !== 'open') return false
  run.pit.now.held = input.use && canDescend(run) ? run.pit.now.held + STEP : 0
  return run.pit.now.held >= HOLD
}

function rise(run: Run, tune: Tune) {
  // Whatever is still awake is a new fight to someone back on their feet.
  run.fight = null
  Object.assign(run.hero, run.area.start, { vx: 0, vz: 0, hp: tune.health, safe: 2, action: { kind: 'free' } })
}

function remember(run: Run, input: Input) {
  const h = run.hero
  if (input.dash) h.buffer = { want: 'dash', t: BUFFER }
  else if (input.attack && h.buffer?.want !== 'dash') h.buffer = { want: 'attack', t: BUFFER }
}

// ------------------------------------------------------------------ hero

function moveHero(run: Run, input: Input, tune: Tune) {
  const h = run.hero
  h.safe = Math.max(0, h.safe - STEP)
  h.dashWait -= STEP
  h.combo.t -= STEP
  if (h.buffer && (h.buffer.t -= STEP) <= 0) h.buffer = null

  const aim = toward(h, input.aim) ?? { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  let want = clampUnit(input.move)
  if (!want.x && !want.z && input.goto && dist(h, input.goto) > 0.15) want = steer(h, input.goto, run.area, HERO_SIZE)
  const moving = Math.hypot(want.x, want.z) > 0.1

  if (h.action.kind === 'free') {
    if (input.equip) h.loadout = input.equip
    if (input.strength) h.strength = input.strength
  }
  const { swings, drift } = WEAPONS[h.loadout.weapon]
  const act = h.action
  const canAct = act.kind === 'free' || act.kind === 'swing' || act.kind === 'shoot'
  if (h.buffer?.want === 'dash' && canAct && h.dashWait <= 0) {
    const d = moving ? unit(want) : aim
    h.action = { kind: 'dash', t: 0, dir: d }
    h.buffer = null
    emit(run, { type: 'dash', x: h.x, z: h.z })
  } else if (h.buffer?.want === 'attack' && (act.kind === 'free' || act.kind === 'shoot' || (act.kind === 'swing' && act.t >= swings[act.n].chain))) {
    const n = (act.kind === 'swing' ? act.n + 1 : h.combo.t > 0 ? h.combo.next : 0) % swings.length
    h.action = { kind: 'swing', n, t: 0, hit: [] }
    h.buffer = null
    h.facing = Math.atan2(aim.x, aim.z)
    emit(run, { type: 'swing', x: h.x, z: h.z, weapon: h.loadout.weapon, n, facing: h.facing })
  // Right click. Casting will branch off here.
  } else if (input.shoot && (act.kind === 'free' || (act.kind === 'shoot' && act.t >= 1))) raise(run, aim)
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
        h.vx = want.x * tune.moveSpeed
        h.vz = want.z * tune.moveSpeed
      }
      break
    case 'swing': {
      const cut = h.action
      const { leap, active } = swings[cut.n]
      swing(run, cut, aim, tune)
      if (!leap || cut.t > active[0]) glide(h, want, tune.moveSpeed * drift)
      break
    }
    case 'shoot': {
      const gun = GUNS[h.loadout.gun]
      const { action } = h
      const before = action.t
      action.t += STEP / (action.live ? gun.gap * tune.shotGap : EMPTY)
      h.facing = turn(h.facing, Math.atan2(aim.x, aim.z), STEP * 14)
      glide(h, want, tune.moveSpeed * gun.pace)
      if (action.live && before <= gun.fires && action.t > gun.fires) fire(run, input.aim)
      break
    }
    case 'hurt':
      h.action.t += STEP
      glide(h, { x: 0, z: 0 }, 0, 0.35)
      if (h.action.t >= HURT_TIME) h.action = { kind: 'free' }
      break
    case 'dead':
      h.action.t += STEP
      glide(h, { x: 0, z: 0 }, 0)
      break
    case 'free':
      glide(h, want, tune.moveSpeed)
      if (moving) h.facing = turn(h.facing, Math.atan2(want.x, want.z), STEP * 18)
  }
  h.x += h.vx * STEP
  h.z += h.vz * STEP
  contain(h, HERO_SIZE, run.area)
}

function raise(run: Run, aim: Vec) {
  const h = run.hero
  h.facing = Math.atan2(aim.x, aim.z)
  const live = h.ammo >= GUNS[h.loadout.gun].cost
  h.action = { kind: 'shoot', t: 0, live }
  if (!live) emit(run, { type: 'empty', x: h.x, z: h.z })
}

/** Where a shell comes down. The mark that shows it before firing asks here too. */
export function landing(h: Vec, facing: number, aim: Vec, area: Area): Vec {
  const far = Math.min(LOB[1], Math.max(LOB[0], dist(h, aim)))
  const land = { x: h.x + Math.sin(facing) * far, z: h.z + Math.cos(facing) * far }
  contain(land, 0.2, area)
  return land
}

function fire(run: Run, aim: Vec) {
  const h = run.hero
  const id = h.loadout.gun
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
  run.shots.push({ id: run.nextId++, x, z, vx, vz, life: gun.life, from: id, hit: [] })
  h.vx -= s * gun.kick
  h.vz -= c * gun.kick
  emit(run, { type: 'shot', x, z, gun: id, facing: a })
}

function swing(run: Run, s: { n: number; t: number; hit: number[] }, aim: Vec, tune: Tune) {
  const h = run.hero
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
    emit(run, { type: 'sweep', x: h.x, z: h.z, weapon, n: s.n, facing: h.facing })
    const { ground } = spec
    if (ground) emit(run, { type: 'slam', x: h.x + Math.sin(h.facing) * ground.ahead, z: h.z + Math.cos(h.facing) * ground.ahead, size: ground.size })
  }
  if (s.t >= from && s.t <= to)
    for (const f of [...run.foes]) {
      if (s.hit.includes(f.id) || f.action.kind === 'rise') continue
      const d = dist(h, f)
      if (d > tune.reach * spec.reach + specOf(f).size) continue
      const off = Math.abs(wrap(Math.atan2(f.x - h.x, f.z - h.z) - h.facing))
      if (off > spec.arc && d > 0.9) continue
      s.hit.push(f.id)
      h.ammo = Math.min(tune.ammo, h.ammo + tune.ammoPerHit)
      const tip = spec.tip && d > tune.reach * spec.reach * TIP ? spec.tip : 1
      hurtFoe(run, f, toward(h, f) ?? { x: 0, z: 1 }, spec.damage * tip * tune.damage, tune.knockback * spec.push, tune.hitstop * spec.stop * tip, spec.blow, h.strength.weapon)
    }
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
    if (s.from !== 'foe' && GUNS[s.from].blast) {
      if (s.life <= 0) explode(run, s, GUNS[s.from], tune)
    } else if (stops(run.area, s)) {
      s.life = 0
      emit(run, { type: 'spark', x: s.x, z: s.z })
    } else if (s.from === 'foe') {
      if (dist(s, run.hero) < 0.6 && hurtHero(run, s, FOES.acolyte.damage, tune)) s.life = 0
    } else {
      const f = run.foes.find((o) => o.action.kind !== 'rise' && !s.hit?.includes(o.id) && dist(o, s) < specOf(o).size + 0.25)
      if (f) {
        const gun = GUNS[s.from]
        s.hit?.push(f.id)
        if ((s.hit?.length ?? 0) > gun.pierce) s.life = 0
        hurtFoe(run, f, toward({ x: 0, z: 0 }, { x: s.vx, z: s.vz })!, tune.boltDamage * gun.damage, gun.push, tune.hitstop * gun.stop, 'bolt', shotPower(run, f))
      }
    }
  }
  // Swinging through an orb cuts it out of the air.
  const h = run.hero
  const spec = h.action.kind === 'swing' ? WEAPONS[h.loadout.weapon].swings[h.action.n] : null
  if (h.action.kind === 'swing' && spec && h.action.t > stepIn(spec) && h.action.t < spec.active[1])
    for (const s of run.shots)
      if (s.from === 'foe' && s.life > 0 && dist(s, h) < tune.reach * spec.reach) {
        s.life = 0
        emit(run, { type: 'spark', x: s.x, z: s.z })
      }
  run.shots = run.shots.filter((s) => s.life > 0)
}

function explode(run: Run, at: Vec, { blast = 0, damage, push, stop }: Gun, tune: Tune) {
  emit(run, { type: 'blast', x: at.x, z: at.z, size: blast })
  for (const f of [...run.foes])
    if (f.action.kind !== 'rise' && dist(f, at) < blast + specOf(f).size)
      hurtFoe(run, f, toward(at, f) ?? { x: 0, z: 1 }, tune.boltDamage * damage, push, tune.hitstop * stop, 'blast', shotPower(run, f))
}

/** What the hero's gear multiplies a shot at this enemy by. */
const shotPower = ({ hero }: Run, f: Foe) => hero.strength.gun * (f.hp < specOf(f).hp ? hero.strength.gunOnHurt : 1)

function collectOrbs(run: Run, tune: Tune) {
  const h = run.hero
  run.orbs = run.orbs.filter((o) => {
    o.t += STEP
    const d = dist(o, h)
    if (h.action.kind === 'dead' || o.t < 0.4 || (o.rests && h.hp >= tune.health)) return true
    if (d < 0.6) {
      h.hp = Math.min(tune.health, h.hp + HEAL)
      emit(run, { type: 'heal', x: o.x, z: o.z })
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
