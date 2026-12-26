import { pay } from './dust.ts'
import { canHit, isBoss, isGreat, specOf, type Struck, struckAt } from './foes.ts'
import { daze, hold, hurtFoe } from './harm.ts'
import { dist, turn, type Vec } from './math.ts'
import type { Area } from './area.ts'
import { emit, type Foe, type Hero, type HeroAction, type Part, type Run, type SignatureStrike, STEP, type Strike } from './run.ts'
import { contain, glide, HERO_SIZE, sees, stops, toward } from './space.ts'
import type { Tune } from './tune.ts'
import { type Drag, type Follows, type Front, levelOf, type Sent, type Signature, signatureOf, type Through } from './weapons.ts'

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

/** What the one in hand would reach from here, for whoever is aiming it, without what follows it at higher levels: a lane `far` long that is `wide` to each side at its start and end, and a circle. */
export function floorOf(area: Area, h: Hero): { far: number; wide: readonly [number, number]; round: number } {
  const s = signatureOf(h.loadout.signature.id)
  const level = levelOf(h.loadout.signature)
  /** As far as the first wall. */
  const clear = (far: number) => { let d = 0; while (d < far && !stops(area, ahead(h, h.facing, d))) d += 0.2; return Math.min(d, far) }
  switch (s.kind) {
    case 'through': {
      // The run itself, step by step, because they slide off round what is in the way.
      const p = { x: h.x, z: h.z }, by = (s.far / s.runs) * STEP
      for (let gone = 0; gone < s.far - by / 2; gone += by) { Object.assign(p, ahead(p, h.facing, by)); contain(p, HERO_SIZE, area) }
      return { far: Math.max(0, seenFrom(h, h.facing, p).along) + BLADE, wide: [s.wide, s.wide], round: 0 }
    }
    case 'front': { const far = clear(s.far); return { far, wide: [s.wide[0], widthAt(s, far)], round: level.ring ?? s.round } }
    case 'drag': return { far: 0, wide: [0, 0], round: level.far ?? s.far }
  }
}

/** Begins the one in hand, and pays for it. Nothing can break it off before it lands, so what is paid for always happens. */
export function unleash(run: Run, h: Hero, aim: Vec, tune: Tune) {
  const { signature } = h.loadout
  pay(h, signatureOf(signature.id).costs)
  h.facing = Math.atan2(aim.x, aim.z)
  h.action = { kind: 'signature', signature: signature.id, level: signature.level, t: 0 }
  h.combo = { next: 0, t: 0 }
  emit(run, { type: 'signature', hero: run.heroes.indexOf(h), x: h.x, z: h.z, signature: signature.id, facing: h.facing })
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
      const { ring, then = [] } = levelOf({ id: a.signature, level: a.level })
      const from = { ...a, by: run.heroes.indexOf(h), x: h.x, z: h.z }
      send(run, from, 'out', h.facing)
      if (then.includes('behind')) send(run, from, 'behind', h.facing + Math.PI)
      if (then.includes('after')) send(run, from, 'after', h.facing)
      tell(run, from.by, a, spec.teeth ? 'land' : 'fly', h, h.facing, spec.wide[0])
      if (ring) tell(run, from.by, a, 'ring', h, h.facing, ring)
    }
  }
  if (a.t >= spec.time) h.action = { kind: 'free' }
}

function through(run: Run, h: Hero, a: Doing, spec: Through, comes: (t: number) => boolean) {
  if (comes(spec.at)) leave(run, { ...a, by: run.heroes.indexOf(h), x: h.x, z: h.z }, h.facing, { kind: 'cuts' })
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
  const by = run.heroes.indexOf(h)
  const from = { ...a, by, x: h.x, z: h.z, facing: h.facing }
  if (comes(spec.pulls)) pull(run, from, spec, tune)
  if (comes(spec.at)) {
    if (rip(run, from, spec, tune, 1)) hold(h, tune.hitstop * 1.6)
    if (levelOf({ id: a.signature, level: a.level }).again) leave(run, from, h.facing, { kind: 'tide' })
  }
}
/** Who does what, from where. */
type From = Vec & Pick<SignatureStrike, 'signature' | 'level'> & { by: number }
/** What it is worth when it comes in by itself, and how many seconds after the rip it pulls and rips. */
const [TIDE, TIDE_PULLS, TIDE_RIPS] = [0.25, 0.2, 0.54]

/** Drags everyone near into a heap. */
function pull(run: Run, o: From & { facing: number }, spec: Drag, tune: Tune, n = 0) {
  const { far = spec.far } = levelOf({ id: o.signature, level: o.level })
  const heap = ahead(o, o.facing, spec.heap)
  tell(run, o.by, o, 'pull', o, o.facing, far, n)
  parry(run, (p) => dist(p, o) < far)
  for (const { f } of around(run, o, far)) {
    // A tide by itself is too weak for anyone great.
    if (n && isGreat(f)) continue
    // Straight to the heap. Whoever is heavy only comes part of the way, and nobody flies past it.
    const push = (dist(f, heap) * DRAG) / Math.max(1, specOf(f).give)
    land(run, run.heroes[o.by], f, toward(f, heap) ?? { x: 0, z: 1 }, { damage: spec.tug, push, stop: 0 }, tune, !n)
  }
}
/** Goes through the heap, and says how many there were. */
function rip(run: Run, o: From & { facing: number }, spec: Drag, tune: Tune, worth: number, n = 0) {
  const { stuns } = levelOf({ id: o.signature, level: o.level })
  tell(run, o.by, o, 'rip', o, o.facing, spec.wide, n)
  parry(run, (p) => dist(p, o) < spec.wide)
  const there = around(run, o, spec.wide)
  for (const { f, on } of there) {
    land(run, run.heroes[o.by], f, toward(o, on) ?? { x: 0, z: 1 }, blowOf(spec, tune, o, worth), tune, worth === 1, on)
    if (stuns && !isGreat(f)) daze(run, f, stuns)
  }
  return there.length
}
/** The tide comes in and goes out again, with nobody at the middle of it. */
function tide(run: Run, s: Extract<Strike, { kind: 'tide' }>, spec: Drag, tune: Tune) {
  const comes = (t: number) => s.t - STEP < t && s.t >= t
  if (comes(TIDE_PULLS)) pull(run, s, spec, tune, 1)
  if (comes(TIDE_RIPS)) rip(run, s, spec, tune, TIDE, 1)
  return s.t < TIDE_RIPS
}

/** Everyone this near, with where on each of them that is. */
export const around = (run: Run, at: Vec, far: number) => run.foes.flatMap((f) => { const on = canHit(f) && struckAt(f, (p, size) => dist(p, at) < far + size); return on && sees(run.area, at, on) ? [{ f, on }] : [] })

// ------------------------------------------------------------------ what outlives the hand

type Kinds<S> = S extends SignatureStrike ? Omit<S, 'signature' | 'level' | 'facing' | 'hit'> : never
const leave = (run: Run, { signature, level, by, x, z }: From, facing: number, more: Kinds<SignatureStrike>) =>
  run.strikes.push({ signature, level, by, x, z, facing, t: 0, hit: [], ...more } as Strike)
/** What something that goes out along the floor is like. */
export const sentOf = ({ signature, as }: Pick<Extract<Strike, { kind: 'front' }>, 'signature' | 'as'>): Sent => {
  const spec = signatureOf(signature)
  return as === 'out' ? { ...(spec as Front), worth: 1 } : spec.then![as]!
}
/** Sends something out along the floor. */
function send(run: Run, from: From, as: 'out' | Follows, facing: number, far?: number) {
  const sent = sentOf({ signature: from.signature, as })
  leave(run, from, facing, { kind: 'front', as, gone: -(sent.waits ?? 0) * sent.speed, far: far ?? sent.far })
}

/** Moves one on by a step, and says whether there is any more to come. */
export function moveSignature(run: Run, s: Strike & SignatureStrike, tune: Tune) {
  const spec = signatureOf(s.signature)
  return s.kind === 'cuts' ? follow(run, s, spec as Through, tune) : s.kind === 'tide' ? tide(run, s, spec as Drag, tune) : advance(run, s, spec, tune)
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
    land(run, h, f, toward({ x: 0, z: 0 }, { x: x * 0.5 + z * side, z: z * 0.5 - x * side })!, blowOf(spec, tune, s), tune, true, on ?? undefined)
  }
  const { then = [] } = levelOf({ id: s.signature, level: s.level })
  if (then.includes('back')) send(run, s, 'back', s.facing + Math.PI)
  if (then.includes('across')) send(run, sideOf(run, s, there, sentOf({ ...s, as: 'across' }).far / 2), 'across', s.facing + Math.PI / 2)
  return false
}

/** Where a cut across the line begins: beside whoever hangs in it, or half way along it, and as far to the left as there is floor. */
function sideOf(run: Run, s: Extract<Strike, { kind: 'cuts' }>, there: Foe[], far: number): From {
  const middle = there.length ? there.reduce((n, f) => n + seenFrom(s, s.facing, f).along / there.length, 0) : -signatureOf(s.signature).far / 2
  const heart = ahead(s, s.facing, middle)
  let out = 0
  while (out < far && !stops(run.area, ahead(heart, s.facing - Math.PI / 2, out + 0.25))) out += 0.25
  return { ...s, ...ahead(heart, s.facing - Math.PI / 2, out) }
}

/** How far behind its edge a front still hurts. */
const DEEP = 1.2
/** How far to each side a front reaches once it has gone so far. */
export const widthAt = ({ wide, far }: Pick<Sent, 'wide' | 'far'>, gone: number) => wide[0] + (wide[1] - wide[0]) * Math.min(1, gone / far)
/** How far a front has gone when each of its teeth comes up. The first is right under the blade. */
export const toothAt = ({ far, teeth = 0 }: Pick<Sent, 'far' | 'teeth'>, n: number) => 1.5 + ((far - 1.5) * n) / (teeth - 1)

function advance(run: Run, s: Extract<Strike, { kind: 'front' }>, spec: Signature, tune: Tune) {
  const h = run.heroes[s.by]
  const sent = sentOf(s)
  const { ring, then = [] } = levelOf({ id: s.signature, level: s.level })
  const before = s.gone
  s.gone += sent.speed * STEP
  if (s.gone <= 0) return true
  const first = before <= 0
  if (first && s.as !== 'out' && s.as !== 'behind') tell(run, s.by, s, s.as, s, s.facing, sent.wide[0])
  const wide = widthAt(sent, s.gone)
  /** Whoever is this near as it sets off is struck as well, on every side. */
  const round = first ? (s.as === 'out' && ring) || sent.round : 0
  const reached = (p: Vec, size: number) => {
    const { along, across } = seenFrom(s, s.facing, p)
    return (along > s.gone - DEEP - size && along < s.gone + size && Math.abs(across) < wide + size) || (!!round && dist(p, s) < round + size)
  }
  for (const f of [...run.foes]) {
    if (s.hit.includes(f.id) || !canHit(f)) continue
    const at = struckAt(f, reached)
    if (!at || !sees(run.area, s, at)) continue
    s.hit.push(f.id)
    // Onward and a little apart, or straight off for whoever is beside them.
    const out = toward(s, f) ?? { x: 0, z: 1 }
    const on = first ? 0.4 : 1
    land(run, h, f, toward({ x: 0, z: 0 }, { x: Math.sin(s.facing) * on + out.x, z: Math.cos(s.facing) * on + out.z }) ?? out, blowOf(spec, tune, s, sent.worth), tune, s.as === 'out', at)
  }
  parry(run, (p) => reached(p, 0))
  for (let n = 0; n < (sent.teeth ?? 0); n++) {
    const at = toothAt(sent, n)
    if (before < at && s.gone >= at) tell(run, s.by, s, 'tooth', ahead(s, s.facing, at), s.facing, wide, n)
  }
  if (s.gone < s.far && !stops(run.area, ahead(s, s.facing, s.gone))) return true
  if (then.includes('back') && s.as !== 'back' && spec.kind === 'front') {
    // From just short of the wall it may have met, to whoever sent it.
    const end = { ...s, ...ahead(s, s.facing, Math.max(0, s.gone - 0.5)) }
    send(run, end, 'back', Math.atan2(h.x - end.x, h.z - end.z), Math.max(1, dist(h, end)))
  }
  return false
}

// ------------------------------------------------------------------ what they share

const blowOf = ({ damage, push, stop }: Signature, tune: Tune, { signature, level }: Pick<SignatureStrike, 'signature' | 'level'>, share = 1) =>
  ({ damage: damage * share * (levelOf({ id: signature, level }).worth ?? 1) * tune.damage, push: push * tune.knockback, stop: stop * tune.hitstop * (share < 1 ? 0.5 : 1) })

/** The one place a signature hurts anyone. Only its `main` blow stops an attack that shows red, breaks a shield and pays in ammo, because what comes of itself after it would do all three for nothing. */
function land(run: Run, h: Hero, f: Foe, dir: Vec, { damage, push, stop }: { damage: number; push: number; stop: number }, tune: Tune, main: boolean, on?: Struck) {
  if (main && damage > 1) h.ammo = Math.min(tune.ammo, h.ammo + tune.ammoPerHit)
  hurtFoe(run, f, dir, damage, push, stop, main ? 'signature' : 'echo', tune, h.strength.weapon, run.heroes.indexOf(h), on)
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
