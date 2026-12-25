import type { GunId, WeaponId } from '../sim/weapons'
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
  /** How much the gun is drawn, and how far it then points up. */
  draw: 0, pitch: 0,
  step: 0, spread: 0.13, fall: 0,
  /** Tips the hips alone, up on the left, and lifts the heel of the left foot, or of the right one below 0. */
  tilt: 0, heel: 0,
}
export type Pose = typeof REST
export type Channel = keyof Pose
export const CHANNELS = Object.keys(REST) as Channel[]
const ARMS = new Set<Channel>(['az', 'el', 'edge', 'grip', 'px', 'py', 'pz', 'hold', 'right', 'left', 'both', 'offX', 'offY', 'offZ', 'draw', 'pitch'])
export const isArms = (c: Channel) => ARMS.has(c)
/** The left arm and the gun in it. */
const GUN_ARM = new Set<Channel>(['both', 'offX', 'offY', 'offZ', 'draw', 'pitch'])
export const isGunArm = (c: Channel) => GUN_ARM.has(c)

/** How a key pose is reached. The weapon, the hips, the drop of the body and everything else can each run ahead or behind. */
export type Ease = { arms(k: number): number; hips(k: number): number; sink(k: number): number; body(k: number): number }
export const all = (f: (k: number) => number): Ease => ({ arms: f, hips: f, sink: f, body: f })
export const lead = (n: number) => (k: number) => Math.min(1, k * n)
const settle = all(smooth)
export const slowOut = all((k) => 1 - (1 - k) ** 2.4)
/** The hips go first, the shoulders follow, and the edge is fastest as it sets off. */
const whip: Ease = { arms: slowOut.arms, hips: lead(1.5), sink: lead(4), body: lead(1) }
/** The body throws itself into it while a heavy head is still getting moving. */
const haul: Ease = { arms: (k) => k ** 2, hips: lead(1.7), sink: lead(1.5), body: lead(1.25) }
/** Bursts out of the hit-stop, and is spent by the end of the arc. */
const through = all((k) => 1 - (1 - k) ** 1.7)
/** The hips are there first, the chest follows them, and the blade is flung after both. */
const fling: Ease = { arms: (k) => k ** 1.8, hips: lead(2), sink: lead(1.8), body: lead(1.35) }
/** The body is well ahead of a blade that is slow to get going, and arrives late with all of it. */
const toss: Ease = { arms: (k) => k ** 2.3, hips: lead(1.9), sink: lead(1.6), body: lead(1.3) }
/** Once it is going it neither hurries nor slows, and the body is pulled along behind. */
const tow: Ease = { arms: (k) => k, hips: (k) => k, sink: (k) => k, body: (k) => k ** 1.3 }

/**
 * `at` is counted in beats, so every key follows the simulation: 0 is the press, 1 the first instant that hurts,
 * 2 the last, and 3 the end. A channel left out keeps its last value, and one that is never named is left to the legs.
 */
type Key = [at: number, pose: Partial<Pose>, ease?: Ease]
/** The streak of light: which beats it covers, how far out it starts, and how much a steep swing is flattened. */
export type Trail = { from: number; to: number; inner: number; rise: number; /** A straight streak along the shaft, for a thrust. `inner` is then a place on the weapon. */ lance?: boolean }
type Active = readonly [number, number]
/** What the body does in a blow. */
export type Act = {
  keys: Key[]
  /**
   * The body is exactly where the keys say from this beat on, instead of easing after them. The hit-stop then holds the very frame
   * of contact, whatever the frame rate. Until then the hero comes out of whatever they were doing.
   */
  exact?: number
  /** How high the hero leaves the floor, and the beat they are back on it. */ leap?: { height: number; land: number }
}
export type Move = Act & { trail: Trail }
/** Standing ready: a pose at ease, one with enemies near, and what passing the weight from leg to leg does to both. */
export type Ready = {
  calm: Partial<Pose>
  tense: Partial<Pose>
  /** Added with the weight on the left leg, and taken away with it on the right. */
  shift: Partial<Pose>
  /** Seconds from one leg to the other and back, and how far the weight goes, at ease and with enemies near. */
  beat: [number, number]
  reach: [number, number]
  /** Seconds to a breath, and what one adds at its fullest and takes away at its emptiest. */
  breath?: [number, Partial<Pose>]
}
export type Stance = {
  /** What every action is built on, and how the hero stands without `ready`. */
  idle: Partial<Pose>
  ready?: Ready
  /**
   * How the weapon is carried at a run, and how much of an arm's swing it takes part in. It has to be close to how it is held
   * standing, so that setting off never turns it round in the hand. `test/motion.test.ts` holds every stance to that.
   */
  carry: Partial<Pose>
  swing: number
  dash: Partial<Pose>
  hurt: Partial<Pose>
  /** How quickly the arms can bring the weapon round between moves. */
  heft: number
  /** How far a breath moves the weapon at rest. */
  sway: number
  /** How far its point is from the hand, if standing rests that on the floor. */
  point?: number
  moves: Move[]
}

const IDLE: Partial<Pose> = {
  hipY: 1.041, hipYaw: -.04, twist: -.04, look: .02, step: .071, spread: .19,
  offX: .278, offY: .811, offZ: .092,
}
const DASH: Partial<Pose> = { hipY: 0.74, lean: 0.95, nod: -0.75, step: 0.5, twist: 0.35, offX: 0.4, offY: 0.8, offZ: -0.4 }
const HURT: Partial<Pose> = { hipY: 0.84, lean: -0.5, nod: 0.4, step: -0.3, offX: 0.7, offY: 1.35, offZ: 0.2 }

/** Rolls a weapon so that its edge leads a level swing, and so that it lies flat on a shoulder. */
export const FLAT = Math.PI / 2

// The key poses of both swords were read by `tools/clip.mjs` from the Universal Animation Library 1 and 2 by Quaternius, public domain
// (CC0 1.0), and then fitted to our figure and timing: https://opengameart.org/content/universal-animation-library and
// https://opengameart.org/content/universal-animation-library-2

/**
 * The plain idle, `Idle_Loop`: upright on straight legs, breathing, with both arms hanging. The clip made for a sword, `Sword_Idle`, is a
 * crouch, and seen from above on a body as short in the leg as ours a crouch hides the legs and the neck.
 */
const UPRIGHT: Partial<Pose> = { hipX: 0, hipY: .985, hipZ: -.03, spread: .2, step: .2, hipYaw: -.233, twist: .02, lean: .01, roll: -.02, tilt: .012, look: .06, nod: -.05 }

// -------------------------------------------------------------------- sword

/** Round with the whole body, back the other way at full stretch, then a leaping turn into the floor. From `Sword_Regular_A`, `_B` and `_C`. */
const ROUND: Move[] = [
  {
    exact: .55,
    keys: [
      [0, { az: -1.5, el: .1, edge: FLAT, grip: 0, px: -.24, py: -.42, pz: -.04, offX: .2, offY: 1, offZ: .5, hipX: 0, hipY: .84, hipZ: -.1, hipYaw: -.45, twist: -.5, lean: .3, roll: -.06, look: .3, nod: -.15, step: 0, spread: .22, tilt: .1, heel: 0 }],
      // Falling onto the right foot with the blade left behind.
      [.55, { az: -2.6, el: .12, px: -.28, py: -.36, pz: -.02, hipY: .74, hipZ: -.02, hipYaw: -.3, twist: -.85, lean: .5, roll: -.1, look: .4, step: -.4, offX: 0, offY: .98, offZ: .58 }, slowOut],
      [1, { az: -.15, el: -.06, grip: .56, px: 0, py: -.05, pz: 0, hipX: -.08, hipY: .7, hipZ: .12, hipYaw: .8, twist: -.05, lean: .24, roll: .1, look: -.1, nod: -.05, step: -.52, offX: .42, offY: 1.24, offZ: .1, heel: .6 }, fling],
      // The hips go right round and take the blade up over the other shoulder.
      [2, { az: 1.9, el: .3, hipY: .67, hipZ: .16, hipYaw: 1.25, twist: .55, lean: .04, roll: .04, look: -.5, nod: 0, offX: .22, offY: 1.3, offZ: -.3 }, through],
      [2.35, { az: 2.35, el: .55, grip: .46, hipYaw: 1.35, twist: .72, lean: 0 }, slowOut],
      [3, { az: 2.3, el: .55, hipY: .72, hipYaw: 1.2, twist: .66 }],
    ],
    trail: { from: .7, to: 2, inner: .8, rise: .5 },
  },
  {
    exact: .5,
    keys: [
      [0, { az: 2.4, el: .5, edge: -FLAT, grip: .4, px: .06, py: 0, pz: 0, offX: .2, offY: 1.2, offZ: .1, hipX: -.1, hipY: .7, hipZ: .1, hipYaw: 1.2, twist: .7, lean: .24, roll: .15, look: -.45, nod: 0, step: -.5, spread: .24, tilt: 0, heel: .5 }],
      [.5, { az: 2.75, el: .34, hipY: .64, hipYaw: 1.15, twist: .75, lean: .45, roll: .2 }, slowOut],
      // Thrown forward over the front knee, as long as the arm goes.
      [1, { az: .1, el: -.14, grip: .66, px: -.1, py: .06, hipX: -.06, hipY: .62, hipZ: .2, hipYaw: .05, twist: -.2, lean: .74, roll: -.12, look: .1, nod: -.35, step: -.58, offX: .38, offY: .9, offZ: .5, heel: .8 }, fling],
      [2, { az: -1.7, el: .2, grip: .6, px: -.2, py: 0, hipX: -.02, hipYaw: -.25, twist: -.72, lean: .6, roll: -.42, look: .35, nod: -.25, offX: .44, offY: .9, offZ: .62 }, through],
      [2.35, { az: -2.05, el: .3, twist: -.86, lean: .56 }, slowOut],
      [3, { az: -1.95, el: .24, hipY: .68, twist: -.76, lean: .48, roll: -.32 }],
    ],
    trail: { from: .7, to: 2, inner: .8, rise: .5 },
  },
  {
    exact: .4,
    leap: { height: .7, land: 1 },
    keys: [
      [0, { turn: 0, az: -1.6, el: .1, edge: .6, grip: .3, px: -.1, py: -.1, pz: 0, both: 0, hipX: 0, hipY: .72, hipZ: 0, hipYaw: -.2, twist: -.4, lean: .3, roll: 0, look: .2, nod: 0, step: 0, spread: .18, tilt: 0, heel: 0, offX: .4, offY: 1.1, offZ: .2 }],
      // Once round in the air, the blade towed behind and rising.
      [.45, { turn: 3, az: -1.5, el: .5, grip: .45, hipY: .98, twist: -.6, lean: .1, step: .15, offX: .34, offY: 1.3, offZ: .1 }, all((k) => k ** 1.3)],
      [.8, { turn: 5.9, az: -.9, el: 1.75, grip: .5, hipY: 1, hipYaw: -.3, twist: -.5, lean: -.22, step: .4 }, all((k) => k)],
      [1, { turn: Math.PI * 2, az: .08, el: -.4, grip: .62, px: 0, hipY: .64, hipZ: .18, hipYaw: .3, twist: .2, lean: .72, roll: .1, look: -.05, nod: -.2, step: .62, spread: .2, offX: .5, offY: 1.5, offZ: -.2 }, { arms: (k) => k ** 1.5, hips: lead(1.6), sink: lead(1.2), body: lead(1.5) }],
      [2, { az: .3, el: -.44, hipY: .6, twist: .34, lean: .78, offY: 1.55, offZ: -.3 }, slowOut],
      [3, { az: .3, el: -.3, hipY: .75, twist: .2, lean: .45, step: .5, offY: 1.2, offZ: 0 }],
    ],
    trail: { from: .8, to: 1.3, inner: .8, rise: .85 },
  },
]
/** Where the blade points at rest, 25 degrees down. At 35 its point is all but in the floor, for the sword is as long as the hero is tall. */
const LOW = -25 * (Math.PI / 180)
/** How it is held whenever it is not striking. All of it has to be close together, or the blade turns over on the way. */
const SWORD: Stance = {
  idle: { ...IDLE, az: -.16, el: -.486, edge: .43, grip: 0, px: -.184, py: -.606, pz: .047 },
  ready: {
    calm: { ...UPRIGHT, az: -.2, el: LOW, edge: .3, grip: 0, px: -.2, py: -.415, pz: -.12, offX: .4, offY: .87, offZ: .03 },
    // Only a little readier: a bent elbow, and the weight coming forward.
    tense: { ...UPRIGHT, hipY: .975, lean: .05, az: -.12, el: LOW + .1, edge: .3, grip: 0, px: -.2, py: -.415, pz: -.06, offX: .38, offY: .96, offZ: .14 },
    // The clip hardly sways, which is lost on a hero forty pixels tall, so this is eight times as far.
    shift: { hipX: .032, tilt: .03, roll: -.03, twist: .02, look: -.01, heel: -.05 },
    beat: [5, 3.4],
    reach: [1, .8],
    breath: [2.5, { hipY: -.004, lean: .019, roll: -.004, az: -.01, el: -.025, pz: .016, offY: -.008, offZ: .015 }],
  },
  carry: { az: .05, el: .28, edge: .35, grip: 0, px: -.2, py: -.35, pz: .01 },
  swing: .36,
  dash: { ...DASH, az: -.06, el: .06, edge: .35, grip: .06, px: -.47, py: -.08, pz: .04 },
  hurt: { ...HURT, az: -.21, el: .2, edge: .35, grip: -.19, px: -.42, py: -.33, pz: -.03 },
  heft: 16,
  sway: .56,
  point: 1.9,
  moves: ROUND,
}

// -------------------------------------------------------------------- heavy sword

/** Laid back over the right shoulder in one hand, which leaves the left free for the gun. */
const SHOULDERED: Partial<Pose> = { az: .3, el: 2.42, edge: FLAT, grip: .34, px: -.14, py: -.25, pz: .3 }
/** Where both hands are for every blow. */
export const HILT: Partial<Pose> = { both: 1, right: .04, left: -.3 }
/** The same way of standing with the great sword on the shoulder, so the hip under it is out and the body leans away to balance. */
const LADEN: Partial<Pose> = { ...UPRIGHT, ...SHOULDERED, hipX: -.045, hipYaw: -.2, tilt: -.05, roll: .055, lean: -.015, offX: .4, offY: .87, offZ: .03 }
/**
 * Every blow starts from where the last one ends, and the feet walk through them: the right foot, the left, the right. The hips go first
 * and tow the chest, the arms and last of all the blade, as they do in `TreeChopping_Loop` of the second library. Then the blade tows them.
 */
const HAUL: Move[] = [
  {
    exact: .5,
    keys: [
      // Tipped off the shoulder, so that it falls behind.
      [0, { ...HILT, az: -.7, el: 2, edge: FLAT, grip: .36, px: -.12, py: -.02, pz: .14, hipX: -.05, hipY: .95, hipZ: -.06, hipYaw: -.35, twist: -.3, lean: -.02, roll: .1, look: .2, nod: 0, step: .22, spread: .22, tilt: -.03, heel: 0 }],
      // Sits back under it with the hands by the ear.
      [.6, { az: -2.3, el: .62, py: .1, pz: .05, hipX: -.09, hipY: .84, hipZ: -.18, hipYaw: -.8, twist: -.72, lean: -.12, roll: .2, look: .5, tilt: -.08 }, slowOut],
      [.78, { az: -2.5, el: .42, hipY: .8, hipZ: -.16, hipYaw: -.72, twist: -.85, lean: -.06 }],
      // The right foot comes through and takes the weight of all of it. The hit-stop holds this.
      [1, { az: -.2, el: -.04, grip: .6, px: 0, py: 0, pz: 0, hipX: -.04, hipY: .72, hipZ: .2, hipYaw: .62, twist: -.08, lean: .42, roll: -.04, look: 0, nod: -.12, step: -.5, tilt: 0, heel: .5 }, toss],
      // It will not stop where they want it to.
      [2, { az: 1.75, el: -.14, grip: .56, hipX: .06, hipY: .7, hipZ: .24, hipYaw: 1.05, twist: .5, lean: .46, roll: -.24, look: -.3, heel: .7 }, tow],
      [2.35, { az: 2.45, el: -.34, grip: .48, hipX: .12, hipY: .66, hipZ: .16, hipYaw: 1.25, twist: .8, lean: .6, roll: -.34, nod: .12 }, slowOut],
      [2.62, { az: 2.5, el: -.42, hipY: .64, lean: .64 }],
      // Straightens under it before it can be lifted.
      [3, { az: 2.2, el: -.3, hipX: .04, hipY: .8, hipZ: .06, hipYaw: 1, twist: .62, lean: .38, roll: -.2, nod: 0, look: -.4, step: -.4, heel: .3 }],
    ],
    trail: { from: .82, to: 2, inner: .95, rise: .55 },
  },
  {
    exact: .4,
    keys: [
      [0, { ...HILT, az: 2.5, el: -.42, edge: 1, grip: .46, px: 0, py: -.04, pz: 0, hipX: .1, hipY: .66, hipZ: .1, hipYaw: 1.2, twist: .8, lean: .62, roll: -.32, look: -.42, nod: .05, step: -.46, spread: .24, tilt: 0, heel: .5 }],
      // Gets right down beside it.
      [.6, { az: 2.75, el: -.5, edge: -.6, hipX: .12, hipY: .58, hipZ: 0, hipYaw: 1.3, twist: .9, lean: .7, roll: -.4 }, slowOut],
      // The legs lift it, with the left foot coming through, and the arms only hold on.
      [1, { az: .35, el: -.2, edge: -1.1, grip: .6, px: 0, py: 0, hipX: 0, hipY: .8, hipZ: .2, hipYaw: -.1, twist: .16, lean: .32, roll: 0, look: 0, nod: -.1, step: .5, heel: -.5 }, toss],
      [2, { az: -.9, el: 1, edge: -.9, grip: .6, hipX: -.05, hipY: .96, hipZ: .14, hipYaw: -.62, twist: -.6, lean: -.12, roll: .2, look: .36, nod: -.12, heel: -.7 }, tow],
      // Up on the toes with it hanging behind the head.
      [2.4, { az: -.6, el: 1.85, edge: 0, grip: .52, hipY: 1.01, hipZ: 0, hipYaw: -.55, twist: -.5, lean: -.28, look: .3, heel: -.4 }, slowOut],
      // And it comes down on the shoulder, and they give at the knees.
      [3, { az: .1, el: 2.4, edge: FLAT, grip: .38, px: -.12, py: -.16, pz: .2, hipX: -.06, hipY: .86, hipZ: -.08, hipYaw: -.4, twist: -.2, lean: .02, roll: .1, look: .15, nod: 0, step: .32, heel: 0 }],
    ],
    trail: { from: .82, to: 2.15, inner: .95, rise: .8 },
  },
  {
    exact: .35,
    keys: [
      // Sinks under the weight before it goes up.
      [0, { ...HILT, az: 0, el: 2.3, edge: 0, grip: .42, px: 0, py: 0, pz: .06, hipX: -.04, hipY: .86, hipZ: -.06, hipYaw: -.3, twist: -.1, lean: .02, roll: .04, look: .1, nod: 0, step: .3, spread: .22, tilt: 0, heel: 0 }],
      [.32, { el: 2.75, hipX: 0, hipY: .74, hipZ: -.02, hipYaw: -.2, lean: .16, nod: -.1 }, slowOut],
      // The whole body goes up after it, bent back like a bow, with the right foot on its way.
      [.7, { el: 2.35, grip: .62, pz: 0, hipY: 1.03, hipZ: -.02, hipYaw: -.3, twist: -.12, lean: -.34, nod: .1, step: .1, heel: -.5 }, slowOut],
      [.8, { el: 2.3, hipY: 1.04, lean: -.38 }],
      // Contact is the first instant that hurts, so the crack and the hit-stop find it in the floor.
      [1, { el: -.44, grip: .62, hipY: .62, hipZ: .24, hipYaw: .15, twist: .05, lean: .88, look: 0, nod: -.25, step: -.55, spread: .28, heel: .6 }, { arms: (k) => k ** 1.7, hips: lead(1.6), sink: lead(1.25), body: lead(1.5) }],
      [2, { el: -.42, hipY: .6, lean: .94 }, slowOut],
      // Hangs on the hilt for a moment.
      [2.35, { el: -.44, hipY: .57, hipZ: .2, lean: .98, nod: .25 }, slowOut],
      // Then the hips go back and drag it out.
      [3, { el: -.3, grip: .5, hipY: .78, hipZ: -.02, lean: .52, nod: 0, step: -.4, heel: .3 }],
    ],
    trail: { from: .84, to: 1.1, inner: .9, rise: .85 },
  },
]
const HEAVY: Stance = {
  idle: { ...IDLE, ...SHOULDERED, hipYaw: -.2, lean: -.03, roll: .04, spread: .2 },
  ready: {
    calm: LADEN,
    // The gun hand comes up, and the hilt down, ready to throw the blade over.
    tense: { ...LADEN, hipY: .97, hipX: -.03, lean: .045, el: 2.32, pz: .34, offX: .38, offY: .96, offZ: .14 },
    // It never quite leaves the leg under the sword.
    shift: { hipX: .022, tilt: .022, roll: -.02, twist: .015, look: -.01 },
    beat: [6, 4.2],
    reach: [1, .8],
    breath: [3, { hipY: -.005, lean: .02, el: .022, py: .008, offY: -.008, offZ: .015 }],
  },
  carry: SHOULDERED,
  swing: .12,
  // It stays there through a dash, because whipping it round and back would weigh nothing, and a wound jolts it.
  dash: { ...DASH, ...HILT, ...SHOULDERED, both: 0, el: 2.26, px: .21, py: -.16, pz: .42 },
  hurt: { ...HURT, ...SHOULDERED, el: 2.06, grip: .13, px: -.2, py: -.22, pz: .35 },
  heft: 9,
  sway: .45,
  moves: HAUL,
}

// -------------------------------------------------------------------- staff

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
const STAFF: Stance = {
  // Stood upright at the hero's side, taller than they are.
  idle: { ...IDLE, az: -.32, el: 1.35, grip: .245, px: -.144, py: -.387, pz: .178, hold: .135, right: .135, offX: .274, offY: .905, offZ: .256 },
  // Levelled like a lance.
  carry: { both: 1, az: -.05, el: .11, grip: .29, px: -.185, py: -.185, pz: .005, hold: -0.25, right: -0.48, left: -0.02 },
  swing: .12,
  dash: { ...DASH, twist: -0.4, both: 1, az: -0.2, el: 0.12, grip: 0.24, px: -0.2, py: -0.16, hold: -0.25, right: -0.48, left: -0.05 },
  hurt: { ...HURT, both: 1, az: -0.7, el: 0.8, hold: -0.2, right: -0.36, left: 0 },
  heft: 13,
  sway: 0.4,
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

export const STANCES: Record<WeaponId, Stance> = { sword: SWORD, heavy: HEAVY, staff: STAFF }

// -------------------------------------------------------------------- guns

/** Every gun is fired the same way: out at arm's length in the left hand, so the legs and the sword arm stay free. */
export const AIM: Partial<Pose> = { draw: 1, twist: -0.35, offX: 0.12, offY: 1.2, offZ: 0.68, nod: 0 }
/** Height a shot leaves from. */
export const MUZZLE = 1.6
/**
 * What sets them apart. `pitch` is how far it is tipped up to fire, `kick` what the shot adds at the instant it leaves, and
 * `fade` the share of the time between shots that takes to settle.
 */
export const RECOIL: Record<GunId, { pitch: number; kick: Partial<Pose>; fade: number }> = {
  pistol: { pitch: 0, kick: { offY: 0.05, offZ: -0.2, lean: -0.08 }, fade: 1 },
  piercer: { pitch: 0, kick: { offY: 0.09, offZ: -0.26, pitch: 0.2, lean: -0.12, twist: 0.12 }, fade: 0.8 },
  mortar: { pitch: 0.4, kick: { offY: 0.2, offZ: -0.36, pitch: 0.7, lean: -0.34, twist: 0.3, hipZ: -0.14, hipY: -0.08, step: 0.2 }, fade: 0.6 },
}

// -------------------------------------------------------------------- reading them

type Track = { at: number; pose: Partial<Pose>; ease: Ease }[]
/** Each move with what every key left out filled in, so reading one never has to look further back. */
const TRACKS = new Map<Act, Track>()
function trackOf(move: Act) {
  let track = TRACKS.get(move)
  if (track) return track
  let pose = Object.assign({}, ...[...move.keys].reverse().map((k) => k[1])) as Partial<Pose>
  track = move.keys.map(([at, over, ease = settle]) => ({ at, pose: (pose = { ...pose, ...over }), ease }))
  TRACKS.set(move, track)
  return track
}

export const beatAt = (t: number, [from, to]: Active) => (t < from ? t / from : t < to ? 1 + (t - from) / (to - from) : 2 + clamp01((t - to) / (1 - to)))
export const timeAt = (beat: number, [from, to]: Active) => (beat < 1 ? beat * from : beat < 2 ? from + (beat - 1) * (to - from) : to + (beat - 2) * (1 - to))

/** Writes the pose at one moment of a swing over `out`, touching only what the move has a say in. */
export function strike(move: Act, active: Active, t: number, out: Pose, only = CHANNELS) {
  const keys = trackOf(move)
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
export const liftAt = ({ leap }: Act, active: Active, t: number) =>
  leap ? Math.sin(Math.PI * clamp01(t / timeAt(leap.land, active))) * leap.height : 0
