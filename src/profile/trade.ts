import { entry } from '../render/gear/catalogue.ts'
import type { Level } from '../render/gear/look.ts'
import { TROVES } from '../sim/loot.ts'
import { REGIONS } from '../sim/regions.ts'
import { random } from '../sim/math.ts'
import { type Cost, type Item, type Material, MATERIALS, setOf } from './items.ts'
import type { Profile } from './profile.ts'

/** What the trader has. It is worked out from the profile whenever it is asked for, and never stored. */

export type Offer = {
  /** Its place on the counter, from 0. */
  n: number
  /** Names the seed, the place and what is in it, so that a press meant for something else is never honoured. */
  id: string
  cost: Cost
  gives:
    | { kind: 'piece'; item: Item }
    /** What is in it is only said once it is bought. Until then there is only its class. */
    | { kind: 'sealed'; item: Item; temper: Level; holds: string }
    | { kind: 'swap'; stuff: Cost }
}

/** Everything the trader charges, and what comes back. */
const PRICES = {
  piece: { ore: 60, cores: 1 },
  sealed: { ore: 80 },
  /** Out and back again always costs something, so there is nothing to be made by going round. */
  swaps: [[{ ore: 40 }, { cores: 1 }], [{ cores: 1 }, { ore: 25 }]],
} as const
/** A sealed find is further on than copies can bring anything, because nobody can choose it. */
const SEALED: Level = 3

function shuffled<T>(s: { rng: number }, all: readonly T[]) {
  const out = [...all]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

/**
 * The three offers, all of the region the last dive was in. A piece of its set that the player does not have yet, while there is one, so bad luck has an end. A sealed
 * find. And one material for the other. Only what the player has can change them, and only for the better: a piece found since makes room for one that was not.
 */
export function offersOf({ stall, owned, bag }: Pick<Profile, 'stall' | 'owned' | 'bag'>): Offer[] {
  const s = { rng: stall.seed ^ 0x7ade }
  const { set, arms: held } = REGIONS[stall.region].troves
  const [SET, ARMS] = [TROVES[set], TROVES[held]] as unknown as [Item[], Item[]]
  const [pieces, arms, hides] = [shuffled(s, SET), random(s) < 0.4, random(s)]
  const [from, to] = PRICES.swaps[random(s) < 0.65 ? 0 : 1]
  const piece = pieces.find((item) => !owned[item] && !bag.some((f) => f.item === item))
  const inside = arms ? ARMS : SET
  // Of a kind that can still be raised, while there is one.
  const useful = inside.filter((item) => (owned[item] ?? 0) < SEALED)
  const pool = useful.length ? useful : inside
  const all: (Omit<Offer, 'n' | 'id'> | null)[] = [
    piece ? { cost: PRICES.piece, gives: { kind: 'piece', item: piece } } : null,
    { cost: PRICES.sealed, gives: { kind: 'sealed', item: pool[Math.floor(hides * pool.length)], temper: SEALED, holds: arms ? 'A sword or a gun' : `A piece of ${entry(setOf(SET[0])).name}` } },
    { cost: from, gives: { kind: 'swap', stuff: to } },
  ]
  return all.flatMap((offer, n) => (offer && !stall.taken.includes(n) ? [{ ...offer, n, id: `${stall.seed}:${n}:${'item' in offer.gives ? offer.gives.item : MATERIALS.filter((m: Material) => m in from).join()}` }] : []))
}
