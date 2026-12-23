import type { ArenaId } from '../sim/arenas'
import { defaultTune, type Tune } from '../sim/tune'

export type Settings = { scheme: 'keys' | 'mouse'; rows: number; arena: ArenaId; volume: number; tune: Tune }
const KEY = 'husk.settings'
const defaults = (): Settings => ({ scheme: 'keys', rows: 360, arena: 'crypt', volume: 0.7, tune: defaultTune() })

export function loadSettings(): Settings {
  const d = defaults()
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { ...d, ...s, tune: { ...d.tune, ...s.tune } }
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
