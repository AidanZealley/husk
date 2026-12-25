import { entry } from '../render/gear/catalogue.ts'
import type { Level } from '../render/gear/look.ts'
import { ATTACKS } from '../sim/foes.ts'
import { TROVES } from '../sim/loot.ts'
import { type RegionId, REGIONS } from '../sim/regions.ts'
import type { Tune } from '../sim/tune.ts'
import { type Item, setOf, takenWith, worthOf } from './items.ts'
import { armour, having, heldIn, ownedOf, type Profile } from './profile.ts'

/** How ready someone is for the boss of a region, worked out from what they own whenever it is asked for. Nothing is shut to anyone who is not. */
export type Ready = {
  /** Who it is about, as in "the Doorkeeper". */
  boss: string
  /** How far armour and sword have come towards what the boss asks for, from 0 to 1. */
  armour: number
  sword: number
  /** How many of its blows fell this hero. */
  blows: number
  /** What to do next, or null when they are ready. */
  next: string | null
}

const gearOf = (region: RegionId) => Object.values(REGIONS[region].troves).flatMap((trove) => TROVES[trove] as readonly string[] as readonly Item[])
/** Someone with the region's own set, sword and gun, and nothing else. At the temper its boss asks for, unless it is said. */
export const madeFor = (region: RegionId, level = (REGIONS[region].boss?.temper ?? 1) as Level) => having(gearOf(region), level)

/** The harm of a blow in the middle of all it does. */
const BLOW = Object.values(ATTACKS).map((a) => a.damage).sort((a, b) => a - b)[Object.keys(ATTACKS).length >> 1]

export function readyFor(p: Profile, region: RegionId, tune: Pick<Tune, 'health' | 'enemyDamage'>): Ready | null {
  const { boss, foes, troves } = REGIONS[region]
  if (!boss) return null
  const asks = madeFor(region)
  const set = TROVES[troves.set] as readonly string[] as readonly Item[]
  const { name } = entry(setOf(set[0]))
  const owned = ownedOf(p, set).length
  const share = Math.min(1, armour(p) / armour(asks))
  const inHand = (of: Profile) => { const item = heldIn(of, 'weapon'); return worthOf(item, of.owned[item]) }
  const sword = Math.min(1, inHand(p) / inHand(asks))
  const next = share < 1 ? (owned < set.length ? `Find all of ${name} first. You have ${owned} of ${set.length}` : `Temper your ${name} to ${boss.temper} first`)
    : sword < 1 ? `Temper your sword to ${boss.temper} first` : null
  return { boss: boss.name, armour: share, sword, blows: Math.ceil(tune.health / (BLOW * foes.damage * tune.enemyDamage * takenWith(armour(p))) - 1e-9), next }
}
/** As in "The Doorkeeper fells you in 2 blows." */
export const warningOf = ({ boss, blows }: Ready) => `${boss[0].toUpperCase()}${boss.slice(1)} fells you in ${blows === 1 ? 'one blow' : `${blows} blows`}.`
