import { type Arms, FIRST_ARMS, type Hand } from '../render/arms/catalogue.ts'
import { entry, type KnightId, KNIGHTS } from '../render/gear/catalogue.ts'
import { type Level, type Look, type Slot, SLOTS } from '../render/gear/look.ts'
import type { Dive } from '../sim/dive.ts'
import { FIRST_REGION, opensAfter, type RegionId } from '../sim/regions.ts'
import { NO_GEAR, type Strength } from '../sim/strength.ts'
import { armourAt, bareOf, COPIED, type Cost, damageOf, GIFTS, HEART, isBare, isItem, isMaterial, type Item, ITEMS, idOf, type Material, MATERIALS, MELTS, type Place, PLACES, piecesOf, placeOf, type Shown, takenWith, TEMPERS, worthOf } from './items.ts'
import { offersOf } from './trade.ts'

/** What the player owns. `apply` is its only writer, and this file knows nothing of browsers or drawing. */

/** Something picked up. Its id comes from the dive's seed and where it lay, so the same one is never taken twice. */
export type Find = { id: string; item: Item; /** Its temper, if it is not as made. It counts as that many copies. */ temper?: number }
/** A find as it is remembered, with what it did for its kind. Those from before that was written down have none. */
export type Kept = Find & { gain?: Gain }
/** What a find did: the temper before, with 0 for something new, the temper after, and the ore from what melted. */
export type Gain = { from: number; to: Level; ore: number }
/** Some of a material, picked up the same way. */
export type Haul = { id: string; item: Material; n: number }
export type Found = readonly (Kept | Haul)[]
export const isHaul = (f: Find | Haul): f is Haul => isMaterial(f.item)
/**
 * Where the character is, as one value, so that nobody is at the camp and on a dive at once. The smith and the trader only deal with someone at
 * the `camp`. `away` is everywhere else that is no dive: the title, the end screens and the arena. A `dive` is the one in progress, as far as it has got, and everything picked up on it.
 */
export type Whereabouts = { kind: 'away' } | { kind: 'camp' } | { kind: 'dive'; at: Dive; found: Found }
const [AWAY, CAMP]: Whereabouts[] = [{ kind: 'away' }, { kind: 'camp' }]
/** Names of things may come from another build, so a save can hold some that this one does not know. They are kept, and count for nothing. */
export type Profile = {
  /** The temper of everything owned, which is everything ever picked up. */
  owned: Readonly<Record<string, Level>>
  /** What is owned and has not been looked at yet, oldest first. */
  fresh: readonly string[]
  ore: number
  cores: number
  hearts: number
  /** What the hero shows in each place, and carries in each hand. For armour this is only looks, and may be `bare`. */
  shown: Readonly<Record<Place, string>>
  /** The whole set whose gift the player chose, if they did. `giftOf` says which one is in use. */
  gift: string | null
  now: Whereabouts
  /** What was found on the latest dives that are over, oldest first. A friend's link can lead back into one, and it must not give the same again. */
  past: readonly { seed: number; found: Found }[]
  /** What the trader deals from: a seed, the region whose things they are, and the places on the counter that are empty since. One value, so new wares can never come with old gaps. */
  stall: { seed: number; region: RegionId; taken: readonly number[] }
  /** The regions that can be gone to, in the order they opened. It only grows. */
  open: readonly RegionId[]
}

export type ProfileEvent =
  /** `enter` is for every step on the way: another area, or more of the same one. */
  | { type: 'begin' | 'enter'; dive: Dive }
  /** The dive is over. */
  | { type: 'end' }
  /** Comes to the camp, which ends a dive left half way. */
  | { type: 'camp' }
  /** Goes from the camp without starting a dive. On a dive it changes nothing, because one can be left and come back to. */
  | { type: 'leave' }
  /** The way home at the end of the region this dive is in has opened, which opens whatever comes after it. */
  | { type: 'beaten' }
  /** Picks something up, which is owned at once. Copies raise its temper to `COPIED`, and melt into ore after that. */
  | { type: 'find'; find: Find | Haul }
  /** Something new has been looked at. */
  | { type: 'seen'; item: string }
  | { type: 'show'; items: readonly Shown[] }
  | { type: 'gift'; set: KnightId }
  /** Raises something owned to the next temper, for materials. It never fails, and is only done at the camp. It names the step it is for, so that the same one never counts twice. */
  | { type: 'temper'; item: Item; to: Level }
  /** Makes one heart out of cores, also only at the camp. */
  | { type: 'heart' }
  /** Takes one of the trader's offers, by its id. What it gives is owned at once, and also only at the camp. */
  | { type: 'buy'; id: string }

const FIRST: readonly Item[] = [`weapon/${FIRST_ARMS.weapon}`, `gun/${FIRST_ARMS.gun}`]
const showing = (items: readonly Shown[]) => Object.fromEntries(items.map((item) => [placeOf(item), idOf(item)]))
/** A new player: the first sword and pistol, and no armour at all. */
export const newProfile = (): Profile => ({
  owned: Object.fromEntries(FIRST.map((item) => [item, 1])), fresh: [], ore: 0, cores: 0, hearts: 0, shown: showing([...FIRST, ...SLOTS.map(bareOf)]) as Profile['shown'], gift: null, now: AWAY, past: [], stall: { seed: 0, region: FIRST_REGION, taken: [] }, open: [FIRST_REGION],
})
/** Someone who has these and nothing else, all at one temper. */
export const having = (items: readonly Item[], level: Level): Profile => {
  const p = newProfile()
  return { ...p, owned: { ...p.owned, ...Object.fromEntries(items.map((item) => [item, level])) }, shown: { ...p.shown, ...showing(items) } }
}
/** Everything there is, for judging sets, and plenty to temper it with. */
export const everything = (level: Level): Profile => ({ ...having(piecesOf('leather'), level), ore: 999, cores: 99, hearts: 9, owned: Object.fromEntries(ITEMS.map((item) => [item, level])) })

/** The profile after an event. One that is not allowed changes nothing and returns the same profile. */
export function apply(p: Profile, e: ProfileEvent): Profile {
  switch (e.type) {
    case 'begin': {
      const over = ended(p)
      return { ...over, now: { kind: 'dive', at: e.dive, found: over.past.find(({ seed }) => seed === e.dive.seed)?.found ?? [] } }
    }
    case 'enter': return diveOf(p)?.at.seed === e.dive.seed ? { ...p, now: { ...diveOf(p)!, at: e.dive } } : p
    case 'end': return ended(p)
    case 'camp': return atCamp(p) ? p : { ...ended(p), now: CAMP }
    case 'leave': return atCamp(p) ? { ...p, now: AWAY } : p
    case 'beaten': {
      const dive = diveOf(p)
      const next = dive ? opensAfter(dive.at.region).filter((id) => !p.open.includes(id)) : []
      return next.length ? { ...p, open: [...p.open, ...next] } : p
    }
    case 'find': {
      const dive = diveOf(p)
      // Ids start with the seed of their dive, so nothing from an earlier one can be handed in again.
      if (!dive || !e.find.id.startsWith(`${dive.at.seed}:`) || dive.found.some((f) => f.id === e.find.id)) return p
      const found = (f: Kept | Haul) => ({ now: { ...dive, found: [...dive.found, f] } })
      if (isHaul(e.find)) return { ...p, ...gained(p, { [e.find.item]: e.find.n }), ...found(e.find) }
      const [next, gain] = kept(p, e.find)
      return { ...next, ...found({ ...e.find, gain }) }
    }
    case 'seen': return p.fresh.includes(e.item) ? { ...p, fresh: p.fresh.filter((item) => item !== e.item) } : p
    case 'show': {
      const now = showing(e.items.filter((item) => isBare(item) || p.owned[item]))
      return Object.entries(now).some(([place, id]) => p.shown[place as Place] !== id) ? { ...p, shown: { ...p.shown, ...now } } : p
    }
    case 'gift': return isWhole(p, e.set) && giftOf(p) !== e.set ? { ...p, gift: e.set } : p
    case 'temper': {
      const next = nextTemper(p, e.item)
      return next && next.to === e.to && atCamp(p) && canPay(p, next.cost) ? { ...tempered(p, e.item), ...paid(p, next.cost) } : p
    }
    case 'heart': {
      if (!canMakeHeart(p)) return p
      const less = { ...p, ...paid(p, HEART) }
      return { ...less, ...gained(less, { hearts: 1 }) }
    }
    case 'buy': {
      const offer = atCamp(p) && offersOf(p).find(({ id }) => id === e.id)
      if (!offer || !canPay(p, offer.cost)) return p
      const { gives } = offer
      const less = { ...p, ...paid(p, offer.cost), stall: { ...p.stall, taken: [...p.stall.taken, offer.n] } }
      if (gives.kind === 'swap') return { ...less, ...gained(less, gives.stuff) }
      const { to, ore } = merged(p.owned[gives.item] ?? 0, gives.kind === 'sealed' ? gives.temper : 1)
      return { ...less, ...gained(less, { ore }), owned: { ...p.owned, [gives.item]: to }, shown: { ...p.shown, ...firsts(p, gives.item) } }
    }
  }
}

/** How many dives that are over are remembered. Going back into one takes a friend who is still in it, so it is never an old one. */
const PAST = 20
/** After a dive, if there was one. The trader has new wares if it brought any materials, which is to say if any camp was beaten, but only once for each dive. */
function ended(p: Profile): Profile {
  const dive = diveOf(p)
  if (!dive) return p
  const { at: { seed, region }, found } = dive
  const others = p.past.filter((d) => d.seed !== seed)
  return {
    ...p, now: AWAY, past: found.length ? [...others, { seed, found }].slice(-PAST) : others,
    stall: found.some(isHaul) && p.stall.seed !== seed ? { seed, region, taken: [] } : p.stall,
  }
}
const change = (p: Profile, cost: Cost, by: 1 | -1) => Object.fromEntries(MATERIALS.map((m) => [m, p[m] + by * (cost[m] ?? 0)])) as Record<Material, number>
const gained = (p: Profile, more: Cost) => change(p, more, 1)
const paid = (p: Profile, cost: Cost) => change(p, cost, -1)
/** The profile with something more to own, and what that did for its kind. A place with nothing in it yet has it put on. */
export function kept(p: Profile, { item, temper = 1 }: Find): [Profile, Gain] {
  const gain = merged(p.owned[item] ?? 0, temper)
  return [{ ...p, owned: { ...p.owned, [item]: gain.to }, ...gained(p, { ore: gain.ore }), shown: { ...p.shown, ...firsts(p, item) }, fresh: gain.from ? p.fresh : [...p.fresh, item] }, gain]
}
/** The first thing there ever is for a bare place is put on by itself. After that what shows is the player's to choose, and so it is with the back of a suit that is made to be bare. */
function firsts(p: Profile, item: string): Partial<Profile['shown']> {
  const place = placeOf(item)
  return isItem(item) && !known(p).some((had) => placeOf(had) === place) && !(place === 'cloak' && inBareSuit(p)) ? { [place]: idOf(item) } : {}
}
/** Whether all of a set that has no cloak is on, and nothing on the back. A cloak would take that look away. */
const inBareSuit = (p: Profile) => KNIGHTS.some((set) => entry(set).noCloak && piecesOf(set).every((item) => shownIn(p, placeOf(item)) === item))
/** Something at temper `from`, or 0 for nothing yet, joined by a find that is worth `copies`. None of them is lost: what does not raise it melts. */
function merged(from: number, copies: number): Gain {
  const to = Math.max(from, copies, Math.min(COPIED, from + copies)) as Level
  return { from, to, ore: (from + copies - to) * MELTS }
}

// ------------------------------------------------------------------ worked out, never stored

/** The dive in progress, if there is one. */
export const diveOf = (p: Profile) => (p.now.kind === 'dive' ? p.now : null)
/** Whether the smith and the trader will deal. */
export const atCamp = (p: Profile) => p.now.kind === 'camp'
export const canPay = (p: Profile, cost: Cost) => MATERIALS.every((m) => p[m] >= (cost[m] ?? 0))
export const canMakeHeart = (p: Profile) => atCamp(p) && canPay(p, HEART)
/** The next temper of something owned and what it costs, or null at the top. */
export function nextTemper(p: Profile, item: Item) {
  const to = ((p.owned[item] ?? NaN) + 1) as Level
  const cost = TEMPERS[to]
  return cost ? { to, cost } : null
}
/** Whether what there is of everything would pay for the next temper of something owned. Where the smith is does not matter here. */
export const forgeable = (p: Profile, item: Item) => { const next = nextTemper(p, item); return !!next && canPay(p, next.cost) }
/** What the smith could do for what is worn, the least tempered first, and the sword before the rest of those. */
export const worthForging = (p: Profile) => PLACES.map((place) => shownIn(p, place)).filter((item): item is Item => !isBare(item) && forgeable(p, item))
  .sort((a, b) => p.owned[a] - p.owned[b] || Number(placeOf(b) === 'weapon') - Number(placeOf(a) === 'weapon'))
/** The profile as it would be with something one temper higher, whatever that costs. */
export const tempered = (p: Profile, item: Item): Profile => ({ ...p, owned: { ...p.owned, [item]: (p.owned[item] + 1) as Level } })

/** What is new and has not been looked at. Something this build does not know cannot be looked at, so it is not one of them. */
export const unseen = (p: Profile) => p.fresh.filter(isItem)
export const ownedOf = (p: Profile, items: readonly Item[]) => items.filter((item) => p.owned[item])
export const isWhole = (p: Profile, set: KnightId) => piecesOf(set).every((item) => p.owned[item])
const known = (p: Profile) => ownedOf(p, ITEMS)
/** What protects the hero: the best owned in each place, whatever shows, and a little of the rest. */
export function armour(p: Profile) {
  const worths: Partial<Record<Place, number[]>> = {}
  for (const item of known(p)) (worths[placeOf(item)] ??= []).push(worthOf(item, p.owned[item]))
  return SLOTS.reduce((sum, slot) => sum + armourAt(worths[slot] ?? []), 0)
}
/** The piece that protects a place: the best one owned for it, and of equals the one that shows. */
export function guardOf(p: Profile, place: Place): Item | null {
  const worth = (item: Item) => worthOf(item, p.owned[item]) + (shownIn(p, place) === item ? 0.5 : 0)
  return known(p).filter((item) => placeOf(item) === place).sort((a, b) => worth(b) - worth(a))[0] ?? null
}
/** The set whose gift is in use: the one that was chosen, and until then the highest that is whole. */
export function giftOf(p: Profile): KnightId | null {
  const whole = KNIGHTS.filter((set) => GIFTS[set].gives && isWhole(p, set))
  return whole.find((set) => set === p.gift) ?? whole.at(-1) ?? null
}
/** What is shown in a place. Where that is gone, or was never owned, it is what a new player has. */
export function shownIn(p: Profile, place: Place): Shown {
  const item = `${place}/${p.shown[place]}`
  return isItem(item) && p.owned[item] ? item : FIRST.find((f) => placeOf(f) === place) ?? bareOf(place as Slot)
}
/** What is in a hand, which always has something in it. */
export const heldIn = (p: Profile, hand: Hand) => shownIn(p, hand) as Item

/** How the hero looks and fights, with one more thing tried on. */
export function equipped(p: Profile, trying: Shown | null = null): { look: Look; arms: Arms; strength: Strength } {
  const items = PLACES.map((place) => (trying && placeOf(trying) === place ? trying : shownIn(p, place)))
  const { weapon, gun, ...worn } = showing(items)
  const level = (item: Shown) => p.owned[item] ?? 1
  // The hero has one temper for the whole body so far: the average of all that shows, rounded up, so that the first thing raised past the rest is seen at once.
  // A bare place holds it down, except the back, where nothing is a choice.
  const levels = items.filter((item) => item !== bareOf('cloak')).map(level)
  const gift = giftOf(p)
  const damage = (hand: Hand) => { const item = items[PLACES.indexOf(hand)] as Item; return damageOf(item, level(item)) }
  return {
    look: { ...(worn as Omit<Look, 'level'>), level: Math.ceil(levels.reduce((a, b) => a + b, 0) / levels.length) as Level },
    arms: { weapon, gun } as Arms,
    strength: {
      ...NO_GEAR,
      taken: takenWith(armour(p)),
      weapon: damage('weapon'),
      gun: damage('gun'),
      ...(gift && GIFTS[gift].gives),
    },
  }
}
