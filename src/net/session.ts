import type { Area } from '../sim/area.ts'
import { still } from '../sim/bot.ts'
import { type Dive, onward } from '../sim/dive.ts'
import type { Vec } from '../sim/math.ts'
import { makePartner } from '../sim/partner.ts'
import { type Input, isOver, type Run, type RunEvent } from '../sim/run.ts'
import { step } from '../sim/step.ts'
import type { Tune } from '../sim/tune.ts'
import { Shown } from './shown.ts'
import { EVENTS, type Halt, type Kit, PRESSES, type Press, revive, type Say, type Seat, sent, truthOf, type World } from './wire.ts'

/**
 * One end of a dive for two. It knows nothing of pages or sockets: `hear` takes what arrived, `tell` gives what to send, and `now` is
 * always the caller's, in milliseconds. It is the only thing that steps a run while two play. The model is in `docs/online.md`.
 */

/** Milliseconds without a word after which the other side counts as gone. */
export const QUIET = 4000
/** Milliseconds between two truths, and between two messages when there is nothing new. */
const TRUTH = 1000 / 12
/** Milliseconds between two messages of presses: every frame, but no more often on a quicker screen. */
const PRESS = 15
const BEAT = 400
/** How many steps early the follower's presses should come, at the latest of the last few times. */
const EARLY = 3
const SAMPLES = 8
/** Further out than this it jumps to where it should be, instead of running faster or slower. */
const JUMP = 15
const HURRY = 0.05
/** How many steps past the last truth the follower goes before it stops and waits. */
export const AHEAD = 72
/** Metres. A larger correction is a jump, and drawn as one. */
const SLIDE = 3
/** Milliseconds a frame may spend bringing a truth up to date, and the steps it takes however long they are, so that it always gets there. */
const SPARE = 3
const GAIN = 2
/** The share of a correction still to be seen after each step. */
const EASE = 0.88

/** Whoever is at this page, as they are this frame. */
export type Me = { here: boolean; kit: Kit; equip: Say['equip']; strength: Say['strength']; sums: number; read(run: Run): Input }
type Slide = Map<string, Vec>
/** A truth, and the run played on from it as far as `tick`. `still` while the leader stands still, so there is nothing to guess. */
type Branch = { world: World; run: Run; tick: number; still: boolean }
/** One being brought up to date. `jump` is how far from the guess it should end, if not level with it, and `events` all that happened since the last truth. */
type Fresh = Branch & { jump: number | null; events: [number, RunEvent][] }

const held = (i: Input): Input => ({ ...i, attack: false, heavy: false, cast: undefined, dash: false, rise: false })

export class Session {
  /** What the page draws and asks about. One object for each run, whoever leads it. */
  run: Run | null = null
  dive: Dive | null = null
  tune: Tune | null = null
  /** Both pages hold this, and `halt` is how either changes it. */
  pause: Halt = { n: 0, on: false, by: 0 }
  /** Everything found on this dive. */
  taken: string[] = []
  private made = -1
  /** The step `run` has come to while this side leads. `guess` counts its own. */
  private tick = 0

  // What was last heard of the other side.
  private other: { say: Say; at: number } | null = null
  /** Whether they have another build, which cannot be played with. */
  stranger = false

  // While leading.
  private log: World['events'] = []
  private last: [Input, Input] = [still({ x: 0, z: 0 }), still({ x: 0, z: 0 })]
  private coming = new Map<number, Input>()
  private used = 0
  private early: World['early'] = null
  private bots: (((run: Run) => Input) | null)[] = [null, null]

  // While following.
  /** What is shown, and what will take its place once it has caught up. */
  private guess: Branch | null = null
  private fresh: Fresh | null = null
  private presses: Press[] = []
  private shown = new Shown()
  private slide: Slide = new Map()
  private samples: number[] = []
  /** Samples of presses up to this step are from before the last jump. */
  private jumped = Infinity
  private pace = 1
  private owed = 0

  private spoke = -Infinity

  readonly seat: Seat
  private build: string
  private clock: () => number

  /** `clock` says how long work takes, in milliseconds. Without one, everything counts as instant. */
  constructor(seat: Seat, build: string, clock = () => 0) {
    this.seat = seat
    this.build = build
    this.clock = clock
  }

  // ---------------------------------------------------------------- the other side

  private get theirs(): Seat { return this.seat ? 0 : 1 }
  /** The other side's latest message, if it is recent. */
  private heard(now: number) { return this.other && now - this.other.at < QUIET ? this.other.say : null }
  /** What they wear, for as long as anything is known of them. */
  get friend(): Kit | null { return this.other?.say.kit ?? null }
  /** How long their machine takes for a fixed calculation, in milliseconds, or 0. */
  get sums() { return this.other?.say.sums ?? 0 }
  /** Whether they are at the keys, somewhere else on their page, or not connected. */
  where(now: number): 'here' | 'busy' | 'gone' {
    const say = this.heard(now)
    return !say ? 'gone' : say.here ? 'here' : 'busy'
  }
  /** Seat 0 leads whenever it has a run, and the other leads only without it. */
  leads(now: number) { return this.seat === 0 || !this.heard(now)?.world }

  /** Pauses the game for both, or lets it go on. */
  halt(on: boolean) {
    if (on !== this.pause.on) this.pause = { n: this.pause.n + 1, on, by: this.seat }
  }

  hear(say: Say, now: number) {
    this.stranger = say.build !== this.build
    if (this.stranger) return
    if (this.other && say.n <= this.other.say.n && now - this.other.at < QUIET) return
    // If both changed it at once, seat 0 has it.
    if (say.pause.n > this.pause.n || (say.pause.n === this.pause.n && this.seat === 1)) this.pause = say.pause
    if (say.bye) {
      if (this.other) this.other.at = -Infinity
      // Whoever paused and left is not waited for.
      if (this.pause.by === this.theirs) this.halt(false)
      return
    }
    this.other = { say, at: now }
    // Finds are certain, so they don't wait for the rest to catch up, or for a leader who may be about to go.
    if (say.world?.made === this.made && !this.leads(now)) this.taken = say.world.taken
    for (const [tick, input] of say.presses) if (tick > this.used && tick <= this.tick + PRESSES) this.coming.set(tick, input)
  }

  // ---------------------------------------------------------------- which run

  /** A run on the other side that this one should be in. */
  calls(now: number): World | null {
    const world = this.heard(now)?.world
    if (!world || world.over || world.made === this.made || (this.seat === 0 && this.run)) return null
    return world
  }
  /** Goes into it. Throws if it is not a run of that area. */
  join(world: World, area: Area): Run {
    this.run = revive(world.run, area)
    Object.assign(this, { made: world.made, tick: world.tick, dive: world.dive, tune: world.tune, taken: [...world.taken] })
    this.anew()
    return this.run
  }
  /** Leads a run of its own making. `taken` is what the dive had already. */
  open(run: Run, dive: Dive, tune: Tune, taken: string[]) {
    Object.assign(this, { run, dive, tune, taken, made: Math.floor(Math.random() * 1e9) })
    this.anew()
  }
  /** Out of the run, but still connected. */
  part() {
    this.halt(false)
    this.run = this.dive = this.tune = this.guess = this.fresh = null
  }
  private anew() {
    Object.assign(this, { guess: null, fresh: null, presses: [], shown: new Shown(), slide: new Map(), samples: [], jumped: Infinity, pace: 1, owed: 0, log: [], early: null, bots: [null, null], used: this.tick })
    this.coming.clear()
  }
  /** Whether nothing more will happen in this dive, as far as is certain. */
  over(now: number) { return !!this.run && (this.leads(now) ? this.isDone(this.run) : !!this.guess?.world.over) }
  private isDone(run: Run) { return isOver(run) || (!!run.left && !onward(this.dive!, run, this.seat)) }

  // ---------------------------------------------------------------- every frame

  /** Goes on by so many steps, and gives what there is to show for it. `tune` is what this side would play by. */
  advance(steps: number, now: number, me: Me, tune: Tune): RunEvent[] {
    if (!this.run) return []
    if (!this.leads(now)) return this.follow(steps, now, me)
    // The other side fell silent, so what was guessed is now what is so.
    if (this.guess) {
      Object.assign(this.run, this.guess.run)
      this.tick = this.guess.tick
      // What was only guessed to have been found has now been found.
      for (const { id, now } of this.run.finds) if (now.kind === 'taken' && !this.taken.includes(id)) this.taken = [...this.taken, id]
      this.anew()
    }
    return this.lead(steps, now, me, tune)
  }

  private lead(steps: number, now: number, me: Me, tune: Tune): RunEvent[] {
    const run = this.run!
    const theirs = this.heard(now)
    const manned = [me.here, !!theirs?.here]
    if (this.seat) manned.reverse()
    this.tune = tune
    const events: RunEvent[] = []
    // With nobody at either seat it stands still.
    if (this.pause.on || !manned.some(Boolean)) return events
    // Until a friend has been there, whoever stands in for them has what the hero came with, and is as strong as this side.
    const say = this.other?.say
    const gear: Partial<Input>[] = [{ equip: me.equip, strength: me.strength }, say ? { equip: say.equip, strength: say.strength } : { strength: me.strength }]
    if (this.seat) gear.reverse()
    for (let i = 0; i < steps && !run.left; i++) {
      this.tick++
      this.last = ([0, 1] as const).map((seat) => {
        if (manned[seat]) this.bots[seat] = null
        else this.bots[seat] ??= makePartner(this.made + this.tick + seat, () => tune.partnerSkill, seat, seat ? 0 : 1, tune)
        const input = this.bots[seat]?.(run) ?? (seat === this.seat ? me.read(run) : this.next())
        // Bots aim with a whole enemy.
        return { ...input, aim: { x: input.aim.x, z: input.aim.z }, ...gear[seat] }
      }) as [Input, Input]
      step(run, this.last, tune)
      for (const e of run.events) {
        this.log.push([this.tick, e])
        if (e.type === 'find' && !this.taken.includes(e.id)) this.taken.push(e.id)
      }
      events.push(...run.events)
    }
    this.log = this.log.filter(([tick]) => tick > this.tick - EVENTS)
    const newest = theirs?.presses.at(-1)?.[0]
    if (theirs?.here && newest !== undefined) {
      const by = newest - this.tick
      if (!this.early || by < this.early.by) this.early = { tick: newest, by }
    }
    return events
  }
  /** What the friend does in this step. Presses that came late count now, all at once, so none is lost. */
  private next(): Input {
    const due = [...this.coming.keys()].filter((t) => t <= this.tick).sort((a, b) => a - b)
    const all = due.map((t) => this.coming.get(t)!)
    for (const t of due) this.coming.delete(t)
    this.used = Math.max(this.used, due.at(-1) ?? 0)
    const input = all.at(-1) ?? held(this.last[this.theirs])
    return { ...input, attack: all.some((i) => i.attack), dash: all.some((i) => i.dash) }
  }

  private follow(steps: number, now: number, me: Me): RunEvent[] {
    const events: RunEvent[] = []
    // One at a time, so a slow machine takes fewer truths instead of ever falling further behind.
    if (!this.fresh) this.receive(this.heard(now)!.world!)
    if (this.fresh && this.catchUp(this.fresh, steps + GAIN, me)) events.push(...this.replace(this.fresh))
    const { guess } = this
    if (!guess) return events
    this.owed += steps * this.pace
    const whole = Math.floor(this.owed)
    this.owed -= whole
    for (let i = 0; i < whole && !this.pause.on && !guess.still && guess.tick < guess.world.tick + AHEAD; i++) {
      if (me.here) this.presses.push([guess.tick + 1, sent(me.read(guess.run))])
      this.goOn(guess, me)
      events.push(...this.shown.first(guess.tick, guess.run.events))
    }
    if (this.presses.length > PRESSES) this.presses.splice(0, this.presses.length - PRESSES)
    this.present(guess.run, steps)
    return events
  }
  /** One step past a truth: what is known of this side, and of the other that they go on as they were. */
  private goOn(branch: Branch, { here, equip, strength }: Me) {
    const { inputs, tune, tick } = branch.world
    branch.tick++
    const at = this.presses.findLastIndex(([t]) => t <= branch.tick && t > tick)
    const mine = !here || at < 0 ? held(inputs[this.seat]) : this.presses[at][0] === branch.tick ? this.presses[at][1] : held(this.presses[at][1])
    const both = inputs.map(held) as [Input, Input]
    both[this.seat] = { ...mine, equip, strength }
    step(branch.run, both, tune)
  }
  /** Starts on a truth, if it is news. */
  private receive(world: World) {
    const last = this.guess?.world
    if (world.made !== this.made || world === last || (last && world.tick < last.tick)) return
    const since = last?.tick ?? world.tick
    const still = last?.tick === world.tick
    this.fresh = {
      world, run: revive(world.run, this.run!.area), tick: world.tick, still, jump: still ? null : this.jump(world),
      events: world.events.filter(([t]) => t > since && t <= world.tick),
    }
  }
  /** Plays again what was pressed since a truth, as far as there is time for but at least so many steps. Whether it is now up to date. */
  private catchUp(fresh: Fresh, least: number, me: Me) {
    const { world, still, jump, events } = fresh
    const goal = still ? world.tick : Math.max(world.tick, Math.min((this.guess?.tick ?? world.tick) + (jump ?? 0), world.tick + AHEAD))
    const until = this.clock() + SPARE
    for (let i = 0; fresh.tick < goal && (i < least || this.clock() < until); i++) {
      this.goOn(fresh, me)
      for (const e of fresh.run.events) events.push([fresh.tick, e])
    }
    return fresh.tick >= goal
  }
  /** Shows a truth that has caught up in place of what was guessed, and gives what of it is new. */
  private replace(fresh: Fresh): RunEvent[] {
    const { world, run, tick, still, jump, events } = fresh
    const old = this.guess
    this.slide = old ? between(placesIn(old.run, this.slide), placesIn(run)) : new Map()
    if (old && jump !== null) this.jumped = Math.max(old.tick, tick)
    this.presses = this.presses.filter(([t]) => t > world.tick && t <= tick)
    Object.assign(this, { guess: { world, run, tick, still }, fresh: null, dive: world.dive, tune: world.tune })
    return this.shown.fresh(events, old?.world.tick ?? world.tick)
  }
  /** How many steps to jump so that presses reach the leader just in time, or null when running a little faster or slower is enough. */
  private jump({ early }: World) {
    if (!this.guess) return 2 * EARLY
    if (early && early.tick > (this.jumped === Infinity ? 0 : this.jumped)) this.samples.push(early.by)
    if (!this.samples.length) return null
    if (this.samples.length > SAMPLES) this.samples.shift()
    const off = EARLY - Math.min(...this.samples)
    if (this.jumped !== Infinity && Math.abs(off) <= JUMP) {
      this.pace = 1 + Math.max(-HURRY, Math.min(HURRY, off / 60))
      return null
    }
    this.samples = []
    this.pace = 1
    return off
  }
  /** Puts the guess where the page looks, with corrections still on their way. */
  private present(guess: Run, steps: number) {
    const ease = EASE ** steps
    for (const [name, o] of this.slide) {
      o.x *= ease
      o.z *= ease
      if (Math.hypot(o.x, o.z) < 0.005) this.slide.delete(name)
    }
    const moved = <T extends Vec>(kind: string, all: T[], idOf: (o: T, i: number) => number) => all.map((o, i) => {
      const by = this.slide.get(kind + idOf(o, i))
      return by ? { ...o, x: o.x + by.x, z: o.z + by.z } : o
    })
    Object.assign(this.run!, guess, { heroes: moved('hero', guess.heroes, (_, i) => i), foes: moved('foe', guess.foes, (f) => f.id) })
  }

  // ---------------------------------------------------------------- what to say

  /** What to send now, or null if there is nothing worth it yet. */
  tell(now: number, me: Omit<Me, 'read'>, wall = Date.now()): Say | null {
    const leading = !!this.run && this.leads(now)
    const following = !!this.guess && !leading
    const every = leading ? TRUTH : following ? PRESS : BEAT
    if (now - this.spoke < every) return null
    this.spoke = now
    return this.say(me, wall, leading ? this.world(now) : null)
  }
  /** The last word, so that the other side need not wait to be sure. */
  bye(me: Omit<Me, 'read'>, wall = Date.now()): Say { return { ...this.say(me, wall, null), bye: true } }

  private say({ here, kit, equip, strength, sums }: Omit<Me, 'read'>, n: number, world: World | null): Say {
    const presses = !world && this.guess ? this.presses : []
    return { n, bye: false, build: this.build, pause: this.pause, here, kit, equip, strength, sums, heard: this.guess?.world.tick ?? -1, presses, world }
  }
  private world(now: number): World {
    const since = this.heard(now)?.heard ?? this.tick
    const { made, tick, dive, tune, taken, early } = this
    const [a, b] = this.last
    this.early = null
    return { made, tick, run: truthOf(this.run!), over: this.isDone(this.run!), dive: dive!, tune: tune!, taken, inputs: [a, b], events: this.log.filter(([t]) => t > since), early }
  }
}

/** Where everybody is drawn. */
function placesIn({ heroes, foes }: Run, slide?: Slide): Map<string, Vec> {
  const all = new Map<string, Vec>()
  const put = (name: string, { x, z }: Vec) => {
    const by = slide?.get(name)
    all.set(name, by ? { x: x + by.x, z: z + by.z } : { x, z })
  }
  heroes.forEach((h, i) => put(`hero${i}`, h))
  for (const f of foes) put(`foe${f.id}`, f)
  return all
}

/** How far everybody has to slide from one set of places to the next. */
function between(before: Map<string, Vec>, after: Map<string, Vec>): Slide {
  const slide: Slide = new Map()
  for (const [name, p] of after) {
    const was = before.get(name)
    if (!was) continue
    const off = { x: was.x - p.x, z: was.z - p.z }
    const far = Math.hypot(off.x, off.z)
    if (far > 0.01 && far < SLIDE) slide.set(name, off)
  }
  return slide
}
