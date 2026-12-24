import { FOES, specOf, ORB_SPEED } from './foes.ts'
import { hurtHero } from './harm.ts'
import { dist, random, turn, wrap } from './math.ts'
import { type Arena, emit, type Foe, type FoeKind, type Run, STEP } from './run.ts'
import { contain, HERO_SIZE, steer } from './space.ts'
import type { Tune } from './tune.ts'

/** How enemies think, move and arrive. */

export function moveFoes(run: Run, arena: Arena, tune: Tune) {
  const h = run.hero
  const alive = h.action.kind !== 'dead'
  for (const f of run.foes) {
    const spec = specOf(f)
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
      const gap = spec.size + specOf(o).size + 0.25
      const q = dist(f, o)
      if (o === f || q >= gap || q === 0) continue
      f.vx += ((f.x - o.x) / q) * 14 * STEP * specOf(o).size
      f.vz += ((f.z - o.z) / q) * 14 * STEP * specOf(o).size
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

export function nextWave(run: Run, arena: Arena, tune: Tune) {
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
