import { apply, ITEM_SLOTS, type Item, itemOf, newProfile, type Profile, type ProfileEvent } from '../profile/profile.ts'
import { LEVELS } from '../render/gear/look.ts'

/**
 * Keeps the profile in browser storage, and is the only thing that writes it there. A `Save` exists only in the tab that holds the
 * lock, so no other tab can have a stale copy or write one.
 */

export const KEY = 'husk.profile'
const VERSION = 1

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
  constructor(store: Storage | null) {
    this.store = store
    try {
      this.profile = (store && load(store)) ?? newProfile()
      this.keeping = store ? 'saved' : 'never'
    } catch {
      this.profile = newProfile()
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
    const { version, profile } = JSON.parse(text)
    return version === VERSION && sound(profile) ? profile : null
  } catch {
    return null
  }
}
const isItem = (i: Item) => typeof i.set === 'string' && ITEM_SLOTS.includes(i.slot) && LEVELS.includes(i.temper)
const sound = (p: Profile) =>
  Object.values(p.finds).every((f) => f === 'used' || isItem(f)) &&
  ITEM_SLOTS.every((slot) => itemOf(p, p.worn[slot])?.slot === slot) &&
  Object.entries(p.shown).every(([slot, set]) => ITEM_SLOTS.includes(slot as never) && typeof set === 'string') &&
  Number.isSafeInteger(p.ore) && p.ore >= 0
