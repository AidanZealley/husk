import type { Area } from './area.ts'
import { pay } from './dust.ts'
import { canHit, isBoss, isLit, isWarded, nearestOf, partsOf, specOf, type Struck } from './foes.ts'
import { daze, hold, hurtFoe } from './harm.ts'
import { asleep } from './horde.ts'
import { dist, type Vec } from './math.ts'
import { type Aimed, emit, type Foe, type Hero, type HeroAction, type Jump, type Run, STEP, type Strike } from './run.ts'
import { ahead, around } from './signatures.ts'
import { contain, inTheWay, sees, toward } from './space.ts'
import type { SkillLevel } from './skills.ts'
import { cinderAt, type Gyre, gyreAt, type Lash, lashAt, type Spell, spellOf, type SpellId } from './spells.ts'
import type { Tune } from './tune.ts'

/**
 * Spells, from the press until the last of them is gone. `whereTo` says where one goes, `casting` puts it in `run.strikes`, and `moveSpell` is
 * what becomes of it there. The state model is in `docs/skills.md` and the numbers are in `spells.ts`.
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

/** How far ahead a spell goes when there is nobody to go for. */
const NOBODY = 5
/** How near a hero somebody running at them stops, and how much of the way there they come while something falls. */
const [STOPS_AT, COMES] = [1.6, 0.8]

/** Whom a spell would strike from a spot, and where, as many times as it would. Of a whirl it is whoever its clap catches. */
function struckFrom(run: Run, h: Hero, { id, level }: Spell, at: Vec, tune: Tune): { foe: Foe; on: Struck; damage: number }[] {
  if (id === 'lash') {
    const spec = lashAt(level, tune)
    return pathFrom(run, { ...at, hand: h }, spec).map(({ foe, on }) => ({ foe, on, damage: spec.damage }))
  }
  if (id === 'gyre') {
    const { wide, shuts, damage } = gyreAt(level, tune)
    // Whoever can be dragged is there by the time it shuts.
    return around(run, at, wide * 0.85).filter(({ f }) => !isBoss(f) || nearestOf(f, at).d < shuts).map(({ f, on }) => ({ foe: f, on, damage }))
  }
  const { great, damage } = cinderAt(level, tune)
  return fallsOf({ ...at, facing: Math.atan2(at.x - h.x, at.z - h.z) }, level, run.area).flatMap((c) => around(run, c, c.wide).map(({ f, on }) => ({ foe: f, on, damage: damage * (c.great ? great : 1) })))
}

/**
 * The spot where a spell does most harm, of those near one way, and whom it goes for. Harm counts only as far as there is health to take, so one
 * great enemy is worth more than two small ones, and a crowd more than either. Null when nobody there can be harmed.
 */
export function best(run: Run, h: Hero, spell: Spell, way: Vec, lean: number, tune: Tune): { at: Vec; foe: Foe; harm: number; struck: number } | null {
  const { range } = spellOf(spell.id)
  const power = tune.damage * h.strength.weapon
  const l = Math.hypot(way.x, way.z) || 1
  const all = run.foes.filter((f) => canHit(f) && !specOf(f).blast).flatMap((foe) => (isBoss(foe) ? partsOf(foe).filter((p) => p.worth) : [foe]).flatMap(({ x, z }) => {
    const d = dist(h, { x, z })
    const cos = d < 0.5 ? 1 : ((x - h.x) * way.x + (z - h.z) * way.z) / (d * l)
    return d < range && cos >= lean && sees(run.area, h, { x, z }) ? [{ foe, x, z, d, straight: (cos - lean) / (1 - lean) }] : []
  }))
  // Nobody who still sleeps, while anybody is awake.
  const up = all.filter(({ foe }) => !asleep(run, foe))
  let most: { at: Vec; foe: Foe; harm: number; struck: number; score: number } | null = null
  for (const { foe, x, z, d, straight } of up.length ? up : all) {
    const left = new Map<Foe, number>()
    let harm = 0
    for (const s of struckFrom(run, h, spell, { x, z }, tune)) {
      if (isWarded(run, s.foe) || specOf(s.foe).blast) continue
      const hp = left.get(s.foe) ?? s.foe.hp
      const takes = Math.min(hp, s.damage * power * s.on.worth)
      left.set(s.foe, hp - takes)
      harm += takes
    }
    // What lies straight that way comes before what is only near it, and near before far.
    const score = harm * (0.35 + 0.65 * straight) * (1 - 0.03 * d)
    if (score > (most?.score ?? 0)) most = { at: { x, z }, foe, harm, struck: left.size, score }
  }
  return most
}

/** Where someone will be by the time something has fallen on them, which is no nearer the hero than they would stop. */
function met(h: Hero, { x, z, vx, vz, action }: Foe, seconds: number): Vec {
  const far = action.kind === 'move' ? Math.min(seconds * COMES, Math.max(0, dist(h, { x, z }) - STOPS_AT) / (Math.hypot(vx, vz) || 1)) : 0
  return { x: x + vx * far, z: z + vz * far }
}

/** Where a spell goes for what was asked: to the very spot, or to whoever it is best for that way, or straight that way if there is nobody. */
export function whereTo(run: Run, h: Hero, spell: Spell, to: Aimed, tune: Tune): Vec {
  if ('at' in to) return spotFor(h, spell.id, to.at, run.area)
  const found = best(run, h, spell, to.way, to.lean, tune)
  const l = Math.hypot(to.way.x, to.way.z) || 1
  const at = !found ? { x: h.x + (to.way.x / l) * NOBODY, z: h.z + (to.way.z / l) * NOBODY }
    : spell.id === 'cinder' && !isBoss(found.foe) ? met(h, found.foe, spellOf(spell.id).at + BEAT) : found.at
  return spotFor(h, spell.id, at, run.area)
}

/** One step of a cast. It is paid for as it leaves the hand, so whatever breaks it off before then costs nothing. */
export function casting(run: Run, h: Hero, a: Extract<HeroAction, { kind: 'cast' }>, tune: Tune) {
  const spec = spellOf(a.spell)
  const before = a.t
  a.t += STEP
  const way = toward(h, a.at)
  if (way) h.facing = Math.atan2(way.x, way.z)
  if (before < spec.at && a.t >= spec.at) {
    pay(h, tune[`${a.spell}Cost`])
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
  if (s.kind === 'lash') return lash(run, s, lashAt(s.level, tune), tune)
  if (s.kind === 'gyre') return whirl(run, s, gyreAt(s.level, tune), tune)
  return fall(run, s, tune)
}

/** Whether this is the step on which something so old is `t` seconds old. */
const comes = (s: { t: number }, t: number) => s.t - STEP < t && s.t >= t
/** The one place a spell hurts anyone. It is as strong as the weapon that charged it. */
const hurt = (run: Run, by: number, f: Foe, dir: Vec, blow: 'zap' | 'blast' | 'burn', damage: number, push: number, stop: number, tune: Tune, on: Struck) =>
  hurtFoe(run, f, dir, damage * tune.damage, push, stop * tune.hitstop, blow, tune, run.heroes[by].strength.weapon, by, on)

// ------------------------------------------------------------------ Arc Lash

/** Seconds from one jump to the next. */
export const JUMP = 0.07
/** How far from the spot that was marked it finds its first. */
export const CATCH = 2.6
/** How many times it strikes the same one, with nobody else to go to. */
export const AGAIN = 2

/** The whole way it would go, if everyone stood still. */
function pathFrom(run: Run, { x, z, hand }: Vec & { hand: Vec }, spec: Lash) {
  const path: Jump[] = []
  const all: { foe: Foe; on: Struck }[] = []
  for (let next = nextJump(run, { x, z, hand, path }, spec); next; next = nextJump(run, { x, z, hand, path }, spec)) {
    path.push({ id: next.foe.id, x: next.on.x, z: next.on.z, from: next.from })
    all.push(next)
  }
  return all
}

/**
 * Whom it goes to next, where on them it lands, and from whom. Null when nobody is near enough, or it has struck as often as it can. With nobody new
 * in reach it goes back and forth between those it has met, and into somebody who is all alone it comes from the hand again.
 */
export function nextJump(run: Run, { x, z, hand, path }: Vec & { hand: Vec; path: readonly Jump[] }, { jumps, leap, ends }: Lash): { foe: Foe; on: Struck; from: number } | null {
  if (path.length >= jumps) return null
  // Through those a choir protects too, because that is the way to the choir. What bursts is struck once, which lights it.
  const all = run.foes.filter((f) => canHit(f) && !isLit(f))
  const times = (f: Foe) => path.reduce((n, j) => n + (j.id === f.id ? 1 : 0), 0)
  const near = (at: Vec, far: number, eye: Vec, of = all.filter((f) => !times(f))) => of.reduce<{ foe: Foe; on: Struck; d: number } | null>((best, foe) => {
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
  if (best || !path.length) return best
  const from = path.length - 1
  const last = path[from]
  const met = all.filter((f) => times(f) && times(f) < AGAIN && !specOf(f).blast)
  const others = met.filter((f) => f.id !== last.id)
  const least = Math.min(...others.map(times))
  const back = near(last, leap, last, others.filter((f) => times(f) === least))
  if (back) return { ...back, from }
  // The way back ends here, because this one came from nobody.
  const lone = near(last, leap, hand, met.filter((f) => f.id === last.id))
  return lone && { ...lone, from: -1 }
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
  if (spec.stuns) for (const f of run.foes.filter((o) => s.path.slice(0, spec.ends).some(({ id }) => id === o.id))) {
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
const [SINGES, SINGE] = [0.4, 1.6]

/** Where and when each comes down, counted from the cast. None goes on past a wall. */
export function fallsOf({ x, z, facing }: Vec & { facing: number }, level: SkillLevel, area: Area) {
  const { falls, wide, great, burns } = cinderAt(level)
  const way = { x: Math.sin(facing), z: Math.cos(facing) }
  const all = Array.from({ length: falls }, (_, i) => {
    const last = falls > 1 && i === falls - 1
    return { ...ahead({ x, z }, facing, i * wide * 1.2 + (last ? wide * (great - 1) * 0.6 : 0)), t: BEAT + i * MARCH, wide: last ? wide * great : wide, burns, great: last && great > 1 }
  })
  return all.filter((f, i) => !i || inTheWay(area, { x, z }, way, dist(f, { x, z })) >= dist(f, { x, z }))
}

function fall(run: Run, s: Falling, tune: Tune) {
  const { damage, great } = cinderAt(s.level, tune)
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
    for (const [f, on] of there) if (!isWarded(run, f)) hurt(run, s.by, f, { x: 0, z: 0 }, 'burn', SINGE * tune.cinderDamage, 0, 0, tune, on)
  }
  const last = falls[falls.length - 1]
  return s.t < last.t + last.burns
}
