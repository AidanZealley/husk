import { type Look, PLAIN, RANKS, SETS } from '../render/gear'
import type { ArenaId } from '../sim/arenas'
import { defaultTune, type Tune } from '../sim/tune'
import { GUNS, type Loadout, STARTER, WEAPONS } from '../sim/weapons'

export type Settings = { scheme: 'keys' | 'mouse'; rows: number; arena: ArenaId; volume: number; look: Look; loadout: Loadout; tune: Tune }
const KEY = 'husk.settings'
const defaults = (): Settings => ({ scheme: 'keys', rows: 360, arena: 'crypt', volume: 0.7, look: { ...PLAIN }, loadout: { ...STARTER }, tune: defaultTune() })

/** Keeps saved choices that still exist, so renaming a piece of gear never breaks an old save. */
const known = <T extends object>(base: T, saved: Partial<T> = {}, exists: (id: string, slot: string) => boolean): T =>
  ({ ...base, ...Object.fromEntries(Object.entries(saved).filter(([slot, id]) => slot in base && exists(String(id), slot))) })

export function loadSettings(): Settings {
  const d = defaults()
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return {
      ...d, ...s, tune: { ...d.tune, ...s.tune },
      look: known(d.look, s.look, (id, slot) => id in (slot.endsWith('Rank') ? RANKS : SETS)),
      loadout: known(d.loadout, s.loadout, (id, slot) => id in (slot === 'gun' ? GUNS : WEAPONS)),
    }
  } catch {
    return d
  }
}
export function saveSettings(s: Settings) {
  // Only changed tuning is stored, so better defaults in a new build still reach the player.
  const d = defaultTune()
  const tune = Object.fromEntries(Object.entries(s.tune).filter(([k, v]) => d[k as keyof Tune] !== v))
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, tune }))
  } catch { /* private window: settings last for this visit */ }
}
