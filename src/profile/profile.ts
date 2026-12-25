import { type Arms, FIRST_ARMS, type Hand } from '../render/arms/catalogue.ts'
import { type KnightId, KNIGHTS } from '../render/gear/catalogue.ts'
import { type Level, type Look, type Slot, SLOTS } from '../render/gear/look.ts'
import type { Dive } from '../sim/dive.ts'
import { FIRST_REGION, opensAfter, type RegionId } from '../sim/regions.ts'
import { NO_GEAR, type Strength } from '../sim/strength.ts'
import { armourAt, bareOf, COPIED, type Cost, damageOf, GIFTS, HEART, isBare, isItem, isMaterial, type Item, ITEMS, idOf, type Material, MATERIALS, MELTS, type Place, PLACES, piecesOf, placeOf, type Shown, takenWith, TEMPERS, worthOf } from './items.ts'
import { offersOf } from './trade.ts'

/** What the player owns. `apply` is its only writer, and this file knows nothing of browsers or drawing. */

/** Something picked up. Its id comes from the dive's seed and where it lay, so the same one is never taken twice. */
export type Find = { id: string; item: Item; /** Its temper, if it is not as made. It counts as that many copies. */ temper?: number }
/** Some of a material, picked up the same way. */
export type Haul = { id: string; item: Material; n: number }
export const isHaul = (f: Find | Haul): f is Haul => isMaterial(f.item)
/** Names of things may come from another build, so a save can hold some that this one does not know. They are kept, and count for nothing. */
export type Profile = {
  /** The temper of everything kept. */
  owned: Readonly<Record<string, Level>>
  /** Picked up and not yet kept, oldest first. */
  bag: readonly Find[]
  /** Materials. They are never in the bag, and count from the moment they are picked up. */
  ore: number
  cores: number
  hearts: number
  /** What the hero shows in each place, and carries in each hand. For armour this is only looks, and may be `bare`. */
  shown: Readonly<Record<Place, string>>
  /** The whole set whose gift the player chose, if they did. `giftOf` says which one is in use. */
  gift: string | null
  /** The dive in progress, as far as it has got, and everything picked up on it. */
  dive: { at: Dive; found: readonly (Find | Haul)[] } | null
  /** What was found on the latest dives that are over, oldest first. A friend's link can lead back into one, and it must not give the same again. */
  past: readonly { seed: number; found: readonly (Find | Haul)[] }[]
  /** What the trader deals from: a seed, the region whose things they are, and the places on the counter that are empty since. One value, so new wares can never come with old gaps. */
  stall: { seed: number; region: RegionId; taken: readonly number[] }
  /** The regions that can be gone to, in the order they opened. It only grows. */
  open: readonly RegionId[]
}

export type ProfileEvent =
  /** `enter` is for every step on the way: another area, or more of the same one. */
  | { type: 'begin' | 'enter'; dive: Dive }
  | { type: 'end' }
  /** The way home at the end of the region this dive is in has opened, which opens whatever comes after it. */
  | { type: 'beaten' }
  | { type: 'find'; find: Find | Haul }
  /** Moves finds out of the bag. The first of a kind is owned from then on. Copies raise its temper to `COPIED`, and melt into ore after that. */
  | { type: 'keep'; ids: readonly string[] }
  | { type: 'show'; items: readonly Shown[] }
  | { type: 'gift'; set: KnightId }
  /** Raises something owned by one, for materials. It never fails, and is only done at home. */
  | { type: 'temper'; item: Item }
  /** Makes one heart out of cores, also only at home. */
  | { type: 'heart' }
  /** Takes one of the trader's offers, by its id. What it gives is owned at once, and also only at home. */
  | { type: 'buy'; id: string }

const FIRST: readonly Item[] = [`weapon/${FIRST_ARMS.weapon}`, `gun/${FIRST_ARMS.gun}`]
const showing = (items: readonly Shown[]) => Object.fromEntries(items.map((item) => [placeOf(item), idOf(item)]))
/** A new player: the first sword and pistol, and no armour at all. */
export const newProfile = (): Profile => ({
  owned: Object.fromEntries(FIRST.map((item) => [item, 1])), bag: [], ore: 0, cores: 0, hearts: 0, shown: showing([...FIRST, ...SLOTS.map(bareOf)]) as Profile['shown'], gift: null, dive: null, past: [], stall: { seed: 0, region: FIRST_REGION, taken: [] }, open: [FIRST_REGION],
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
      const now = home(p)
      return { ...now, dive: { at: e.dive, found: now.past.find(({ seed }) => seed === e.dive.seed)?.found ?? [] } }
    }
    case 'enter': return p.dive?.at.seed === e.dive.seed ? { ...p, dive: { ...p.dive, at: e.dive } } : p
    case 'end': return home(p)
    case 'beaten': {
      const next = p.dive ? opensAfter(p.dive.at.region).filter((id) => !p.open.includes(id)) : []
      return next.length ? { ...p, open: [...p.open, ...next] } : p
    }
    case 'find':
      // Ids start with the seed of their dive, so nothing from an earlier one can be handed in again.
      if (!p.dive || !e.find.id.startsWith(`${p.dive.at.seed}:`) || p.dive.found.some((f) => f.id === e.find.id)) return p
      return { ...p, ...(isHaul(e.find) ? gained(p, { [e.find.item]: e.find.n }) : { bag: [...p.bag, e.find] }), dive: { ...p.dive, found: [...p.dive.found, e.find] } }
    case 'keep': {
      const kept = p.bag.filter((f) => e.ids.includes(f.id))
      if (!kept.length) return p
      const owned = { ...p.owned }
      let ore = 0
      for (const { item, temper = 1 } of kept) {
        const gain = merged(owned[item] ?? 0, temper)
        owned[item] = gain.to
        ore += gain.ore
      }
      return { ...p, owned, shown: { ...p.shown, ...firsts(p, kept.map((f) => f.item)) }, ...gained(p, { ore }), bag: p.bag.filter((f) => !kept.includes(f)) }
    }
    case 'show': {
      const now = showing(e.items.filter((item) => isBare(item) || p.owned[item]))
      return Object.entries(now).some(([place, id]) => p.shown[place as Place] !== id) ? { ...p, shown: { ...p.shown, ...now } } : p
    }
    case 'gift': return isWhole(p, e.set) && giftOf(p) !== e.set ? { ...p, gift: e.set } : p
    case 'temper': {
      const next = nextTemper(p, e.item)
      return next && isHome(p) && canPay(p, next.cost) ? { ...tempered(p, e.item), ...paid(p, next.cost) } : p
    }
    case 'heart': {
      if (!canMakeHeart(p)) return p
      const less = { ...p, ...paid(p, HEART) }
      return { ...less, ...gained(less, { hearts: 1 }) }
    }
    case 'buy': {
      const offer = isHome(p) && offersOf(p).find(({ id }) => id === e.id)
      if (!offer || !canPay(p, offer.cost)) return p
      const { gives } = offer
      const less = { ...p, ...paid(p, offer.cost), stall: { ...p.stall, taken: [...p.stall.taken, offer.n] } }
      if (gives.kind === 'swap') return { ...less, ...gained(less, gives.stuff) }
      const { to, ore } = merged(p.owned[gives.item] ?? 0, gives.kind === 'sealed' ? gives.temper : 1)
      return { ...less, ...gained(less, { ore }), owned: { ...p.owned, [gives.item]: to }, shown: { ...p.shown, ...firsts(p, [gives.item]) } }
    }
  }
}

/** How many dives that are over are remembered. Going back into one takes a friend who is still in it, so it is never an old one. */
const PAST = 20
/** Back from a dive, if there was one. The trader has new wares if it brought any materials, which is to say if any camp was beaten, but only once for each dive. */
function home(p: Profile): Profile {
  if (!p.dive) return p
  const { at: { seed, region }, found } = p.dive
  const others = p.past.filter((d) => d.seed !== seed)
  return {
    ...p, dive: null, past: found.length ? [...others, { seed, found }].slice(-PAST) : others,
    stall: found.some(isHaul) && p.stall.seed !== seed ? { seed, region, taken: [] } : p.stall,
  }
}
const change = (p: Profile, cost: Cost, by: 1 | -1) => Object.fromEntries(MATERIALS.map((m) => [m, p[m] + by * (cost[m] ?? 0)])) as Record<Material, number>
const gained = (p: Profile, more: Cost) => change(p, more, 1)
const paid = (p: Profile, cost: Cost) => change(p, cost, -1)
/** The first thing there ever is for a bare place is put on by itself. After that what shows is the player's to choose. */
function firsts(p: Profile, items: readonly Item[]) {
  const had = new Set(known(p).map(placeOf))
  const now: Partial<Record<Place, string>> = {}
  for (const item of items) { const place = placeOf(item); if (!had.has(place) && isItem(item)) now[place] ??= idOf(item) }
  return now
}
/** Something at temper `from`, or 0 for nothing yet, joined by a find that is worth `copies`. None of them is lost: what does not raise it melts. */
function merged(from: number, copies: number) {
  const to = Math.max(from, copies, Math.min(COPIED, from + copies)) as Level
  return { from, to, ore: (from + copies - to) * MELTS }
}

// ------------------------------------------------------------------ worked out, never stored

/** With no dive in progress the hero is at home, where the smith and the trader are. */
export const isHome = (p: Profile) => !p.dive
export const canPay = (p: Profile, cost: Cost) => MATERIALS.every((m) => p[m] >= (cost[m] ?? 0))
export const canMakeHeart = (p: Profile) => isHome(p) && canPay(p, HEART)
/** The next temper of something owned and what it costs, or null at the top. */
export function nextTemper(p: Profile, item: Item) {
  const to = ((p.owned[item] ?? NaN) + 1) as Level
  const cost = TEMPERS[to]
  return cost ? { to, cost } : null
}
/** The profile as it would be with something one temper higher, whatever that costs. */
export const tempered = (p: Profile, item: Item): Profile => ({ ...p, owned: { ...p.owned, [item]: (p.owned[item] + 1) as Level } })

export const ownedOf = (p: Profile, items: readonly Item[]) => items.filter((item) => p.owned[item])
export const isWhole = (p: Profile, set: KnightId) => piecesOf(set).every((item) => p.owned[item])
const known = (p: Profile) => ownedOf(p, ITEMS)
/** What protects the hero: the best owned in each place, whatever shows, and a little of the rest. */
export function armour(p: Profile) {
  const worths: Partial<Record<Place, number[]>> = {}
  for (const item of known(p)) (worths[placeOf(item)] ??= []).push(worthOf(item, p.owned[item]))
  return SLOTS.reduce((sum, slot) => sum + armourAt(worths[slot] ?? []), 0)
}
/** The set whose gift is in use: the one that was chosen, and until then the highest that is whole. */
export function giftOf(p: Profile): KnightId | null {
  const whole = KNIGHTS.filter((set) => GIFTS[set].gives && isWhole(p, set))
  return whole.find((set) => set === p.gift) ?? whole.at(-1) ?? null
}
/** What keeping a find does to its kind, after any copies ahead of it in the bag: the temper before, with 0 for something new, the temper after, and the ore from what melts. */
export function gainOf(p: Profile, { id, item, temper = 1 }: Find) {
  const ahead = p.bag.findIndex((f) => f.id === id)
  const copies = p.bag.slice(0, ahead < 0 ? undefined : ahead).filter((f) => f.item === item)
  return merged(copies.reduce<number>((n, f) => merged(n, f.temper ?? 1).to, p.owned[item] ?? 0), temper)
}
export type Gain = ReturnType<typeof gainOf>
/** Loose copies that are good for nothing but ore: what is owned of their kind is as far as copies can take it. Nothing worn is ever among them, because only what is kept can be worn. */
export const sparesOf = (p: Profile) => p.bag.filter((f) => { const { from, to } = gainOf({ ...p, bag: [] }, f); return from === to })
/** What is shown in a place. Where that is gone, or was never owned, it is what a new player has. */
export function shownIn(p: Profile, place: Place): Shown {
  const item = `${place}/${p.shown[place]}`
  return isItem(item) && p.owned[item] ? item : FIRST.find((f) => placeOf(f) === place) ?? bareOf(place as Slot)
}
/** What is in a hand, which always has something in it. */
export const heldIn = (p: Profile, hand: Hand) => shownIn(p, hand) as Item

/** How the hero looks and fights, with one more thing tried on. */
export function equipped(p: Profile, trying: Item | null = null): { look: Look; arms: Arms; strength: Strength } {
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
