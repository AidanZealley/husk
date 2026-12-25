import type { Area } from './area.ts'
import { canHit, isBoss, isLit, isWarded, nearestOf, specOf, type Struck } from './foes.ts'
import { daze, hold, hurtFoe } from './harm.ts'
import { dist, type Vec } from './math.ts'
import { emit, type Foe, type Hero, type HeroAction, type Jump, type Run, STEP, type Strike } from './run.ts'
import { ahead, around } from './signatures.ts'
import { contain, inTheWay, sees, toward } from './space.ts'
import { cinderAt, type Gyre, gyreAt, type Lash, lashAt, spellOf, type SpellId, type SpellLevel } from './spells.ts'
import type { Tune } from './tune.ts'

/**
 * Spells, from where they are aimed until the last of them is gone. `casting` is what puts one in `run.strikes`, and `moveSpell` what
 * becomes of it there. The state model is in `docs/spells.md` and the numbers are in `spells.ts`.
 */

type Lashing = Extract<Strike, { kind: 'lash' }>
type Falling = Extract<Strike, { kind: 'cinder' }>
type At<K extends Strike['kind']> = Extract<Strike, { kind: K }>

/** Where a spell goes when it is aimed at a point: no further than it reaches, nor than the first wall. */
export function spotFor(h: Vec & { facing: number }, spell: SpellId, aim: Vec, area: Area): Vec {
  const way = toward(h, aim) ?? { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  const far = inTheWay(area, h, way, Math.min(spellOf(spell).range, dist(h, aim)))
  const at = { x: h.x + way.x * far, z: h.z + way.z * far }
  contain(at, 0.2, area)
  return at
}

/** One step of a cast. It is paid for as it leaves the hand, so whatever breaks it off before then costs nothing. */
export function casting(run: Run, h: Hero, a: Extract<HeroAction, { kind: 'cast' }>) {
  const spec = spellOf(a.spell)
  const before = a.t
  a.t += STEP
  const way = toward(h, a.at)
  if (way) h.facing = Math.atan2(way.x, way.z)
  if (before < spec.at && a.t >= spec.at) {
    h.ammo -= spec.cost
    const by = run.heroes.indexOf(h)
    const { level, at } = a
    const more = {
      lash: { kind: 'lash', hand: { x: h.x, z: h.z }, path: [], now: { kind: 'out' } },
      gyre: { kind: 'gyre' },
      cinder: { kind: 'cinder', facing: h.facing },
    } as const satisfies Record<SpellId, unknown>
    run.strikes.push({ ...at, by, t: 0, level, ...structuredClone(more[a.spell]) } as Strike)
    emit(run, { type: 'spell', hero: by, x: h.x, z: h.z, spell: a.spell, level, facing: h.facing })
  }
  if (a.t >= spec.time) h.action = { kind: 'free' }
}

/** Moves one on by a step, and says whether there is any more to come. */
export function moveSpell(run: Run, s: Lashing | At<'gyre'> | Falling, tune: Tune): boolean {
  if (s.kind === 'lash') return lash(run, s, lashAt(s.level), tune)
  if (s.kind === 'gyre') return whirl(run, s, gyreAt(s.level), tune)
  return fall(run, s, tune)
}

/** Whether this is the step on which something so old is `t` seconds old. */
const comes = (s: { t: number }, t: number) => s.t - STEP < t && s.t >= t
const hurt = (run: Run, by: number, f: Foe, dir: Vec, blow: 'zap' | 'blast' | 'burn', damage: number, push: number, stop: number, tune: Tune, on: Struck) =>
  hurtFoe(run, f, dir, damage * tune.damage, push, stop * tune.hitstop, blow, tune, 1, by, on)

// ------------------------------------------------------------------ Arc Lash

/** Seconds from one jump to the next. */
export const JUMP = 0.07
/** How far from the spot that was marked it finds its first. */
export const CATCH = 2.6

/** Whom it goes to next, where on them it lands, and from whom. Null when nobody is near enough. The mark on the floor asks this over and over to show the whole way. */
export function nextJump(run: Run, { x, z, hand, path }: Vec & { hand: Vec; path: readonly Jump[] }, { jumps, leap, ends }: Lash): { foe: Foe; on: Struck; from: number } | null {
  if (path.length >= jumps) return null
  // Through those a choir protects too, because that is the way to the choir. What bursts is left alone, since it takes no harm from it.
  const left = run.foes.filter((f) => canHit(f) && !specOf(f).blast && !path.some((j) => j.id === f.id))
  const near = (at: Vec, far: number, eye: Vec) => left.reduce<{ foe: Foe; on: Struck; d: number } | null>((best, foe) => {
    const { d, on } = nearestOf(foe, at)
    return d < (best?.d ?? far) && sees(run.area, eye, on) ? { foe, on, d } : best
  }, null)
  if (path.length < ends) {
    const first = near({ x, z }, CATCH, hand)
    if (first) return { ...first, from: -1 }
  }
  let best: { foe: Foe; on: Struck; d: number; from: number } | null = null
  for (let from = Math.max(0, path.length - ends); from < path.length; from++) {
    const next = near(path[from], best?.d ?? leap, path[from])
    if (next) best = { ...next, from }
  }
  return best
}

function lash(run: Run, s: Lashing, spec: Lash, tune: Tune) {
  // The first is there at once, and then it keeps time.
  if (Math.floor((s.t - STEP) / JUMP) === Math.floor(s.t / JUMP) && s.t > STEP * 1.5) return true
  const zap = (to: Vec, from: Vec, n: number, more: { fork?: true; back?: number } = {}) => emit(run, { type: 'zap', hero: s.by, x: to.x, z: to.z, dx: to.x - from.x, dz: to.z - from.z, n, ...more })
  const strike = (f: Foe, on: Struck, from: Vec) => hurt(run, s.by, f, toward(from, on) ?? { x: 0, z: 1 }, 'zap', spec.damage, 2.5, 0.6, tune, on)
  let went = false
  for (let i = 0; i < spec.ends; i++) {
    const fork = i ? { fork: true } as const : {}
    if (s.now.kind === 'out') {
      const next = nextJump(run, s, spec)
      if (!next) break
      const from = s.path[next.from] ?? s.hand
      const { foe, on: { x, z } } = next
      s.path.push({ id: foe.id, x, z, from: next.from })
      zap({ x, z }, from, s.path.length - 1, fork)
      strike(foe, next.on, from)
    } else {
      // Back to whoever this one came from, if there is anything left of them.
      const last = s.path[s.now.left]
      const to = last && s.path[last.from]
      if (!to) break
      s.now.left--
      const f = run.foes.find(({ id }) => id === to.id)
      // On a boss, whatever part of it is where it was struck before.
      const on = f && nearestOf(f, to).on
      if (on) Object.assign(to, { x: on.x, z: on.z })
      zap(to, last, s.path.length + s.now.left, { ...fork, back: last.from })
      if (f && on) strike(f, on, last)
    }
    went = true
  }
  if (went) return true
  if (!s.path.length) zap(s, s.hand, 0)
  if (s.now.kind === 'out' && spec.back && s.path.length > 1) {
    s.now = { kind: 'back', left: s.path.length - 1 }
    return true
  }
  // Back where it began, that is the one it was aimed at.
  if (spec.stuns) for (const f of s.path.flatMap(({ id }) => run.foes.filter((o) => o.id === id)).slice(0, spec.ends)) {
    daze(run, f, spec.stuns)
    if (f.action.kind === 'daze') emit(run, { type: 'stun', hero: s.by, x: f.x, z: f.z })
  }
  return false
}

// ------------------------------------------------------------------ Gyre

/** How fast it drags someone at its edge and how fast it carries them round, in metres a second. */
const [DRAGS, TURNS] = [6.5, 2.6]
/** Within this of the middle is the heart of it. */
const HEART = 1.1
/** How quickly a body takes up the speed it is dragged at, which is as quickly as it loses its own. */
const GRIP = 13

function whirl(run: Run, s: At<'gyre'>, spec: Gyre, tune: Tune) {
  if (s.t >= spec.lasts) {
    if (!spec.shuts) return false
    emit(run, { type: 'blast', hero: s.by, x: s.x, z: s.z, size: spec.shuts, spell: 'gyre', level: s.level })
    for (const { f, on } of around(run, s, spec.shuts)) hurt(run, s.by, f, toward(s, on) ?? { x: 0, z: 1 }, 'blast', spec.damage, 4, 2, tune, on)
    return false
  }
  // It takes a moment to get going.
  const grows = Math.min(1, s.t / 0.3)
  for (const { f } of around(run, s, spec.wide)) {
    // Nothing moves a boss, and whoever a choir sings to stands as if there were no wind.
    if (isBoss(f) || isWarded(run, f)) continue
    const { give } = specOf(f)
    const d = dist(f, s)
    const [x, z] = d > 0.01 ? [(s.x - f.x) / d, (s.z - f.z) / d] : [0, 0]
    // The heavy ones come too, only slower. Nobody is flung out on the far side.
    const k = GRIP * STEP * grows * (0.4 + 0.6 * Math.min(1, give))
    const [drags, turns] = [DRAGS * Math.min(1, d / 1.2), TURNS * Math.min(1, d / 0.8)]
    f.vx += (x * drags + z * turns) * k
    f.vz += (z * drags - x * turns) * k
    // A lit fuse burns on, whatever holds the body.
    if (s.t > spec.lasts - spec.holds && d < HEART && give > 0.3 && !isLit(f)) hold(f, STEP * 2.5)
  }
  if (spec.eats) run.shots = run.shots.filter((shot) => {
    const d = dist(shot, s)
    if (shot.from !== 'foe' || d > spec.wide) return true
    const way = toward(shot, s) ?? { x: 0, z: 0 }
    const speed = Math.hypot(shot.vx, shot.vz)
    shot.vx += (way.x * speed - shot.vx) * STEP * 14
    shot.vz += (way.z * speed - shot.vz) * STEP * 14
    if (d > 0.7) return true
    emit(run, { type: 'spark', x: shot.x, z: shot.z })
    return false
  })
  return true
}

// ------------------------------------------------------------------ Cinderfall

/** Seconds until the first comes down, and between one and the next. */
export const [BEAT, MARCH] = [0.8, 0.27]
/** Seconds between one hurt from a burning floor and the next, and how much each is. */
const [SINGES, SINGE] = [0.4, 0.4]

/** Where and when each comes down, counted from the cast. None goes on past a wall. */
export function fallsOf({ x, z, facing }: Vec & { facing: number }, level: SpellLevel, area: Area) {
  const { falls, wide, great, burns } = cinderAt(level)
  const way = { x: Math.sin(facing), z: Math.cos(facing) }
  const all = Array.from({ length: falls }, (_, i) => {
    const last = falls > 1 && i === falls - 1
    return { ...ahead({ x, z }, facing, i * wide * 1.2 + (last ? wide * (great - 1) * 0.6 : 0)), t: BEAT + i * MARCH, wide: last ? wide * great : wide, burns, great: last && great > 1 }
  })
  return all.filter((f, i) => !i || inTheWay(area, { x, z }, way, dist(f, { x, z })) >= dist(f, { x, z }))
}

function fall(run: Run, s: Falling, tune: Tune) {
  const { damage, great } = cinderAt(s.level)
  const falls = fallsOf(s, s.level, run.area)
  for (const f of falls) if (comes(s, f.t)) {
    emit(run, { type: 'blast', hero: s.by, x: f.x, z: f.z, size: f.wide, spell: 'cinder', level: s.level })
    for (const { f: o, on } of around(run, f, f.wide)) hurt(run, s.by, o, toward(f, on) ?? { x: 0, z: 1 }, 'blast', damage * (f.great ? great : 1), f.great ? 12 : 8, f.great ? 2.6 : 1.8, tune, on)
  }
  if (Math.floor((s.t - STEP) / SINGES) !== Math.floor(s.t / SINGES)) {
    const burning = falls.filter((f) => s.t > f.t + 0.1 && s.t < f.t + f.burns)
    // Once each, however many fires they stand in, and where it counts for most.
    const there = new Map<Foe, Struck>()
    for (const { f, on } of burning.flatMap((b) => around(run, b, b.wide * 0.85))) if (on.worth > (there.get(f)?.worth ?? 0)) there.set(f, on)
    for (const [f, on] of there) if (!isWarded(run, f)) hurt(run, s.by, f, { x: 0, z: 0 }, 'burn', SINGE, 0, 0, tune, on)
  }
  const last = falls[falls.length - 1]
  return s.t < last.t + last.burns
}
