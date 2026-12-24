import { FOES, healthOf, specOf } from './foes.ts'
import { hurtFoe, hurtHero } from './harm.ts'
import { moveFinds, takeWon } from './finds.ts'
import { type Area, type Exit, isOpen } from './area.ts'
import { moveFoes, moveGroups } from './horde.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { allDown, emit, type Foe, type Hero, type Input, isDown, nearest, type Run, STEP } from './run.ts'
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
/** How close to stand to help someone up, how many seconds it takes, and the share of their health they rise with. */
export const REACH_OUT = 1.8
export const HELP = 2
const LIFTED = 0.4

/** Advances the run by one fixed step. `inputs` has one for each hero, in the same order. */
export function step(run: Run, inputs: readonly Input[], tune: Tune) {
  run.events = []
  if (run.left) return
  run.time += STEP
  run.heroes.forEach((h, i) => {
    // Presses during a hit pause still count, otherwise heavy hits would swallow input.
    remember(h, inputs[i])
    if (h.held > 0) { h.held -= STEP; return }
    if (inputs[i].rise && isDown(h)) rise(run, h, tune)
    moveHero(run, h, inputs[i], tune)
  })
  helpUp(run, tune)
  moveFoes(run, tune)
  moveShots(run, tune)
  collectOrbs(run, tune)
  if (allDown(run)) return takeWon(run)
  moveGroups(run, tune)
  moveFinds(run)
  followFight(run)
  if (descends(run, inputs)) {
    // What lies on the floor stays, because they are coming back.
    run.left = 'down'
    return emit(run, { type: 'descend', ...run.area.pit! })
  }
  // One takes everyone along, but nobody is left behind on the floor.
  if (!run.heroes.some(isDown)) run.left = run.area.exits.find((e) => run.heroes.some((h) => dist(e.at, h) < DOORWAY) && isOpen(run, e)) ?? null
  if (!run.left) return
  takeWon(run)
  emit(run, { type: 'leave', ...(run.left as Exit).at })
}

/** Knows what everyone had when a fight began, and the least since. The only writer of `run.fight`. */
function followFight(run: Run) {
  if (!run.groups.some(({ kind }) => kind === 'awake' || kind === 'lull')) run.fight = null
  else if (!run.fight) run.fight = { heroes: run.heroes.map(({ x, z, hp, ammo }) => ({ x, z, hp, ammo })), from: run.nextId }
  else run.fight.heroes.forEach((had, i) => {
    had.hp = Math.min(had.hp, run.heroes[i].hp)
    had.ammo = Math.min(had.ammo, run.heroes[i].ammo)
  })
}

/** Whether a hero stands where a way down can be taken. Never with a fight going on, so it is no way out of one, and never with someone down. */
export const canDescend = ({ pit, fight, heroes, area }: Run, h: Hero) => pit?.now.kind === 'open' && !fight && !heroes.some(isDown) && dist(area.pit!, h) < BRINK

/** Counts how long going down has been held, and says when that is enough. The only writer of `run.pit`. */
function descends(run: Run, inputs: readonly Input[]) {
  if (run.pit?.now.kind !== 'open') return false
  run.pit.now.held = run.heroes.some((h, i) => inputs[i].use && canDescend(run, h)) ? run.pit.now.held + STEP : 0
  return run.pit.now.held >= HOLD
}

/** Someone close by gets a fallen hero back on their feet. Stepping away loses what was gained as fast as it came. */
function helpUp(run: Run, tune: Tune) {
  for (const h of run.heroes) {
    if (h.action.kind !== 'dead') continue
    const near = run.heroes.some((o) => !isDown(o) && dist(o, h) < REACH_OUT)
    h.action.helped = Math.max(0, h.action.helped + (near ? STEP : -STEP))
    if (h.action.helped < HELP) continue
    Object.assign(h, { hp: tune.health * LIFTED, safe: 1.5, action: { kind: 'free' } })
    emit(run, { type: 'up', hero: run.heroes.indexOf(h), x: h.x, z: h.z })
  }
}

function rise(run: Run, h: Hero, tune: Tune) {
  // Whatever is still awake is a new fight to someone back on their feet.
  run.fight = null
  Object.assign(h, run.area.start, { vx: 0, vz: 0, hp: tune.health, safe: 2, action: { kind: 'free' } })
}

function remember(h: Hero, input: Input) {
  if (input.dash) h.buffer = { want: 'dash', t: BUFFER }
  else if (input.attack && h.buffer?.want !== 'dash') h.buffer = { want: 'attack', t: BUFFER }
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
    emit(run, { type: 'dash', hero, x: h.x, z: h.z })
  } else if (h.buffer?.want === 'attack' && (act.kind === 'free' || act.kind === 'shoot' || (act.kind === 'swing' && act.t >= swings[act.n].chain))) {
    const n = (act.kind === 'swing' ? act.n + 1 : h.combo.t > 0 ? h.combo.next : 0) % swings.length
    h.action = { kind: 'swing', n, t: 0, hit: [] }
    h.buffer = null
    h.facing = Math.atan2(aim.x, aim.z)
    emit(run, { type: 'swing', hero, x: h.x, z: h.z, weapon: h.loadout.weapon, n, facing: h.facing })
  // Right click. Casting will branch off here.
  } else if (input.shoot && (act.kind === 'free' || (act.kind === 'shoot' && act.t >= 1))) raise(run, h, aim)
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
      swing(run, h, cut, aim, tune)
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
      if (action.live && before <= gun.fires && action.t > gun.fires) fire(run, h, input.aim)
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

function raise(run: Run, h: Hero, aim: Vec) {
  h.facing = Math.atan2(aim.x, aim.z)
  const live = h.ammo >= GUNS[h.loadout.gun].cost
  h.action = { kind: 'shoot', t: 0, live }
  if (!live) emit(run, { type: 'empty', hero: run.heroes.indexOf(h), x: h.x, z: h.z })
}

/** Where a shell comes down. The mark that shows it before firing asks here too. */
export function landing(h: Vec, facing: number, aim: Vec, area: Area): Vec {
  const far = Math.min(LOB[1], Math.max(LOB[0], dist(h, aim)))
  const land = { x: h.x + Math.sin(facing) * far, z: h.z + Math.cos(facing) * far }
  contain(land, 0.2, area)
  return land
}

function fire(run: Run, h: Hero, aim: Vec) {
  const hero = run.heroes.indexOf(h)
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
  run.shots.push({ id: run.nextId++, x, z, vx, vz, life: gun.life, from: id, by: hero, hit: [] })
  h.vx -= s * gun.kick
  h.vz -= c * gun.kick
  emit(run, { type: 'shot', hero, x, z, gun: id, facing: a })
}

function swing(run: Run, h: Hero, s: { n: number; t: number; hit: number[] }, aim: Vec, tune: Tune) {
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
      hurtFoe(run, f, toward(h, f) ?? { x: 0, z: 1 }, spec.damage * tip * tune.damage, tune.knockback * spec.push, tune.hitstop * spec.stop * tip, spec.blow, h.strength.weapon, hero)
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
      if (s.life <= 0) explode(run, s, GUNS[s.from], tune, s.by)
    } else if (stops(run.area, s)) {
      s.life = 0
      emit(run, { type: 'spark', x: s.x, z: s.z })
    } else if (s.from === 'foe') {
      if (run.heroes.some((h) => dist(s, h) < 0.6 && hurtHero(run, h, s, FOES.acolyte.damage, tune))) s.life = 0
    } else {
      const f = run.foes.find((o) => o.action.kind !== 'rise' && !s.hit?.includes(o.id) && dist(o, s) < specOf(o).size + 0.25)
      if (f) {
        const gun = GUNS[s.from]
        s.hit?.push(f.id)
        if ((s.hit?.length ?? 0) > gun.pierce) s.life = 0
        hurtFoe(run, f, toward({ x: 0, z: 0 }, { x: s.vx, z: s.vz })!, tune.boltDamage * gun.damage, gun.push, tune.hitstop * gun.stop, 'bolt', shotPower(run, f, tune, s.by), s.by)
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
  for (const f of [...run.foes])
    if (f.action.kind !== 'rise' && dist(f, at) < blast + specOf(f).size)
      hurtFoe(run, f, toward(at, f) ?? { x: 0, z: 1 }, tune.boltDamage * damage, push, tune.hitstop * stop, 'blast', shotPower(run, f, tune, hero), hero)
}

/** What the gear of whoever fired multiplies a shot at this enemy by. */
function shotPower(run: Run, f: Foe, tune: Tune, hero = 0) {
  const { gun, gunOnHurt } = run.heroes[hero].strength
  return gun * (f.hp < healthOf(f, tune) ? gunOnHurt : 1)
}

function collectOrbs(run: Run, tune: Tune) {
  // Whoever is hurt has the first claim.
  const hurt = (h: Hero) => !isDown(h) && h.hp < tune.health
  const claims = run.heroes.some(hurt) ? hurt : (h: Hero) => !isDown(h)
  run.orbs = run.orbs.filter((o) => {
    o.t += STEP
    const h = nearest(run.heroes, o, claims)
    if (!h || o.t < 0.4 || (o.rests && h.hp >= tune.health)) return true
    const d = dist(o, h)
    if (d < 0.6) {
      h.hp = Math.min(tune.health, h.hp + HEAL)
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
