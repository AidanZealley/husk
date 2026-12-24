import { type OffhandId, WEAPONS, type WeaponId } from '../sim/weapons'
import { clamp01, mix, smooth, span } from './rig'

/** How the hero stands, runs and strikes with each class of weapon. Timing comes from the simulation, never from here. */

/** Everything the hero is solved from, in the hero's own space: +Z is ahead and the left hand is at +X. */
export const REST = {
  hipY: 0.94, hipX: 0, hipZ: 0, hipYaw: 0, lean: 0, roll: 0, twist: 0, nod: 0, look: 0,
  /** Turns the whole hero, feet and all. */
  turn: 0,
  /** Where the weapon points: around the body, up, and rolled about its own length. */
  az: -0.75, el: -0.95, edge: 0,
  /** How far from the chest the weapon is held, in the direction it points, and any shift of that point. */
  grip: 0.42, px: 0, py: 0, pz: 0,
  /** Places along the weapon: the point that is held there, the right hand and the left hand. */
  hold: 0, right: 0, left: -0.2,
  /** How much the left hand is on the weapon, and where it is otherwise. */
  both: 0, offX: 0.42, offY: 0.92, offZ: 0.12,
  /** How much the gun is drawn, and for one held in both hands, where its trigger is and how far it points up. */
  draw: 0, gunX: -0.2, gunY: 1.3, gunZ: 0.2, pitch: 0,
  step: 0, spread: 0.13, fall: 0,
}
export type Pose = typeof REST
export type Channel = keyof Pose
export const CHANNELS = Object.keys(REST) as Channel[]
const ARMS = new Set<Channel>(['az', 'el', 'edge', 'grip', 'px', 'py', 'pz', 'hold', 'right', 'left', 'both', 'offX', 'offY', 'offZ', 'draw', 'gunX', 'gunY', 'gunZ', 'pitch'])
export const isArms = (c: Channel) => ARMS.has(c)

/** How a key pose is reached. The weapon, the hips, the drop of the body and everything else can each run ahead or behind. */
type Ease = { arms(k: number): number; hips(k: number): number; sink(k: number): number; body(k: number): number }
const all = (f: (k: number) => number): Ease => ({ arms: f, hips: f, sink: f, body: f })
const lead = (n: number) => (k: number) => Math.min(1, k * n)
const settle = all(smooth)
const slowOut = all((k) => 1 - (1 - k) ** 2.4)
/** The hips go first, the shoulders follow, and the edge is fastest as it sets off. */
const whip: Ease = { arms: slowOut.arms, hips: lead(1.5), sink: lead(4), body: lead(1) }
/** The whole body drops at once. */
const drop: Ease = { arms: slowOut.arms, hips: lead(4), sink: lead(4), body: lead(4) }
/** The body throws itself into it while a heavy head is still getting moving. */
const haul: Ease = { arms: (k) => k ** 2, hips: lead(1.7), sink: lead(1.5), body: lead(1.25) }

/**
 * `at` is counted in beats, so every key follows the simulation: 0 is the press, 1 the first instant that hurts,
 * 2 the last, and 3 the end. A channel left out keeps its last value, and one that is never named is left to the legs.
 */
type Key = [at: number, pose: Partial<Pose>, ease?: Ease]
/** The streak of light: which beats it covers, how far out it starts, and how much a steep swing is flattened. */
type Trail = { from: number; to: number; inner: number; rise: number; /** A straight streak along the shaft, for a thrust. `inner` is then a place on the weapon. */ lance?: boolean }
type Move = { keys: Key[]; /** How high the hero leaves the floor, and the beat they are back on it. */ leap?: { height: number; land: number }; trail: Trail }
type Stance = {
  idle: Partial<Pose>
  run: Partial<Pose>
  dash: Partial<Pose>
  hurt: Partial<Pose>
  /** How quickly the arms can bring the weapon round between moves. */
  heft: number
  /** How freely the shoulders and arms pump in a run. */
  sway: number
  /** Whether both hands stay on it, so a gun has to wait in its holster. */
  twoHanded?: boolean
  /** Where it hangs on the back while both hands are on a gun. */
  stow: Slot
  moves: Move[]
}
/** A place on the chest, and which way the thing hung there points. */
export type Slot = { at: [number, number, number]; to: [number, number, number] }

const IDLE: Partial<Pose> = {
  hipY: 1.041, hipYaw: -.04, twist: -.04, look: .02, step: .071, spread: .19,
  offX: .278, offY: .811, offZ: .092,
}
const RUN: Partial<Pose> = { hipY: .934, lean: .173, nod: -.071, spread: .088 }
const DASH: Partial<Pose> = { hipY: 0.74, lean: 0.95, nod: -0.75, step: 0.5, twist: 0.35, offX: 0.4, offY: 0.8, offZ: -0.4 }
const HURT: Partial<Pose> = { hipY: 0.84, lean: -0.5, nod: 0.4, step: -0.3, offX: 0.7, offY: 1.35, offZ: 0.2 }

// -------------------------------------------------------------------- blade

/** A flat cut. `way` is 1 for right to left. */
const cut = (way: 1 | -1, wind: [number, number], end: [number, number], rest: [number, number]): Move => ({
  keys: [
    [0, {
      az: wind[0], el: wind[1] * 0.8, grip: 0.56, offX: 0.5, offY: 1.2, offZ: 0.35,
      hipY: 0.88, hipZ: -0.08, hipYaw: -0.5 * way, twist: -0.75 * way, lean: -0.04, roll: 0.2 * way, look: 0.25 * way, nod: -0.1, step: -0.12 * way, spread: 0.2,
    }],
    [0.75, { az: wind[0] * 1.08, el: wind[1] }],
    [1, {}],
    [2, { az: end[0], el: end[1], offZ: -0.3, hipY: .824, hipZ: .12, hipYaw: .42 * way, twist: .73 * way, lean: .211, roll: -.142 * way, look: -0.27 * way, step: 0.55 * way }, whip],
    [3, { az: rest[0], el: rest[1], hipY: 0.88, hipYaw: 0.32 * way, twist: 0.6 * way, lean: .19, roll: -0.12 * way, look: -0.18 * way }],
  ],
  trail: { from: 1, to: 2, inner: 0.7, rise: 0.55 },
})
const BLADE: Stance = {
  idle: { ...IDLE, az: -.16, el: -.486, edge: .43, grip: 0, px: -.184, py: -.606, pz: .047 },
  run: { ...RUN, az: -2.77, el: -.24, edge: .64, grip: .24, px: -.119, py: -.276, pz: .13, offX: .318, offY: 1.13, offZ: .112 },
  dash: { ...DASH, az: -2.7, el: 0.1 },
  hurt: { ...HURT, az: -1.7, el: 0.7 },
  heft: 16,
  sway: .56,
  stow: { at: [-0.3, 0.66, -0.3], to: [0.45, -0.9, 0] },
  moves: [
    cut(1, [-2.3, 0.45], [1.75, -0.3], [2.15, -0.5]),
    cut(-1, [2.5, -0.55], [-1.7, 0.55], [-2.1, 0.75]),
    {
      leap: { height: 0.95, land: 1.4 },
      keys: [
        [0, { az: 0, el: 2, grip: 0.56, both: 1, hipY: 0.88, lean: -0.38, twist: 0, nod: -0.1, step: 0.1 }],
        [0.75, { el: 2.5 }],
        [1, {}],
        [2, { el: -0.42, hipY: 0.74, lean: 0.75, step: 0.42 }, drop],
        [3, { el: -0.34, hipY: 0.88, lean: 0.4 }],
      ],
      trail: { from: 1, to: 2, inner: 0.7, rise: 0.85 },
    },
  ],
}

// -------------------------------------------------------------------- hammer

/** A flat swing hits with the end of the head, so the weapon is rolled onto its side. */
const FLAT = Math.PI / 2
const HAMMER: Stance = {
  // Leaning on it, head on the floor.
  idle: { ...IDLE, hipYaw: -.32, lean: .145, roll: .055, both: 1, az: -.445, el: -1.055, grip: .22, py: .435, pz: .27, right: -0.18, left: -0.36, hold: -0.25, spread: .194 },
  // Over the shoulder.
  run: { ...RUN, lean: .403, both: 1, az: .355, el: 2.41, grip: .34, px: -.16, py: -.27, pz: .347, hold: 0, right: 0.05, left: -0.32 },
  dash: { ...DASH, both: 1, az: -2.4, el: 0.1, left: -0.32 },
  hurt: { ...HURT, both: 1, az: -0.9, el: 0.9, left: -0.32 },
  heft: 9,
  sway: 0.45,
  stow: { at: [0.3, -0.2, -0.34], to: [-0.5, 0.87, 0] },
  twoHanded: true,
  moves: [
    {
      keys: [
        [0, { az: -1.3, el: -0.55, edge: FLAT, grip: 0.5, both: 1, right: 0.1, left: -0.34, hipX: 0, hipY: 0.8, hipZ: 0, hipYaw: -0.2, twist: -0.4, lean: 0.3, roll: 0, look: 0.2, nod: -0.05, step: 0.05, spread: 0.24 }],
        // The right hand runs up to the head to lift it, and the body coils right round behind.
        [0.55, { az: -2.35, el: 0.35, right: 0.42, hipX: -0.08, hipY: 0.9, hipZ: -0.16, hipYaw: -0.65, twist: -0.85, lean: -0.12, roll: 0.18, look: 0.55, step: -0.22 }, slowOut],
        [0.8, { az: -2.6, el: 0.55, hipZ: -0.2, hipYaw: -0.75, twist: -0.98, roll: 0.24 }],
        // It lands square in front, which is where the hit-stop holds it.
        [0.96, { az: -0.35, el: -0.02, right: 0.05, hipX: 0.02, hipY: 0.74, hipZ: 0.12, hipYaw: 0.45, twist: 0.2, lean: 0.4, roll: -0.1, look: 0.1, step: 0.3 }, haul],
        [2, { az: 1.9, el: -0.12, right: -0.08, hipX: 0.08, hipZ: 0.2, hipYaw: 0.7, twist: 0.95, lean: 0.5, roll: -0.3, look: -0.2, step: 0.5 }, all((k) => k)],
        // The weight keeps going and drags the hero after it.
        [2.45, { az: 2.75, el: -0.3, hipX: 0.16, hipY: 0.7, hipYaw: 1, twist: 1.25, lean: 0.6, roll: -0.38, nod: 0.2 }, slowOut],
        [3, { az: 2.45, el: -0.55, hipY: 0.76, hipYaw: 0.8, twist: 1, roll: -0.25 }],
      ],
      trail: { from: 0.85, to: 2, inner: 1.05, rise: 0.55 },
    },
    {
      keys: [
        [0, { az: 2.45, el: -0.55, edge: 0.6, grip: 0.5, both: 1, right: -0.05, left: -0.34, hipX: 0.1, hipY: 0.74, hipZ: 0, hipYaw: 0.7, twist: 1, lean: 0.55, roll: -0.25, look: -0.4, nod: 0, step: 0.4, spread: 0.26 }],
        [0.7, { az: 2.7, el: -0.72, right: 0.12, hipY: 0.66, hipYaw: 0.85, twist: 1.15, lean: 0.68, roll: -0.35 }],
        // Scooped along the floor, then up through whatever is in front.
        [0.96, { az: 0.4, el: -0.42, edge: 0.3, right: 0, hipX: 0, hipY: 0.78, hipZ: 0.12, hipYaw: 0.1, twist: 0.1, lean: 0.35, roll: 0, look: 0, step: 0 }, haul],
        [2, { az: -0.75, el: 1.05, edge: 0, grip: 0.62, hipX: -0.04, hipY: 0.98, hipZ: 0.06, hipYaw: -0.45, twist: -0.6, lean: -0.22, roll: 0.2, look: 0.3, nod: -0.15, step: -0.3 }, all((k) => k)],
        [2.5, { az: -0.45, el: 2.05, grip: 0.6, hipY: 1.02, hipZ: -0.04, twist: -0.7, lean: -0.36 }, slowOut],
        [3, { az: -0.2, el: 2.3, hipY: 0.94, hipYaw: -0.3, twist: -0.4, lean: -0.25 }],
      ],
      trail: { from: 0.85, to: 2.15, inner: 1.05, rise: 0.8 },
    },
    {
      keys: [
        // Sinks under the weight before it goes up.
        [0, { az: 0, el: 1.9, edge: 0, grip: 0.5, both: 1, right: 0.1, left: -0.34, hipX: 0, hipY: 0.82, hipZ: 0, hipYaw: -0.1, twist: 0, lean: 0.15, roll: 0, look: 0, nod: 0, step: 0.1, spread: 0.24 }],
        [0.3, { el: 1.75, hipY: 0.72, lean: 0.28 }],
        [0.68, { el: 2.6, grip: 0.62, right: 0.36, hipY: 1.03, hipZ: -0.1, lean: -0.42, nod: 0.1, step: 0.2 }, slowOut],
        [0.86, { el: 2.8, hipY: 1.05, hipZ: -0.14, lean: -0.52 }],
        // Contact is the first instant that hurts, so the crack and the hit-stop find it in the floor.
        [1, { el: -0.6, grip: 0.62, right: -0.05, hipY: 0.62, hipZ: 0.24, lean: 0.95, nod: -0.2, step: 0.5, spread: 0.3 }, { arms: (k) => k ** 1.6, hips: lead(1.6), sink: lead(1.6), body: lead(1.5) }],
        [2, { el: -0.5, hipY: 0.66 }, slowOut],
        [2.3, { el: -0.6, hipY: 0.6, lean: 1, nod: 0.3 }],
        // Heaves it back out.
        [3, { el: -0.7, hipY: 0.8, hipZ: 0.05, lean: 0.6, nod: 0 }],
      ],
      trail: { from: 0.86, to: 1.1, inner: 1, rise: 0.85 },
    },
  ],
}

// -------------------------------------------------------------------- polearm

/** The right hand drives from behind and the shaft runs through the left. `high` comes down from the shoulder instead of the hip. */
const thrust = (high: 0 | 1): Move => ({
  keys: [
    // Side on, with the left shoulder toward the target.
    [0, {
      az: -0.06, el: 0.03 - high * 0.14, edge: 0, grip: 0.26, px: -0.3, py: -0.2 + high * 0.34, pz: -0.09, both: 1, hold: -0.3, right: -0.6, left: 0.05,
      hipX: 0, hipY: 0.84, hipZ: -0.08, hipYaw: -0.55, twist: -0.45, lean: 0.12, roll: 0.05, look: 0.3, nod: -0.05, step: 0.24, spread: 0.18,
    }],
    [0.7, { grip: 0.08, hipY: 0.8, hipZ: -0.16, hipYaw: -0.65, twist: -0.52, lean: 0.02 }, slowOut],
    // The back hand drives right through until it meets the front one.
    [1.05, { az: 0, el: -0.05 - high * 0.13, grip: 0.42, px: 0.14, pz: 0.14, hold: -0.76, right: -0.88, left: -0.74, hipY: 0.7, hipZ: 0.26, hipYaw: 0.05, twist: 0.25, lean: 0.5, look: 0, nod: -0.2, step: 0.62 }, whip],
    [2, { hipZ: 0.28 }],
    [3, { grip: 0.28, px: -0.2, pz: 0, hold: -0.4, right: -0.65, left: -0.18, hipY: 0.82, hipZ: 0.05, hipYaw: -0.3, twist: -0.2, lean: 0.22, step: 0.35 }],
  ],
  trail: { from: 0.8, to: 1.5, inner: -0.4, rise: 1, lance: true },
})
const POLEARM: Stance = {
  // Stood upright at the hero's side, taller than they are.
  idle: { ...IDLE, az: -.32, el: 1.35, grip: .245, px: -.144, py: -.387, pz: .178, hold: .135, right: .135, offX: .274, offY: .905, offZ: .256 },
  // Levelled like a lance.
  run: { ...RUN, lean: .31, twist: -.42, look: .12, both: 1, az: -.05, el: .11, grip: .29, px: -.185, py: -.185, pz: .005, hold: -0.25, right: -0.48, left: -0.02 },
  dash: { ...DASH, twist: -0.4, both: 1, az: -0.2, el: 0.12, grip: 0.24, px: -0.2, py: -0.16, hold: -0.25, right: -0.48, left: -0.05 },
  hurt: { ...HURT, both: 1, az: -0.7, el: 0.8, hold: -0.2, right: -0.36, left: 0 },
  heft: 13,
  sway: 0.4,
  stow: { at: [0.05, 0.2, -0.34], to: [-0.45, 0.9, 0] },
  twoHanded: true,
  moves: [
    thrust(0),
    thrust(1),
    {
      keys: [
        // Both hands go back to the butt, for all the length there is.
        [0, { az: -1.7, el: 0.1, edge: FLAT, grip: 0.5, px: 0, py: -0.05, pz: 0, both: 1, hold: -0.6, right: -0.5, left: -0.85, hipX: 0, hipY: 0.84, hipZ: 0, hipYaw: -0.45, twist: -0.55, lean: 0.1, roll: 0.1, look: 0.3, nod: -0.05, step: 0, spread: 0.24 }],
        [0.72, { az: -2.4, el: 0.22, hipZ: -0.12, hipYaw: -0.7, twist: -0.85, lean: -0.04, roll: 0.2, step: -0.2 }, slowOut],
        [1, { az: -1.2, el: -0.04, hipY: 0.78, hipYaw: 0.1, twist: -0.2, lean: 0.2, step: 0.15 }, haul],
        [2, { az: 1.8, el: -0.14, hipY: 0.72, hipZ: 0.1, hipYaw: 0.6, twist: 0.8, lean: 0.3, roll: -0.2, look: -0.25, step: 0.5 }, { ...all((k) => k), arms: (k) => 1 - (1 - k) ** 1.6 }],
        [3, { az: 2.2, el: -0.05, hipY: 0.8, hipYaw: 0.7, twist: 0.9 }],
      ],
      trail: { from: 0.85, to: 2, inner: 1.2, rise: 0.55 },
    },
    {
      leap: { height: 0.75, land: 2.15 },
      keys: [
        [0, { turn: 0, az: 2.1, el: -0.05, edge: FLAT, grip: 0.46, px: 0, py: 0, pz: 0, both: 1, hold: -0.6, right: -0.5, left: -0.85, hipX: 0, hipY: 0.72, hipZ: 0, hipYaw: 0.3, twist: 0.5, lean: 0.35, roll: 0, look: 0, nod: 0, step: 0.2, spread: 0.2 }],
        // The body turns first and the pole is towed round after it, out at arm's length.
        [0.45, { turn: 0.5, az: 1.2, el: 0.1, hipY: 0.76 }],
        [1, { turn: 2.6, az: -0.7, el: 0.04, hipY: 0.9, hipYaw: 0.2, twist: 0.2, lean: 0.12, roll: -0.25, step: -0.25 }, all((k) => k ** 1.7)],
        [2, { turn: 7.4, az: 0.3, el: -0.12, hipY: 0.86, step: 0.3 }, all((k) => k)],
        // Lands low with the pole still pulling.
        [2.35, { turn: Math.PI * 2 + 1, az: 0.2, el: -0.3, hipY: 0.6, hipYaw: 0.25, twist: 0.5, lean: 0.55, roll: -0.1, nod: -0.1, step: 0.5, spread: 0.3 }, slowOut],
        [3, { turn: Math.PI * 2, az: 0.5, el: -0.2, hipY: 0.82, twist: 0.3, lean: 0.3, step: 0.3 }],
      ],
      trail: { from: 0.8, to: 2.1, inner: 1.2, rise: 0.4 },
    },
  ],
}

export const STANCES: Record<WeaponId, Stance> = { blade: BLADE, hammer: HAMMER, polearm: POLEARM }

// -------------------------------------------------------------------- off-hands

type Hold = {
  /** The stance while firing, laid over standing or running. */
  aim: Partial<Pose>
  /** What the shot adds at the instant it leaves, and the share of the time between shots it takes to fade. */
  kick: Partial<Pose>
  fade: number
  /** For a gun held in both hands: where along it the left hand goes, and where it hangs otherwise. */
  both?: { left: number; stow: Slot }
  /** For something that floats: how far above the left palm. */
  hover?: number
  /** Height the shot leaves from. */
  muzzle: number
}
const SHOULDERED: Partial<Pose> = { draw: 1, nod: 0, look: 0.3, roll: 0 }
export const HOLDS: Record<OffhandId, Hold> = {
  /** Out at arm's length in the left hand, body still free to move. */
  sidearm: {
    aim: { draw: 1, twist: -0.35, offX: 0.12, offY: 1.36, offZ: 0.68, nod: 0 },
    kick: { offY: 0.05, offZ: -0.2, lean: -0.08 },
    fade: 1,
    muzzle: 1.4,
  },
  /** Stock in the right shoulder, side on, weight over the front foot. */
  rifle: {
    aim: { ...SHOULDERED, hipY: 0.82, hipYaw: -0.5, twist: -0.4, lean: 0.2, step: 0.32, spread: 0.18, gunX: -0.16, gunY: 1.4, gunZ: 0.3 },
    kick: { gunZ: -0.12, pitch: 0.09, lean: -0.1, hipZ: -0.04, nod: -0.06 },
    fade: 0.7,
    both: { left: 0.42, stow: { at: [0.16, 0.16, -0.3], to: [-0.5, 0.87, 0] } },
    muzzle: 1.5,
  },
  /** Up on the shoulder, sunk low to take the shove. */
  launcher: {
    aim: { ...SHOULDERED, hipY: 0.72, hipYaw: -0.45, twist: -0.3, lean: 0.16, step: 0.4, spread: 0.26, gunX: -0.24, gunY: 1.44, gunZ: 0.24, pitch: 0.42 },
    kick: { gunY: 0.03, gunZ: -0.26, pitch: 0.5, lean: -0.42, hipZ: -0.2, hipY: -0.1, nod: 0.2, step: 0.15 },
    fade: 0.6,
    both: { left: 0.35, stow: { at: [0.16, 0.12, -0.36], to: [-0.86, 0.5, 0] } },
    muzzle: 1.75,
  },
  /** Held out over an open palm. */
  catalyst: {
    aim: { draw: 1, twist: -0.3, offX: 0.2, offY: 1.42, offZ: 0.6, nod: -0.05 },
    kick: {},
    fade: 1,
    hover: 0.2,
    muzzle: 1.6,
  },
}

// -------------------------------------------------------------------- reading them

type Track = { at: number; pose: Partial<Pose>; ease: Ease }[]
/** Fills in what each key left out, so reading one never has to look further back. */
const track = ({ keys }: Move): Track => {
  const first = Object.assign({}, ...[...keys].reverse().map((k) => k[1])) as Partial<Pose>
  let pose = first
  return keys.map(([at, over, ease = settle]) => ({ at, pose: (pose = { ...pose, ...over }), ease }))
}
const TRACKS = Object.fromEntries(Object.entries(STANCES).map(([id, s]) => [id, s.moves.map(track)])) as Record<WeaponId, Track[]>
/** Channels each move has a say in. */
const DRIVEN = Object.fromEntries(Object.entries(TRACKS).map(([id, list]) => [id, list.map((k) => Object.keys(k[0].pose) as Channel[])])) as Record<WeaponId, Channel[][]>

const beatAt = (t: number, [from, to]: readonly [number, number]) => (t < from ? t / from : t < to ? 1 + (t - from) / (to - from) : 2 + clamp01((t - to) / (1 - to)))
export const timeAt = (beat: number, [from, to]: readonly [number, number]) => (beat < 1 ? beat * from : beat < 2 ? from + (beat - 1) * (to - from) : to + (beat - 2) * (1 - to))

/** Writes the pose at one moment of a swing over `out`, touching only what the move has a say in. */
export function strike(weapon: WeaponId, n: number, t: number, out: Pose, only = DRIVEN[weapon][n]) {
  const keys = TRACKS[weapon][n]
  const { active } = WEAPONS[weapon].swings[n]
  const beat = beatAt(t, active)
  let i = 1
  while (i < keys.length - 1 && beat > keys[i].at) i++
  const [a, b] = [keys[i - 1], keys[i]]
  const k = span(beat, a.at, b.at)
  const { ease } = b
  for (const c of only) {
    if (a.pose[c] === undefined) continue
    const e = ARMS.has(c) ? ease.arms(k) : c === 'hipYaw' || c === 'turn' ? ease.hips(k) : c === 'hipY' ? ease.sink(k) : ease.body(k)
    out[c] = mix(a.pose[c]!, b.pose[c]!, e)
  }
}
/** How high a leap has lifted the hero. */
export function liftAt(weapon: WeaponId, n: number, t: number) {
  const { leap } = STANCES[weapon].moves[n]
  return leap ? Math.sin(Math.PI * clamp01(t / timeAt(leap.land, WEAPONS[weapon].swings[n].active))) * leap.height : 0
}
