import type { WorksKind } from '../../../sim/run'
import type { Design } from '../kit'
import { bear } from './bear'
import { boar } from './boar'
import { briarling } from './briarling'
import { doe } from './doe'
import { hound } from './hound'
import { owl } from './owl'
import { toad } from './toad'
import { tortoise } from './tortoise'
import { wasp } from './wasp'

/** Who lives in the Overgrown Works. */
export const WORKS: Record<WorksKind, Design> = { briarling, wasp, owl, bear, boar, tortoise, toad, doe, hound }
