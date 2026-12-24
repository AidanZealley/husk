import { bull } from './bull'
import { ferryman } from './ferryman'
import type { AttackId, Look } from './figure'
import { knocker } from './knocker'

export { Figure, outline } from './figure'

/** The three looks for the Doorkeeper, to choose from. */
export const LOOKS: Record<'A' | 'B' | 'C', Look> = { A: bull, B: knocker, C: ferryman }

/**
 * The same three attacks for every look. Times are in seconds from the start of the attack, distances in metres.
 * `hits` is when the blow lands, and the warning fills up to that instant.
 */
export const ATTACKS: Record<AttackId, { hits: number; lasts: number; warn: { shape: 'round'; reach: number; ahead: number; locks?: number } | { shape: 'lane'; length: number; width: number; time: number } }> = {
  /** Drives the door's foot into the floor. Dash out of the ring. */
  knock: { hits: 1.2, lasts: 2.5, warn: { shape: 'round', reach: 4.6, ahead: 0 } },
  /** Runs behind the door. Step out of its path. */
  charge: { hits: 1.14, lasts: 3.1, warn: { shape: 'lane', length: 10, width: 3, time: 0.76 } },
  /** Follows the hero, stops, then falls there and sticks. Step out, then strike. */
  wedge: { hits: 1.36, lasts: 4.4, warn: { shape: 'round', reach: 2.1, ahead: 4.1, locks: 0.8 } },
}
