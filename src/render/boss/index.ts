import { bull } from './bull'
import { ferryman } from './ferryman'
import type { Look } from './figure'
import { knocker } from './knocker'

export { Figure } from './figure'

/** The three looks for the Doorkeeper, to choose from. */
export const LOOKS: Record<'A' | 'B' | 'C', Look> = { A: bull, B: knocker, C: ferryman }
/** The one the game draws, until Aidan confirms it. Only A has finished poses. */
export const SHOWN: Look = LOOKS.A
