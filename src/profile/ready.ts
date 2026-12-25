import { entry } from '../render/gear/catalogue.ts'
import { ATTACKS } from '../sim/foes.ts'
import { TROVES } from '../sim/loot.ts'
import { type RegionId, REGIONS } from '../sim/regions.ts'
import { damageOf, type Item, setOf, takenWith } from './items.ts'
import { armour, equipped, having, heldIn, ownedOf, type Profile } from './profile.ts'

/** How ready someone is for the boss of a region, and what to do about it. Worked out whenever it is asked for, from what they own. */

/** The region's own set, and its weapon and gun, as far tempered as its boss asks for. */
export const madeFor = (region: RegionId): Profile => {
  const { troves, boss } = REGIONS[region]
  return having([...TROVES[troves.set], ...TROVES[troves.arms]] as Item[], (boss?.temper ?? 1) as 1)
}
