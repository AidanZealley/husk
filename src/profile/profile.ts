import { type Arms, classesOf, FIRST_ARMS, type Hand } from '../render/arms/catalogue.ts'
import { entry, type KnightId, KNIGHTS } from '../render/gear/catalogue.ts'
import { type Level, type Look, type Slot, SLOTS } from '../render/gear/look.ts'
import type { Dive } from '../sim/dive.ts'
import { FIRST_REGION, opensAfter, type RegionId } from '../sim/regions.ts'
import { isSpell, kindOf, type SkillId, type SkillKind, type SkillLevel, SKILLS, skillOf } from '../sim/skills.ts'
import type { SpellId } from '../sim/spells.ts'
import { NO_GEAR, type Strength } from '../sim/strength.ts'
import { KNOWN_FROM_THE_START, type Loadout, type SignatureId, swordKindOf } from '../sim/weapons.ts'
import { type Cost, costOf, givesBack, isMaterial, type Material, MATERIALS, sum } from './economy.ts'
import { bareOf, damageOf, GIFTS, isArm, isItem, type Item, ITEMS, idOf, type Place, PLACES, piecesOf, placeOf, takenWith, worthOf } from './items.ts'
import { nextLevel, usedIn } from './skills.ts'
import { offersOf } from './trade.ts'

/** What the player owns. `apply` is its only writer, and this file knows nothing of browsers or drawing. The model is in `docs/forge.md`. */

/** One thing that is owned. Every find is a thing of its own until it is dismantled, and its number is never used again. */
export type Thing = { id: number; kind: Item; temper: Level; /** Nobody has looked at it yet. */ fresh?: true }
/** Something picked up. Its id comes from the dive's seed and where it lay, so the same one is never taken twice. */
export type Find = { id: string; item: Item; /** Its temper, if it is not as made. */ temper?: number }
/** Some of a material, picked up the same way. */
export type Haul = { id: string; item: Material; n: number }
export type Found = readonly (Find | Haul)[]
export const isHaul = (f: Find | Haul): f is Haul => isMaterial(f.item)
/**
 * Where the character is, as one value, so that nobody is at the camp and on a dive at once. The smith and the trader only deal with someone at
 * the `camp`. `away` is everywhere else that is no dive: the title, the end screens and the arena. A `dive` is the one in progress, as far as it has got, and everything picked up on it.
 */
export type Whereabouts = { kind: 'away' } | { kind: 'camp' } | { kind: 'dive'; at: Dive; found: Found }
const [AWAY, CAMP]: Whereabouts[] = [{ kind: 'away' }, { kind: 'camp' }]
/**
 * Every thing is in exactly one place: worn, or carried. `worn` holds the thing itself, so nothing can be worn twice, or worn and dismantled, and
 * the hands are never empty. Kinds may come from another build, so a save can hold some that this one does not know. They are kept, and count for nothing.
 */
export type Profile = {
  worn: Readonly<Record<Slot, Thing | null> & Record<Hand, Thing>>
  /** Everything else, oldest first. */
  carried: readonly Thing[]
  /** How many things there have been, which numbers the next one. */
  made: number
  ore: number
  scrap: number
  cores: number
  splinters: number
  trophies: number
  /** The heavy attacks and spells that were learned, each at the level it is raised to. It only grows. */
  known: Readonly<Partial<Record<SkillId, SkillLevel>>>
  /** Which is in use of each kind. Someone with a quick sword in hand has one ready for a heavy sword as well. `loadoutOf` works out from it what they fight with. */
  chosen: { sword: SignatureId; heavy: SignatureId; spell: SpellId | null }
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
  /** Picks something up. The first thing for a bare place puts itself on. */
  | { type: 'find'; find: Find | Haul }
  /** Something new has been looked at. */
  | { type: 'seen'; id: number }
  /** Puts on something carried, and carries what was there. */
  | { type: 'equip'; id: number }
  /** Bares a place. A hand can only swap what it holds. */
  | { type: 'takeOff'; place: Slot }
  /** Takes carried things apart for what they are made of, all of them or, if one is not carried, none. */
  | { type: 'dismantle'; ids: readonly number[] }
  /** Raises something to the next temper, for materials. It never fails, and is only done at the camp. It names the step it is for, so that the same one never counts twice. */
  | { type: 'temper'; id: number; to: Level }
  /** Takes one of the trader's offers, by its id, and also only at the camp. */
  | { type: 'buy'; id: string }
  /** Learns a skill, or raises one by a level, for materials, wherever the teacher can be: at the camp or on a dive. It names the level it is for, as a temper does. The first spell is in use at once. */
  | { type: 'learn'; skill: SkillId; to: SkillLevel }
  /** Uses a skill that was learned, in the place of the other of its kind. */
  | { type: 'choose'; skill: SkillId }

const FIRST: Record<Hand, Item> = { weapon: `weapon/${FIRST_ARMS.weapon}`, gun: `gun/${FIRST_ARMS.gun}` }
const NOTHING_ON = Object.fromEntries(SLOTS.map((slot) => [slot, null])) as Record<Slot, null>
/** A new player: the first sword and pistol, no armour at all, one heavy attack for each kind of sword and no spell. */
export const newProfile = (): Profile => ({
  worn: { ...NOTHING_ON, weapon: { id: 0, kind: FIRST.weapon, temper: 1 }, gun: { id: 1, kind: FIRST.gun, temper: 1 } }, carried: [], made: 2,
  ore: 0, scrap: 0, cores: 0, splinters: 0, trophies: 0, known: Object.fromEntries(Object.values(KNOWN_FROM_THE_START).map((id) => [id, 1])), chosen: { ...KNOWN_FROM_THE_START, spell: null }, now: AWAY, past: [], stall: { seed: 0, region: FIRST_REGION, taken: [] }, open: [FIRST_REGION],
})
/** Someone who wears these, and carries whatever of them there was no place for, all at one temper. */
export const having = (kinds: readonly Item[], level: Level): Profile => kinds.reduce((p, kind) => {
  const thing: Thing = { id: p.made, kind, temper: level }
  const place = placeOf(kind)
  const taken = kinds.find((k) => placeOf(k) === place) !== kind
  return { ...p, made: p.made + 1, ...(taken ? { carried: [...p.carried, thing] } : { worn: { ...p.worn, [place]: thing } }) }
}, newProfile())
/** The same someone with every skill there is, as far up as that level, and a spell in use. */
export const taught = (p: Profile, level: SkillLevel): Profile => ({ ...p, chosen: { ...p.chosen, spell: p.chosen.spell ?? 'lash' }, known: Object.fromEntries(SKILLS.map((id) => [id, Math.min(level, skillOf(id).levels.length)])) })
/** One of everything there is, for judging sets, and plenty to temper it with. */
export const everything = (level: Level): Profile => ({ ...taught(having([...piecesOf('leather'), ...ITEMS.filter((kind) => !piecesOf('leather').includes(kind))], level), Math.min(level, 3) as SkillLevel), ore: 999, scrap: 999, cores: 99, splinters: 99, trophies: 99 })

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
      const now = { ...dive, found: [...dive.found, e.find] }
      return isHaul(e.find) ? { ...p, ...gained(p, { [e.find.item]: e.find.n }), now } : { ...given(p, e.find.item, (e.find.temper ?? 1) as Level), now }
    }
    case 'seen': return thingOf(p, e.id)?.fresh ? changed(p, e.id, ({ fresh, ...thing }) => thing) : p
    case 'equip': {
      const thing = p.carried.find((t) => t.id === e.id && isItem(t.kind))
      return thing ? wearing(p, thing) : p
    }
    case 'takeOff': {
      const thing = p.worn[e.place]
      return thing && !isArm(thing.kind) ? { ...p, worn: { ...p.worn, [e.place]: null }, carried: [...p.carried, thing] } : p
    }
    case 'dismantle': {
      const gone = carriedOf(p).filter((t) => e.ids.includes(t.id))
      if (!gone.length || gone.length !== new Set(e.ids).size) return p
      return { ...p, ...gained(p, sum(gone.map(givesBack))), carried: p.carried.filter((t) => !gone.includes(t)) }
    }
    case 'temper': {
      const thing = thingOf(p, e.id)
      const next = thing && nextTemper(thing)
      return next && next.to === e.to && atCamp(p) && canPay(p, next.cost) ? { ...tempered(p, e.id), ...paid(p, next.cost) } : p
    }
    case 'buy': {
      const offer = atCamp(p) && offersOf(p).find(({ id }) => id === e.id)
      if (!offer || !canPay(p, offer.cost)) return p
      const { gives } = offer
      const less = { ...p, ...paid(p, offer.cost), stall: { ...p.stall, taken: [...p.stall.taken, offer.n] } }
      return gives.kind === 'swap' ? { ...less, ...gained(less, gives.stuff) } : given(less, gives.item, gives.kind === 'sealed' ? gives.temper : 1)
    }
    case 'learn': {
      const next = nextLevel(p, e.skill)
      if (!next || next.to !== e.to || p.now.kind === 'away' || !canPay(p, next.cost)) return p
      const more = { ...p, ...paid(p, next.cost), known: { ...p.known, [e.skill]: next.to } }
      return isSpell(e.skill) && !p.chosen.spell ? choosing(more, e.skill) : more
    }
    case 'choose': return p.known[e.skill] && p.chosen[kindOf(e.skill)] !== e.skill ? choosing(p, e.skill) : p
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
const choosing = (p: Profile, id: SkillId): Profile => ({ ...p, chosen: { ...p.chosen, [kindOf(id)]: id } })
/** The profile with one more thing. It puts itself on where nothing is worn or carried for its place, unless the back is bare because the suit is made so. */
export function given(p: Profile, kind: Item, temper: Level): Profile {
  const place = placeOf(kind)
  const thing: Thing = { id: p.made, kind, temper, fresh: true }
  const first = isItem(kind) && !p.worn[place] && !carriedOf(p).some((t) => placeOf(t.kind) === place) && !(place === 'cloak' && inBareSuit(p))
  return { ...p, made: p.made + 1, ...(first ? { worn: { ...p.worn, [place]: thing } } : { carried: [...p.carried, thing] }) }
}
/** Whether all of a set that has no cloak is on. A cloak would take that look away. */
const inBareSuit = (p: Profile) => KNIGHTS.some((set) => entry(set).noCloak && wearsAll(p, set))
/** Something put on that was carried, in the place of what is worn there. */
function wearing(p: Profile, thing: Thing): Profile {
  const place = placeOf(thing.kind)
  const off = p.worn[place]
  return { ...p, worn: { ...p.worn, [place]: thing }, carried: p.carried.flatMap((t) => (t.id !== thing.id ? [t] : off ? [off] : [])) }
}
/** One thing made into another, wherever it is. */
function changed(p: Profile, id: number, to: (thing: Thing) => Thing): Profile {
  const on = PLACES.find((place) => p.worn[place]?.id === id)
  return on ? { ...p, worn: { ...p.worn, [on]: to(p.worn[on]!) } } : { ...p, carried: p.carried.map((t) => (t.id === id ? to(t) : t)) }
}

// ------------------------------------------------------------------ worked out, never stored

/** The dive in progress, if there is one. */
export const diveOf = (p: Profile) => (p.now.kind === 'dive' ? p.now : null)
/** Whether the smith and the trader will deal. */
export const atCamp = (p: Profile) => p.now.kind === 'camp'
export const canPay = (p: Profile, cost: Cost) => MATERIALS.every((m) => p[m] >= (cost[m] ?? 0))

/** What is worn in a place, if this build knows it. A hand holds what a new player has where it does not. */
export function wornIn(p: Profile, place: Hand): Thing
export function wornIn(p: Profile, place: Place): Thing | null
export function wornIn(p: Profile, place: Place): Thing | null {
  const thing = p.worn[place]
  return thing && isItem(thing.kind) ? thing : place in FIRST ? { id: -1, kind: FIRST[place as Hand], temper: 1 } : null
}
/** Everything worn, from the helm to the gun. */
export const wornOf = (p: Profile): Thing[] => PLACES.flatMap((place) => wornIn(p, place) ?? [])
/** Everything carried that this build knows. */
export const carriedOf = (p: Profile) => p.carried.filter((t) => isItem(t.kind))
export const thingOf = (p: Profile, id: number) => [...wornOf(p), ...carriedOf(p)].find((t) => t.id === id)
/** The kinds that are owned, each with the best temper there is of it. */
export function kindsOf(p: Pick<Profile, 'worn' | 'carried'>): Partial<Record<Item, Level>> {
  const best: Partial<Record<Item, Level>> = {}
  for (const t of [...Object.values(p.worn), ...p.carried]) if (t && isItem(t.kind)) best[t.kind] = Math.max(best[t.kind] ?? 1, t.temper) as Level
  return best
}
/** What is new and has not been looked at. */
export const unseen = (p: Profile) => [...wornOf(p), ...carriedOf(p)].filter((t) => t.fresh)

/** The next temper of something and what it costs, or null at the top. */
export function nextTemper({ kind, temper }: Pick<Thing, 'kind' | 'temper'>) {
  const cost = costOf(kind, temper + 1)
  return cost ? { to: (temper + 1) as Level, cost } : null
}
/** Whether what there is of everything would pay for the next temper of something. Where the smith is does not matter here. */
export const forgeable = (p: Profile, thing: Thing) => { const next = nextTemper(thing); return !!next && canPay(p, next.cost) }
/** What the smith could do for what is worn, the least tempered first, and the sword before the rest of those. */
export const worthForging = (p: Profile) => wornOf(p).filter((t) => forgeable(p, t)).sort((a, b) => a.temper - b.temper || Number(placeOf(b.kind) === 'weapon') - Number(placeOf(a.kind) === 'weapon'))
/** The profile as it would be with something one temper higher, whatever that costs. */
export const tempered = (p: Profile, id: number): Profile => changed(p, id, (t) => ({ ...t, temper: (t.temper + 1) as Level }))
/** The profile as it would be with something on that may not even be owned, for trying it. */
export const trying = (p: Profile, { kind, temper }: Pick<Thing, 'kind' | 'temper'>): Profile => ({ ...p, worn: { ...p.worn, [placeOf(kind)]: { id: -1, kind, temper } } })

/**
 * The profile as it would be with a skill at a level, whether or not it is known, and a sword in hand that it can be done with. One that is lent for that is as good as
 * the one it takes the place of.
 */
export function lent(p: Profile, id: SkillId, level: SkillLevel): Profile {
  const learned = choosing({ ...p, known: { ...p.known, [id]: level } }, id)
  const { kind, temper } = wornIn(p, 'weapon')
  const takes = kindOf(id)
  return takes === 'spell' || kindOfSword(kind) === takes ? learned : trying(learned, { kind: LENDS[takes], temper })
}
/** The sword that is lent for trying each kind of heavy attack. */
const LENDS: Record<Exclude<SkillKind, 'spell'>, Item> = { sword: 'weapon/worn', heavy: 'weapon/houndstooth' }
const kindOfSword = (item: Item) => swordKindOf(classesOf({ ...FIRST_ARMS, weapon: idOf(item) as Arms['weapon'] }).weapon)
/** Which kind of heavy attack goes with the sword in hand. */
export const swingsAs = (p: Profile) => kindOfSword(wornIn(p, 'weapon').kind)

/** How good a thing is, to set beside another for the same place. */
export const strengthOf = ({ kind, temper }: Thing) => worthOf(kind, temper)
export const wearsAll = (p: Profile, set: KnightId) => piecesOf(set).every((kind) => p.worn[placeOf(kind)]?.kind === kind)
/** What protects the hero: everything they wear. */
export const armour = (p: Profile) => SLOTS.reduce((n, slot) => n + (wornIn(p, slot) ? strengthOf(wornIn(p, slot)!) : 0), 0)
/** The set whose gift is in use, which is the one that all of is worn. */
export const giftOf = (p: Profile): KnightId | null => KNIGHTS.find((set) => GIFTS[set].gives && wearsAll(p, set)) ?? null

/** What the hero fights with: what is in their hands, and what they do with it. */
export function loadoutOf(p: Profile): Loadout {
  const [attack, spell] = [usedIn(p, swingsAs(p)), usedIn(p, 'spell')]
  const { weapon, gun } = classesOf(equipped(p).arms)
  return { weapon, gun, signature: attack!, spell }
}
/** How the hero looks, and how strong they are. */
export function equipped(p: Profile): { look: Look; arms: Arms; strength: Strength } {
  const all = wornOf(p)
  const { weapon, gun, ...worn } = Object.fromEntries(PLACES.map((place) => [place, idOf(wornIn(p, place)?.kind ?? bareOf(place as Slot))])) as Record<Place, string>
  // The hero has one temper for the whole body so far: the average of all they wear, rounded up, so that the first thing raised past the rest is seen at once.
  // A bare place holds it down, except the back, where nothing is a choice.
  const places = PLACES.length - (wornIn(p, 'cloak') ? 0 : 1)
  const tempers = all.reduce((n, t) => n + t.temper, 0) + places - all.length
  const gift = giftOf(p)
  const damage = (hand: Hand) => { const { kind, temper } = wornIn(p, hand); return damageOf(kind, temper) }
  return {
    look: { ...(worn as Omit<Look, 'level'>), level: Math.ceil(tempers / places) as Level },
    arms: { weapon, gun } as Arms,
    strength: { ...NO_GEAR, taken: takenWith(armour(p)), weapon: damage('weapon'), gun: damage('gun'), ...(gift && GIFTS[gift].gives) },
  }
}
