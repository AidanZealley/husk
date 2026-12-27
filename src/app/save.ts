import { HANDS } from '../render/arms/catalogue.ts'
import { MATERIALS } from '../profile/economy.ts'
import { isArm, isItem, type Item, type Place, PLACES, piecesOf, placeOf } from '../profile/items.ts'
import { apply, type Find, type Found, type Haul, isHaul, newProfile, type Profile, type ProfileEvent, strengthOf, type Thing } from '../profile/profile.ts'
import { classOf } from '../profile/words.ts'
import { type Level, LEVELS } from '../render/gear/look.ts'
import { type Dive, isDive, isNamed, type Way } from '../sim/dive.ts'
import { FIRST_REGION, REGION_IDS } from '../sim/regions.ts'
import { SKILL_LEVELS } from '../sim/skills.ts'
import type { SignatureId } from '../sim/weapons.ts'

/**
 * Keeps the profile in browser storage, and is the only thing that writes it there. A `Save` exists only in the tab that holds the
 * lock, so no other tab can have a stale copy or write one.
 */

export const KEY = 'husk.profile'
/** The character before the last time someone started over. There is only ever one. */
export const BEFORE = `${KEY}.before`

/**
 * - `saved`: storage has everything.
 * - `behind`: the last write failed, most likely because storage is full. Play goes on, storage still has the write before, and the
 *   next change tries again with everything.
 * - `never`: nothing is written during this visit, because storage or locks are blocked, or because a save that could not be read
 *   could not be set aside either.
 */
export type Keeping = 'saved' | 'behind' | 'never'

export class Save {
  profile: Profile
  keeping: Keeping
  private store: Storage | null

  /** Loads what is stored. Only for the tab that holds the lock. */
  constructor(store: Storage | null, fresh = newProfile()) {
    this.store = store
    try {
      this.profile = (store && load(store)) ?? fresh
      this.keeping = store ? 'saved' : 'never'
    } catch {
      this.profile = fresh
      this.keeping = 'never'
    }
  }

  /** Whether there is a character that can come back. */
  get before() {
    return !!this.store?.getItem(BEFORE)
  }

  /**
   * Begins again with a new character and sets this one aside, or changes places with the one that was. It is set aside first, so if
   * storage has no room for that, nothing changes. True if it was done. The page has to be loaded again after it, because everything on it is about the character who left.
   */
  startOver(bringBack = false) {
    const { store } = this
    if (!store || this.keeping !== 'saved') return false
    const before = store.getItem(BEFORE)
    const next = bringBack ? before : written(newProfile())
    const profile = next && read(next)
    if (!profile) return false
    try {
      store.setItem(BEFORE, written(this.profile))
      store.setItem(KEY, next)
    } catch {
      if (before === null) store.removeItem(BEFORE)
      else store.setItem(BEFORE, before)
      return false
    }
    this.profile = profile
    return true
  }

  apply(event: ProfileEvent) {
    const next = apply(this.profile, event)
    if (next === this.profile) return
    this.profile = next
    if (this.keeping === 'never') return
    try {
      this.store!.setItem(KEY, written(next))
      this.keeping = 'saved'
    } catch {
      this.keeping = 'behind'
    }
  }
}

/**
 * Waits until no other tab holds the save, then loads it and holds it until this page is gone. In a second tab that means waiting
 * for the first to close. Without locks, which browsers only offer on https and localhost, nothing can be saved safely.
 * Reading a save means knowing the place its dive is in, so `before` hears of that first, and may take its time to have it drawn.
 */
export const openSave = (before: (left: Way | null) => unknown = () => {}, store = storage(), locks: Pick<LockManager, 'request'> | undefined = navigator.locks) =>
  new Promise<Save>((ready) => {
    const unsaved = () => ready(new Save(null))
    if (!locks) return unsaved()
    locks.request(KEY, async () => {
      await before(store && leftIn(store))
      ready(new Save(store))
      return new Promise<never>(() => {})
    }).catch(unsaved)
  })

/** Even asking for storage throws where it is blocked. */
function storage() {
  try {
    return localStorage
  } catch {
    return null
  }
}

/** Where the dive in a save was left, as far as that can be told without reading all of it. */
function leftIn(store: Storage): Way | null {
  try {
    // One from before there were regions was in the first, and one from before there were floors on the first.
    const { now, dive = now } = JSON.parse(store.getItem(KEY)!).profile
    const at = { region: FIRST_REGION, floor: 0, ...dive.at }
    return isNamed(at) ? at : null
  } catch {
    return null
  }
}

function load(store: Storage): Profile | null {
  const text = store.getItem(KEY)
  if (text === null) return null
  const profile = read(text)
  if (!profile) setAside(store, text)
  return profile
}

/** Moves a save that cannot be read out of the way. It is copied first, so if there is no room for that, this throws and it stays put. */
function setAside(store: Storage, text: string) {
  let n = 1
  while (store.getItem(`${KEY}.aside.${n}`) !== null) n++
  store.setItem(`${KEY}.aside.${n}`, text)
  store.removeItem(KEY)
}

/** The profile in a save, or null if any part of it is not as this version writes it. */
export function read(text: string): Profile | null {
  try {
    const { version, profile: written } = JSON.parse(text)
    if (!Number.isInteger(version) || version < 1 || version > VERSION) return null
    const profile = SINCE.slice(version - 1).reduce((p, next) => next(p), written as unknown) as Profile
    if (!sound(profile)) return null
    const { now } = profile
    // The camp is never come back to, only gone to.
    if (now.kind !== 'dive') return { ...profile, now: { kind: 'away' } }
    // Nobody can tell what was found on it, or which dive it was.
    if (!areFound(now.found) || !Number.isSafeInteger(now.at.seed)) return { ...profile, now: { kind: 'away' } }
    // A dive through a place that is gone, or that this build draws otherwise, cannot be carried on. It ends as if it was given up, with what was found kept.
    return isDive(now.at) ? profile : apply(profile, { type: 'end' })
  } catch {
    return null
  }
}
/** A profile as version 11 had it, and version 10. */
type Unsplintered = Omit<Profile, 'splinters'>
/** A profile as version 9 had it. Nobody learned anything: a heavy attack came with the sword. */
type Untaught = Omit<Unsplintered, 'known' | 'chosen' | 'trophies'>
/** A profile as version 8 had it: there was one more material, which only the last temper took. */
type Hearted = Untaught & { hearts: number }
/** A profile as versions 1 to 7 had it, give or take what each of them added. It had one temper for each kind, and a bag of what was not kept yet. */
type Bagged = Omit<Hearted, 'worn' | 'carried' | 'made' | 'scrap' | 'now'> & {
  owned: Record<string, Level>; bag: readonly Find[]; shown: Record<Place, string>; gift: string | null; dive: { at: Dive; found: readonly (Find | Haul)[] } | null
}
/** Each brings a save on by one version, from the first to the second and so on. Only ever add to the end. */
const SINCE = [
  fromFirst,
  // There were no materials.
  (p: Bagged) => ({ ...p, ore: 0, cores: 0 }),
  // There was no trader.
  (p: Bagged) => ({ ...p, stall: newProfile().stall }),
  // There were no hearts.
  (p: Bagged) => ({ ...p, hearts: 0 }),
  fromBeforeRegions,
  // Dives were forgotten once they were over.
  (p: Bagged) => ({ ...p, past: [] }),
  fromBag,
  fromHearts,
  fromUntaught,
  // A delve had one floor. There was no map either, and a missing one means no ground remembered.
  (p: Unsplintered): Unsplintered => (p.now.kind === 'dive' ? { ...p, now: { ...p.now, at: { ...p.now.at, floor: 0 } } } : p),
  // There were no splinters.
  (p: Unsplintered): Profile => ({ ...p, splinters: 0 }),
] as readonly ((p: unknown) => unknown)[]
const VERSION = SINCE.length + 1
const written = (profile: Profile) => JSON.stringify({ version: VERSION, profile })
/** Version 1 knew only which areas a dive had been through. It had no dungeons, and nothing about what was beaten. */
function fromFirst(profile: Bagged): Bagged {
  if (!profile.dive) return profile
  const { path, ...at } = profile.dive.at as Dive & { path: string[] }
  return { ...profile, dive: { ...profile.dive, at: { ...at, grade: 'low', where: { kind: 'delve', path, kept: null } } } }
}
/**
 * Version 5 had one region, and nothing said whether its boss had been beaten. Only the Doorkeeper, the hardest dungeon and the trader gave
 * anything of Drake, so whoever has some is taken to have beaten it, and so is whoever has all of Hound. Everything they had is still theirs.
 */
function fromBeforeRegions(p: Bagged): Bagged {
  const has = [...Object.keys(p.owned), ...p.bag.map((f) => f.item)]
  const beaten = has.some((item) => /\/(drake|hookfang|firedrake)$/.test(item)) || piecesOf('hound').every((item) => has.includes(item))
  return {
    ...p, open: beaten ? [...REGION_IDS] : [FIRST_REGION], stall: { ...p.stall, region: FIRST_REGION },
    dive: p.dive && { ...p.dive, at: { ...p.dive.at, region: FIRST_REGION } },
  }
}
/**
 * Version 7 knew kinds and not things. Everything owned becomes a thing at its temper, and so does everything in the bag. What counts now is what is worn,
 * so the best for each place is put on. The hands keep what they held, which was all that counted there, unless something that fights the same way is stronger.
 */
function fromBag({ owned, bag, shown, gift: _, dive, ...rest }: Bagged): Hearted {
  const all = [...Object.entries(owned).map(([kind, temper]) => ({ kind, temper })), ...bag.map(({ item, temper = 1 }) => ({ kind: item, temper, fresh: true as const }))].map((t, id) => ({ ...t, id }) as Thing)
  const blank = newProfile()
  const worn = Object.fromEntries(PLACES.map((place) => {
    const known = all.filter((t) => isItem(t.kind) && placeOf(t.kind) === place)
    const held = known.find((t) => t.kind === `${place}/${shown[place]}`)
    const fits = held && isArm(held.kind) ? known.filter((t) => classOf(t.kind) === classOf(held.kind)) : known
    // Of two that are as good, the one that showed.
    return [place, fits.toSorted((a, b) => strengthOf(b) - strengthOf(a) || Number(b === held) - Number(a === held))[0] ?? (blank.worn[place] && { ...blank.worn[place], id: all.length + blank.worn[place].id })]
  })) as Profile['worn']
  const on = Object.values(worn)
  return { ...rest, scrap: 0, worn, carried: all.filter((t) => !on.includes(t)), made: all.length + blank.made, now: dive ? { kind: 'dive', at: dive.at, found: dive.found } : { kind: 'away' } }
}
/**
 * Version 8 had hearts. Core fragments took their place, six for each, which is what one was made of. One that was found on a dive counts as the prize that is there now, or
 * whoever carries that dive on could take it again.
 */
function fromHearts({ hearts, ...p }: Hearted): Untaught {
  const found = (all: Found): Found => all.map((f) => ((f.item as string) === 'hearts' ? { id: f.id.replace(':hearts-', ':prize-'), item: 'cores', n: 6 * (f as Haul).n } : f))
  return { ...p, cores: p.cores + 6 * hearts, now: p.now.kind === 'dive' ? { ...p.now, found: found(p.now.found) } : p.now, past: p.past.map((d) => ({ ...d, found: found(d.found) })) }
}
/** Version 9 had no teacher. Every heavy attack there was could be used by anyone, so they are all known, and the one that came with the sword in hand is in use. */
function fromUntaught(p: Untaught): Unsplintered {
  const came: Partial<Record<string, SignatureId>> = { 'weapon/hookfang': 'undertow', 'weapon/oathbreaker': 'wings' }
  const known = Object.fromEntries((['line', 'undertow', 'wings', 'upheaval'] satisfies SignatureId[]).map((id) => [id, 1]))
  return { ...p, trophies: 2, known, chosen: { sword: came[p.worn.weapon.kind] ?? 'line', heavy: 'upheaval', spell: null } }
}
const isText = (s: unknown) => typeof s === 'string'
const isCount = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0
const isFind = (f: Find) => isText(f.id) && isText(f.item) && (f.temper === undefined || LEVELS.includes(f.temper as Level))
const areFound = (all: Found) => Array.isArray(all) && all.every((f) => isFind(f) && (!isHaul(f) || isCount(f.n)))
const isThing = (t: Thing | null) => !!t && isCount(t.id) && isText(t.kind) && LEVELS.includes(t.temper)
/** Every thing has a number of its own, below that of the next one. */
const areThings = ({ worn, carried, made }: Profile) => {
  const all = [...PLACES.flatMap((place) => worn[place] ?? []), ...carried]
  return HANDS.every((hand) => worn[hand]) && all.every(isThing) && new Set(all.map((t) => t.id)).size === all.length && all.every((t) => t.id < made) && PLACES.every((place) => worn[place] === null || placeOf(worn[place]!.kind) === place)
}
const isWhereabouts = (now: Profile['now']) => ['away', 'camp', 'dive'].includes(now.kind)
const isRegion = (id: unknown) => (REGION_IDS as readonly unknown[]).includes(id)
/** Which of them this build has does not matter, only that they could be skills. */
const areSkills = ({ known, chosen: { sword, heavy, spell } }: Profile) => Object.values(known).every((level) => SKILL_LEVELS.includes(level)) && [sword, heavy, spell ?? ''].every(isText)
const sound = (p: Profile) =>
  areThings(p) && areSkills(p) && MATERIALS.every((m) => isCount(p[m])) && isWhereabouts(p.now) &&
  Array.isArray(p.past) && p.past.every((d) => Number.isSafeInteger(d.seed) && areFound(d.found)) &&
  Array.isArray(p.open) && p.open.every(isRegion) && p.open.includes(FIRST_REGION) &&
  isRegion(p.stall.region) && Number.isSafeInteger(p.stall.seed) && Array.isArray(p.stall.taken) && p.stall.taken.every(isCount)
