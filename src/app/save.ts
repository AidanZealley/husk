import { MATERIALS, PLACES, piecesOf } from '../profile/items.ts'
import { apply, type Find, type Found, type Gain, type Haul, isHaul, kept, newProfile, type Profile, type ProfileEvent } from '../profile/profile.ts'
import { type Level, LEVELS } from '../render/gear/look.ts'
import { type Dive, isDive, isNamed, type Way } from '../sim/dive.ts'
import { FIRST_REGION, REGION_IDS } from '../sim/regions.ts'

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
    // One from before there were regions was in the first.
    const { now, dive = now } = JSON.parse(store.getItem(KEY)!).profile
    const at = { region: FIRST_REGION, ...dive.at }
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
/** A profile as versions 1 to 7 had it, give or take what each of them added. */
type Bagged = Omit<Profile, 'now' | 'fresh'> & { bag: readonly Find[]; dive: { at: Dive; found: readonly (Find | Haul)[] } | null }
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
 * Version 7 had a bag, whose things counted for nothing until somebody kept them. All of it is kept now, oldest first, by the same rules. What
 * it did is only written down for this. Of what was kept by hand before, nobody can tell any more.
 */
function fromBag({ bag, dive, ...rest }: Bagged): Profile {
  const gains = new Map<string, Gain>()
  let p: Profile = { ...rest, fresh: [], now: { kind: 'away' } }
  for (const find of bag) {
    const [next, gain] = kept(p, find)
    p = next
    gains.set(find.id, gain)
  }
  if (!dive) return p
  const found = Array.isArray(dive.found) ? dive.found.map((f) => (!isHaul(f) && gains.has(f.id) ? { ...f, gain: gains.get(f.id) } : f)) : dive.found
  return { ...p, now: { kind: 'dive', at: dive.at, found } }
}
const isText = (s: unknown) => typeof s === 'string'
const isCount = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0
const isFind = (f: Find) => isText(f.id) && isText(f.item) && (f.temper === undefined || LEVELS.includes(f.temper as Level))
const isGain = (g: Gain) => isCount(g.from) && LEVELS.includes(g.to) && isCount(g.ore)
const areFound = (all: Found) => Array.isArray(all) && all.every((f) => isFind(f) && (isHaul(f) ? isCount(f.n) : f.gain === undefined || isGain(f.gain)))
const isWhereabouts = (now: Profile['now']) => ['away', 'camp', 'dive'].includes(now.kind)
const isRegion = (id: unknown) => (REGION_IDS as readonly unknown[]).includes(id)
const sound = ({ owned, fresh, now, shown, gift, stall, open, past, ...counts }: Profile) =>
  Array.isArray(past) && past.every((d) => Number.isSafeInteger(d.seed) && areFound(d.found)) &&
  Array.isArray(open) && open.every(isRegion) && open.includes(FIRST_REGION) && isRegion(stall.region) && Number.isSafeInteger(stall.seed) && Array.isArray(stall.taken) && stall.taken.every(isCount) &&
  MATERIALS.every((m) => isCount(counts[m])) && isWhereabouts(now) && Array.isArray(fresh) && fresh.every(isText) && Object.values(owned).every((level) => LEVELS.includes(level)) && PLACES.every((place) => isText(shown[place])) &&
  (gift === null || isText(gift))
