import type { Level } from '../render/gear/look.ts'
import { ATTACKS, ATTACKS_OF } from '../sim/foes.ts'
import { TROVES } from '../sim/loot.ts'
import { type RegionId, REGIONS } from '../sim/regions.ts'
import type { BossKind } from '../sim/run.ts'
import type { Tune } from '../sim/tune.ts'
import { type Item, takenWith } from './items.ts'
import { armour, having, type Profile } from './profile.ts'

/** What the boss of a region does to someone in what they wear, worked out whenever it is asked for. Nothing is shut to anyone who is not ready for it. */
export type Ready = {
  /** Who it is about, as in "the Doorkeeper". */
  boss: string
  /** How many of its blows fell this hero. */
  blows: number
}

const gearOf = (region: RegionId) => Object.values(REGIONS[region].troves).flatMap((trove) => TROVES[trove] as readonly string[] as readonly Item[])
/** Someone with the region's own set, sword and gun, and nothing else. At the temper its boss asks for, unless it is said. */
export const madeFor = (region: RegionId, level = (REGIONS[region].boss?.temper ?? 1) as Level) => having(gearOf(region), level)

/** The harm of a blow in the middle of all a boss does. */
const blowOf = (boss: BossKind) => { const all = ATTACKS_OF[boss].map((id) => ATTACKS[id]).filter((a) => a.reach).map((a) => a.damage).sort((a, b) => a - b); return all[all.length >> 1] }

export function readyFor(p: Profile, region: RegionId, tune: Pick<Tune, 'health' | 'enemyDamage'>): Ready | null {
  const { boss, foes, floors } = REGIONS[region]
  if (!boss) return null
  return { boss: boss.name, blows: Math.ceil(tune.health / (blowOf(boss.kind) * foes.damage * floors.at(-1)!.damage * tune.enemyDamage * takenWith(armour(p))) - 1e-9) }
}
