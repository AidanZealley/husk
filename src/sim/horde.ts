import { ELITES, FOES, heldBy, ORB_SPEED, specOf } from './foes.ts'
import { burst, hurtHero } from './harm.ts'
import { dist, random, turn, wrap } from './math.ts'
import { type Arena, emit, type Foe, type FoeKind, type Run, STEP } from './run.ts'
import { contain, HERO_SIZE, steer } from './space.ts'
import type { Tune } from './tune.ts'

/** How enemies think, move and arrive. */

/** How long a charge into a pillar leaves an enemy helpless. */
const CRASH = 1.9

/** How near an enemy must be for a choir to take it up, and how far it can stray before the song breaks. */
const [HEAR, LOSE] = [7, 9]

/** Each choir keeps whoever it has while they stay close, and fills any gap with the nearest others. */
function sing(run: Run) {
  for (const c of run.foes) {
    const { tether } = specOf(c)
    if (!tether) continue
    const silent = c.action.kind === 'rise' || c.action.kind === 'daze'
    const fits = (o: Foe) => o.hp > 0 && o.action.kind !== 'rise' && !specOf(o).tether && specOf(o).pack === 1
    c.holds = silent ? [] : (c.holds ?? []).filter((id) => run.foes.some((o) => o.id === id && fits(o) && dist(o, c) < LOSE))
    if (silent || c.holds.length >= tether) continue
    const near = run.foes.filter((o) => fits(o) && dist(o, c) < HEAR && !heldBy(run, o)).sort((a, b) => dist(a, c) - dist(b, c))
    c.holds.push(...near.slice(0, tether - c.holds.length).map((o) => o.id))
  }
}

export function moveFoes(run: Run, arena: Arena, tune: Tune) {
  const h = run.hero
  const alive = h.action.kind !== 'dead'
  // Set off once everyone has moved, because a burst changes who is left.
  const bursting: Foe[] = []
  sing(run)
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
        const speed = spec.speed * tune.enemySpeed * (heldBy(run, f) ? 1.3 : 1)
        // With no one left to sing to, a choir has to do its own fighting.
        const hold = spec.tether && !f.holds?.length ? 1.6 : spec.hold
        const to = steer(f, h, arena, spec.size)
        const ahead = !alive ? 0 : d > hold + 0.4 ? 1 : d < hold - 0.6 ? -0.8 : 0
        const side = Math.sin(run.time * 0.8 + f.phase) * 0.35
        want = { x: (to.x * ahead + to.z * side) * speed, z: (to.z * ahead - to.x * side) * speed }
        f.facing = turn(f.facing, face, STEP * spec.turn)
        // Only a few may attack at once, so a crowd presses in without becoming unfair.
        // Vermin take up only part of a place, or their nibbling would hold back everything worth dodging. A lit fuse takes none.
        const busy = run.foes.reduce((n, o) => n + (o.hp > 0 && (o.action.kind === 'windup' || o.action.kind === 'strike') ? Math.min(1, specOf(o).cost) : 0), 0)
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
        if (t >= total && spec.blast) bursting.push(f)
        else if (t >= total) {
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
        break
      case 'daze':
        if (t >= f.action.time) f.action = { kind: 'move', t: 0 }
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
    if (f.action.kind === 'strike' && spec.warn === 'lane' && arena.blockers.some((b) => dist(f, b) < b.r + spec.size + 0.02)) {
      f.action = { kind: 'daze', t: 0, time: CRASH }
      f.vx *= -0.25
      f.vz *= -0.25
      emit(run, { type: 'crash', x: f.x, z: f.z, foe: f.kind })
    }
  }
  for (const f of bursting) burst(run, f, tune)
}

function cast(run: Run, f: Foe) {
  // An elite throws a fan of three.
  for (const off of f.elite ? [-0.3, 0, 0.3] : [0]) {
    const [s, c] = [Math.sin(f.facing + off), Math.cos(f.facing + off)]
    run.shots.push({ id: run.nextId++, x: f.x + s * 0.7, z: f.z + c * 0.7, vx: s * ORB_SPEED, vz: c * ORB_SPEED, life: 2.6, from: 'foe' })
  }
  emit(run, { type: 'cast', x: f.x, z: f.z })
}

/** The first wave that may bring an elite. */
const ELITE_WAVE = 5

export function nextWave(run: Run, arena: Arena, tune: Tune) {
  if (run.foes.length) return
  run.lull -= STEP
  if (run.lull > 0) return
  run.lull = 1.6
  run.wave++
  if (run.wave > 1) run.hero.hp = Math.min(tune.health, run.hero.hp + 10)
  let budget = (4 + run.wave * 1.8) * tune.crowd
  const kinds = (Object.keys(arena.roster) as FoeKind[]).filter((k) => arena.roster[k]! <= run.wave)
  const send = (kind: FoeKind, elite?: true) => {
    budget -= specOf({ kind, elite }).cost * FOES[kind].pack
    spawn(run, kind, arena, elite)
  }
  // Whoever is new to this wave is sure to be in it.
  for (const k of kinds) if (run.wave > 1 && arena.roster[k] === run.wave) send(k)
  // At most one elite a wave, and never for certain.
  if (random(run) < Math.min(0.75, (run.wave - ELITE_WAVE + 1) * 0.2)) {
    const worthy = kinds.filter((k) => FOES[k].pack === 1 && ELITES[k].cost <= budget * 0.6)
    if (worthy.length) {
      send(worthy[Math.floor(random(run) * worthy.length)], true)
      emit(run, { type: 'omen', x: run.hero.x, z: run.hero.z })
    }
  }
  while (budget >= 1 && run.foes.length < 40) {
    // Heavier foes are capped at a share of the wave so there is always a crowd to carve through.
    const options = kinds.filter((k) => FOES[k].cost * FOES[k].pack <= Math.max(1, budget * 0.6))
    send(options[Math.floor(random(run) * options.length)])
  }
  emit(run, { type: 'wave', n: run.wave, x: run.hero.x, z: run.hero.z })
}

/** Brings in one enemy, or a whole pack of a kind that hunts together. */
function spawn(run: Run, kind: FoeKind, arena: Arena, elite?: true) {
  const spec = specOf({ kind, elite })
  const home = { x: 0, z: 0 }
  for (let i = 0; i < 12; i++) {
    const a = random(run) * Math.PI * 2
    const r = arena.radius * (0.45 + random(run) * 0.5)
    home.x = Math.sin(a) * r
    home.z = Math.cos(a) * r
    contain(home, spec.size, arena)
    if (dist(home, run.hero) > 4.5) break
  }
  for (let i = 0; i < spec.pack; i++) {
    const p = { ...home }
    if (i) {
      p.x += (random(run) - 0.5) * 3
      p.z += (random(run) - 0.5) * 3
      contain(p, spec.size, arena)
    }
    run.foes.push({
      ...p, id: run.nextId++, kind, elite, vx: 0, vz: 0, facing: random(run) * 6.28, hp: spec.hp, flash: 0,
      wait: 0.4 + random(run), phase: random(run) * 6.28, action: { kind: 'rise', t: -random(run) * 0.6 },
    })
    emit(run, { type: 'rise', ...p })
  }
}
