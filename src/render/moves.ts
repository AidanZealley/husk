import * as THREE from 'three'
import { FOES } from '../sim/foes'
import type { Blow, Foe, FoeKind } from '../sim/run'
import type { Model } from './foes'
import { clamp01, mix, smooth } from './rig'

/**
 * How every enemy moves. An attack is a list of key poses at fixed times, so contact lands on the frame the
 * simulation says. Whatever pose came before is carried in as an offset that fades out, so nothing ever snaps
 * and nothing ever lags behind.
 */

/** Everything an enemy is solved from, in its own space: +Z is ahead and its right hand is at -X. */
const ZERO = {
  hipX: 0, hipY: 0, hipZ: 0, lean: 0, yaw: 0, twist: 0, roll: 0,
  /** The head's own angles, not added to the body's. */
  nod: 0, look: 0, cock: 0,
  rx: 0, ry: 0, rz: 0, lx: 0, ly: 0, lz: 0,
  /** Where the claw or staff points: around the body, and up. */
  az: 0, el: 0,
  frx: 0, fry: 0, frz: 0, flx: 0, fly: 0, flz: 0,
  /** Brightness of its lights, and size of an acolyte's halo. */
  heat: 1, aura: 1,
}
export type Pose = typeof ZERO
const KEYS = Object.keys(ZERO) as (keyof Pose)[]
type Ease = (k: number) => number
type Track = [at: number, pose: Pose, ease?: Ease][]

const slowIn: Ease = (k) => k * k * k
const slowOut: Ease = (k) => 1 - (1 - k) ** 3


const key = (base: Pose, over: Partial<Pose>): Pose => ({ ...base, ...over })
const hands = (x: number, y: number, z: number): Partial<Pose> => ({ rx: -x, ry: y, rz: z, lx: x, ly: y, lz: z })
const feet = (x: number, y: number, right: number, left: number): Partial<Pose> => ({ frx: -x, fry: y, frz: right, flx: x, fly: y, flz: left })

function play(track: Track, t: number, out: Pose) {
  let i = 1
  while (i < track.length - 1 && t > track[i][0]) i++
  const [from, a] = track[i - 1]
  const [to, b, ease = smooth] = track[i]
  const k = ease(clamp01((t - from) / (to - from)))
  for (const n of KEYS) out[n] = mix(a[n], b[n], k)
}

type Moves = {
  size: number
  /** Ground covered by one full cycle of steps. */
  stride: number
  /** Over the whole warning, from 0 to 1. Ends at the instant of contact. */
  windup: Track
  /** In seconds from contact, through the strike and the recovery. */
  after: Track
  rise: Track
  walk(out: Pose, b: Body, w: Walk): void
}
type Walk = { time: number; amount: number; ahead: number; side: number }

// -------------------------------------------------------------------- husk

const HUSK = key(ZERO, {
  hipY: 0.6, lean: 0.7, nod: 0.12, ...feet(0.2, 0.1, -0.16, 0.1),
  rx: -0.44, ry: 0.42, rz: 0.5, az: 0.15, el: -0.45, lx: 0.36, ly: 0.3, lz: 0.5,
})
const HUSK_SPENT = key(HUSK, { hipY: 0.48, hipZ: 0.12, lean: 1.1, twist: 0.75, nod: 0.75, cock: 0.3, rx: 0.3, ry: 0.2, rz: 0.72, az: 0.7, el: -0.5, lx: 0.45, ly: 0.12, lz: 0.4, ...feet(0.24, 0.1, -0.5, 0.3), heat: 0.45 })

const husk: Moves = {
  size: 1.22,
  stride: 2.1,
  windup: [
    [0, key(HUSK, { hipY: 0.44, lean: 1.05 })],
    // Rears up and coils around the claw, eyes still on the target.
    [0.5, key(HUSK, { hipY: 0.62, hipZ: -0.22, lean: -0.1, twist: -0.85, roll: 0.12, nod: 0.05, cock: -0.25, rx: -0.6, ry: 1.35, rz: -0.35, az: -2.5, el: 0.95, lx: 0.3, ly: 0.95, lz: 0.55, ...feet(0.26, 0.1, -0.42, 0.24), heat: 1.6 }), slowOut],
    [0.87, key(HUSK, { hipY: 0.56, hipZ: -0.34, lean: -0.3, twist: -1.1, roll: 0.16, nod: 0, cock: -0.35, rx: -0.58, ry: 1.45, rz: -0.52, az: -2.8, el: 0.75, lx: 0.32, ly: 1, lz: 0.6, ...feet(0.28, 0.1, -0.46, 0.26), heat: 2.6 })],
    [1, key(HUSK, { hipY: 0.6, hipZ: 0.05, lean: 0.5, twist: -0.25, rx: -0.42, ry: 1.25, rz: 0.55, az: -0.5, el: 0.5, lx: 0.5, ly: 0.65, lz: -0.05, ...feet(0.24, 0.1, -0.46, 0.4), heat: 2.6 }), slowIn],
  ],
  after: [
    [0, key(HUSK, { hipY: 0.6, hipZ: 0.05, lean: 0.5, twist: -0.25, rx: -0.42, ry: 1.25, rz: 0.55, az: -0.5, el: 0.5, lx: 0.5, ly: 0.65, lz: -0.05, ...feet(0.24, 0.1, -0.46, 0.4), heat: 2.6 })],
    [0.045, key(HUSK, { hipY: 0.5, hipZ: 0.22, lean: 1, twist: 0.45, rx: 0, ry: 0.62, rz: 0.98, az: 0.35, el: -0.25, lx: 0.6, ly: 0.6, lz: -0.35, ...feet(0.24, 0.1, -0.6, 0.46), heat: 2.6 }), (k) => k],
    [0.14, key(HUSK, { hipY: 0.42, hipZ: 0.24, lean: 1.2, twist: 1, roll: -0.2, nod: 0.3, rx: 0.42, ry: 0.36, rz: 0.72, az: 1.35, el: -0.2, lx: 0.62, ly: 0.5, lz: -0.4, ...feet(0.24, 0.1, -0.62, 0.44) }), slowOut],
    // Overbalanced: it catches itself on the short arm, hangs there, then hauls itself back.
    [0.28, HUSK_SPENT],
    [0.48, key(HUSK_SPENT, { hipY: 0.42, lean: 1.22, cock: 0.45 })],
    [0.74, HUSK],
  ],
  rise: [
    [0, key(HUSK, { hipY: -1.3, lean: 0.2, rx: -0.3, ry: -0.7, rz: 0.3, el: 1.4, lx: 0.3, ly: -1, lz: 0.2, ...feet(0.2, -1.5, 0, 0) })],
    // The claw comes first and drags the rest out after it.
    [0.3, key(HUSK, { hipY: -0.85, lean: 0, rx: -0.35, ry: 0.45, rz: 0.35, el: 1.35, lx: 0.3, ly: -0.6, lz: 0.3, ...feet(0.2, -1.5, 0, 0), nod: -0.5 }), slowOut],
    [0.5, key(HUSK, { hipY: -0.6, lean: 0.5, rx: -0.4, ry: 0.2, rz: 0.7, el: -0.5, lx: 0.4, ly: 0.12, lz: 0.55, ...feet(0.2, -1.2, 0, 0), nod: -0.2 }), slowIn],
    [0.8, key(HUSK, { hipY: 0.3, lean: 1.2, roll: 0.3, rx: -0.4, ry: 0.2, rz: 0.75, lx: 0.4, ly: 0.12, lz: 0.6, frx: -0.2, fry: 0.1, frz: 0.1, flx: 0.2, fly: -0.3, flz: -0.3 })],
    [1, HUSK],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    const idle = 1 - amount
    // One leg is bad, so each cycle has a long push and a short, falling catch.
    const limp = Math.max(0, Math.sin(c + 0.6)) ** 2
    p.hipY += (-0.02 + 0.07 * Math.sin(c * 2) - 0.12 * limp) * amount + Math.sin(time * 3 + b.seed) * 0.02 * idle
    p.lean += (0.16 + 0.16 * Math.sin(c * 2 + 0.8)) * amount
    p.roll = (0.24 * Math.sin(c) + 0.08) * amount + Math.sin(time * 1.7 + b.seed) * 0.07 * idle
    p.twist = 0.42 * Math.sin(c + 0.4) * amount
    foot(p, 'fr', b.cycle, 0.5, 0.42 * amount, 0.24 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.4, 0.42, 0.34 * amount, 0.14 * amount, ahead, side)
    // It runs on its hands as well: the short arm plants, the claw reaches out and drags.
    foot(p, 'l', b.cycle + 0.56, 0.45, 0.34 * amount, 0.34 * amount, ahead, side)
    p.ly = mix(p.ly, p.ly - 0.18, amount)
    foot(p, 'r', b.cycle + 0.08, 0.55, 0.4 * amount, 0.42 * amount, ahead, side)
    p.el += Math.sin(c + 1.2) * 0.4 * amount + Math.max(0, Math.sin(time * 5 + b.seed)) ** 6 * 0.35 * idle
    // The head jerks from one angle to another instead of turning.
    const jerk = Math.floor(time * 2.6 + b.seed * 3)
    p.cock = hash(jerk + b.seed) * 0.55
    p.look = hash(jerk * 1.7 + b.seed) * 0.35
  },
}

// -------------------------------------------------------------------- acolyte

const ACOLYTE = key(ZERO, { hipY: 1.02, lean: 0.14, nod: 0.15, rx: -0.36, ry: 1.2, rz: 0.34, az: 0, el: 1.42, lx: 0.36, ly: 1.08, lz: 0.3 })
const ACOLYTE_CAST = key(ACOLYTE, { hipY: 1.02, hipZ: 0.14, lean: 0.5, twist: 0.35, nod: 0.1, rx: -0.12, ry: 1.24, rz: 0.66, el: 0.1, lx: 0.5, ly: 1.3, lz: -0.3, heat: 4, aura: 1.9 })
const acolyte: Moves = {
  size: 1.12,
  stride: 3,
  windup: [
    [0, key(ACOLYTE, { hipY: 0.92, lean: 0.3 })],
    // Rises off the floor with the staff held high while the halo opens behind it.
    [0.45, key(ACOLYTE, { hipY: 1.28, lean: -0.16, nod: 0, rx: -0.26, ry: 1.92, rz: 0.2, el: 1.5, lx: 0.4, ly: 1.95, lz: 0.2, heat: 2.2, aura: 1.45 }), slowOut],
    [0.9, key(ACOLYTE, { hipY: 1.38, hipZ: -0.14, lean: -0.34, twist: -0.35, nod: 0.05, rx: -0.3, ry: 1.98, rz: -0.02, el: 1.95, lx: 0.4, ly: 1.75, lz: 0.42, heat: 3.4, aura: 1.75 })],
    [1, ACOLYTE_CAST, slowIn],
  ],
  after: [
    [0, ACOLYTE_CAST],
    [0.1, key(ACOLYTE_CAST, { hipY: 0.92, hipZ: 0.2, lean: 0.72, rx: -0.08, ry: 1.02, rz: 0.72, el: -0.12, heat: 2, aura: 1.3 }), slowOut],
    // Spent: it sags over the staff with its lights almost out.
    [0.36, key(ACOLYTE, { hipY: 0.82, lean: 0.62, nod: 0.7, rx: -0.3, ry: 0.95, rz: 0.46, el: 1.1, lx: 0.2, ly: 0.6, lz: 0.42, heat: 0.3, aura: 0.65 })],
    [0.55, key(ACOLYTE, { hipY: 0.84, lean: 0.55, nod: 0.6, rx: -0.3, ry: 0.98, rz: 0.46, el: 1.2, lx: 0.2, ly: 0.65, lz: 0.42, heat: 0.4, aura: 0.7 })],
    [0.9, ACOLYTE],
  ],
  rise: [
    [0, key(ACOLYTE, { hipY: -1.1, yaw: 5, ry: -0.9, ly: -0.9, heat: 2, aura: 0.3 })],
    [0.55, key(ACOLYTE, { hipY: 0.5, yaw: 1.6, ry: 0.75, ly: 0.7, heat: 2, aura: 0.5 })],
    [1, ACOLYTE, slowOut],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const bob = Math.sin(time * 2.2 + b.seed)
    p.hipY += bob * 0.06
    p.ry += bob * 0.05
    p.ly += Math.sin(time * 2.2 + b.seed - 0.7) * 0.08
    p.lean += ahead * amount * 0.3
    p.roll = -side * amount * 0.34 + Math.sin(time * 1.3 + b.seed) * 0.05
    p.twist = Math.sin(time * 0.9 + b.seed) * 0.16
    p.az = Math.sin(time * 1.1 + b.seed) * 0.4
    p.el -= Math.max(0, ahead) * amount * 0.12
    p.cock = Math.sin(time * 0.8 + b.seed * 2) * 0.2
  },
}

// -------------------------------------------------------------------- brute

const BRUTE = key(ZERO, { hipY: 0.94, lean: 0.34, nod: 0.12, ...hands(1.12, 0.72, 0.36), ...feet(0.42, 0.1, -0.08, 0.1) })
const BRUTE_CRASH = key(BRUTE, { hipY: 0.66, hipZ: 0.16, lean: 0.95, nod: 0.35, ...hands(0.44, 0.34, 1.32), ...feet(0.52, 0.1, -0.3, -0.22), heat: 3.6 })
const brute: Moves = {
  size: 1,
  stride: 2.5,
  windup: [
    [0, BRUTE],
    // Sinks first, so the lift reads as effort.
    [0.26, key(BRUTE, { hipY: 0.7, lean: 0.72, nod: 0.05, ...hands(1.02, 0.42, 0.1), ...feet(0.52, 0.1, -0.12, 0.05), heat: 1.3 })],
    [0.7, key(BRUTE, { hipY: 1.02, hipZ: -0.12, lean: -0.3, nod: 0, ...hands(0.5, 2.75, -0.1), ...feet(0.64, 0.1, -0.2, 0.14), heat: 2.2 }), slowOut],
    [0.89, key(BRUTE, { hipY: 1.06, hipZ: -0.2, lean: -0.46, nod: -0.05, ...hands(0.44, 2.78, -0.42), ...feet(0.64, 0.12, -0.2, 0.14), heat: 3.4 })],
    [1, BRUTE_CRASH, slowIn],
  ],
  after: [
    [0, BRUTE_CRASH],
    [0.09, key(BRUTE_CRASH, { hipY: 0.84, lean: 0.86, ...hands(0.5, 0.5, 1.26), heat: 2.6 }), slowOut],
    [0.24, key(BRUTE_CRASH, { hipY: 0.58, hipZ: 0.1, lean: 1.04, nod: 0.75, ...hands(0.56, 0.3, 1.2), heat: 0.7 })],
    // Fists stay in the floor while it heaves for breath. This is the player's opening.
    [0.5, key(BRUTE_CRASH, { hipY: 0.7, hipZ: 0.06, lean: 0.92, nod: 0.6, ...hands(0.58, 0.3, 1.16), heat: 0.45 })],
    [0.78, key(BRUTE_CRASH, { hipY: 0.6, hipZ: 0.06, lean: 1, nod: 0.7, ...hands(0.6, 0.3, 1.12), heat: 0.6 })],
    [1.32, BRUTE],
  ],
  rise: [
    [0, key(BRUTE, { hipY: -2.7, lean: 0, ...hands(0.6, -1.4, 0.4), ...feet(0.42, -2.6, 0, 0) })],
    // One fist breaks the floor, then both push it up.
    [0.28, key(BRUTE, { hipY: -1.9, lean: 0, roll: 0.3, rx: -0.6, ry: 0.85, rz: 0.4, lx: 0.7, ly: -0.9, lz: 0.4, ...feet(0.42, -2.6, 0, 0), heat: 2 }), slowOut],
    [0.5, key(BRUTE, { hipY: -1.1, lean: 0.4, ...hands(1.05, 0.3, 0.7), ...feet(0.42, -2, 0, 0), heat: 1.5 }), slowIn],
    [0.82, key(BRUTE, { hipY: 0.5, lean: 0.95, nod: 0.5, ...hands(1.05, 0.3, 0.8), ...feet(0.46, 0.1, -0.1, 0.1) })],
    [1, BRUTE],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // Every step drops the whole mass onto the planted leg, then slowly lifts it off again.
    const since = (b.cycle * 2) % 1
    const drop = Math.exp(-since * 6) * (1 - Math.exp(-since * 40))
    const right = Math.cos(c)
    const breath = Math.sin(time * 1.9 + b.seed)
    p.hipY += (0.05 - drop * 0.24) * amount + breath * 0.025
    p.hipX = -right * 0.15 * amount
    p.roll = right * 0.13 * amount
    p.lean += (0.1 + drop * 0.16) * amount + breath * 0.03
    p.twist = -Math.sin(c + 0.5) * 0.28 * amount
    foot(p, 'fr', b.cycle, 0.6, 0.5 * amount, 0.36 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.5, 0.6, 0.5 * amount, 0.36 * amount, ahead, side)
    const swing = Math.sin(c + 0.9) * 0.42 * amount
    p.rz -= swing
    p.lz += swing
    p.ry += (0.06 - drop * 0.2) * amount + breath * 0.03
    p.ly += (0.06 - drop * 0.2) * amount + breath * 0.03
    p.nod += drop * 0.2 * amount
    p.heat += breath * 0.2
  },
}
/** A dying brute is thrown open, fights to stay up, and sinks to its knees as the furnace runs away. */
const THROES: Track = [
  [0, BRUTE],
  [0.3, key(BRUTE, { hipY: 0.86, hipZ: -0.2, lean: -0.45, nod: -0.5, ...hands(1.5, 1.7, -0.1), ...feet(0.55, 0.1, -0.3, 0.2), heat: 3 }), slowOut],
  [1, key(BRUTE, { hipY: 0.52, hipZ: -0.1, lean: -0.62, nod: -0.75, ...hands(1.45, 1.9, -0.35), ...feet(0.5, 0.1, -0.5, -0.4), heat: 5 })],
]

const MOVES: Record<FoeKind, Moves> = { husk, acolyte, brute }
const REST: Record<FoeKind, Pose> = { husk: HUSK, acolyte: ACOLYTE, brute: BRUTE }

/** Moves one foot or hand through a step. It stays planted for `duty` of the cycle, going back as fast as the ground does. */
function foot(p: Pose, which: 'fr' | 'fl' | 'r' | 'l', cycle: number, duty: number, reach: number, lift: number, ahead: number, side: number) {
  const u = cycle % 1
  const down = u < duty
  const k = down ? u / duty : (u - duty) / (1 - duty)
  const at = down ? mix(reach, -reach, k) : mix(-reach, reach, smooth(k))
  p[`${which}x`] += at * side
  p[`${which}z`] += at * ahead
  if (!down) p[`${which}y`] += Math.sin(Math.PI * k ** 0.8) * lift
}
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5; return (s - Math.floor(s)) * 2 - 1 }

// -------------------------------------------------------------------- one enemy's memory

/** What the renderer remembers about an enemy between frames. The simulation knows nothing of it. */
export type Body = {
  kind: FoeKind
  x: number
  z: number
  facing: number
  seed: number
  cycle: number
  now: Pose
  /** What was left over from the previous move, and how much of it has yet to fade. */
  carry: Pose
  fade: number
  fadeTime: number
  doing: Foe['action']['kind'] | 'throes' | null
  /** Springs that take the shock of a hit: forward, sideways, around, and down. */
  shock: { at: number; v: number }[]
  /** The last blow in the enemy's own space. */
  blow: { ahead: number; side: number; spin: number; power: number }
  /** Robe tiers: where they trail in the world, and the same in the enemy's space. */
  trail: number[][]
  robe: number[][]
  spin: number
  /** Where every part was last drawn, in the world. */
  shown: THREE.Matrix4[]
}

export function newBody(f: Foe, parts: number): Body {
  return {
    kind: f.kind, x: f.x, z: f.z, facing: f.facing, seed: f.phase, cycle: f.phase / 6.29, now: { ...REST[f.kind] }, carry: { ...ZERO, heat: 0, aura: 0 },
    fade: 0, fadeTime: 1, doing: null, shock: Array.from({ length: 4 }, () => ({ at: 0, v: 0 })), blow: { ahead: -1, side: 0, spin: 0, power: 1 },
    trail: [], robe: [[0, 0, 0], [0, 0, 0], [0, 0, 0]], spin: f.phase, shown: Array.from({ length: parts }, () => new THREE.Matrix4()),
  }
}

const POWER: Record<Blow, number> = { cut: 1, back: 1.1, slam: 1.9, bolt: 0.55 }

/** Knocks a body in the direction of a blow. */
export function impact(b: Body, blow: Blow, dx: number, dz: number) {
  const s = Math.sin(b.facing)
  const c = Math.cos(b.facing)
  const ahead = dx * s + dz * c
  const side = dx * c - dz * s
  const spin = blow === 'cut' ? -1 : blow === 'back' ? 1 : blow === 'bolt' ? side * 0.8 + (b.seed > 3 ? 0.5 : -0.5) : 0
  const power = POWER[blow]
  b.blow = { ahead, side, spin, power }
  const k = (b.kind === 'brute' ? 0.6 : 1) * power
  b.shock[0].v += ahead * 15 * k
  b.shock[1].v -= side * 15 * k
  b.shock[2].v += spin * 14 * k
  b.shock[3].v -= blow === 'slam' ? 7 : blow === 'bolt' ? 0 : 1.5
}

const FADE: Record<NonNullable<Body['doing']>, number> = { rise: 0.01, move: 0.22, windup: 0.14, strike: 0.03, recover: 0.05, stagger: 0.035, throes: 0.08 }
const root = new THREE.Matrix4()
const spun = new THREE.Quaternion()
const at = new THREE.Vector3()
const grown = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
const want: Pose = { ...ZERO }
const bones = Array.from({ length: 12 }, () => new THREE.Object3D())

/** Works out where every part of an enemy is. With no foe it is dying, `throes` of the way through. Returns where a heavy foot just landed. */
export function pose(b: Body, f: Foe | null, model: Model, time: number, dt: number, warning: number, throes = 0) {
  const spec = FOES[b.kind]
  const moves = MOVES[b.kind]
  const doing = f ? f.action.kind : 'throes'
  const t = f ? f.action.t : 0
  let planted: { x: number; z: number } | null = null
  const rest = REST[b.kind]
  if (f) { b.x = f.x; b.z = f.z; b.facing = f.facing }
  const s = Math.sin(b.facing)
  const c = Math.cos(b.facing)

  switch (doing) {
    case 'throes': play(THROES, throes, want); break
    case 'rise': play(moves.rise, clamp01(t / 0.9), want); break
    case 'windup': {
      const k = clamp01(t / (spec.windup * warning))
      play(moves.windup, k, want)
      // A tremble near the top is the cue to dodge.
      if (k > 0.6 && k < 0.9) want.hipX += Math.sin(time * 90) * 0.03
      break
    }
    case 'strike': play(moves.after, t, want); break
    case 'recover': play(moves.after, spec.strike + t, want); break
    case 'stagger': Object.assign(want, rest); reel(want, b, clamp01(t / 0.32)); break
    case 'move': {
      Object.assign(want, rest)
      const speed = Math.hypot(f!.vx, f!.vz)
      const before = b.cycle
      b.cycle += (speed * dt) / moves.stride
      const along = speed > 0.05 ? (f!.vx * s + f!.vz * c) / speed : 1
      const side = speed > 0.05 ? (f!.vx * c - f!.vz * s) / speed : 0
      const amount = Math.min(1, speed / (spec.speed * 0.7))
      moves.walk(want, b, { time, amount, ahead: along, side })
      if (b.kind === 'brute' && amount > 0.4 && Math.floor(before * 2) !== Math.floor(b.cycle * 2)) {
        const x = Math.floor(b.cycle * 2) % 2 ? 0.42 : -0.42
        planted = { x: x * c + 0.4 * s, z: -x * s + 0.4 * c }
      }
    }
  }

  const { now, carry } = b
  if (doing !== b.doing) {
    if (b.doing) {
      for (const n of KEYS) carry[n] = now[n] - want[n]
      b.fade = b.fadeTime = FADE[doing]
    }
    b.doing = doing
  }
  b.fade = Math.max(0, b.fade - dt)
  const left = smooth(b.fade / b.fadeTime)
  for (const n of KEYS) now[n] = want[n] + carry[n] * left

  for (const k of b.shock) {
    k.v += (-260 * k.at - 15 * k.v) * dt
    k.at += k.v * dt
  }
  // The shock is laid over the pose for solving only, so it never feeds back into the blend above.
  Object.assign(want, now)
  want.lean += b.shock[0].at
  want.roll += b.shock[1].at
  want.twist += b.shock[2].at
  want.hipY += b.shock[3].at
  want.nod -= b.shock[0].at * 0.7
  want.hipZ += b.shock[0].at * 0.35
  want.hipX -= b.shock[1].at * 0.35
  b.spin += dt * (0.8 + (now.aura - 1) * 9)

  if (b.kind === 'acolyte') drift(b, want, s, c, time, dt)
  model.solve(want, b, bones)
  root.compose(at.set(b.x, 0, b.z), spun.setFromAxisAngle(UP, b.facing), grown.setScalar(moves.size))
  for (let i = 0; i < b.shown.length; i++) {
    bones[i].updateMatrix()
    b.shown[i].multiplyMatrices(root, bones[i].matrix)
  }
  return planted
}

/** Thrown back by a hit: the body goes with the blow while the head and arms are left behind. */
function reel(p: Pose, b: Body, t: number) {
  const { ahead, side, spin, power } = b.blow
  const k = (1 - t) ** 1.6 * Math.min(1.3, 0.55 + power * 0.5)
  p.lean += ahead * 1.15 * k - 0.35 * k
  p.roll -= side * 0.75 * k
  p.twist += spin * 0.9 * k
  p.hipZ += ahead * 0.24 * k
  p.hipX += side * 0.24 * k
  p.hipY += 0.08 * k
  p.nod -= ahead * 0.5 * k
  p.cock += side * 0.6 * k
  for (const [h, out] of [['r', -1], ['l', 1]] as const) {
    p[`${h}x`] += (out * 0.35 - side * 0.35 - spin * 0.25) * k
    p[`${h}y`] += 0.55 * k
    p[`${h}z`] -= ahead * 0.4 * k
  }
  p.el += 0.9 * k
  p.az -= spin * 0.8 * k
  // One foot is caught behind and skids.
  p.frz += ahead * 0.42 * k
  p.frx += side * 0.3 * k
  p.fry += 0.16 * k
  p.heat = 1 + k
}

const LINK = [0.36, 0.33, 0.3]
/** The robe hangs from the waist in the world, so it trails behind a glide and swings through a stop. */
function drift(b: Body, p: Pose, s: number, c: number, time: number, dt: number) {
  const { size } = MOVES[b.kind]
  let x = b.x + (p.hipX * c + p.hipZ * s) * size
  let y = p.hipY * size
  let z = b.z + (p.hipZ * c - p.hipX * s) * size
  for (let i = 0; i < 3; i++) {
    const n = (b.trail[i] ??= [x, y - LINK[i] * size, z])
    const k = 1 - Math.exp(-dt * [11, 7.5, 5.5][i])
    const sway = time * 1.9 + b.seed - i * 0.9
    n[0] += (x + Math.sin(sway) * 0.07 * (i + 1) - n[0]) * k
    n[1] += (y - LINK[i] * size - n[1]) * k
    n[2] += (z + Math.cos(sway * 0.8) * 0.07 * (i + 1) - n[2]) * k
    // Hanging cloth can swing out but never above the tier that holds it.
    const [dx, dy, dz] = [n[0] - x, Math.min(-0.16, n[1] - y), n[2] - z]
    const l = (LINK[i] * size) / Math.hypot(dx, dy, dz)
    n[0] = x += dx * l
    n[1] = y += dy * l
    n[2] = z += dz * l
    b.robe[i][0] = ((x - b.x) * c - (z - b.z) * s) / size
    b.robe[i][1] = y / size
    b.robe[i][2] = ((x - b.x) * s + (z - b.z) * c) / size
  }
}
