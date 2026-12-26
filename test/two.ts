import { makeBot } from '../src/sim/bot.ts'
import { isLit } from '../src/sim/foes.ts'
import { begin, type Dive, enter, onward } from '../src/sim/dive.ts'
import { placeOf } from '../src/sim/dive.ts'
import type { DiveId } from '../src/sim/places.ts'
import { dist } from '../src/sim/math.ts'
import { type Input, join, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { defaultTune, together, type Tune } from '../src/sim/tune.ts'
import { type Me, Session } from '../src/net/session.ts'
import { readSay, type Say, type Seat, sent } from '../src/net/wire.ts'
import { outfit } from '../src/render/gear/look.ts'
import { classesOf } from '../src/render/arms/catalogue.ts'
import { NO_GEAR } from '../src/sim/strength.ts'

/** Two pages and the line between them, on a clock of their own. For tests and for `tools/lag.mjs`. */

export type Line = { /** Milliseconds there and back, how much later than that a message can be, and the share that never arrives. */ trip: number; jitter: number; loss: number; /** Nothing gets through. */ cut?: boolean }
const kit = outfit('warden')
export const equip = classesOf(kit.arms)

export type Player = (run: Run) => Input
export class Page {
  net: Session
  events: RunEvent[] = []
  here = true
  next = 0
  readonly seat: Seat
  play: Player
  tune: Tune
  /** Milliseconds between two frames. */
  readonly frame: number
  /** `clock` is how long its work takes, as `Session` has it. */
  constructor(seat: Seat, play: Player, tune: Tune, frame = 1000 / 60, clock = () => 0) {
    this.seat = seat
    this.play = play
    this.tune = tune
    this.frame = frame
    this.net = new Session(seat, 'x', clock)
  }
  get me(): Me { return { here: this.here && !!this.net.run, kit, equip, strength: NO_GEAR, sums: 0, read: this.play } }
}

/** The arithmetic of another browser, off in the last few digits. Everything `fn` does is done with it. */
const real = { sin: Math.sin, cos: Math.cos, atan2: Math.atan2, hypot: Math.hypot, asin: Math.asin }
export function otherwise<T>(on: boolean, fn: () => T): T {
  if (!on) return fn()
  const off = (v: number) => v * (1 + 3e-16)
  Object.assign(Math, { sin: (x: number) => off(real.sin(x)), cos: (x: number) => off(real.cos(x)), atan2: (y: number, x: number) => off(real.atan2(y, x)), hypot: (...v: number[]) => off(real.hypot(...v)), asin: (x: number) => off(real.asin(x)) })
  try { return fn() } finally { Object.assign(Math, real) }
}

export class World {
  now = 0
  private post: { at: number; to: Page | null; say: Say; seat: Seat }[] = []
  private rng: () => number
  bytes = [0, 0]
  /** Called after each frame of a page, with what it had to show. */
  after: (p: Page, events: RunEvent[]) => void = () => {}
  pages: (Page | null)[]
  line: Line
  private foreign: boolean
  constructor(pages: (Page | null)[], line: Line, seed = 1, foreign = false) {
    this.pages = pages
    this.line = { ...line }
    this.foreign = foreign
    let s = seed
    this.rng = () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; s ^= s >>> 12; return (s >>> 0) / 2 ** 32 }
  }
  /** What a page does between frames: goes to where the other is, as `main.ts` does. */
  private visit(p: Page) {
    const world = p.net.calls(this.now)
    if (world) p.net.join(world, placeOf(world.dive))
    else if (p.net.run?.left && p.net.leads(this.now)) {
      const next = onward(p.net.dive!, p.net.run, p.seat)
      if (next) lead(p, next, p.net.run)
    }
  }
  run(seconds: number, until: () => boolean = () => false) {
    const end = this.now + seconds * 1000
    while (this.now < end && !until()) {
      this.now += 1000 / 120
      for (const m of this.post) if (m.at <= this.now && !this.line.cut) this.pages[m.seat]?.net.hear(readSay(m.say), this.now)
      this.post = this.post.filter((m) => m.at > this.now)
      for (const p of this.pages) if (p && this.now >= p.next) {
        p.next = this.now + p.frame - 1
        otherwise(this.foreign && p.seat === 1, () => {
          this.visit(p)
          const events = p.net.advance(Math.round(p.frame / (1000 / 120)), this.now, p.me, p.tune)
          p.events.push(...events)
          this.after(p, events)
        })
        const say = p.net.tell(this.now, p.me, this.now)
        if (say) this.send(p, say)
      }
    }
  }
  send(p: Page, say: Say) {
    if (this.line.cut || this.rng() < this.line.loss) return
    this.post.push({ at: this.now + this.line.trip / 2 + this.rng() * this.line.jitter, to: null, say: sent(say), seat: p.seat ? 0 : 1 })
  }
}

export function lead(p: Page, dive: Dive, from?: Run) {
  const run = join(enter(dive, p.tune, equip, p.net.taken.map((id) => ({ id }))), p.tune, equip)
  if (from) run.lives = from.lives
  p.net.open(run, dive, p.tune, from ? p.net.taken : [])
}
export const TUNE = together(defaultTune())
/** Two pages, the first of them leading a dive. */
export function two(line: Line, { seed = 5, tune = TUNE, foreign = false, skill = 0.8, id = 'delve' as DiveId, dare = false, clock = () => 0 } = {}) {
  const [a, b] = [new Page(0, makeBot(seed, skill, { dare }), tune), new Page(1, () => { throw new Error('no player') }, defaultTune(), undefined, clock)]
  b.play = playerOf(1, seed, skill)
  lead(a, begin(id, seed, tune))
  return { a, b, world: new World([a, b], line, seed, foreign) }
}
import { makePartner } from '../src/sim/partner.ts'
export const playerOf = (seat: Seat, seed: number, skill = 0.8): Player => makePartner(seed + 9, () => skill, seat, seat ? 0 : 1)

export const still: Input = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 9 }, attack: false, shoot: false, dash: false }
/**
 * Everyone stops, and the last of what is on its way arrives. Then it says what each page made of one and the same moment. The friend is ahead, so
 * that moment comes later for the leader. What the two show at one instant is no measure: an enemy can shove a hero half a metre in between.
 */
export function settle({ a, b, world }: ReturnType<typeof two>) {
  a.play = b.play = () => still
  world.run(2)
  // What bursts goes off at a moment each page guesses for itself until the truth comes, so not while any is lit.
  for (let i = 0; i < 16 && [a, b].some((p) => p.net.run!.foes.some(isLit)); i++) world.run(0.5)
  const now = ({ heroes, kills, foes, time }: Run) => ({ time, places: heroes.map(({ x, z }) => ({ x, z })), said: { kills, foes: foes.slice(0, 50).map((f) => f.id) } })
  const friend = now(b.net.run!)
  world.run(1, () => a.net.run!.time > friend.time - STEP / 2)
  const leader = now(a.net.run!)
  return { leader: leader.said, friend: friend.said, apart: Math.max(...leader.places.map((p, i) => dist(p, friend.places[i]))) }
}
