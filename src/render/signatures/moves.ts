import { type SignatureId, SIGNATURES } from '../../sim/weapons'
import type { Legs } from '../stride'
import { type Act, all, FLAT, HILT, lead, type Pose, slowOut, type Trail } from '../swings'

/**
 * How the hero moves through each signature, whichever sword it is and whichever way they stand. Beats are counted as in `swings.ts`:
 * 1 is where the first part of it comes and 2 the second, both read from the numbers of the simulation.
 */
export type Show = {
  /** Held while it is being aimed. It is close to where the move begins, so that letting go is one motion. */
  drawn: Partial<Pose>
  move: Act
  active: readonly [number, number]
  /** More than one streak of light, each on its own beats. How far out they reach, in metres. */
  trails: (Trail & { reach: number })[]
  legs: Legs
}

const { line, undertow, wings, upheaval, millstone, headsman } = SIGNATURES
const fling = { arms: (k: number) => k ** 1.7, hips: lead(1.9), sink: lead(1.7), body: lead(1.35) }
const even = all((k: number) => k)

/** Low, with the blade drawn back along the hip and the free hand out ahead: whoever stands there is already behind them. */
const DRAWN: Partial<Pose> = {
  az: -2.55, el: .04, edge: FLAT, grip: .2, px: -.2, py: -.32, pz: .02, both: 0, offX: .16, offY: 1.1, offZ: .56,
  hipX: 0, hipY: .8, hipZ: -.06, hipYaw: -.62, twist: -.5, lean: .34, roll: -.04, look: .62, nod: -.16, step: .3, spread: .22, tilt: 0, heel: -.2,
}
/** Raised over the shoulder with the point hanging, like a hook about to be cast. */
const CAST: Partial<Pose> = {
  az: -1.75, el: .72, edge: FLAT, grip: .3, px: -.16, py: -.06, pz: -.02, both: 0, offX: .44, offY: 1.18, offZ: .3,
  hipX: .02, hipY: .8, hipZ: -.02, hipYaw: -.7, twist: -.72, lean: .1, roll: .14, look: .72, nod: -.06, step: -.16, spread: .26, tilt: 0, heel: 0,
}
/** Upright and open, the blade high behind and the free arm out, as if about to take off. */
const SPREAD: Partial<Pose> = {
  az: -1.1, el: 1.25, edge: .4, grip: .42, px: -.1, py: .04, pz: -.06, both: 0, offX: .72, offY: 1.3, offZ: -.12,
  hipX: 0, hipY: .9, hipZ: -.08, hipYaw: -.42, twist: -.4, lean: -.16, roll: .08, look: .42, nod: .04, step: .24, spread: .2, tilt: 0, heel: 0,
}
/** Low at the side with the legs gathered under it, for one long pull up and over. */
const LOW: Partial<Pose> = {
  ...HILT, az: -.95, el: .05, edge: .7, grip: .32, px: -.12, py: -.22, pz: .06, offX: .4, offY: 1.1, offZ: .2,
  hipX: -.02, hipY: .66, hipZ: 0, hipYaw: -.24, twist: -.16, lean: .2, roll: .04, look: .22, nod: -.1, step: .3, spread: .26, tilt: 0, heel: 0,
}

export const SHOWS: Record<SignatureId, Show> = {
  line: {
    drawn: DRAWN,
    legs: 'pose',
    active: [line.at / line.time, (line.at + line.runs) / line.time],
    move: {
      exact: .8,
      keys: [
        [0, DRAWN],
        // Falls forward off the front foot.
        [.9, { hipY: .68, hipZ: .12, lean: .6, nod: -.45, step: .56, heel: -.6, az: -2.6 }, slowOut],
        [1.3, { az: -1.5, grip: .3, py: -.12, hipYaw: -.1, twist: -.2, look: .1 }, even],
        // Out at arm's length the whole way, edge first.
        [2, { az: 1.45, el: -.04, grip: .62, px: 0, py: -.04, hipY: .6, hipZ: .2, hipYaw: .75, twist: .55, lean: .5, roll: -.16, look: -.5, nod: 0, step: -.62, spread: .26, heel: .7, offX: .5, offY: 1.05, offZ: -.4 }, even],
        // Skids to a stop with their back to all of it, and nothing moves.
        [2.2, { az: 1.75, hipY: .57, twist: .66 }, slowOut],
        [2.66, { az: 1.78, hipY: .575 }],
        // One flick, and it opens.
        [2.8, { az: 2.05, el: -.42, grip: .58, twist: .74, hipY: .6 }, slowOut],
        [3, { az: 2, el: -.4, hipY: .66, lean: .4 }],
      ],
    },
    trails: [{ from: 1.1, to: 2.05, inner: .8, rise: .5, reach: 3.1 }],
  },
  undertow: {
    drawn: CAST,
    legs: 'pose',
    active: [undertow.pulls / undertow.time, undertow.at / undertow.time],
    move: {
      exact: .7,
      keys: [
        [0, { ...CAST, turn: 0 }],
        [.45, { turn: .5, az: -1.6, el: .5, hipY: .74, lean: .16 }, slowOut],
        // Thrown wide and low, leaning away from the weight on the end of it.
        [1, { turn: 3, az: -.5, el: -.1, grip: .62, px: 0, py: -.06, pz: 0, hipY: .76, hipZ: 0, hipYaw: 0, twist: -.2, lean: -.06, roll: .3, look: .2, step: .3, spread: .3, offX: .72, offY: 1.24, offZ: -.1 }, even],
        // It has them. Everything after this is drawn in, down and close.
        [1.4, { turn: 6.4, az: -.9, el: -.24, grip: .5, hipY: .64, hipYaw: -.4, twist: -.5, lean: .42, roll: .1, look: .5, step: -.3, offX: .5, offY: 1, offZ: .3 }, slowOut],
        [1.76, { turn: 6.05, az: -2.3, el: -.1, grip: .3, px: -.16, py: -.14, hipY: .6, hipYaw: -.7, twist: -.8, lean: .5, roll: -.04, look: .7 }, slowOut],
        // The other way up: rising, and as fast as it goes.
        [2, { turn: 6.6, az: -.1, el: .02, grip: .64, px: 0, py: 0, hipY: .78, hipZ: .14, hipYaw: .4, twist: .1, lean: .3, look: 0, step: -.46, spread: .3, heel: .5, offX: .6, offY: 1.2, offZ: -.2 }, fling],
        [2.3, { turn: 11.6, az: 1.2, el: .32, hipY: .9, hipZ: .06, hipYaw: .3, twist: .5, lean: .05, roll: -.16, heel: .2 }, even],
        [2.5, { turn: Math.PI * 4, az: 1.75, el: .5, hipY: .78, twist: .66, step: -.4 }, slowOut],
        [3, { az: 1.7, el: .3, hipY: .78, hipYaw: .4, twist: .6, lean: .14, offX: .5, offY: 1.1, offZ: 0 }],
      ],
    },
    trails: [{ from: .5, to: 1.3, inner: 1.1, rise: .4, reach: 3.3 }, { from: 1.86, to: 2.4, inner: .8, rise: .7, reach: 3.7 }],
  },
  wings: {
    drawn: SPREAD,
    legs: 'step',
    active: [wings.at / wings.time, (wings.at + .1) / wings.time],
    move: {
      exact: .5,
      leap: { height: .32, land: 1.05 },
      keys: [
        [0, SPREAD],
        // Draws itself in, the way a bird does before the downstroke.
        [.62, { az: -2.2, el: .95, px: -.14, hipY: .82, hipZ: -.16, hipYaw: -.7, twist: -.8, lean: -.2, roll: .2, look: .6, offX: .3, offY: 1.3, offZ: .5, step: .1 }, slowOut],
        [1, { az: -.1, el: .06, edge: FLAT, grip: .64, px: 0, py: 0, pz: 0, hipY: .78, hipZ: .2, hipYaw: .4, twist: .05, lean: .3, roll: 0, look: 0, nod: -.12, step: -.5, spread: .26, offX: .66, offY: 1.3, offZ: .2, heel: .4 }, fling],
        // Both arms flung wide open, and it leaves them.
        [2, { az: 1.5, el: .4, hipY: .86, hipYaw: .8, twist: .5, lean: -.04, roll: -.1, look: -.5, offX: .9, offY: 1.36, offZ: -.35 }, { arms: (k) => 1 - (1 - k) ** 1.7, hips: lead(1), sink: lead(1), body: lead(1) }],
        [2.3, { az: 1.85, el: .62, hipY: .88, twist: .66, lean: -.1 }, slowOut],
        [3, { az: 1.8, el: .4, hipY: .84, twist: .55, lean: .06, offX: .6, offY: 1.1, offZ: -.1 }],
      ],
    },
    trails: [{ from: .7, to: 2, inner: .8, rise: .7, reach: 3 }],
  },
  upheaval: {
    drawn: LOW,
    legs: 'step',
    active: [upheaval.at / upheaval.time, (upheaval.at + .09) / upheaval.time],
    move: {
      exact: .3,
      leap: { height: .5, land: 1 },
      keys: [
        // It is carried low, so the legs gather under it first, and then it comes up past the side in one long pull.
        [0, { ...LOW, el: -.2, hipY: .8, hipZ: -.06, lean: .04, nod: .02 }],
        [.24, { el: LOW.el, hipY: LOW.hipY, hipZ: LOW.hipZ, lean: LOW.lean, nod: LOW.nod }, slowOut],
        [.5, { az: -.5, el: 1.3, edge: .3, grip: .5, py: 0, pz: .04, hipY: .8, lean: -.1 }, even],
        // Up with the whole body, and over the head it turns to look at the floor.
        [.76, { az: -.1, el: 2, edge: 0, grip: .62, py: .16, hipY: 1.04, hipZ: -.04, hipYaw: -.3, lean: -.42, nod: .14, step: .14, heel: -.5 }, slowOut],
        [.84, { el: 1.95, lean: -.45 }],
        // Straight down into it, and on to one knee behind it.
        [1, { az: 0, el: -.72, grip: .56, py: .16, pz: .1, hipX: 0, hipY: .54, hipZ: .2, hipYaw: .1, twist: .04, lean: .74, roll: 0, look: 0, nod: -.3, step: -.62, spread: .28, heel: .8 }, { arms: (k) => k ** 1.8, hips: lead(1.6), sink: lead(1.2), body: lead(1.5) }],
        [2, { el: -.8, py: .1, hipY: .5, lean: .8 }, slowOut],
        // Hangs on to it while the floor goes.
        [2.55, { el: -.78, hipY: .5, nod: .05 }],
        [3, { el: -.5, grip: .5, py: 0, pz: 0, hipY: .76, hipZ: -.02, lean: .5, nod: 0, step: -.4, heel: .3 }],
      ],
    },
    trails: [{ from: .84, to: 1.05, inner: .9, rise: .85, reach: 3.2 }],
  },
  millstone: {
    drawn: LOW,
    legs: 'pose',
    active: [millstone.turns[0].at / millstone.time, millstone.turns[2].at / millstone.time],
    move: {
      exact: .6,
      keys: [
        [0, { ...LOW, el: -.2, hipY: .8, hipZ: -.06, lean: .04, nod: .02, turn: 0 }],
        // Wound up away from it, low, with the weight already on the far foot.
        [.5, { turn: -.5, az: -1.7, el: -.02, edge: FLAT, grip: .5, px: -.06, py: -.12, pz: 0, hipY: .68, hipYaw: -.4, twist: -.5, lean: .2, step: .2, spread: .34 }, slowOut],
        // Out at arm's length and level, and the body hangs back against the weight of it. Each turn is a little faster and lower than the one before.
        [1, { turn: 3, az: -.3, el: -.02, grip: .64, px: 0, py: -.08, hipY: .74, hipZ: -.1, hipYaw: 0, twist: -.2, lean: -.16, roll: .1, look: .2, nod: .06, step: .26, heel: .3 }, even],
        [1.5, { turn: 9.2, az: -.1, el: -.04, hipY: .7, hipZ: -.14, lean: -.22, roll: .14, step: -.26, heel: -.3 }, even],
        [2, { turn: 15.6, az: .3, el: 0, grip: .68, hipY: .66, hipZ: -.16, lean: -.26, roll: .06, twist: .2, step: .3, heel: .3 }, even],
        // The last of it drives the point into the floor beside them, and they lean on it.
        [2.24, { turn: Math.PI * 6 - .2, az: .9, el: .2, hipY: .82, lean: 0, twist: .5 }, even],
        [2.42, { turn: Math.PI * 6, az: .5, el: -.72, edge: 0, grip: .54, py: .12, pz: .08, hipY: .58, hipZ: .12, hipYaw: .2, twist: .2, lean: .56, roll: 0, look: 0, nod: -.2, step: -.5, heel: .7 }, slowOut],
        [2.7, { hipY: .56, lean: .58 }],
        [3, { el: -.5, grip: .5, py: 0, pz: 0, hipY: .78, hipZ: 0, lean: .4, nod: 0, step: -.35, heel: .3 }],
      ],
    },
    trails: [{ from: .62, to: 1.24, inner: 1, rise: .3, reach: 3.5 }, { from: 1.26, to: 1.74, inner: 1, rise: .3, reach: 3.7 }, { from: 1.76, to: 2.3, inner: .9, rise: .4, reach: 4.1 }],
  },
  headsman: {
    drawn: LOW,
    legs: 'step',
    active: [headsman.at / headsman.time, (headsman.at + .09) / headsman.time],
    move: {
      exact: .3,
      leap: { height: 1.55, land: 1 },
      keys: [
        [0, { ...LOW, el: -.2, hipY: .8, hipZ: -.06, lean: .04, nod: .02 }],
        [.22, { el: .1, hipY: .6, lean: .3, nod: -.2, step: .34, heel: -.4 }, slowOut],
        // Off the floor with the knees up, and the whole length of it goes over the back.
        [.56, { az: -.3, el: 1.7, edge: .2, grip: .52, px: -.04, py: .06, pz: 0, hipY: 1.02, hipZ: 0, lean: -.2, nod: .1, step: .4, spread: .22, heel: -.6 }, even],
        [.8, { az: 0, el: 2.6, edge: 0, grip: .6, px: 0, py: .2, pz: -.04, hipY: 1.06, hipZ: -.08, hipYaw: 0, twist: 0, lean: -.5, nod: .3, step: .36, heel: -.5 }, slowOut],
        [.86, { el: 2.66, lean: -.54 }],
        // Everything folds forward at once.
        [1, { az: 0, el: -.8, grip: .58, py: .14, pz: .14, hipX: 0, hipY: .52, hipZ: .22, twist: 0, lean: .74, roll: 0, look: 0, nod: -.4, step: -.66, spread: .3, heel: .9 }, { arms: (k) => k ** 1.7, hips: lead(1.5), sink: lead(1.15), body: lead(1.4) }],
        // A dead stop. Nothing moves until it is pulled out.
        [2, { el: -.84, hipY: .5, lean: .78 }, slowOut],
        [2.6, { el: -.83, hipY: .5 }],
        [3, { el: -.5, grip: .5, py: 0, pz: 0, hipY: .76, hipZ: -.02, lean: .5, nod: 0, step: -.4, heel: .3 }],
      ],
    },
    trails: [{ from: .86, to: 1.05, inner: .8, rise: .95, reach: 3.3 }],
  },
}
