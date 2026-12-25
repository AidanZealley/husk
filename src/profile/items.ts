import { type Arms, armsIn, ARSENAL, type Hand, HANDS, signatureIn } from '../render/arms/catalogue.ts'
import { entry, KNIGHTS, type KnightId } from '../render/gear/catalogue.ts'
import { type Level, type Slot, SLOTS } from '../render/gear/look.ts'
import { GUNS, SIGNATURES, WEAPONS } from '../sim/weapons.ts'
import type { Strength } from '../sim/strength.ts'

/** Everything that can be owned, as plain data: what each thing is called, and what it is worth. */

export type Place = Slot | Hand
export const PLACES: readonly Place[] = [...SLOTS, ...HANDS]
/** One piece of armour, weapon or gun: where it goes, and which it is. */
export type Item = `${Slot}/${KnightId}` | `weapon/${Arms['weapon']}` | `gun/${Arms['gun']}`

/** The pieces a set has. */
export const slotsOf = (set: KnightId) => SLOTS.filter((slot) => slot !== 'cloak' || !entry(set).noCloak)
export const piecesOf = (set: KnightId) => slotsOf(set).map((slot): Item => `${slot}/${set}`)
/** Weapons and guns in the house style. The ones made for earlier themes are only looks, and a staff waits for spells. */
export const armsOwnable = (hand: Hand) => armsIn(hand).filter(([, a]) => !a.early && a.class !== 'staff').map(([id]) => `${hand}/${id}` as Item)
export const ITEMS: readonly Item[] = [...KNIGHTS.flatMap(piecesOf), ...HANDS.flatMap(armsOwnable)]
export const isItem = (name: string): name is Item => (ITEMS as readonly string[]).includes(name)
/** A place with nothing in it, where the arming suit shows. It is there from the start, and is never found or owned. */
export type Bare = `${Slot}/bare`
export const bareOf = (place: Slot): Bare => `${place}/bare`
export const isBare = (item: string): item is Bare => idOf(item) === 'bare'
/** What a place can show. */
export type Shown = Item | Bare

export const placeOf = (item: string) => item.split('/')[0] as Place
export const idOf = (item: string) => item.split('/')[1]
export const isArm = (item: string) => (HANDS as readonly string[]).includes(placeOf(item))
/** The set a piece belongs to, or that a weapon suits. */
export const setOf = (item: Item): KnightId =>
  isArm(item) ? KNIGHTS.find((set) => entry(set).suits?.[placeOf(item) as Hand] === idOf(item)) ?? KNIGHTS[0] : (idOf(item) as KnightId)

export const PLACE_NAMES: Record<Place, string> = { helm: 'Helm', chest: 'Chest', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', cloak: 'Back', weapon: 'Sword', gun: 'Gun' }
const PIECES: Record<KnightId, Record<Slot, string>> = {
  thorn: { helm: 'Spire', chest: 'Twin horn', gloves: 'Swept cuffs', legs: 'Silver tassets', boots: 'Thorn greaves', cloak: '' },
  kestrel: { helm: 'Golden brow', chest: 'Pinions', gloves: 'Emerald cuffs', legs: 'Split mail', boots: 'Talons of gold', cloak: '' },
  rook: { helm: 'Silver mask', chest: 'Crimson mantle', gloves: 'Bladed cuffs', legs: 'Crimson tassets', boots: 'Pointed greaves', cloak: '' },
  // Its back stays bare.
  leather: { helm: 'War cap', chest: 'Waxed hide', gloves: 'Long cuffs', legs: 'Waxed skirt', boots: 'Tall boots', cloak: '' },
  hound: { helm: 'Snout', chest: 'Collar and shoulder', gloves: 'Forepaws', legs: 'Kennel skirt', boots: 'Runners', cloak: 'Kennel cloth' },
  drake: { helm: 'Young jaws', chest: 'Pale belly', gloves: 'Red knuckles', legs: 'Long tail', boots: 'Talons', cloak: 'Folded wing' },
  wyrm: { helm: 'Crown of the dead god', chest: 'Throat guard', gloves: 'Iron clutch', legs: 'Black scales', boots: 'Last step', cloak: 'Torn wings' },
}
const armOf = (item: Item) => Object.fromEntries(armsIn(placeOf(item) as Hand))[idOf(item)]
export const nameOf = (item: Item) => (isArm(item) ? armOf(item).name : PIECES[idOf(item) as KnightId][placeOf(item) as Slot])
/** What sort of thing it is, as in "Hound helm" or "Heavy sword". */
export function kindOf(item: Item) {
  if (placeOf(item) === 'weapon') return WEAPONS[ARSENAL.weapon[idOf(item) as Arms['weapon']].class].name
  if (placeOf(item) === 'gun') return GUNS[ARSENAL.gun[idOf(item) as Arms['gun']].class].name
  return `${entry(idOf(item) as KnightId).name} ${placeOf(item)}`
}
export const ideaOf = (item: Item) => (isArm(item) ? armOf(item).idea : '')
/** What a weapon does when it is held back and let go. */
export const heldFor = (item: Item) => (placeOf(item) === 'weapon' ? SIGNATURES[signatureIn(idOf(item) as Arms['weapon'])] : null)

// ------------------------------------------------------------------ what it is worth

/** Every number that says what gear is worth. */
const NUMBERS = {
  /** How many tempers higher each tier starts than the one before it. */
  tier: 4,
  /** Every so much armour halves how hard blows hurt. */
  halved: 15,
  /** What a piece still adds when there is a better one for the same place. */
  spare: 0.1,
  /** What each step multiplies the damage of a weapon or gun by. */
  damage: 1.25,
} as const
/** What a whole set can lend. Only one is in use at a time. One without numbers is still to be made. */
export const GIFTS: Record<KnightId, { text: string; gives?: Partial<Strength> }> = {
  thorn: { text: '' },
  kestrel: { text: '' },
  rook: { text: '' },
  leather: { text: 'Your dash comes back sooner', gives: { dashWait: 0.6 } },
  hound: { text: 'Hurt enemies take more from your gun', gives: { gunOnHurt: 1.35 } },
  drake: { text: 'The last blow of a chain burns' },
  wyrm: { text: 'A full charge looses a wave' },
}

const tierOf = (item: Item) => entry(setOf(item)).rung?.tier ?? 1
/** How good something is: its temper, and what its set starts with on top. For armour that is its armour. */
export const worthOf = (item: Item, level: Level) => level + NUMBERS.tier * (tierOf(item) - 1)
/** The armour of what is owned in one place: the best of it in full, and a little of the rest. */
export function armourAt(worths: readonly number[]) {
  const best = Math.max(0, ...worths)
  return best + NUMBERS.spare * (worths.reduce((a, b) => a + b, 0) - best)
}
/** What a weapon or gun multiplies its damage by. */
export const damageOf = (item: Item, level: Level) => NUMBERS.damage ** (worthOf(item, level) - 1)
/** What armour multiplies the harm of a blow by. */
export const takenWith = (armour: number) => 0.5 ** (armour / NUMBERS.halved)

// ------------------------------------------------------------------ materials, and what tempering takes

/** What gear is tempered and traded with. Each is also the name of its count in the profile. */
export const MATERIALS = ['ore', 'cores', 'hearts'] as const
export type Material = (typeof MATERIALS)[number]
export const isMaterial = (name: string): name is Material => (MATERIALS as readonly string[]).includes(name)
export type Cost = Partial<Record<Material, number>>
const ONE: Record<Material, string> = { ore: 'ore', cores: 'core', hearts: 'heart' }
/** What so many of them are called. */
export const wordFor = (m: Material, n: number) => (n === 1 ? ONE[m] : m)
/** As in "10 ore" or "150 ore, 3 cores and 1 heart". */
export const say = (cost: Cost) => MATERIALS.filter((m) => cost[m]).map((m) => `${cost[m]} ${wordFor(m, cost[m]!)}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')

/** How far copies carry an item. One more than that is spare, and melts. */
export const COPIED: Level = 2
export const MELTS = 10
/** What it takes to reach each temper, the same for every item. */
export const TEMPERS: Partial<Record<Level, Cost>> = { 2: { ore: 10 }, 3: { ore: 40 }, 4: { ore: 60, cores: 1 }, 5: { ore: 150, cores: 3, hearts: 1 } }
/** What one heart can always be made from, so that bad luck has an end. */
export const HEART: Cost = { cores: 6 }
