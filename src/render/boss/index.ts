import { bull } from './bull'
import { ferryman } from './ferryman'
import type { BossKind } from '../../sim/run'
import type { Look } from './figure'
import { knocker } from './knocker'
import { stag } from './stag'

export { Figure } from './figure'

/** The three looks for the Doorkeeper, to choose from. */
export const LOOKS: Record<'A' | 'B' | 'C', Look> = { A: bull, B: knocker, C: ferryman }
/** The body of each boss, whatever its poses are made of. The Doorkeeper's is on trial until Aidan confirms it, and only A has finished poses. */
export const SHOWN: Record<BossKind, Look<string, any>> = { doorkeeper: LOOKS.A, stag }
