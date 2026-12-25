import type { SpellId } from '../../sim/spells'
import { SPELLS } from '../../sim/spells'
import { type Act, all, lead, type Pose, slowOut } from '../swings'

/**
 * What the body does for a spell. It is all in the left arm and the back, so that the legs can walk under it and the sword waits where it is.
 * `aim` is held for as long as the button is, and beat 1 of `move` is the instant it leaves the hand.
 */
type Show = { aim: Partial<Pose>; move: Act; active: readonly [number, number] }
const quick = { arms: (k: number) => k ** 1.6, hips: lead(1.8), sink: lead(1.6), body: lead(1.3) }
const slow = all((k: number) => k * k * (3 - 2 * k))
const beats = (id: SpellId, holds = 0.05): readonly [number, number] => [SPELLS[id].at / SPELLS[id].time, (SPELLS[id].at + holds) / SPELLS[id].time]

/** Drawn back beside the head, like a whip about to be cracked. */
const COCKED: Partial<Pose> = { draw: 1, both: 0, pitch: 0.7, offX: 0.44, offY: 1.52, offZ: -0.02, twist: 0.42, hipYaw: 0.18, lean: -0.08, roll: 0.05, look: -0.4, step: -0.12 }
/** Held flat over the floor out ahead, as if there were already something turning under it. */
const HOVER: Partial<Pose> = { draw: 1, both: 0, pitch: -0.5, offX: 0.26, offY: 1.22, offZ: 0.6, twist: -0.3, hipYaw: -0.08, lean: 0.12, look: 0.24, nod: 0.08 }
/** Straight up, and leaning back from what is coming. */
const RAISED: Partial<Pose> = { draw: 1, both: 0, pitch: 1.3, offX: 0.3, offY: 1.86, offZ: 0.16, twist: 0.1, hipYaw: 0.05, lean: -0.16, look: -0.1, nod: -0.12, hipY: 0.95 }

export const CASTS: Record<SpellId, Show> = {
  lash: {
    aim: COCKED, active: beats('lash'),
    move: { keys: [
      [0, COCKED],
      // The hips are through before the hand is, and it stops dead at arm's length.
      [1, { pitch: 0, offX: 0.02, offY: 1.24, offZ: 0.86, twist: -0.62, hipYaw: -0.26, lean: 0.32, roll: -0.08, look: 0.62, hipY: 0.86, step: 0.4 }, quick],
      [2, { offZ: 0.88, lean: 0.35 }],
      [3, { pitch: 0.25, offX: 0.16, offY: 1.12, offZ: 0.6, twist: -0.3, hipYaw: -0.1, lean: 0.12, roll: 0, look: 0.28, hipY: 0.93, step: 0.16 }, slowOut],
    ] },
  },
  gyre: {
    aim: HOVER, active: beats('gyre', 0.08),
    move: { keys: [
      [0, HOVER],
      // Once round overhead, and the whole back goes with it.
      [.5, { pitch: 0.9, offX: 0.5, offY: 1.72, offZ: 0.1, twist: 0.4, hipYaw: 0.2, lean: -0.14, roll: 0.14, look: -0.34, hipY: 0.96 }, slow],
      [1, { pitch: -0.6, offX: -0.12, offY: 1.18, offZ: 0.68, twist: -0.62, hipYaw: -0.3, lean: 0.3, roll: -0.12, look: 0.6, hipY: 0.84, step: 0.3 }, quick],
      [2, { offX: -0.16, offY: 1.1, twist: -0.68 }],
      [3, { pitch: 0, offX: 0.2, offY: 1.05, offZ: 0.5, twist: -0.26, hipYaw: -0.1, lean: 0.1, roll: 0, look: 0.24, hipY: 0.93, step: 0.12 }, slowOut],
    ] },
  },
  cinder: {
    aim: RAISED, active: beats('cinder', 0.07),
    move: { keys: [
      [0, RAISED],
      [.35, { offY: 1.92, lean: -0.22, hipY: 0.97 }, slowOut],
      // Pulls it down out of the sky with all of their weight.
      [1, { pitch: -0.7, offX: 0.18, offY: 0.86, offZ: 0.56, twist: -0.4, hipYaw: -0.12, lean: 0.5, look: 0.34, nod: -0.24, hipY: 0.74, step: 0.36, spread: 0.2 }, quick],
      [2, { offY: 0.82, hipY: 0.72 }],
      [3, { pitch: 0, offX: 0.24, offY: 1.02, offZ: 0.5, twist: -0.2, hipYaw: -0.06, lean: 0.12, look: 0.16, nod: 0, hipY: 0.92, step: 0.14, spread: 0.13 }, slowOut],
    ] },
  },
}
