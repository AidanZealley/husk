import { type Feel, trial, type WeaponId } from '../sim/weapons'
import { all, FLAT, HILT, lead, type Move, type Pose, type Ready, SHOULDERED, slowOut, type Stance, STANCES } from './swings'

/**
 * Two ways for the quick sword to cut, and for both swords to stand ready, tried beside how it is now. Once Aidan has picked, move the
 * winner into `swings.ts` and remove this file, `trial` in `sim/weapons.ts`, and the setting.
 */

/** Bursts out of the hit-stop, and is spent by the end of the arc. */
const through = all((k: number) => 1 - (1 - k) ** 1.7)
/** The hips are there first and the blade is flung after them. */
const fling = { arms: (k: number) => k ** 1.7, hips: lead(1.9), sink: lead(1.7), body: lead(1.25) }

// -------------------------------------------------------------------- how the quick sword cuts

/** A: wide, in one hand. Level across, then back the other way and up. */
const WIDE: Move[] = [
  {
    exact: 0.5,
    keys: [
      // Coils over the back foot with the arm drawn in.
      [0, { az: -2.2, el: 0.3, edge: FLAT, grip: 0.44, px: 0, py: -0.04, pz: 0, offX: 0.3, offY: 1.22, offZ: 0.5, hipX: -0.06, hipY: 0.84, hipZ: -0.14, hipYaw: -0.6, twist: -0.8, lean: 0.04, roll: 0.16, look: 0.35, nod: -0.05, step: 0.12, spread: 0.2, tilt: 0, heel: 0 }],
      [0.5, { az: -2.55, el: 0.36, hipZ: -0.2, hipYaw: -0.7, twist: -0.95, roll: 0.22 }],
      // Steps out on the left foot. This is the frame the hit-stop holds: arm long, blade in the enemy.
      [1, { az: -0.2, el: 0, grip: 0.62, hipX: 0.05, hipY: 0.74, hipZ: 0.2, hipYaw: 0.5, twist: 0.02, lean: 0.34, roll: -0.12, look: 0, step: 0.62, offX: 0.55, offY: 1.1, offZ: -0.1, heel: -0.5 }, fling],
      [2, { az: 1.95, el: -0.16, hipYaw: 0.72, twist: 0.75, lean: 0.38, roll: -0.24, look: -0.25, offX: 0.5, offY: 1.05, offZ: -0.4 }, through],
      // Stops dead at the end of the arm, and stays.
      [2.25, { az: 2.35, el: -0.26, hipYaw: 0.8, twist: 0.9 }, slowOut],
      [3, { az: 2.25, el: -0.3, hipY: 0.78, twist: 0.82 }],
    ],
    trail: { from: 0.72, to: 2, inner: 0.8, rise: 0.55 },
  },
  {
    exact: 0.5,
    keys: [
      [0, { az: 2.4, el: -0.36, edge: -FLAT, grip: 0.42, px: 0, py: -0.06, pz: 0, offX: 0.5, offY: 1.1, offZ: -0.3, hipX: 0.06, hipY: 0.74, hipZ: 0, hipYaw: 0.75, twist: 0.95, lean: 0.4, roll: -0.22, look: -0.4, nod: 0, step: 0.4, spread: 0.2, tilt: 0, heel: 0 }],
      [0.5, { az: 2.65, el: -0.42, hipY: 0.7, hipYaw: 0.85, twist: 1.05 }],
      // Back the other way and up, stepping through on the right foot and opening the chest.
      [1, { az: 0.15, el: 0.06, grip: 0.64, hipX: -0.05, hipY: 0.8, hipZ: 0.18, hipYaw: -0.35, twist: 0, lean: 0.2, roll: 0.05, look: 0, step: -0.55, offX: 0.6, offY: 1.15, offZ: 0, heel: 0.5 }, fling],
      [2, { az: -1.8, el: 0.55, hipY: 0.88, hipYaw: -0.68, twist: -0.72, lean: -0.04, roll: 0.2, look: 0.3, offX: 0.62, offY: 1.2, offZ: 0.1 }, through],
      [2.25, { az: -2.2, el: 0.75, hipY: 0.9, twist: -0.88, lean: -0.1 }, slowOut],
      [3, { az: -2.1, el: 0.7, hipY: 0.89, twist: -0.8 }],
    ],
    trail: { from: 0.72, to: 2, inner: 0.8, rise: 0.45 },
  },
]
const GRIP: Partial<Pose> = { both: 1, right: 0.04, left: -0.22 }
/** B: chopped down from the shoulder in both hands, then a low sweep back. */
const STEEP: Move[] = [
  {
    exact: 0.5,
    keys: [
      // Up over the right shoulder in both hands, standing tall.
      [0, { ...GRIP, az: -1.1, el: 1.15, edge: 0.7, grip: 0.4, px: 0, py: 0, pz: 0, hipX: -0.04, hipY: 0.96, hipZ: -0.1, hipYaw: -0.35, twist: -0.45, lean: -0.12, roll: 0.14, look: 0.2, nod: 0, step: 0.1, spread: 0.18, tilt: 0, heel: 0 }],
      [0.5, { az: -1.75, el: 1.2, hipY: 0.98, hipZ: -0.14, hipYaw: -0.42, twist: -0.55, lean: -0.2 }],
      // Everything drops onto the front foot with it.
      [1, { az: -0.12, el: 0.14, edge: 0.8, grip: 0.58, hipX: 0.05, hipY: 0.74, hipZ: 0.2, hipYaw: 0.25, twist: 0, lean: 0.5, roll: -0.1, look: 0, nod: -0.15, step: 0.6, heel: -0.5 }, fling],
      [2, { az: 1.05, el: -0.36, grip: 0.5, hipY: 0.7, hipYaw: 0.45, twist: 0.5, lean: 0.62, roll: -0.2, look: -0.15 }, through],
      [2.25, { az: 1.3, el: -0.38, twist: 0.6, lean: 0.66 }, slowOut],
      [3, { az: 1.3, el: -0.34, hipY: 0.72, lean: 0.58 }],
    ],
    trail: { from: 0.66, to: 2, inner: 0.8, rise: 0.62 },
  },
  {
    exact: 0.5,
    keys: [
      [0, { ...GRIP, az: 1.9, el: -0.3, edge: -FLAT, grip: 0.44, px: 0, py: -0.06, pz: 0, hipX: 0.06, hipY: 0.7, hipZ: 0, hipYaw: 0.7, twist: 0.8, lean: 0.45, roll: -0.2, look: -0.35, nod: 0, step: 0.4, spread: 0.24, tilt: 0, heel: 0 }],
      [0.5, { az: 2.3, el: -0.22, hipY: 0.68, hipYaw: 0.8, twist: 0.95 }],
      // Level and low, with the whole body turning under it.
      [1, { az: 0.2, el: -0.06, grip: 0.58, hipX: -0.04, hipY: 0.7, hipZ: 0.16, hipYaw: -0.4, twist: 0.05, lean: 0.4, roll: 0, look: 0, step: -0.5, heel: 0.5 }, fling],
      [2, { az: -1.85, el: 0.02, hipY: 0.72, hipYaw: -0.85, twist: -0.8, lean: 0.3, roll: 0.16, look: 0.35 }, through],
      [2.25, { az: -2.25, el: 0.06, hipYaw: -0.92, twist: -0.95 }, slowOut],
      [3, { az: -2.15, el: 0.04, hipY: 0.77 }],
    ],
    trail: { from: 0.72, to: 2, inner: 0.8, rise: 0.55 },
  },
]
// -------------------------------------------------------------------- how both swords stand ready

/** Held low in front, with the point toward the enemy, rocking from one leg to the other. */
const LOW: Ready = {
  calm: { hipY: 0.985, spread: 0.2, step: 0.1, hipYaw: -0.12, twist: -0.1, lean: 0.03, look: 0.06, az: -0.42, el: -0.33, edge: 1.2, grip: 0.06, px: -0.17, py: -0.56, pz: 0.08, offX: 0.36, offY: 0.86, offZ: 0.1 },
  tense: { hipY: 0.86, spread: 0.25, step: 0.2, hipYaw: -0.3, twist: -0.2, lean: 0.24, nod: -0.12, look: 0.16, az: -0.3, el: -0.2, edge: 1.2, grip: 0.16, px: -0.16, py: -0.5, pz: 0.12, offX: 0.42, offY: 1.06, offZ: 0.26 },
  shift: { hipX: 0.1, tilt: 0.1, roll: -0.11, hipYaw: 0.07, twist: 0.13, look: -0.08, az: 0.2, el: 0.05, py: 0.02, offX: 0.03, offZ: -0.05, heel: -0.16 },
  beat: [4.6, 2.3],
  reach: [1.15, 0.85],
}
/** Side on, with the blade drawn back behind the hip, rocking from the back foot to the front one. */
const COILED: Ready = {
  calm: { hipY: 0.985, spread: 0.18, step: 0.14, hipYaw: -0.3, twist: -0.08, lean: 0.02, look: 0.22, az: -2.1, el: -0.33, edge: 0.5, grip: 0.12, px: -0.16, py: -0.52, pz: 0, offX: 0.34, offY: 0.9, offZ: 0.16 },
  tense: { hipY: 0.84, spread: 0.2, step: 0.3, hipYaw: -0.6, twist: -0.25, lean: 0.16, nod: -0.05, look: 0.45, az: -2.3, el: -0.24, edge: 0.5, grip: 0.24, px: -0.1, py: -0.48, pz: 0, offX: 0.22, offY: 1.18, offZ: 0.44 },
  shift: { hipX: 0.055, hipZ: 0.1, tilt: 0.06, roll: -0.07, lean: 0.08, hipYaw: 0.08, twist: 0.1, look: -0.08, az: 0.18, el: -0.07, offY: -0.03, offZ: 0.05, heel: -0.2 },
  beat: [4.8, 2.1],
  reach: [1.15, 0.9],
}

/** The heavy sword held low in both hands, with its point a little off the floor. */
const HEAVY_LOW: Ready = {
  calm: { ...HILT, hipY: 0.98, spread: 0.22, step: 0.1, hipYaw: -0.2, twist: -0.2, lean: 0.08, look: 0.12, az: -0.55, el: -0.32, edge: 1.1, grip: 0.24, px: -0.04, py: -0.56, pz: 0.06 },
  tense: { ...HILT, hipY: 0.84, spread: 0.27, step: 0.22, hipYaw: -0.4, twist: -0.3, lean: 0.2, nod: -0.08, look: 0.24, az: -0.45, el: -0.26, edge: 1.1, grip: 0.32, px: -0.02, py: -0.5, pz: 0.08 },
  shift: { hipX: 0.1, tilt: 0.09, roll: -0.1, hipYaw: 0.07, twist: 0.12, look: -0.09, az: 0.2, el: 0.04, heel: -0.16 },
  beat: [5.4, 2.9],
  reach: [1.1, 0.85],
  spare: SHOULDERED,
}
/** On the shoulder at ease, and lifted off it in both hands when enemies come. */
const HEAVY_HIGH: Ready = {
  calm: { ...SHOULDERED, hipY: 1, spread: 0.2, step: 0.12, hipYaw: -0.25, twist: -0.05, lean: -0.02, roll: 0.03, look: 0.15, offX: 0.32, offY: 0.86, offZ: 0.1 },
  tense: { ...HILT, hipY: 0.85, spread: 0.22, step: 0.3, hipYaw: -0.55, twist: -0.3, lean: 0.14, look: 0.42, az: 0.35, el: 1.95, edge: 0.3, grip: 0.16, px: -0.27, py: -0.24, pz: 0.2 },
  shift: { hipX: 0.065, hipZ: 0.09, tilt: 0.07, roll: -0.08, lean: 0.06, hipYaw: 0.08, twist: 0.1, look: -0.08, az: 0.05, el: -0.08, heel: -0.2 },
  beat: [5.6, 2.7],
  reach: [1.2, 0.9],
  spare: SHOULDERED,
}

const { sword, heavy } = STANCES
const slam = sword.moves[2]
const TRIALS: Record<Exclude<Feel, 'now'>, Partial<Record<WeaponId, Stance>>> = {
  a: { sword: { ...sword, ready: COILED, moves: [...WIDE, slam] }, heavy: { ...heavy, ready: HEAVY_LOW, point: 2.15 } },
  b: { sword: { ...sword, ready: LOW, moves: [...STEEP, slam] }, heavy: { ...heavy, ready: HEAVY_HIGH, point: 2.15 } },
}
/** How the hero stands and strikes with a class of weapon, in whichever way is being tried. */
export const stanceOf = (weapon: WeaponId): Stance => (trial.feel === 'now' ? undefined : TRIALS[trial.feel][weapon]) ?? STANCES[weapon]
