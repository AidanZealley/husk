import { denOf, type Group, type Roster, type Wave, middle, type Plan } from './area.ts'
import { AT_FEET, breaks, nextMove, nextQuarry } from './boss.ts'
import { foeOver } from './levels.ts'
import { BOSSES, canHit, charges, ELITES, faces, FACES, FOES, healthOf, heldBy, isBoss, isGreat, isLit, middleOf, ORB_SPEED, specOf, touches } from './foes.ts'
import { burst, fade, hurtHero, light, restore, dropFoe } from './harm.ts'
import { dist, random, turn, type Vec, wrap } from './math.ts'
import { linksOf, PEN, TOUGHER, TRIO } from './trios.ts'
import { type AttackId, type Bond, type BossKind, type CommonKind, emit, type Foe, type FoeKind, type Hero, nearest, type Run, stands, STEP } from './run.ts'
import { playerIn } from './regions.ts'
import { sow } from './patches.ts'
import { loose } from './shocks.ts'
import { contain, crashes, inMire, parted, sees, steer, toward } from './space.ts'
import { type Tune, TUNING } from './tune.ts'

/** How enemies think, move and arrive. */

/** How long whoever charges into a wall, a pillar or mire is stuck there. */
const CRASH = 1.9
/** How fast one with a blow that falls ahead of it shuffles to and fro, to keep the mark on its hero. */
const SHUFFLE = 2.6

/** How near an enemy must be for a choir to take it up, and how far it can stray before the song breaks. */
const [HEAR, LOSE] = [7, 9]

/** Each choir gives itself to one great enemy while there is one near. Otherwise it keeps whoever it has while they stay close, and fills any gap with the nearest others. */
function sing(run: Run) {
  for (const c of run.foes) {
    const { tether } = specOf(c)
    if (!tether) continue
    const silent = c.action.kind === 'rise' || c.action.kind === 'daze' || asleep(run, c)
    const fits = (o: Foe) => canHit(o) && !isBoss(o) && !specOf(o).tether && !specOf(o).blast && specOf(o).pack === 1
    c.holds = silent ? [] : (c.holds ?? []).filter((id) => run.foes.some((o) => o.id === id && fits(o) && dist(o, c) < LOSE))
    if (silent || run.foes.some((o) => c.holds!.includes(o.id) && isGreat(o))) continue
    const near = run.foes.filter((o) => fits(o) && dist(o, c) < HEAR && !heldBy(run, o)).sort((a, b) => dist(a, c) - dist(b, c))
    const great = near.find(isGreat)
    if (great) { c.holds = [great.id]; continue }
    if (c.holds.length >= tether) continue
    c.holds.push(...near.slice(0, tether - c.holds.length).map((o) => o.id))
  }
}

/** Whether an enemy has yet to notice anyone. */
export const asleep = (run: Run, f: Foe) => run.groups[f.group]?.kind === 'asleep'

/** How much nearer another hero has to be, as a share of the distance, before an enemy leaves the one it is after. */
const KEENER = 0.6

/** Goes for the nearest hero, and stays with them until another is much nearer or they fall. */
function choose(run: Run, f: Foe) {
  const now = run.heroes[f.quarry]
  // A boss gives everyone a turn, and picks the next as each attack ends. In between it only leaves someone who fell.
  if (isBoss(f)) { if (!stands(now)) f.quarry = nextQuarry(run, f); return }
  const near = nearest(run.heroes, f, stands)
  if (near && near !== now && (!stands(now) || dist(f, near) < dist(f, now) * KEENER)) f.quarry = run.heroes.indexOf(near)
}

/** How long someone has to stay near a thing that can burst to light it, and how long it takes to cool from there once they back away. */
const [HEATS, COOLS] = [1.6, 1.8]
/** How much further off someone must be before it cools than they had to come for it to heat, or it would dither at the edge. */
const SLACK = 0.4

/** Heats whatever can burst while a hero stays near without striking it, and cools it once they back away. At the top it is lit, and there is no way back. */
function smoulder(run: Run, f: Foe) {
  const { at, rises } = f.heat ?? { at: 0, rises: false }
  const near = run.heroes.some((h) => stands(h) && dist(h, f) < specOf(f).range + (rises ? SLACK : 0))
  f.heat = { at: Math.min(1, Math.max(0, at + (near ? STEP / HEATS : -STEP / COOLS))), rises: near }
  if (f.heat.at >= 1) light(run, f)
  else if (near !== rises) emit(run, { type: near ? 'prime' : 'cool', id: f.id, x: f.x, z: f.z, foe: f.kind, heat: f.heat.at })
}

/** Where a choir wants to be: with the great one it protects between it and the hero. */
const SHELTER = 2.4
function shelter(run: Run, c: Foe, from: Vec): Vec | null {
  if (!c.holds?.length) return null
  const ward = run.foes.find((o) => c.holds!.includes(o.id) && isGreat(o))
  const away = ward && toward(from, ward)
  return away ? { x: ward.x + away.x * SHELTER, z: ward.z + away.z * SHELTER } : null
}

/**
 * Which way round its hero one of a pack goes, from -1 to 1: away from the others on the ring, and otherwise toward the hero's back. So a pack
 * spreads out until somebody is behind them, whichever way they turn. It is worked out afresh every step, and nobody remembers a place.
 */
function prowl(run: Run, f: Foe, h: Hero, isOne: (o: Foe) => unknown = (o) => specOf(o).stalks) {
  const at = Math.atan2(f.x - h.x, f.z - h.z)
  const back = wrap(at - h.facing)
  let way = Math.sign(back || f.phase) * (1 - Math.abs(back) / Math.PI) * 0.4
  for (const o of run.foes) if (o !== f && o.quarry === f.quarry && isOne(o) && !asleep(run, o)) {
    const off = wrap(at - Math.atan2(o.x - h.x, o.z - h.z))
    way += Math.sign(off || f.id - o.id) * Math.max(0, 1 - Math.abs(off) / 2.2)
  }
  // Going to its own left turns it the other way round the hero.
  return Math.max(-1, Math.min(1, -way * 1.6))
}

/** How many are attacking one hero. Vermin take up only part of a place, or their nibbling would hold back everything worth dodging. A lit fuse takes none. Of one `kind`, if that is what is asked. */
const attacking = (run: Run, hero: number, kind?: Foe['kind']) =>
  run.foes.reduce((n, o) => n + (o.quarry === hero && (!kind || o.kind === kind) && (o.action.kind === 'windup' || o.action.kind === 'strike') && !isLit(o) ? Math.min(1, specOf(o).cost) : 0), 0)

/** Whether another of its kind began on the same hero less than this long ago. */
const jostled = (run: Run, f: Foe, apart: number) =>
  apart > 0 && run.foes.some((o) => o.kind === f.kind && o.quarry === f.quarry && o.action.kind === 'windup' && o.action.t < apart)

/** The furthest apart two enemies can be and still push each other, if the larger is this large. */
const roomy = (size: number) => size * 2 + 0.25
/** How much nearer to each other two can come in one step, thrown at each other as hard as anything is. */
const CLOSING = 0.5

/**
 * Whoever may be near enough to push someone, in the order they are in the run. Sorted into squares once a step, because every enemy asks,
 * and in a crowd of a hundred that is the dearest question in the whole simulation.
 */
function neighbours(foes: Foe[]) {
  let largest = 0
  for (let i = 0; i < foes.length; i++) largest = Math.max(largest, specOf(foes[i]).size)
  const wide = roomy(largest) + CLOSING
  const columns = foes.map((f) => Math.floor(f.x / wide))
  const rows = foes.map((f) => Math.floor(f.z / wide))
  const known = new Map<number, Foe[]>()
  return (i: number) => {
    const [column, row] = [columns[i], rows[i]]
    const key = column * 4096 + row
    let near = known.get(key)
    if (near) return near
    near = []
    for (let o = 0; o < foes.length; o++) {
      const x = columns[o] - column
      if (x > 1 || x < -1) continue
      const z = rows[o] - row
      if (z <= 1 && z >= -1) near.push(foes[o])
    }
    known.set(key, near)
    return near
  }
}

export function moveFoes(run: Run, tune: Tune) {
  const { area } = run
  // Set off once everyone has moved, because a burst changes who is left.
  const bursting: Foe[] = []
  const gone: Foe[] = []
  const fallen: Foe[] = []
  sing(run)
  const sung = new Set(run.foes.flatMap((o) => o.holds ?? []))
  const near = neighbours(run.foes)
  for (let i = 0; i < run.foes.length; i++) {
    const f = run.foes[i]
    if (f.held > 0) { f.held -= STEP; continue }
    if (asleep(run, f)) { f.flash = Math.max(0, f.flash - STEP); continue }
    const spec = specOf(f)
    // Never in the middle of an attack, so a warning is always meant for whoever it was aimed at.
    if (f.action.kind === 'move') choose(run, f)
    const h = run.heroes[f.quarry]
    const alive = stands(h)
    const d = dist(f, h)
    const face = Math.atan2(h.x - f.x, h.z - f.z)
    f.flash = Math.max(0, f.flash - STEP)
    f.wait -= STEP
    f.action.t += STEP
    const mired = !spec.flies && inMire(area, f)
    if (spec.blast && canHit(f) && !isLit(f)) smoulder(run, f)
    const t = f.action.t
    let want = { x: 0, z: 0 }
    let grip = 6
    switch (f.action.kind) {
      case 'rise':
        if (t > 0.9) f.action = { kind: 'move', t: 0 }
        break
      case 'move': {
        if (f.kind === 'dummy') {
          const home = area.yard!.dummies[i]
          const by = Math.min(1, dist(f, home) * 2) * spec.speed
          const to = toward(f, home) ?? { x: 0, z: 0 }
          want = { x: to.x * by, z: to.z * by }
          f.facing = turn(f.facing, FACES, STEP * spec.turn)
          break
        }
        // Whatever is about to burst can hardly walk.
        const speed = spec.speed * tune.enemySpeed * (mired ? tune.mire : 1) * (sung.has(f.id) ? 1.3 : 1) * (1 - 0.7 * (f.heat?.at ?? 0))
        // With no one left to sing to, a choir has to do its own fighting.
        const pens = f.tie?.bond === 'burning' && linksOf(run).some((pair) => pair.includes(f))
        const hold = spec.tether && !f.holds?.length ? 1.6 : pens && f.wait > 0 ? PEN : spec.hold
        const behind = shelter(run, f, h)
        const to = steer(f, behind ?? h, area, spec.size)
        const seen = sees(area, f, h) && (spec.casts || !!spec.leaves || !parted(area, f, h))
        const ahead = !alive ? 0 : behind ? Math.min(1, dist(f, behind)) : !seen || d > hold + 0.4 ? 1 : d < hold - 0.6 ? -0.8 : 0
        // Its patience only runs once it is circling, and hardly at all while it is being looked at.
        if (spec.stalks) f.wait += STEP * (d > spec.range ? 1 : faces(h, f) ? 1 - spec.stalks : 0)
        const side = isBoss(f) ? 0 : spec.stalks ? (d < hold + 3 ? prowl(run, f, h) : 0) : pens ? (d < PEN + 3 ? prowl(run, f, h, (o) => o.tie?.id === f.tie!.id) : 0) : Math.sin(run.time * 0.8 + f.phase) * 0.35
        want = { x: (to.x * ahead + to.z * side) * speed, z: (to.z * ahead - to.x * side) * speed }
        f.facing = turn(f.facing, face, STEP * spec.turn)
        if (isBoss(f)) {
          const nearest = Math.min(...run.heroes.filter(stands).map((o) => dist(f, o)))
          if (nearest < AT_FEET) f.wait -= STEP
          const next = alive && (breaks(f) || (seen && f.wait <= 0)) ? nextMove(run, f, d, nearest, f.action.last) : null
          if (next) wind(run, f, next)
        // Only a few may attack a hero at once, so a crowd presses in without becoming unfair.
        // Nobody can charge out of mire either.
        } else if (!spec.blast && !(mired && charges(spec)) && alive && seen && d < spec.range && f.wait <= 0 && !jostled(run, f, spec.apart) && attacking(run, f.quarry) < tune.attackers && attacking(run, f.quarry, f.kind) < spec.most) {
          f.action = { kind: 'windup', t: 0 }
          emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind })
        }
        break
      }
      case 'windup': {
        const { attack, then, again } = f.action
        const total = spec.windup * tune.warning
        // Aim locks for the last stretch, which is the window to dodge.
        const follows = t < total * spec.locks
        if (follows) f.facing = turn(f.facing, face, STEP * spec.aims)
        if (spec.ahead > 0) {
          grip = 60
          const by = follows ? Math.max(-SHUFFLE, Math.min(SHUFFLE, (d - spec.ahead) * 6)) : 0
          want = { x: Math.sin(f.facing) * by, z: Math.cos(f.facing) * by }
        }
        if (spec.chases) grip = 30
        if (spec.chases && follows && d > spec.hold) want = { x: Math.sin(f.facing) * spec.chases, z: Math.cos(f.facing) * spec.chases }
        if (t >= total && spec.blast) bursting.push(f)
        else if (t >= total) {
          f.action = { kind: 'strike', t: 0, attack, then, again }
          emit(run, { type: 'strike', x: f.x, z: f.z, foe: f.kind, attack, facing: f.facing })
          // The only way into the second stage, and there is none back.
          if (isBoss(f) && attack === BOSSES[f.kind].breaks) f.stage = 2
          loose(run, f)
          if (spec.casts) cast(run, f)
          if (spec.leaves) {
            sow(run, f, h)
            emit(run, { type: 'cast', x: f.x, z: f.z })
          }
          if (spec.calls.length) sendWave(run, f.group, spec.calls[Math.floor(random(run) * spec.calls.length)], tune)
        }
        break
      }
      case 'strike': {
        grip = 60
        want = { x: Math.sin(f.facing) * spec.lunge, z: Math.cos(f.facing) * spec.lunge }
        // It hurts everyone in its path, whoever it was meant for.
        let landed = false
        if (spec.reach) for (const o of run.heroes) if (touches(f, o) && !parted(area, f, o)) landed = hurtHero(run, o, f, spec.damage, tune, spec) || landed
        const { attack, then, again } = f.action
        // So one that ran its whole length has hit nobody.
        if (landed && spec.returns) {
          f.action = { kind: 'recover', t: 0 }
          want = { x: 0, z: 0 }
        } else if (t >= spec.strike && spec.returns && !again && alive) {
          f.action = { kind: 'windup', t: 0, again: true }
          emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind, again: true })
        } else if (t >= spec.strike && then?.length) wind(run, f, then)
        else if (t >= spec.strike) f.action = spec.sticks ? { kind: 'stuck', t: 0, time: spec.sticks, attack } : { kind: 'recover', t: 0, attack }
        break
      }
      case 'recover':
        want = { x: Math.sin(f.facing) * spec.steps, z: Math.cos(f.facing) * spec.steps }
        if (t >= spec.recover) {
          f.action = { kind: 'move', t: 0, last: f.action.attack }
          f.wait = spec.rest * (0.6 + random(run) * 0.9)
          if (isBoss(f)) f.quarry = nextQuarry(run, f)
        }
        break
      case 'stuck':
        // One that ran into something has its patience to find again.
        if (spec.stalks) f.wait = spec.rest
        if (t >= f.action.time) f.action = isBoss(f) ? { kind: 'recover', t: 0, attack: f.action.attack } : { kind: 'move', t: 0 }
        break
      case 'dying':
        if (isBoss(f) && t >= BOSSES[f.kind].throes) gone.push(f)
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
    if (spec.give) for (const o of near(i)) {
      const x = f.x - o.x
      const z = f.z - o.z
      const { size } = specOf(o)
      const q = Math.hypot(x, z)
      if (o === f || q >= spec.size + size + 0.25 || q === 0) continue
      f.vx += (x / q) * 14 * STEP * size
      f.vz += (z / q) * 14 * STEP * size
    }
    f.x += f.vx * STEP
    f.z += f.vz * STEP
    if (foeOver(run, f, charges(spec))) fallen.push(f)
    // What lies in a wall is not pushed out of it, and only turns as far as it is let.
    if (spec.bound) {
      const home = denOf(area)?.facing ?? 0
      f.facing = home + Math.max(-spec.bound, Math.min(spec.bound, wrap(f.facing - home)))
    } else contain(f, spec.size, area)
    if (f.action.kind === 'strike' && charges(spec) && ((!spec.flies && inMire(area, f)) || crashes(area, middleOf(f, { ...spec, ahead: spec.nose }), spec.size, f.facing))) {
      const { attack } = f.action
      f.action = { kind: 'stuck', t: 0, time: CRASH, attack }
      f.vx *= -0.25
      f.vz *= -0.25
      emit(run, { type: 'crash', x: f.x, z: f.z, foe: f.kind, attack })
    }
  }
  for (const f of bursting) {
    burst(run, f, tune)
    if (specOf(f).leaves) sow(run, f, f)
  }
  for (const f of fallen) dropFoe(run, f, tune)
  for (const f of gone) fade(run, f, tune)
}

/** A boss starts on the first of these attacks, with the rest to follow. */
function wind(run: Run, f: Foe, [attack, ...then]: AttackId[]) {
  f.action = { kind: 'windup', t: 0, attack, then }
  emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind, attack })
}

function cast(run: Run, f: Foe) {
  // An elite throws a fan of three.
  for (const off of f.elite ? [-0.3, 0, 0.3] : [0]) {
    const [s, c] = [Math.sin(f.facing + off), Math.cos(f.facing + off)]
    run.shots.push({ id: run.nextId++, x: f.x + s * 0.7, z: f.z + c * 0.7, vx: s * ORB_SPEED, vz: c * ORB_SPEED, life: 2.6, from: 'foe' })
  }
  emit(run, { type: 'cast', x: f.x, z: f.z })
}

// ------------------------------------------------------------------ groups

/** How near a hero must be for a group to be placed, which is well beyond what the screen shows. */
const PLACED = 20
/** How near, and in sight, for a group to notice. */
const NOTICE = 9
/** How far a blow is heard. */
const HEARD = 5
const LOUD = ['hit', 'kill', 'block', 'break', 'blast', 'slam', 'crash']
/** Breath between the waves of one group. */
const LULL = 1.6
/** Health for beating a wave. */
const REST = 10

/** Whoever fell to a boss finds it whole again and back at its place, as if nobody had come yet. Whoever it called is gone. */
export function startBossAgain(run: Run) {
  const bosses = run.foes.filter((f) => isBoss(f) && f.action.kind !== 'dying')
  for (const { group } of bosses) run.groups[group] = { kind: 'waiting' }
  run.foes = run.foes.filter((f) => !bosses.some(({ group }) => f.group === group))
}

/** Moves every group on: places it, wakes it, and sends its next wave. The only writer of `run.groups`, with `startBossAgain`. */
export function moveGroups(run: Run, tune: Tune) {
  const { area } = run
  // Whoever is not on their feet wakes nobody.
  const heroes = run.heroes.filter(stands)
  const near = (p: { x: number; z: number }, d: number) => heroes.some((h) => dist(p, h) <= d)
  const rest = () => { for (const h of heroes) restore(run, h, REST, tune) }
  const members: Foe[][] = area.groups.map(() => [])
  for (const f of run.foes) members[f.group]?.push(f)
  area.groups.forEach((group, i) => {
    const now = run.groups[i]
    if (now.kind === 'clear' || (now.kind === 'waiting' && !near(group.at, PLACED))) return
    if (now.kind === 'waiting') {
      run.groups[i] = { kind: 'asleep' }
      // From numbers of its own, so that a camp stands the same whenever a hero comes near, and again after coming back.
      const { rng } = run
      run.rng = (run.seed + (i + 1) * 104729) | 0
      send(run, i, 1, tune)
      run.rng = rng
      return
    }
    const here = members[i]
    if (now.kind === 'asleep') {
      const struck = run.events.some((e) => 'id' in e && here.some((f) => f.id === e.id))
      const busy = group.after !== undefined && run.groups[group.after].kind !== 'clear'
      const noticed = struck || !busy && here.some((f) => heroes.some((h) => dist(f, h) < NOTICE && sees(area, f, h)) || run.events.some((e) => LOUD.includes(e.type) && dist(e, f) < HEARD))
      // Someone who stood alone may have been killed before noticing.
      if (!noticed && here.length) return
      run.groups[i] = { kind: 'awake', wave: 1 }
      emit(run, { type: 'wake', group: i, x: here[0]?.x ?? group.at.x, z: here[0]?.z ?? group.at.z })
      return
    }
    if (here.length) return
    if (now.kind === 'awake') {
      if (Array.isArray(group.waves) && now.wave >= group.waves.length) {
        run.groups[i] = { kind: 'clear' }
        // The last wave is worth as much rest as the ones before it, or camps of one wave would give none.
        rest()
        emit(run, { type: 'clear', group: i, ...group.at })
        return
      }
      run.groups[i] = { kind: 'lull', wave: now.wave, t: LULL }
    }
    const lull = run.groups[i]
    if (lull.kind !== 'lull' || (lull.t -= STEP) > 0) return
    const wave = lull.wave + 1
    run.groups[i] = { kind: 'awake', wave }
    if (wave > 1) rest()
    send(run, i, wave, tune)
    emit(run, { type: 'wave', n: wave, ...group.at })
  })
}

function send(run: Run, group: number, wave: number, tune: Tune) {
  const { waves } = run.area.groups[group]
  if (Array.isArray(waves)) sendWave(run, group, waves[wave - 1], tune)
  else sendEndless(run, group, waves.endless, wave, tune)
}

function sendWave(run: Run, group: number, { elite, trio, ...kinds }: Wave, tune: Tune) {
  if (trio) spawn(run, trio.kind, group, TRIO, tune, true, trio.bond)
  for (const kind of [elite ?? []].flat()) spawn(run, kind, group, 1, tune, true)
  for (const [kind, n] of Object.entries(kinds) as [FoeKind, number][]) {
    const { pack } = specOf({ kind })
    // A crowd can be any size, but there is only ever one of a boss.
    let left = isBoss({ kind }) ? n : Math.max(1, Math.round((n * tune.crowd) / TUNING.Enemies.crowd[0]))
    for (; left > 0; left -= pack) spawn(run, kind, group, Math.min(left, pack), tune)
  }
}

/** The first wave that may bring an elite. */
const ELITE_WAVE = 5

function sendEndless(run: Run, group: number, roster: Roster, wave: number, tune: Tune) {
  let budget = (4 + wave * 1.8) * tune.crowd
  const kinds = (Object.keys(roster) as CommonKind[]).filter((k) => roster[k]! <= wave)
  const send = (kind: CommonKind, elite?: true) => {
    budget -= specOf({ kind, elite }).cost * FOES[kind].pack
    spawn(run, kind, group, FOES[kind].pack, tune, elite)
  }
  // Whoever is new to this wave is sure to be in it.
  for (const k of kinds) if (wave > 1 && roster[k] === wave) send(k)
  // At most one elite a wave, and never for certain.
  if (random(run) < Math.min(0.75, (wave - ELITE_WAVE + 1) * 0.2)) {
    // Nothing that bursts, because it has no health to be tougher with.
    const worthy = kinds.filter((k) => FOES[k].pack === 1 && !FOES[k].blast && ELITES[k].cost <= budget * 0.6)
    if (worthy.length) {
      send(worthy[Math.floor(random(run) * worthy.length)], true)
      emit(run, { type: 'omen', ...run.area.groups[group].at })
    }
  }
  while (budget >= 1 && run.foes.length < 40) {
    // Heavier foes are capped at a share of the wave so there is always a crowd to carve through.
    const options = kinds.filter((k) => FOES[k].cost * FOES[k].pack <= Math.max(1, budget * 0.6))
    send(options[Math.floor(random(run) * options.length)])
  }
}

/** Brings in whoever plays a part here, or a pack that hunts together, or three that `bond` ties. Those of a sleeping group are already standing there, and the rest rise from the floor. */
function spawn(run: Run, part: FoeKind, group: number, pack: number, tune: Tune, elite?: true, bond?: Bond) {
  const kind = playerIn(run.area.world, part)
  const spec = specOf({ kind, elite })
  const full = healthOf({ kind, elite }, tune) * run.harder.health * (bond ? TOUGHER[bond] : 1)
  const tie = bond && { id: run.nextId, bond }
  const { area } = run
  const { at, room }: Group = area.groups[group]
  const still = run.groups[group].kind === 'asleep'
  const home = { x: 0, z: 0 }
  // Whoever strikes from afar takes the high ground, if there is any.
  const { shape } = area
  const high = shape.kind === 'plan' && shape.level && spec.casts ? shape.level.flatMap((l, cell) => (l === 1 ? [cell] : [])) : []
  for (let i = 0; i < 12; i++) {
    const a = random(run) * Math.PI * 2
    const r = room * (0.45 + random(run) * 0.5)
    home.x = at.x + Math.sin(a) * r
    home.z = at.z + Math.cos(a) * r
    if (high.length) Object.assign(home, middle(shape as Plan, high[Math.floor(random(run) * high.length)]))
    contain(home, spec.size, area)
    // Nobody rises at a hero's feet. Those who are there already were there first.
    if ((still || run.heroes.every((h) => dist(home, h) > 4.5)) && sees(area, home, at)) break
  }
  const den = isBoss({ kind }) ? denOf(area) : undefined
  for (let i = 0; i < pack; i++) {
    const p = den ? { x: den.x, z: den.z } : { ...home }
    if (i) {
      p.x += (random(run) - 0.5) * 3
      p.z += (random(run) - 0.5) * 3
      contain(p, spec.size, area)
    }
    run.foes.push({
      ...p, id: run.nextId++, group, kind, elite, tie, stage: isBoss({ kind }) ? 1 : undefined, vx: 0, vz: 0, facing: den?.facing ?? random(run) * 6.28, hp: full, full, flash: 0, held: 0, quarry: run.heroes.indexOf(nearest(run.heroes, p)!),
      wait: isBoss({ kind }) ? BOSSES[kind as BossKind].rouses : 0.4 + random(run), phase: random(run) * 6.28, action: still ? { kind: 'move', t: 0 } : { kind: 'rise', t: -random(run) * 0.6 },
    })
    if (!still) emit(run, { type: 'rise', ...p })
  }
}
