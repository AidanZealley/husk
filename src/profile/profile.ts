import { type Arms, FIRST_ARMS } from '../render/arms/catalogue.ts'
import { type KnightId, KNIGHTS } from '../render/gear/catalogue.ts'
import { type Level, type Look, TOP } from '../render/gear/look.ts'
import type { Dive } from '../sim/dive.ts'
import { NO_GEAR, type Strength } from '../sim/strength.ts'
import { armourOf, BARE, damageOf, GIFTS, isArm, isItem, type Item, ITEMS, idOf, mightOf, type Place, PLACES, piecesOf, placeOf, takenWith } from './items.ts'

/** What the player owns. `apply` is its only writer, and this file knows nothing of browsers or drawing. */

/** Something picked up. Its id comes from the dive's seed and where it lay, so the same one is never taken twice. */
export type Find = { id: string; item: Item; /** Its temper, if it is not as made. It counts as that many copies. */ temper?: number }
/** Names of things may come from another build, so a save can hold some that this one does not know. They are kept, and count for nothing. */
export type Profile = {
  /** The temper of everything kept. All of it counts at once. */
  owned: Readonly<Record<string, Level>>
  /** Picked up and not yet kept, oldest first. */
  bag: readonly Find[]
  /** What the hero shows in each place, and carries in each hand. For armour this is only looks. */
  shown: Readonly<Record<Place, string>>
  /** The one whole set whose gift is in use. */
  gift: string | null
  /** The dive in progress, as far as it has got, and everything picked up on it. */
  dive: { at: Dive; found: readonly Find[] } | null
}

export type ProfileEvent =
  /** `enter` is for every step on the way: another area, or more of the same one. */
  | { type: 'begin' | 'enter'; dive: Dive }
  | { type: 'end' }
  | { type: 'find'; find: Find }
  /** Moves finds out of the bag. The first of a kind is owned from then on, and each copy raises its temper by one, or by its own temper. */
  | { type: 'keep'; ids: readonly string[] }
  | { type: 'show'; items: readonly Item[] }
  | { type: 'gift'; set: KnightId }

const FIRST: readonly Item[] = [...piecesOf('leather'), `weapon/${FIRST_ARMS.weapon}`, `gun/${FIRST_ARMS.gun}`]
const showing = (items: readonly Item[]) => Object.fromEntries(items.map((item) => [placeOf(item), idOf(item)]))
/** A new player: all of Leather, and the first sword and pistol. */
export const newProfile = (): Profile => ({
  owned: Object.fromEntries(FIRST.map((item) => [item, 1])), bag: [], shown: showing([...FIRST, BARE]) as Profile['shown'], gift: 'leather', dive: null,
})
/** Everything there is, for judging sets. */
export const everything = (level: Level): Profile => ({ ...newProfile(), owned: Object.fromEntries(ITEMS.map((item) => [item, level])) })

/** The profile after an event. One that is not allowed changes nothing and returns the same profile. */
export function apply(p: Profile, e: ProfileEvent): Profile {
  switch (e.type) {
    case 'begin': return { ...p, dive: { at: e.dive, found: [] } }
    case 'enter': return p.dive?.at.seed === e.dive.seed ? { ...p, dive: { ...p.dive, at: e.dive } } : p
    case 'end': return p.dive ? { ...p, dive: null } : p
    case 'find':
      // Ids start with the seed of their dive, so nothing from an earlier one can be handed in again.
      if (!p.dive || !e.find.id.startsWith(`${p.dive.at.seed}:`) || p.dive.found.some((f) => f.id === e.find.id)) return p
      return { ...p, bag: [...p.bag, e.find], dive: { ...p.dive, found: [...p.dive.found, e.find] } }
    case 'keep': {
      const kept = p.bag.filter((f) => e.ids.includes(f.id))
      if (!kept.length) return p
      const owned = { ...p.owned }
      for (const { item, temper = 1 } of kept) owned[item] = Math.min(TOP, (owned[item] ?? 0) + temper) as Level
      return { ...p, owned, bag: p.bag.filter((f) => !kept.includes(f)) }
    }
    case 'show': {
      const now = showing(e.items.filter((item) => item === BARE || p.owned[item]))
      return Object.entries(now).some(([place, id]) => p.shown[place as Place] !== id) ? { ...p, shown: { ...p.shown, ...now } } : p
    }
    case 'gift': return isWhole(p, e.set) && p.gift !== e.set ? { ...p, gift: e.set } : p
  }
}

// ------------------------------------------------------------------ worked out, never stored

export const ownedOf = (p: Profile, items: readonly Item[]) => items.filter((item) => p.owned[item])
export const isWhole = (p: Profile, set: KnightId) => piecesOf(set).every((item) => p.owned[item])
const known = (p: Profile) => ownedOf(p, ITEMS)
export const might = (p: Profile) => known(p).reduce((sum, item) => sum + mightOf(item, p.owned[item]), 0)
export const armour = (p: Profile, items = known(p)) => ownedOf(p, items).reduce((sum, item) => sum + armourOf(item, p.owned[item]), 0)
/** What keeping a find does to its kind, after any copies ahead of it in the bag: the temper before, with 0 for something new, and after. */
export function gainOf(p: Profile, { id, item, temper = 1 }: Find) {
  const ahead = p.bag.findIndex((f) => f.id === id)
  const copies = p.bag.slice(0, ahead < 0 ? undefined : ahead).filter((f) => f.item === item)
  const from = Math.min(TOP, copies.reduce<number>((n, f) => n + (f.temper ?? 1), p.owned[item] ?? 0))
  return { from, to: Math.min(TOP, from + temper) }
}
export type Gain = ReturnType<typeof gainOf>
/** What is shown in a place. Something that is gone, or was never owned, is replaced by what a new player has until it returns. */
export function shownIn(p: Profile, place: Place): Item {
  const item = `${place}/${p.shown[place]}`
  return isItem(item) && p.owned[item] ? item : place === 'cloak' ? BARE : FIRST.find((f) => placeOf(f) === place)!
}

/** How the hero looks and fights, with one more thing tried on. */
export function equipped(p: Profile, trying: Item | null = null): { look: Look; arms: Arms; strength: Strength } {
  const items = PLACES.map((place) => (trying && placeOf(trying) === place ? trying : shownIn(p, place)))
  const { weapon, gun, ...worn } = showing(items)
  const level = (item: Item) => p.owned[item] ?? 1
  // The hero has one temper for the whole body so far, so it is the average of what shows. Each piece raised moves it on.
  const levels = items.filter((item) => !isArm(item) && item !== BARE).map(level)
  const gift = KNIGHTS.find((set) => set === p.gift && isWhole(p, set))
  return {
    look: { ...(worn as Omit<Look, 'level'>), level: Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) as Level },
    arms: { weapon, gun } as Arms,
    strength: {
      ...NO_GEAR,
      taken: takenWith(armour(p)),
      weapon: damageOf(level(items[PLACES.indexOf('weapon')])),
      gun: damageOf(level(items[PLACES.indexOf('gun')])),
      ...(gift && GIFTS[gift].gives),
    },
  }
}
