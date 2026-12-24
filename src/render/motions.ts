import * as THREE from 'three'
import type { WeaponId } from '../sim/weapons'
import { BY_HAND, FROM_CLIPS, type Way } from './strides'
import { all, FLAT, HILT, lead, type Move, type Pose, type Ready, slowOut, type Stance, STANCES } from './swings'

/**
 * Two whole ways for the hero to move, tried beside the one there is: how they rest, run and cut with the everyday sword, each made as
 * one set so that every part starts from where the last one ends. Once Aidan has picked, move the winner into `swings.ts`, make its
 * stride the only one, and remove this file, the setting, and what `hero.ts` does without a `Motion`.
 */
export type MotionWay = 'now' | 'a' | 'b'
export type Motion = { stride: Way; stances: Record<WeaponId, Stance> }

/** Bursts out of the hit-stop, and is spent by the end of the arc. */
const through = all((k: number) => 1 - (1 - k) ** 1.7)
/** The hips are there first, the chest follows them, and the blade is flung after both. */
const fling = { arms: (k: number) => k ** 1.8, hips: lead(2), sink: lead(1.8), body: lead(1.35) }
const { sword } = STANCES

// -------------------------------------------------------------------- A: by hand

/** The sword held out in front, its point at the height of an enemy's chest. */
const GUARD: Ready = {
  calm: { hipY: .965, spread: .19, step: .14, hipYaw: -.3, twist: -.06, lean: .04, look: .14, az: .3, el: .5, edge: .2, grip: 0, px: -.2, py: -.4, pz: .26, offX: .36, offY: .97, offZ: .14 },
  tense: { hipY: .885, spread: .23, step: .22, hipYaw: -.36, twist: -.1, lean: .19, nod: -.1, look: .16, az: .22, el: .5, edge: .2, grip: 0, px: -.18, py: -.34, pz: .34, offX: .38, offY: 1.08, offZ: .28 },
  shift: { hipX: .075, hipZ: .03, tilt: .075, roll: -.07, hipYaw: .07, twist: .06, look: -.03, az: .07, el: .05, py: .012, offX: .02, offZ: -.03, heel: -.14 },
  beat: [3.7, 2.1],
  reach: [1, .9],
}
/** Down through them from the shoulder, back up the way it came, then everything into the floor. */
const DOWN_AND_UP: Move[] = [
  {
    exact: .55,
    keys: [
      [0, { az: -1.2, el: 1.1, edge: .5, grip: .1, px: -.12, py: 0, pz: .06, offX: .3, offY: 1.16, offZ: .5, hipX: -.03, hipY: .97, hipZ: -.08, hipYaw: -.5, twist: -.45, lean: -.04, roll: .12, look: .3, nod: 0, step: .16, spread: .19, tilt: 0, heel: 0 }],
      // Coiled over the back foot with the blade behind the shoulder.
      [.55, { az: -2.35, el: .85, grip: .06, px: -.14, py: .06, pz: -.02, hipY: .985, hipZ: -.15, hipYaw: -.72, twist: -.72, lean: -.12, roll: .2, look: .42 }, slowOut],
      // The back foot comes through and the weight lands on it. The hit-stop holds this.
      [1, { az: -.12, el: .1, edge: .85, grip: .6, px: 0, py: -.02, pz: 0, hipX: -.05, hipY: .78, hipZ: .2, hipYaw: .55, twist: .02, lean: .42, roll: -.08, look: 0, nod: -.1, step: -.46, offX: .56, offY: 1.1, offZ: -.12, heel: .4 }, fling],
      [2, { az: 1.55, el: -.5, grip: .5, hipY: .71, hipZ: .24, hipYaw: .92, twist: .55, lean: .6, roll: -.24, look: -.22, offX: .52, offY: 1.12, offZ: -.42 }, through],
      // Carried on past, then caught.
      [2.35, { az: 1.95, el: -.46, hipY: .69, hipYaw: 1.02, twist: .74, lean: .64 }, slowOut],
      [3, { az: 1.85, el: -.42, hipY: .74, hipYaw: .92, twist: .66, lean: .52 }],
    ],
    trail: { from: .7, to: 2, inner: .8, rise: .7 },
  },
  {
    exact: .5,
    keys: [
      [0, { az: 1.95, el: -.45, edge: -.7, grip: .44, px: 0, py: -.08, pz: 0, offX: .5, offY: 1.1, offZ: -.35, hipX: -.05, hipY: .72, hipZ: .14, hipYaw: .95, twist: .75, lean: .56, roll: -.22, look: -.35, nod: 0, step: -.44, spread: .2, tilt: 0, heel: .3 }],
      [.5, { az: 2.45, el: -.55, hipY: .67, hipYaw: 1.05, twist: .92, lean: .62 }, slowOut],
      // Driven up off the legs, with the left foot coming through.
      [1, { az: .15, el: -.02, edge: -1, grip: .62, hipX: .05, hipY: .8, hipZ: .2, hipYaw: -.35, twist: .1, lean: .24, roll: .04, look: 0, step: .5, offX: .58, offY: 1.12, offZ: .05, heel: -.4 }, fling],
      [2, { az: -1.6, el: .7, grip: .56, hipY: .92, hipZ: .16, hipYaw: -.72, twist: -.7, lean: -.1, roll: .24, look: .4, offX: .62, offY: 1.18, offZ: .2 }, through],
      [2.35, { az: -2.05, el: .92, hipY: .94, hipYaw: -.8, twist: -.86, lean: -.16 }, slowOut],
      [3, { az: -1.95, el: .85, hipY: .92, twist: -.78, lean: -.1 }],
    ],
    trail: { from: .7, to: 2, inner: .8, rise: .6 },
  },
  {
    exact: .4,
    leap: { height: .8, land: 1 },
    keys: [
      [0, { ...HILT, left: -.22, az: -.5, el: 1.7, edge: 0, grip: .4, px: .04, py: 0, pz: 0, hipX: 0, hipY: .78, hipZ: -.02, hipYaw: -.3, twist: -.25, lean: .2, roll: 0, look: .15, nod: 0, step: .2, spread: .19, tilt: 0, heel: 0 }],
      // Hangs with the whole back bent.
      [.62, { az: 0, el: 2.75, grip: .52, hipY: .98, hipZ: -.1, hipYaw: -.1, twist: 0, lean: -.42, nod: .12, step: .34 }, slowOut],
      [.78, { el: 2.8, lean: -.44 }],
      // Down with everything. The point is in the floor as the feet are.
      [1, { el: -.4, grip: .62, hipY: .66, hipZ: .2, hipYaw: 0, lean: .85, nod: -.25, look: 0, step: .5, spread: .24 }, { arms: (k) => k ** 1.7, hips: lead(1.6), sink: lead(1.2), body: lead(1.5) }],
      [2, { el: -.44, hipY: .61, lean: .92 }, slowOut],
      [3, { el: -.32, hipY: .76, lean: .55, nod: -.1 }],
    ],
    trail: { from: .8, to: 1.3, inner: .8, rise: .85 },
  },
]

// -------------------------------------------------------------------- B: from the clips

// The key poses were read by `tools/clip.mjs` from the Universal Animation Library 1 and 2 by Quaternius, public domain (CC0 1.0), and then
// fitted to our figure and timing: https://opengameart.org/content/universal-animation-library and .../universal-animation-library-2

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

/** How many degrees the blade points down at rest: the one thing about it still on trial. */
export const LOWS = [15, 25, 35] as const
export type Low = (typeof LOWS)[number]
type Rest = { ready: Ready; carry: Partial<Pose>; swing: number }

/**
 * The plain idle, `Idle_Loop`: upright on straight legs, breathing, with both arms hanging. The clip made for a sword, `Sword_Idle`, is a
 * crouch, and seen from above on a body as short in the leg as ours a crouch hides the legs and the neck.
 */
const plain = (low: Low, hand: Partial<Pose>, carry: Partial<Pose>, swing: number): Rest => {
  const upright: Partial<Pose> = { hipX: 0, hipY: .985, hipZ: -.03, spread: .2, step: .2, hipYaw: -.233, twist: .02, lean: .01, roll: -.02, tilt: .012, look: .06, nod: -.05 }
  const el = -THREE.MathUtils.degToRad(low)
  return {
    ready: {
      calm: { ...upright, az: -.2, el, edge: .3, grip: 0, px: -.2, ...hand, offX: .4, offY: .87, offZ: .03 },
      // Only a little readier: a bent elbow, and the weight coming forward.
      tense: { ...upright, hipY: .975, lean: .05, az: -.12, el: el + .1, edge: .3, grip: 0, px: -.2, ...hand, pz: hand.pz! + .06, offX: .38, offY: .96, offZ: .14 },
      // The clip hardly sways, which is lost on a hero forty pixels tall, so this is eight times as far.
      shift: { hipX: .032, tilt: .03, roll: -.03, twist: .02, look: -.01, heel: -.05 },
      beat: [5, 3.4],
      reach: [1, .8],
      breath: [2.5, { hipY: -.004, lean: .019, roll: -.004, az: -.01, el: -.025, pz: .016, offY: -.008, offZ: .015 }],
    },
    carry: { edge: .35, grip: 0, px: -.2, ...carry },
    swing,
  }
}

const set = (stride: Way, { ready, carry, swing }: Rest, moves: Move[]): Motion => ({
  stride, stances: { ...STANCES, sword: { ...sword, ready, carry, swing, moves, dash: { ...sword.dash, ...carry, el: 0, px: carry.px! - .06, pz: carry.pz! - .1 } } },
})
const A = set(BY_HAND, { ready: GUARD, carry: { az: -.14, el: .16, edge: .3, grip: 0, px: -.16, py: -.47, pz: .06 }, swing: .42 }, DOWN_AND_UP)
const B: Record<Low, Motion> = {
  15: set(FROM_CLIPS, plain(15, { py: -.53, pz: -.01 }, { az: -.09, el: .18, py: -.45, pz: 0 }, .45), ROUND),
  25: set(FROM_CLIPS, plain(25, { py: -.415, pz: -.12 }, { az: .05, el: .28, py: -.35, pz: .01 }, .36), ROUND),
  // Any lower and the point is in the floor, for the sword is as long as the hero is tall. The elbow has to bend for this much.
  35: set(FROM_CLIPS, plain(35, { py: -.095, pz: .11 }, { az: .05, el: .3, py: -.26, pz: .37 }, .37), ROUND),
}

/** The one place that says which way is being tried, and how far down the blade points at rest under B. The page sets both from its settings. */
export const motion: { way: MotionWay; low: Low } = { way: 'now', low: 25 }
/** The set being tried, or nothing for how the hero moved before, which is still in `hero.ts` and `swings.ts`. */
export const motionOf = (): Motion | null => (motion.way === 'now' ? null : motion.way === 'a' ? A : B[motion.low])
