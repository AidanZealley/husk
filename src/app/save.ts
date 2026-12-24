import { PLACES } from '../profile/items.ts'
import { apply, type Find, newProfile, type Profile, type ProfileEvent } from '../profile/profile.ts'
import { type Level, LEVELS } from '../render/gear/look.ts'
import { type Dive, isDive } from '../sim/dive.ts'

/**
 * Keeps the profile in browser storage, and is the only thing that writes it there. A `Save` exists only in the tab that holds the
 * lock, so no other tab can have a stale copy or write one.
 */

export const KEY = 'husk.profile'
const VERSION = 2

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

  apply(event: ProfileEvent) {
    const next = apply(this.profile, event)
    if (next === this.profile) return
    this.profile = next
    if (this.keeping === 'never') return
    try {
      this.store!.setItem(KEY, JSON.stringify({ version: VERSION, profile: next }))
      this.keeping = 'saved'
    } catch {
      this.keeping = 'behind'
    }
  }
}

/**
 * Waits until no other tab holds the save, then loads it and holds it until this page is gone. In a second tab that means waiting
 * for the first to close. Without locks, which browsers only offer on https and localhost, nothing can be saved safely.
 */
export const openSave = (store = storage(), locks: Pick<LockManager, 'request'> | undefined = navigator.locks) =>
  new Promise<Save>((ready) => {
    const unsaved = () => ready(new Save(null))
    if (!locks) return unsaved()
    locks.request(KEY, () => {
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
    const profile = version === 1 ? fromFirst(written) : written
    if ((version !== 1 && version !== VERSION) || !sound(profile)) return null
    // A dive through a place that is gone cannot be carried on, but what was found on it is in the bag.
    return { ...profile, dive: profile.dive && isDive(profile.dive.at) && areFinds(profile.dive.found) ? profile.dive : null }
  } catch {
    return null
  }
}
/** Version 1 knew only which areas a dive had been through. It had no dungeons, and nothing about what was beaten. */
function fromFirst(profile: Profile): Profile {
  if (!profile.dive) return profile
  const { path, ...at } = profile.dive.at as Dive & { path: string[] }
  return { ...profile, dive: { ...profile.dive, at: { ...at, grade: 'low', where: { kind: 'delve', path, kept: null } } } }
}
const isText = (s: unknown) => typeof s === 'string'
const areFinds = (all: readonly Find[]) => Array.isArray(all) && all.every((f) => isText(f.id) && isText(f.item) && (f.temper === undefined || LEVELS.includes(f.temper as Level)))
const sound = ({ owned, bag, shown, gift }: Profile) =>
  Object.values(owned).every((level) => LEVELS.includes(level)) && areFinds(bag) && PLACES.every((place) => isText(shown[place])) &&
  (gift === null || isText(gift))
