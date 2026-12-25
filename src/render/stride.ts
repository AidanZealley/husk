import { wrap } from '../sim/math'
import type { Hero } from '../sim/run'
import { clamp01, mix, smooth, span } from './rig'
import type { Gait, Way } from './strides'

/**
 * Carries the hero's body over their feet. It owns where in a stride they are, where each foot is, and how far the body is thrown
 * by a change of speed, and nothing else writes any of them. `HeroView` tells it where the hero is and reads the answer.
 *
 * A foot is always one of two things. Planted, it is a place in the world and does not move, however the hero turns. In the air, it
 * is on its way from where it left to where it is needed next, measured from the hero, who is moving too. While the hero runs, how
 * far they have come says when a foot leaves. While they stand, a foot leaves once it is too far from where it belongs.
 */
type Foot = {
  planted: boolean
  /** Where the ball of it is: in the world while planted, and otherwise from the hero. */
  x: number; z: number; y: number
  /** Which way it points in the world, and how far the heel is up. */
  yaw: number; heel: number
  /** What was left between it and its path when it took off, and when that was. Gone by the time it lands. */
  off: { x: number; z: number; y: number; yaw: number }
  since: number
}
/** Where a foot belongs when the hero stands, or in the middle of a blow, in their own space. */
export type Place = { x: number; y: number; z: number; yaw: number; heel: number; planted?: boolean }
export type Ground = {
  /** The way the figure is turned, its size in the world, and the length of a leg there. */
  yaw: number; scale: number; leg: number
  /** Half the width between the feet at a run, in the world. */
  apart: number
  places: readonly [Place, Place]
}

/**
 * Who moves the legs. They `walk` by themselves while the hero is free, `step` out to where a blow puts them and stay planted until then,
 * and go straight where the `pose` has them in a leap or a dash.
 */
export type Legs = 'walk' | 'step' | 'pose'

/** World units a stride covers at full speed, and the floor under one foot, both in legs. Slower strides are shorter, but not by as much. */
const [FULL, STRIDE, SWEEP] = [6.4, 4.15, 1.2]
/** How much of that floor is ahead of the hero when a foot lands. */
const REACH = 0.47
/** Seconds a step takes while standing, how high it goes, and how far out of place a foot may be before it is moved, in legs. */
export const STEP = 0.17
const [STEP_UP, NEAR] = [0.1, 0.17]
/** How much quicker a step is in a blow, and how much nearer its place a foot has to be. */
export const HASTE = 2
/** How far from the hero a planted foot may get before they have to push off it, in legs. */
const TOO_FAR = 0.85
/** How far out of place a foot may be before it goes even with the other one in the air, as in a lunge, in legs. */
const LEFT_BEHIND = 0.45
/** The spring that a change of speed throws the body against, and how hard. */
const [STIFF, DAMP, THROW] = [13, 0.62, 0.85]
/** How much of a lean goes round with the hero when they turn. */
const TURNS_WITH = 0.7
const HALVES = ['hipY', 'lean', 'hipX', 'hipYaw', 'tilt', 'chestYaw', 'chestRoll'] as const
const HANDS = ['handX', 'handY', 'handZ'] as const

const curve = (a: number, b: number, c: number, d: number, k: number) => b + 0.5 * k * (c - a + k * (2 * a - 5 * b + 4 * c - d + k * (3 * (b - c) + d - a)))
/** Reads a table that goes round. Past its end it is the same again, or its mirror image. */
function round(v: readonly number[], at: number, again: 1 | -1 = 1) {
  const n = v.length
  const i = Math.floor(at)
  const get = (j: number) => { const lap = Math.floor(j / n); return v[j - lap * n] * (lap % 2 ? again : 1) }
  return curve(get(i - 1), get(i), get(i + 1), get(i + 2), at - i)
}
/** Reads a table with two ends. */
function along(v: readonly number[], k: number) {
  const at = clamp01(k) * (v.length - 1)
  const i = Math.min(v.length - 2, Math.floor(at))
  return curve(v[Math.max(0, i - 1)], v[i], v[i + 1], v[Math.min(v.length - 1, i + 2)], at - i)
}

export class Stride {
  /** How far through a stride: 0 as the left foot lands, and a half as the right one does. */
  phase = 0
  /** How much of what the tables say is on show. */
  weight = 0
  /** What the stride adds to the pose. The hand is from its shoulder, in arms, and `pump` is how far the other one is swung ahead. */
  readonly body = { hipY: 0, lean: 0, hipX: 0, hipYaw: 0, tilt: 0, chestYaw: 0, chestRoll: 0, handX: 0, handY: 0, handZ: 0, pump: 0, trail: 0 }
  /** How far the body is thrown ahead and to the left, in radians, how much of that is a change of speed, and how high the hips are. */
  readonly thrown = { ahead: 0, side: 0, bend: 0 }
  tall = 0
  /** Which way the legs run, from the way the hero faces. */
  way = 0
  /** Both feet in the hero's own space, for the legs to reach. */
  readonly places: [Place, Place] = [{ x: 0, y: 0, z: 0, yaw: 0, heel: 0 }, { x: 0, y: 0, z: 0, yaw: 0, heel: 0 }]
  /** Whether a foot met the floor in the last update. */
  landed = false
  private feet: [Foot, Foot]
  private doing: 'run' | 'stand' | 'pose' = 'stand'
  private at = { x: NaN, z: 0, facing: 0 }
  private was = { x: 0, z: 0, speed: 0 }
  private dir = { x: 0, z: 1 }
  /** 1 while the legs run backwards. */
  private back = 0
  private tilt = { x: 0, z: 0, vx: 0, vz: 0 }
  /** What a jump to another part of the stride would have changed all at once, which fades out instead. */
  private skipped = false
  private fix: Partial<Record<Part, number>> = {}

  constructor() {
    const foot = (): Foot => ({ planted: true, x: 0, y: 0, z: 0, yaw: 0, heel: 0, off: { x: 0, y: 0, z: 0, yaw: 0 }, since: 0 })
    this.feet = [foot(), foot()]
  }

  update(hero: Hero, way: Way, g: Ground, legs: Legs, dt: number) {
    this.landed = false
    const speed = Math.hypot(hero.vx, hero.vz)
    const homes = g.places.map((p) => this.out(p, g)) as [Out, Out]
    // Put down somewhere else, so there is nothing to carry over.
    if (!(Math.hypot(hero.x - this.at.x, hero.z - this.at.z) < 2)) {
      this.feet.forEach((f, i) => Object.assign(f, { planted: true, x: hero.x + homes[i].x, z: hero.z + homes[i].z, y: 0, yaw: homes[i].yaw, heel: 0 }))
      this.tilt = { x: 0, z: 0, vx: 0, vz: 0 }
      this.weight = 0
      this.doing = 'stand'
      Object.assign(this.was, { x: hero.vx, z: hero.vz, speed })
    }
    // Most of a lean turns with them. What is left leans the way they were going, which is what makes a turn look heavy.
    const turn = wrap(hero.facing - this.at.facing) * TURNS_WITH
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    const { tilt } = this
    Object.assign(tilt, { x: tilt.x * c + tilt.z * s, z: tilt.z * c - tilt.x * s, vx: tilt.vx * c + tilt.vz * s, vz: tilt.vz * c - tilt.vx * s })
    this.at = { x: hero.x, z: hero.z, facing: hero.facing }
    if (dt > 0) this.move(hero, way, g, legs, speed, homes, dt)
    this.feet.forEach((f, i) => this.into(this.places[i], f, hero, g))
  }

  private move(hero: Hero, way: Way, g: Ground, rule: Legs, speed: number, homes: [Out, Out], dt: number) {
    const { feet, was, dir } = this
    const own = rule === 'walk'
    const braking = (was.speed - speed) / dt > 8
    if (speed > 0.3) Object.assign(dir, { x: hero.vx / speed, z: hero.vz / speed })
    const fast = span(speed, 1.5, 5)
    const stride = Math.max(0.3, STRIDE * g.leg * Math.sqrt(speed / FULL))
    const sweep = Math.min(SWEEP * g.leg * mix(0.9, 1, fast), stride * 0.62)
    const floor = sweep / stride

    // Past the side, the legs run backwards instead of turning further than hips can.
    const facing = hero.facing
    const off = wrap(Math.atan2(dir.x, dir.z) - facing)
    const strafing = own && (hero.action.kind === 'shoot' || hero.action.kind === 'aim')
    const backward = strafing && Math.abs(off) > 1.9
    const settle = 1 - Math.exp(-dt * 14)
    this.back = mix(this.back, backward ? 1 : 0, settle)
    this.way = mix(this.way, speed < 0.5 || !own ? 0 : backward ? wrap(off + Math.PI) : Math.max(-1.6, Math.min(1.6, off)), settle)
    const legs = facing + this.way
    this.weight = mix(this.weight, own ? span(speed, 0.3, 1.6) : 0, 1 - Math.exp(-dt * (own ? 18 : 30)))
    this.tall = mix(way.walk.tall, way.run.tall, fast)
    this.throw(hero, mix(way.walk.into, way.run.into, fast) * span(speed, 0, 1.5) * (own ? (backward ? 0.25 : strafing ? 0.55 : 1) : 0), dt)

    const doing = rule !== 'walk' ? (rule === 'pose' ? 'pose' : 'stand') : speed > (this.doing === 'run' ? (braking ? 2 : 0.5) : 0.6) && (this.doing === 'run' || !braking) ? 'run' : 'stand'
    const changed = doing !== this.doing
    // A blow leaves the feet wherever it put them.
    if (changed && this.doing === 'pose') for (const f of feet) this.land(f, hero)
    if (changed && doing === 'run') this.set(hero, floor, sweep)
    this.doing = doing
    if (doing === 'run') {
      this.phase = (this.phase + (speed * dt) / stride) % 1
      // Turned away from the foot they are standing on, so they push off it now.
      feet.forEach((f, i) => {
        if (f.planted && (this.phase + i * 0.5) % 1 < floor && Math.hypot(f.x - hero.x, f.z - hero.z) > TOO_FAR * g.leg) this.skip(floor + i * 0.5)
      })
    }

    /** Where the swing takes a foot, from the hero. Landing and leaving, it is moving back exactly as fast as the floor. */
    const swing = (i: 0 | 1, k: number): Out => {
      const read = (key: 'ahead' | 'lift' | 'heelOff', at: number) => mix(along(way.walk[key], at), along(way.run[key], at), fast)
      const b = this.back
      const reach = mix(REACH, 1 - REACH, b)
      const s = sweep * (reach - 1 + mix(read('ahead', k), 1 - read('ahead', 1 - k), b))
      const wide = (i ? -1 : 1) * g.apart
      // A flat run of the last bit, so the foot meets the floor rather than dropping through it.
      const up = mix(read('lift', k), read('lift', 1 - k), b) * Math.min(1, (1 - k) * 6)
      return { x: dir.x * s + Math.cos(legs) * wide, z: dir.z * s - Math.sin(legs) * wide, y: up * g.leg, yaw: legs + (i ? -0.07 : 0.07), heel: mix(read('heelOff', k), read('heelOff', 1 - k), b) }
    }
    const quick = 1 - Math.exp(-dt * 45)
    feet.forEach((f, n) => {
      const i = n as 0 | 1
      const home = homes[i]
      if (doing === 'pose') {
        // What is left of where they were fades out.
        if (changed) this.leave(f, hero, home, 0)
        const k = Math.exp(-dt * 20)
        for (const c of ['x', 'y', 'z', 'yaw'] as const) f[c] = home[c] + (f.off[c] *= k)
        f.heel = home.heel
      } else if (doing === 'stand') {
        const haste = rule === 'step' ? HASTE : 1
        const astray = (j: 0 | 1) => Math.hypot(feet[j].x - hero.x - homes[j].x, feet[j].z - hero.z - homes[j].z)
        const mate = i ? 0 : 1
        const moves = astray(i) > (NEAR / haste) * g.leg || Math.abs(wrap(f.yaw - home.yaw)) > 0.6 / haste
        // One at a time, and the one further out goes first.
        if (f.planted ? moves && ((feet[mate].planted && astray(i) >= astray(mate) - 1e-4) || astray(i) > LEFT_BEHIND * g.leg) : changed) this.leave(f, hero, home, 0)
        if (!f.planted) {
          f.since += (dt / STEP) * haste
          const k = Math.min(1, f.since)
          this.follow(f, home, 1 - smooth(k), STEP_UP * g.leg * Math.sin(Math.PI * k))
          if (k >= 1) this.land(f, hero)
        }
        f.heel = mix(f.heel, f.planted ? home.heel : 0.3 * Math.sin(Math.PI * Math.min(1, f.since)), quick)
      } else {
        const u = (this.phase + i * 0.5) % 1
        const down = u < floor
        const k = down ? u / floor : (u - floor) / (1 - floor)
        if (down && !f.planted) {
          this.follow(f, swing(i, 1), 0, 0)
          f.x -= dir.x * sweep * k
          f.z -= dir.z * sweep * k
          this.land(f, hero)
        } else if (!down) {
          const path = swing(i, k)
          if (f.planted || changed) this.leave(f, hero, path, k)
          this.follow(f, path, 1 - smooth(span(k, f.since, 1)), 0)
        }
        const on = mix(k, 1 - k, this.back)
        f.heel = mix(f.heel, down ? mix(along(way.walk.heelOn, on), along(way.run.heelOn, on), fast) : swing(i, k).heel, quick)
      }
    })
    this.read(way, fast, dt)
    Object.assign(was, { x: hero.vx, z: hero.vz, speed })
  }
  /** Sets off from standing. Whichever foot is further ahead pushes, and the other goes through. */
  private set(hero: Hero, floor: number, sweep: number) {
    const ahead = this.feet.map((f) => (f.planted ? (f.x - hero.x) * this.dir.x + (f.z - hero.z) * this.dir.z : -9))
    const i = ahead[0] >= ahead[1] ? 0 : 1
    const k = Math.max(0.3, Math.min(0.8, REACH - ahead[i] / sweep))
    this.skip(k * floor + i * 0.5)
  }
  private skip(to: number) {
    this.phase = to % 1
    this.skipped = true
  }

  /** Takes a foot off the floor, or changes where one in the air is going, without moving it. */
  private leave(f: Foot, hero: Hero, path: Out, since: number) {
    const [x, z] = f.planted ? [f.x - hero.x, f.z - hero.z] : [f.x, f.z]
    Object.assign(f.off, { x: x - path.x, z: z - path.z, y: f.y - path.y, yaw: wrap(f.yaw - path.yaw) })
    Object.assign(f, { planted: false, x, z, since })
  }
  private follow(f: Foot, path: Out, left: number, up: number) {
    f.x = path.x + f.off.x * left
    f.z = path.z + f.off.z * left
    f.y = Math.max(0, path.y + f.off.y * left + up)
    f.yaw = path.yaw + f.off.yaw * left
  }
  private land(f: Foot, hero: Hero) {
    this.landed ||= !f.planted
    Object.assign(f, { planted: true, x: f.x + hero.x, z: f.z + hero.z, y: 0 })
  }

  /** A change of speed throws the body. A spring brings it back to leaning into the run, by way of a little too far. */
  private throw(hero: Hero, into: number, dt: number) {
    const { tilt, was, dir, thrown } = this
    const push = (v: number) => Math.max(-9, Math.min(9, v)) * THROW
    // A lunge or a dash is the blow's to show.
    const free = ['free', 'shoot', 'aim', 'cast'].includes(hero.action.kind)
    if (free) {
      tilt.vx += push(hero.vx - was.x)
      tilt.vz += push(hero.vz - was.z)
    }
    for (let left = dt; left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240)
      for (const [c, v, to] of [['x', 'vx', dir.x * into], ['z', 'vz', dir.z * into]] as const) {
        tilt[v] += ((to - tilt[c]) * STIFF * STIFF - tilt[v] * 2 * DAMP * STIFF) * h
        tilt[c] += tilt[v] * h
      }
    }
    const [s, c] = [Math.sin(hero.facing), Math.cos(hero.facing)]
    thrown.ahead = tilt.x * s + tilt.z * c
    thrown.side = tilt.x * c - tilt.z * s
    thrown.bend = Math.min(0.5, Math.hypot(tilt.x - dir.x * into, tilt.z - dir.z * into))
  }

  private read({ walk, run }: Way, fast: number, dt: number) {
    const { body, phase, weight, fix, skipped } = this
    const both = (key: (typeof HALVES)[number] | (typeof HANDS)[number], at: number, again: 1 | -1) =>
      (fast < 1 ? round(walk[key], at, again) * (1 - fast) : 0) + (fast > 0 ? round(run[key], at, again) * fast : 0)
    const put = (key: Part, to: number) => {
      fix[key] = skipped ? body[key] - to : (fix[key] ?? 0) * Math.exp(-dt * 14)
      body[key] = to + fix[key]!
    }
    for (const key of HALVES) put(key, both(key, phase * 16, key === 'hipY' || key === 'lean' ? 1 : -1) * weight)
    for (const key of HANDS) put(key, both(key, phase * 16, 1))
    // The other arm does the same half a stride later, and the blade a moment after it.
    const mean = mix(meanOf(walk.handZ), meanOf(run.handZ), fast)
    put('pump', (both('handZ', phase * 16 + 8, 1) - mean) * weight)
    put('trail', (both('handZ', phase * 16 + 7, 1) - mean) * weight)
    this.skipped = false
  }

  /** From the hero's own space, where the pose is, to the world's axes, still measured from the hero. */
  private out(p: Place, { yaw, scale }: Ground): Out {
    const [s, c] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale]
    return { x: p.x * c + p.z * s, z: p.z * c - p.x * s, y: p.y * scale, yaw: yaw + p.yaw, heel: p.heel }
  }
  private into(p: Place, f: Foot, hero: Hero, { yaw, scale }: Ground) {
    const [x, z] = f.planted ? [f.x - hero.x, f.z - hero.z] : [f.x, f.z]
    const [s, c] = [Math.sin(yaw) / scale, Math.cos(yaw) / scale]
    Object.assign(p, { x: x * c - z * s, z: x * s + z * c, y: f.y / scale, yaw: wrap(f.yaw - yaw), heel: f.heel, planted: f.planted })
  }
}
type Part = keyof Stride['body']
type Out = { x: number; y: number; z: number; yaw: number; heel: number }

const means = new Map<readonly number[], number>()
function meanOf(v: readonly number[]) {
  if (!means.has(v)) means.set(v, v.reduce((a, b) => a + b) / v.length)
  return means.get(v)!
}
