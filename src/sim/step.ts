import { FOES, ORB_SPEED } from './foes.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { type Arena, type Blow, type Foe, type FoeKind, type Input, type Run, type RunEvent, STEP } from './run.ts'
import type { Tune } from './tune.ts'

/**
 * The blade's three-hit chain: two wide cuts, then a leaping slam that hits all around.
 * `active` is the part of the swing that hurts, and `chain` is when the next press may cut it short.
 */
export const SWINGS = [
  { time: 0.36, active: [0.22, 0.5], chain: 0.66, arc: 1.75, damage: 1, push: 1, stop: 1, lunge: 1 },
  { time: 0.36, active: [0.2, 0.48], chain: 0.66, arc: 1.75, damage: 1.2, push: 1.1, stop: 1.1, lunge: 1 },
  { time: 0.66, active: [0.46, 0.56], chain: 0.86, arc: Math.PI, damage: 3, push: 2.1, stop: 2.4, lunge: 1.5 },
] as const
const BLOWS = ['cut', 'back', 'slam'] as const
const COMBO_WINDOW = 0.5
const BUFFER = 0.16
const HERO_SIZE = 0.4
const HURT_TIME = 0.22
const SAFE_TIME = 0.8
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

const emit = (run: Run, e: RunEvent) => run.events.push(e)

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

  const act = h.action
  const canAct = act.kind === 'free' || act.kind === 'swing'
  if (h.buffer?.want === 'dash' && canAct && h.dashWait <= 0) {
    const d = moving ? unit(want) : aim
    h.action = { kind: 'dash', t: 0, dir: d }
    h.buffer = null
    emit(run, { type: 'dash', x: h.x, z: h.z })
  } else if (h.buffer?.want === 'attack' && (act.kind === 'free' || (act.kind === 'swing' && act.t >= SWINGS[act.n].chain))) {
    const n = act.kind === 'swing' ? after(act.n) : h.combo.t > 0 ? h.combo.next : 0
    h.action = { kind: 'swing', n, t: 0, hit: [] }
    h.buffer = null
    h.facing = Math.atan2(aim.x, aim.z)
    h.vx = aim.x * tune.lunge * SWINGS[n].lunge
    h.vz = aim.z * tune.lunge * SWINGS[n].lunge
    emit(run, { type: 'swing', x: h.x, z: h.z, n })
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
    case 'swing':
      swing(run, h.action, tune)
      // The slam keeps its leap; the cuts let the player drift.
      if (h.action.n < 2 || h.action.t > SWINGS[2].active[0]) glide(h, want, tune.moveSpeed * 0.2)
      break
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

const after = (n: 0 | 1 | 2) => ((n + 1) % 3) as 0 | 1 | 2

function swing(run: Run, s: { n: 0 | 1 | 2; t: number; hit: number[] }, tune: Tune) {
  const h = run.hero
  const spec = SWINGS[s.n]
  const before = s.t
  s.t += (STEP / spec.time) * tune.swingSpeed
  const [from, to] = spec.active
  if (s.n === 2 && before < from && s.t >= from) emit(run, { type: 'slam', x: h.x + Math.sin(h.facing) * 1.3, z: h.z + Math.cos(h.facing) * 1.3 })
  if (s.t >= from && s.t <= to)
    for (const f of [...run.foes]) {
      if (s.hit.includes(f.id) || f.action.kind === 'rise') continue
      const d = dist(h, f)
      if (d > tune.reach + FOES[f.kind].size) continue
      const off = Math.abs(wrap(Math.atan2(f.x - h.x, f.z - h.z) - h.facing))
      if (off > spec.arc && d > 0.9) continue
      s.hit.push(f.id)
      h.ammo = Math.min(tune.ammo, h.ammo + tune.ammoPerHit)
      hurtFoe(run, f, toward(h, f) ?? { x: 0, z: 1 }, spec.damage * tune.damage, tune.knockback * spec.push, tune.hitstop * spec.stop, BLOWS[s.n])
    }
  if (s.t >= 1) {
    h.combo = { next: after(s.n), t: COMBO_WINDOW }
    h.action = { kind: 'free' }
  }
}

function hurtHero(run: Run, from: Vec, damage: number, tune: Tune) {
  const h = run.hero
  if (h.safe > 0 || h.action.kind === 'dead') return false
  const d = toward(from, h) ?? { x: 0, z: 1 }
  h.hp = Math.max(0, h.hp - damage * tune.enemyDamage)
  h.safe = SAFE_TIME
  h.vx = d.x * 9
  h.vz = d.z * 9
  h.buffer = null
  h.action = h.hp > 0 ? { kind: 'hurt', t: 0 } : { kind: 'dead', t: 0 }
  run.freeze = Math.max(run.freeze, h.hp > 0 ? 0.07 : 0.25)
  emit(run, h.hp > 0 ? { type: 'hurt', x: h.x, z: h.z, dx: d.x, dz: d.z } : { type: 'dead', x: h.x, z: h.z })
  return true
}

// ------------------------------------------------------------------ foes

function moveFoes(run: Run, arena: Arena, tune: Tune) {
  const h = run.hero
  const alive = h.action.kind !== 'dead'
  for (const f of run.foes) {
    const spec = FOES[f.kind]
    const d = dist(f, h)
    const face = Math.atan2(h.x - f.x, h.z - f.z)
    f.flash = Math.max(0, f.flash - STEP)
    f.wait -= STEP
    f.action.t += STEP
    const t = f.action.t
    let want = { x: 0, z: 0 }
    let grip = 6
    switch (f.action.kind) {
      case 'rise':
        if (t > 0.9) f.action = { kind: 'move', t: 0 }
        break
      case 'move': {
        const speed = spec.speed * tune.enemySpeed
        const to = steer(f, h, arena, spec.size)
        const ahead = !alive ? 0 : d > spec.hold + 0.4 ? 1 : d < spec.hold - 0.6 ? -0.8 : 0
        const side = Math.sin(run.time * 0.8 + f.phase) * 0.35
        want = { x: (to.x * ahead + to.z * side) * speed, z: (to.z * ahead - to.x * side) * speed }
        f.facing = turn(f.facing, face, STEP * 8)
        // Only a few may attack at once, so a crowd presses in without becoming unfair.
        const busy = run.foes.filter((o) => o.action.kind === 'windup' || o.action.kind === 'strike').length
        if (alive && d < spec.range && f.wait <= 0 && busy < tune.attackers) {
          f.action = { kind: 'windup', t: 0 }
          emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind })
        }
        break
      }
      case 'windup': {
        const total = spec.windup * tune.warning
        // Aim locks for the last stretch, which is the window to dodge.
        if (t < total * 0.55) f.facing = turn(f.facing, face, STEP * 7)
        if (t >= total) {
          f.action = { kind: 'strike', t: 0 }
          emit(run, { type: 'strike', x: f.x, z: f.z, foe: f.kind })
          if (f.kind === 'acolyte') cast(run, f)
        }
        break
      }
      case 'strike': {
        grip = 60
        want = { x: Math.sin(f.facing) * spec.lunge, z: Math.cos(f.facing) * spec.lunge }
        if (spec.reach && d < spec.reach + HERO_SIZE * 0.5 && Math.abs(wrap(face - f.facing)) < spec.arc) hurtHero(run, f, spec.damage, tune)
        if (t >= spec.strike) f.action = { kind: 'recover', t: 0 }
        break
      }
      case 'recover':
        if (t >= spec.recover) {
          f.action = { kind: 'move', t: 0 }
          f.wait = spec.rest * (0.6 + random(run) * 0.9)
        }
        break
      case 'stagger':
        grip = 5
        if (t >= 0.32) f.action = { kind: 'move', t: 0 }
    }
    const k = Math.min(1, STEP * grip)
    f.vx += (want.x - f.vx) * k
    f.vz += (want.z - f.vz) * k
    for (const o of run.foes) {
      const gap = spec.size + FOES[o.kind].size + 0.25
      const q = dist(f, o)
      if (o === f || q >= gap || q === 0) continue
      f.vx += ((f.x - o.x) / q) * 14 * STEP * FOES[o.kind].size
      f.vz += ((f.z - o.z) / q) * 14 * STEP * FOES[o.kind].size
    }
    f.x += f.vx * STEP
    f.z += f.vz * STEP
    contain(f, spec.size, arena)
  }
}

function cast(run: Run, f: Foe) {
  const [s, c] = [Math.sin(f.facing), Math.cos(f.facing)]
  run.shots.push({ id: run.nextId++, x: f.x + s * 0.7, z: f.z + c * 0.7, vx: s * ORB_SPEED, vz: c * ORB_SPEED, life: 2.6, from: 'foe' })
  emit(run, { type: 'cast', x: f.x, z: f.z })
}

function hurtFoe(run: Run, f: Foe, dir: Vec, damage: number, push: number, stop: number, blow: Blow) {
  const spec = FOES[f.kind]
  f.hp -= damage
  f.flash = 0.09
  f.vx = dir.x * push * spec.give
  f.vz = dir.z * push * spec.give
  run.freeze = Math.max(run.freeze, stop)
  const at = { id: f.id, x: f.x, z: f.z, dx: dir.x, dz: dir.z, foe: f.kind, blow }
  if (f.hp > 0) {
    if (spec.give > 0.3) f.action = { kind: 'stagger', t: 0 }
    emit(run, { type: 'hit', ...at })
    return
  }
  run.freeze = Math.max(run.freeze, stop * 1.5)
  run.foes = run.foes.filter((o) => o !== f)
  run.kills++
  if (f.kind === 'brute' || random(run) < 0.09) run.orbs.push({ id: run.nextId++, x: f.x, z: f.z, t: 0 })
  emit(run, { type: 'kill', ...at })
}

// ------------------------------------------------------------------ shots, orbs, waves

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
      const f = run.foes.find((o) => o.action.kind !== 'rise' && dist(o, s) < FOES[o.kind].size + 0.25)
      if (f) {
        s.life = 0
        hurtFoe(run, f, toward({ x: 0, z: 0 }, { x: s.vx, z: s.vz })!, tune.boltDamage, 3, 0, 'bolt')
      }
    }
  }
  // Swinging through an orb cuts it out of the air.
  const h = run.hero
  if (h.action.kind === 'swing' && h.action.t < SWINGS[h.action.n].active[1])
    for (const s of run.shots)
      if (s.from === 'foe' && s.life > 0 && dist(s, h) < tune.reach) {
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

function nextWave(run: Run, arena: Arena, tune: Tune) {
  if (run.foes.length) return
  run.lull -= STEP
  if (run.lull > 0) return
  run.lull = 1.6
  run.wave++
  if (run.wave > 1) run.hero.hp = Math.min(tune.health, run.hero.hp + 10)
  let budget = (4 + run.wave * 1.8) * tune.crowd
  const kinds = (Object.keys(FOES) as FoeKind[]).filter((k) => FOES[k].from <= run.wave)
  while (budget >= 1 && run.foes.length < 40) {
    // Heavier foes are capped at a share of the wave so there is always a crowd to carve through.
    const options = kinds.filter((k) => FOES[k].cost <= Math.max(1, budget * 0.6))
    const kind = options[Math.floor(random(run) * options.length)]
    budget -= FOES[kind].cost
    spawn(run, kind, arena)
  }
  emit(run, { type: 'wave', n: run.wave, x: run.hero.x, z: run.hero.z })
}

function spawn(run: Run, kind: FoeKind, arena: Arena) {
  const spec = FOES[kind]
  const p = { x: 0, z: 0 }
  for (let i = 0; i < 12; i++) {
    const a = random(run) * Math.PI * 2
    const r = arena.radius * (0.45 + random(run) * 0.5)
    p.x = Math.sin(a) * r
    p.z = Math.cos(a) * r
    contain(p, spec.size, arena)
    if (dist(p, run.hero) > 4.5) break
  }
  run.foes.push({
    ...p, id: run.nextId++, kind, vx: 0, vz: 0, facing: random(run) * 6.28, hp: spec.hp, flash: 0,
    wait: 0.4 + random(run), phase: random(run) * 6.28, action: { kind: 'rise', t: -random(run) * 0.6 },
  })
  emit(run, { type: 'rise', ...p })
}

// ------------------------------------------------------------------ movement helpers

function toward(a: Vec, b: Vec): Vec | null {
  const d = dist(a, b)
  return d < 1e-4 ? null : { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
}
const unit = (v: Vec) => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l } }
const clampUnit = (v: Vec) => (Math.hypot(v.x, v.z) > 1 ? unit(v) : v)

function glide(o: { vx: number; vz: number }, want: Vec, speed: number, grip = 1) {
  const k = Math.min(1, STEP * 13 * grip)
  o.vx += (want.x * speed - o.vx) * k
  o.vz += (want.z * speed - o.vz) * k
}

/** Direction to a target that bends around the nearest obstacle in the way. */
export function steer(from: Vec, to: Vec, arena: Arena, size: number): Vec {
  const dir = toward(from, to)
  if (!dir) return { x: 0, z: 0 }
  const far = dist(from, to)
  let best = Infinity
  let out = dir
  for (const b of arena.blockers) {
    const [x, z] = [b.x - from.x, b.z - from.z]
    const along = x * dir.x + z * dir.z
    const off = x * dir.z - z * dir.x
    const clear = b.r + size + 0.15
    if (along <= 0 || along > far || Math.abs(off) >= clear || along - clear > 2.5 || along >= best) continue
    best = along
    // Follow the tangent on whichever side is already closer.
    const d = Math.max(clear, Math.hypot(x, z))
    const a = Math.asin(Math.min(1, clear / d)) * (off > 0 ? -1 : 1)
    const base = Math.atan2(x, z) + a
    out = { x: Math.sin(base), z: Math.cos(base) }
  }
  return out
}

function contain(o: Vec, size: number, arena: Arena) {
  for (const b of arena.blockers) {
    const d = dist(o, b) || 1e-3
    if (d >= b.r + size) continue
    o.x = b.x + ((o.x - b.x) / d) * (b.r + size)
    o.z = b.z + ((o.z - b.z) / d) * (b.r + size)
  }
  const d = Math.hypot(o.x, o.z)
  const max = arena.radius - size
  if (d > max) { o.x *= max / d; o.z *= max / d }
  const over = (o.x + o.z) * Math.SQRT1_2 - arena.front
  if (over > 0) { o.x -= over * Math.SQRT1_2; o.z -= over * Math.SQRT1_2 }
}
