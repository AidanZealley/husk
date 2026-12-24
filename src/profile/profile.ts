import { built, type BuiltId, CATALOGUE, entry, type SetId } from '../render/gear/catalogue.ts'
import { type Level, type Look, PLAIN, SLOTS, TOP } from '../render/gear/look.ts'
import type { Loadout } from '../sim/weapons.ts'

/** What the player owns. `apply` is its only writer, and this file knows nothing of browsers or drawing. */

export const ITEM_SLOTS = [...SLOTS, 'weapon', 'offhand'] as const
export type ItemSlot = (typeof ITEM_SLOTS)[number]
/** `set` may name one this build does not have. Such an item is kept, but cannot be worn. */
export type Item = { set: string; slot: ItemSlot; temper: Level }

export type Profile = {
  /**
   * Everything ever picked up, by the id of the find: the item, or `used` once it is spent or was only ore. An id that is not here
   * is still on the floor. Used ones stay listed, or a room played again would hand them out again.
   */
  finds: Readonly<Record<string, Item | 'used'>>
  /** The find worn in each slot. There is always one, and it is always an item for that slot. */
  worn: Readonly<Record<ItemSlot, string>>
  /** The set whose look covers what is worn there. */
  shown: Readonly<Partial<Record<ItemSlot, string>>>
  ore: number
  // The dive in progress belongs here, with events of its own.
}

export type ProfileEvent =
  | { type: 'find'; id: string; found: (Item & { set: BuiltId }) | { ore: number } }
  | { type: 'wear'; id: string }
  /** Covers a slot with the look of a set, or with null shows what is really worn. */
  | { type: 'show'; slot: ItemSlot; set: string | null }
  /** Raises an item one level by using up a duplicate of it. */
  | { type: 'temper'; id: string; spend: string }

/** The same for the same place, however often it is visited. So every dive needs a seed of its own. */
export const findId = (seed: number, place: string, index: number) => `${seed}:${place}:${index}`

/** The set a new player starts in, which also stands in for one that is gone. */
const PLAIN_SET = PLAIN.chest

/** A new player's outfit. */
export function newProfile(): Profile {
  const id = (slot: ItemSlot) => `start:${slot}`
  return {
    finds: Object.fromEntries(ITEM_SLOTS.map((slot) => [id(slot), { set: PLAIN_SET, slot, temper: 1 }])),
    worn: Object.fromEntries(ITEM_SLOTS.map((slot) => [slot, id(slot)])) as Profile['worn'],
    shown: {},
    ore: 0,
  }
}

/** The profile after an event. One that is not allowed changes nothing and returns the same profile. */
export function apply(p: Profile, e: ProfileEvent): Profile {
  switch (e.type) {
    case 'find': {
      if (Object.hasOwn(p.finds, e.id)) return p
      return 'ore' in e.found
        ? { ...p, finds: { ...p.finds, [e.id]: 'used' }, ore: p.ore + e.found.ore }
        : { ...p, finds: { ...p.finds, [e.id]: e.found } }
    }
    case 'wear': {
      const item = itemOf(p, e.id)
      if (!item || !built(item.set) || p.worn[item.slot] === e.id) return p
      return { ...p, worn: { ...p.worn, [item.slot]: e.id } }
    }
    case 'show': {
      const { [e.slot]: now, ...rest } = p.shown
      if (e.set === (now ?? null)) return p
      if (e.set === null) return { ...p, shown: rest }
      return built(e.set) && ownsLook(p, e.slot, e.set) ? { ...p, shown: { ...rest, [e.slot]: e.set } } : p
    }
    case 'temper': {
      const [item, spare] = [itemOf(p, e.id), itemOf(p, e.spend)]
      if (!item || !spare || e.id === e.spend || !built(item.set) || item.temper === TOP) return p
      // The item raised is the same piece as the one spent and at least as good, so the last or best of a kind can never go.
      if (spare.set !== item.set || spare.slot !== item.slot || spare.temper > item.temper || p.worn[spare.slot] === e.spend) return p
      return { ...p, finds: { ...p.finds, [e.id]: { ...item, temper: (item.temper + 1) as Level }, [e.spend]: 'used' } }
    }
  }
}

// ------------------------------------------------------------------ worked out, never stored

export function itemOf({ finds }: Profile, id: string): Item | null {
  const found = Object.hasOwn(finds, id) ? finds[id] : 'used'
  return found === 'used' ? null : found
}
export const itemsOf = (p: Profile) => Object.entries(p.finds).flatMap(([id, item]) => (item === 'used' ? [] : [{ id, ...item }]))
export const ownsLook = (p: Profile, slot: ItemSlot, set: string) => itemsOf(p).some((i) => i.slot === slot && i.set === set)

/** Its tier, plus one for each time it was tempered. A first guess, to be settled once sets ask for might. */
const worth = ({ set, temper }: Item) => (Object.hasOwn(CATALOGUE, set) ? (entry(set as SetId).rung?.tier ?? 0) + temper - 1 : 0)
/** The best copy of each piece counts, so nothing `apply` does can lower it. */
export function might(p: Profile) {
  const best: Record<string, number> = {}
  for (const i of itemsOf(p)) best[`${i.slot} ${i.set}`] = Math.max(best[`${i.slot} ${i.set}`] ?? 0, worth(i))
  return Object.values(best).reduce((a, b) => a + b, 0)
}

/** How the hero looks and fights in what is worn. A piece from a set that is gone is replaced by a plain one until it returns. */
export function equipped(p: Profile): { look: Look; loadout: Loadout } {
  const wearing = (slot: ItemSlot) => {
    const item = itemOf(p, p.worn[slot])
    return item && built(item.set) ? { set: item.set, temper: item.temper } : { set: PLAIN_SET, temper: PLAIN.level }
  }
  const drawn = (slot: ItemSlot): BuiltId => {
    const { set } = wearing(slot)
    const over = p.shown[slot]
    // A weapon can only take the look of its own class, because that is the only model there is.
    const fits = (id: BuiltId) => (slot !== 'weapon' && slot !== 'offhand') || entry(id)[slot] === entry(set)[slot]
    return over && built(over) && fits(over) ? over : set
  }
  const loadout: Loadout = { weapon: entry(wearing('weapon').set).weapon, offhand: entry(wearing('offhand').set).offhand }
  return {
    loadout,
    look: {
      helm: drawn('helm'), chest: drawn('chest'), cloak: drawn('cloak'),
      arms: { ...PLAIN.arms, [loadout.weapon]: drawn('weapon'), [loadout.offhand]: drawn('offhand') },
      // The hero has one level for the whole body so far, so the least tempered piece decides.
      level: Math.min(...ITEM_SLOTS.map((slot) => wearing(slot).temper)) as Level,
    },
  }
}
