import { pay } from './dust.ts'
import { canHit, isBoss, specOf, type Struck, struckAt } from './foes.ts'
import { hold, hurtFoe } from './harm.ts'
import { dist, turn, type Vec } from './math.ts'
import type { Area } from './area.ts'
import { emit, type Foe, type Hero, type HeroAction, type Part, type Run, type SignatureStrike, STEP, type Strike } from './run.ts'
import { contain, glide, HERO_SIZE, sees, stops, toward } from './space.ts'
import type { Tune } from './tune.ts'
import { type Drag, type Front, type Signature, signatureOf, type Through } from './weapons.ts'

/**
 * What a heavy attack does, from the press. `signature` moves the hero through one, and adds to `run.strikes` what goes on without
 * them. The numbers are in `weapons.ts`.
 */

type Doing = Extract<HeroAction, { kind: 'signature' }>
export const ahead = (from: Vec, facing: number, far: number): Vec => ({ x: from.x + Math.sin(facing) * far, z: from.z + Math.cos(facing) * far })
/** Where a point is, seen from another that faces some way: how far along, and how far to the side. */
const seenFrom = (o: Vec, facing: number, p: Vec) => {
  const [x, z, s, c] = [p.x - o.x, p.z - o.z, Math.sin(facing), Math.cos(facing)]
  return { along: x * s + z * c, across: x * c - z * s }
}

/** What the one in hand would reach from here, for whoever is aiming it: a lane `far` long that is `wide` to each side at its start and end, and a circle. */
export function floorOf(area: Area, h: Hero): { far: number; wide: readonly [number, number]; round: number } {
  const s = signatureOf(h.loadout.signature)
  /** As far as the first wall. */
  const clear = (far: number) => { let d = 0; while (d < far && !stops(area, ahead(h, h.facing, d))) d += 0.2; return Math.min(d, far) }
  switch (s.kind) {
    case 'through': {
      // The run itself, step by step, because they slide off round what is in the way.
      const p = { x: h.x, z: h.z }, by = (s.far / s.runs) * STEP
      for (let gone = 0; gone < s.far - by / 2; gone += by) { Object.assign(p, ahead(p, h.facing, by)); contain(p, HERO_SIZE, area) }
      return { far: Math.max(0, seenFrom(h, h.facing, p).along) + BLADE, wide: [s.wide, s.wide], round: 0 }
    }
    case 'front': { const far = clear(s.far); return { far, wide: [s.wide[0], widthAt(s, far)], round: s.round } }
    case 'drag': return { far: 0, wide: [0, 0], round: s.far }
  }
}

/** Begins the one in hand, and pays for it. Nothing can break it off before it lands, so what is paid for always happens. */
export function unleash(run: Run, h: Hero, aim: Vec, tune: Tune) {
  const { signature } = h.loadout
  pay(h, signatureOf(signature).costs)
  h.facing = Math.atan2(aim.x, aim.z)
  h.action = { kind: 'signature', signature, t: 0 }
  h.combo = { next: 0, t: 0 }
  emit(run, { type: 'signature', hero: run.heroes.indexOf(h), x: h.x, z: h.z, signature, facing: h.facing })
}

/** Whether a hero is on the run of a Clean Line. Only walls and a boss stand in its way, and they slide off round both. */
export const isRunning = ({ action }: Hero) => action.kind === 'signature' && onTheRun(signatureOf(action.signature), action.t)
/** Whether what they do is certain to land, because nothing can hurt them until it has. */
export function isSure({ action }: Hero) {
  if (action.kind !== 'signature') return false
  const s = signatureOf(action.signature)
  return action.t < s.at + (s.kind === 'through' ? s.runs : 0)
}
const onTheRun = (s: Signature, t: number) => s.kind === 'through' && t > s.at && t <= s.at + s.runs

/** One step of the signature in hand. */
export function signature(run: Run, h: Hero, a: Doing, aim: Vec, tune: Tune) {
  const spec = signatureOf(a.signature)
  const before = a.t
  a.t += STEP
  /** Whether this is the step on which so many seconds have gone by. */
  const comes = (t: number) => before < t && a.t >= t
  if (a.t < spec.at) h.facing = turn(h.facing, Math.atan2(aim.x, aim.z), STEP * 10)
  glide(h, { x: 0, z: 0 }, 0)
  if (spec.kind === 'through') through(run, h, a, spec, comes)
  else if (spec.kind === 'drag') drag(run, h, a, spec, comes, tune)
  else {
    // The weight of it carries them half a step on.
    if (comes(spec.at - 0.16)) Object.assign(h, { vx: Math.sin(h.facing) * tune.lunge, vz: Math.cos(h.facing) * tune.lunge })
    if (comes(spec.at)) {
      leave(run, h, a, { kind: 'front', gone: 0 })
      tell(run, run.heroes.indexOf(h), a, spec.teeth ? 'land' : 'fly', h, h.facing, spec.wide[0])
    }
  }
  if (a.t >= spec.time) h.action = { kind: 'free' }
}

function through(run: Run, h: Hero, a: Doing, spec: Through, comes: (t: number) => boolean) {
  if (comes(spec.at)) leave(run, h, a, { kind: 'cuts' })
  const speed = spec.far / spec.runs
  if (onTheRun(spec, a.t)) Object.assign(h, { vx: Math.sin(h.facing) * speed, vz: Math.cos(h.facing) * speed })
  // They stop dead, rather than slide.
  if (comes(spec.at + spec.runs)) {
    Object.assign(h, { vx: 0, vz: 0 })
    tell(run, run.heroes.indexOf(h), a, 'stop', h, h.facing, spec.wide)
  }
}

/** How fast someone has to be dragged for each metre they are to go, before friction has stopped them again. */
const DRAG = 6

function drag(run: Run, h: Hero, a: Doing, spec: Drag, comes: (t: number) => boolean, tune: Tune) {
  const { far, wide } = spec
  const heap = ahead(h, h.facing, spec.heap)
  if (comes(spec.pulls)) {
    tell(run, run.heroes.indexOf(h), a, 'pull', h, h.facing, far)
    parry(run, (p) => dist(p, h) < far)
    for (const { f } of around(run, h, far)) {
      // Straight to the heap. Whoever is heavy only comes part of the way, and nobody flies past it.
      const by = (dist(f, heap) * DRAG) / Math.max(1, specOf(f).give)
      land(run, h, f, toward(f, heap) ?? { x: 0, z: 1 }, { damage: spec.tug, push: by, stop: 0 }, tune)
    }
  }
  if (comes(spec.at)) {
    tell(run, run.heroes.indexOf(h), a, 'rip', h, h.facing, wide)
    parry(run, (p) => dist(p, h) < wide)
    const there = around(run, h, wide)
    for (const { f, on } of there) land(run, h, f, toward(h, on) ?? { x: 0, z: 1 }, blowOf(spec, tune), tune, true, on)
    if (there.length) hold(h, tune.hitstop * 1.6)
  }
}

/** Everyone this near, with where on each of them that is. */
export const around = (run: Run, at: Vec, far: number) => run.foes.flatMap((f) => { const on = canHit(f) && struckAt(f, (p, size) => dist(p, at) < far + size); return on && sees(run.area, at, on) ? [{ f, on }] : [] })

// ------------------------------------------------------------------ what outlives the hand

const leave = (run: Run, h: Hero, { signature }: Doing, more: { kind: 'cuts' } | { kind: 'front'; gone: number }) =>
  run.strikes.push({ signature, by: run.heroes.indexOf(h), x: h.x, z: h.z, facing: h.facing, t: 0, hit: [], ...more })

/** Moves one on by a step, and says whether there is any more to come. */
export function moveSignature(run: Run, s: Strike & SignatureStrike, tune: Tune) {
  const spec = signatureOf(s.signature)
  return s.kind === 'cuts' ? follow(run, s, spec as Through, tune) : advance(run, s, spec as Front, tune)
}

/** How far ahead of the hero the blade goes, so that one who runs into a boss and gets no further still cuts it. */
const BLADE = 1

/** Cuts everyone the hero runs past, who then hang there until it opens. Says whether there is any more to come. */
function follow(run: Run, s: Extract<Strike, { kind: 'cuts' }>, spec: Through, tune: Tune) {
  const h = run.heroes[s.by]
  const left = spec.runs + spec.opens - s.t
  if (isRunning(h)) {
    const way = dist(s, h)
    const passed = (p: Vec, size: number) => {
      const { along, across } = seenFrom(s, s.facing, p)
      return along > -size - 0.3 && along < way + BLADE + size && Math.abs(across) < spec.wide + size
    }
    for (const f of run.foes) if (!s.hit.includes(f.id) && canHit(f) && struckAt(f, passed) && sees(run.area, h, f)) {
      s.hit.push(f.id)
      if (!isBoss(f)) hold(f, left + STEP)
    }
    parry(run, (p) => passed(p, 0))
    Object.assign(s, { x: h.x, z: h.z })
  }
  if (left > 0) return true
  const there = run.foes.filter((f) => s.hit.includes(f.id) && canHit(f))
  if (there.length) tell(run, s.by, s, 'open', s, s.facing, spec.wide, there.length)
  // To both sides of the way they went, so that it comes apart along the line.
  for (const f of there) {
    const side = seenFrom(s, s.facing, f).across < 0 ? -1 : 1
    const [x, z] = [Math.sin(s.facing), Math.cos(s.facing)]
    // Along the whole line, because where they are cut is where it went through.
    const on = struckAt(f, (p, size) => Math.abs(seenFrom(s, s.facing, p).across) < spec.wide + size)
    land(run, h, f, toward({ x: 0, z: 0 }, { x: x * 0.5 + z * side, z: z * 0.5 - x * side })!, blowOf(spec, tune), tune, true, on ?? undefined)
  }
  return false
}

/** How far behind its edge a front still hurts. */
const DEEP = 1.2
/** How far to each side a front reaches once it has gone so far. */
export const widthAt = ({ wide, far }: Front, gone: number) => wide[0] + (wide[1] - wide[0]) * Math.min(1, gone / far)
/** How far a front has gone when each of its teeth comes up. The first is right under the blade. */
export const toothAt = ({ far, teeth = 0 }: Front, n: number) => 1.5 + ((far - 1.5) * n) / (teeth - 1)

function advance(run: Run, s: Extract<Strike, { kind: 'front' }>, spec: Front, tune: Tune) {
  const h = run.heroes[s.by]
  const before = s.gone
  s.gone += spec.speed * STEP
  const wide = widthAt(spec, s.gone)
  const reached = (p: Vec, size: number) => {
    const { along, across } = seenFrom(s, s.facing, p)
    return (along > s.gone - DEEP - size && along < s.gone + size && Math.abs(across) < wide + size) || (!before && dist(p, s) < spec.round + size)
  }
  for (const f of [...run.foes]) {
    if (s.hit.includes(f.id) || !canHit(f)) continue
    const at = struckAt(f, reached)
    if (!at || !sees(run.area, s, at)) continue
    s.hit.push(f.id)
    // Onward and a little apart, or straight off for whoever is beside them.
    const out = toward(s, f) ?? { x: 0, z: 1 }
    const on = before ? 1 : 0.4
    land(run, h, f, toward({ x: 0, z: 0 }, { x: Math.sin(s.facing) * on + out.x, z: Math.cos(s.facing) * on + out.z }) ?? out, blowOf(spec, tune), tune, true, at)
  }
  parry(run, (p) => reached(p, 0))
  for (let n = 0; n < (spec.teeth ?? 0); n++) {
    const at = toothAt(spec, n)
    if (before < at && s.gone >= at) tell(run, s.by, s, 'tooth', ahead(s, s.facing, at), s.facing, wide, n)
  }
  return s.gone < spec.far && !stops(run.area, ahead(s, s.facing, s.gone))
}

// ------------------------------------------------------------------ what they share

const blowOf = ({ damage, push, stop }: Signature, tune: Tune) => ({ damage: damage * tune.damage, push: push * tune.knockback, stop: stop * tune.hitstop })

/** The one place a signature hurts anyone. Only its main blow `pays` in ammo. */
function land(run: Run, h: Hero, f: Foe, dir: Vec, { damage, push, stop }: { damage: number; push: number; stop: number }, tune: Tune, pays = false, on?: Struck) {
  if (pays) h.ammo = Math.min(tune.ammo, h.ammo + tune.ammoPerHit)
  hurtFoe(run, f, dir, damage, push, stop, 'signature', tune, h.strength.weapon, run.heroes.indexOf(h), on)
}

const tell = (run: Run, hero: number, { signature }: { signature: SignatureStrike['signature'] }, part: Part, { x, z }: Vec, facing: number, size: number, n = 0) =>
  emit(run, { type: 'part', hero, x, z, signature, part, n, size, facing })

/** Cuts whatever enemies have thrown out of the air. */
function parry(run: Run, there: (p: Vec) => boolean) {
  run.shots = run.shots.filter((s) => {
    const cut = s.from === 'foe' && there(s)
    if (cut) emit(run, { type: 'spark', x: s.x, z: s.z })
    return !cut
  })
}
