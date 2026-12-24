import { FOES, specOf } from './foes.ts'
import { hurtFoe, hurtHero } from './harm.ts'
import { moveFoes, nextWave } from './horde.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { type Arena, emit, type Input, type Run, STEP } from './run.ts'
import { clampUnit, contain, glide, HERO_SIZE, steer, toward, unit } from './space.ts'
import type { Tune } from './tune.ts'
import { stepIn, TIP, WEAPONS } from './weapons.ts'

const COMBO_WINDOW = 0.5
const BUFFER = 0.16
const HURT_TIME = 0.22
const BOLT_SPEED = 24
const HEAL = 14

/** Advances the run by one fixed step. */
export function step(run: Run, input: Input, arena: Arena, tune: Tune) {
  run.events = []
  if (run.freeze > 0) {
    // Presses during the freeze still count, otherwise heavy hits would swallow input.
    remember(run, input)
    run.freeze -= STEP
    return
  }
  run.time += STEP
  remember(run, input)
  moveHero(run, input, arena, tune)
  moveFoes(run, arena, tune)
  moveShots(run, arena, tune)
  collectOrbs(run, tune)
  if (run.hero.action.kind !== 'dead') nextWave(run, arena, tune)
}

function remember(run: Run, input: Input) {
  const h = run.hero
  if (input.dash) h.buffer = { want: 'dash', t: BUFFER }
  else if (input.attack && h.buffer?.want !== 'dash') h.buffer = { want: 'attack', t: BUFFER }
}

// ------------------------------------------------------------------ hero

function moveHero(run: Run, input: Input, arena: Arena, tune: Tune) {
  const h = run.hero
  h.safe = Math.max(0, h.safe - STEP)
  h.dashWait -= STEP
  h.shotWait -= STEP
  h.combo.t -= STEP
  if (h.buffer && (h.buffer.t -= STEP) <= 0) h.buffer = null

  const aim = toward(h, input.aim) ?? { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  let want = clampUnit(input.move)
  if (!want.x && !want.z && input.goto && dist(h, input.goto) > 0.15) want = steer(h, input.goto, arena, HERO_SIZE)
  const moving = Math.hypot(want.x, want.z) > 0.1

  if (input.equip && h.action.kind === 'free') h.loadout = input.equip
  const { swings, drift } = WEAPONS[h.loadout.weapon]
  const act = h.action
  const canAct = act.kind === 'free' || act.kind === 'swing'
  if (h.buffer?.want === 'dash' && canAct && h.dashWait <= 0) {
    const d = moving ? unit(want) : aim
    h.action = { kind: 'dash', t: 0, dir: d }
    h.buffer = null
    emit(run, { type: 'dash', x: h.x, z: h.z })
  } else if (h.buffer?.want === 'attack' && (act.kind === 'free' || (act.kind === 'swing' && act.t >= swings[act.n].chain))) {
    const n = (act.kind === 'swing' ? act.n + 1 : h.combo.t > 0 ? h.combo.next : 0) % swings.length
    h.action = { kind: 'swing', n, t: 0, hit: [] }
    h.buffer = null
    h.facing = Math.atan2(aim.x, aim.z)
    emit(run, { type: 'swing', x: h.x, z: h.z, weapon: h.loadout.weapon, n, facing: h.facing })
  } else if (input.shoot && act.kind === 'free' && h.shotWait <= 0) shoot(run, aim, tune)

  switch (h.action.kind) {
    case 'dash':
      h.action.t += STEP
      h.vx = h.action.dir.x * tune.dashSpeed
      h.vz = h.action.dir.z * tune.dashSpeed
      h.facing = Math.atan2(h.vx, h.vz)
      if (h.action.t >= tune.dashTime) {
        h.action = { kind: 'free' }
        h.dashWait = tune.dashCooldown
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
      glide(h, want, tune.moveSpeed * (h.shotWait > 0 ? 0.6 : 1))
      if (moving && h.shotWait <= 0) h.facing = turn(h.facing, Math.atan2(want.x, want.z), STEP * 18)
  }
  h.x += h.vx * STEP
  h.z += h.vz * STEP
  contain(h, HERO_SIZE, arena)
}

function shoot(run: Run, aim: Vec, tune: Tune) {
  const h = run.hero
  h.facing = Math.atan2(aim.x, aim.z)
  h.shotWait = tune.shotGap
  if (h.ammo < 1) {
    h.shotWait = 0.3
    emit(run, { type: 'empty', x: h.x, z: h.z })
    return
  }
  h.ammo -= 1
  const a = h.facing + (random(run) - 0.5) * 0.07
  const [x, z] = [h.x + Math.sin(a) * 0.7, h.z + Math.cos(a) * 0.7]
  run.shots.push({ id: run.nextId++, x, z, vx: Math.sin(a) * BOLT_SPEED, vz: Math.cos(a) * BOLT_SPEED, life: 0.7, from: 'hero' })
  emit(run, { type: 'shot', x, z })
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
      hurtFoe(run, f, toward(h, f) ?? { x: 0, z: 1 }, spec.damage * tip * tune.damage, tune.knockback * spec.push, tune.hitstop * spec.stop * tip, spec.blow)
    }
  if (s.t >= 1) {
    h.combo = { next: s.n + 1, t: COMBO_WINDOW }
    h.action = { kind: 'free' }
  }
}

// ------------------------------------------------------------------ shots, orbs

function moveShots(run: Run, arena: Arena, tune: Tune) {
  for (const s of run.shots) {
    s.x += s.vx * STEP
    s.z += s.vz * STEP
    s.life -= STEP
    if (arena.blockers.some((b) => dist(b, s) < b.r * 0.85)) {
      s.life = 0
      emit(run, { type: 'spark', x: s.x, z: s.z })
    } else if (s.from === 'foe') {
      if (dist(s, run.hero) < 0.6 && hurtHero(run, s, FOES.acolyte.damage, tune)) s.life = 0
    } else {
      const f = run.foes.find((o) => o.action.kind !== 'rise' && dist(o, s) < specOf(o).size + 0.25)
      if (f) {
        s.life = 0
        hurtFoe(run, f, toward({ x: 0, z: 0 }, { x: s.vx, z: s.vz })!, tune.boltDamage, 3, 0, 'bolt')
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

function collectOrbs(run: Run, tune: Tune) {
  const h = run.hero
  run.orbs = run.orbs.filter((o) => {
    o.t += STEP
    const d = dist(o, h)
    if (h.action.kind === 'dead' || o.t < 0.4) return true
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
