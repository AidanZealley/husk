import { type Arms, FIRST_ARMS, knownArms } from '../render/arms'
import { built, isKnight, LIMB_SLOTS, type Look, outfit, PLAIN, PREVIEW, type Slot, SLOTS } from '../render/gear'
import { BUILD } from '../render/frame'
import { fromScaleOfTen, type Level, LEVELS } from '../render/temper'
import type { ArenaId } from '../sim/arenas'
import { defaultTune, type Tune } from '../sim/tune'

export type Settings = { scheme: 'keys' | 'mouse'; rows: number; arena: ArenaId; volume: number; look: Look; /** How many heads tall the hero is. */ build: number; arms: Arms; tune: Tune }
const KEY = 'husk.settings'
const defaults = (): Settings => ({
  scheme: 'keys', rows: 360, arena: 'crypt', volume: 0.7, look: PLAIN, build: BUILD.base, arms: FIRST_ARMS, tune: defaultTune(),
  ...(PREVIEW && { rows: 540, ...outfit('leather') }),
})

/**
 * Before the ladder, a look had a rank of 0 to 2 for its weapons and one for its guns. After that, `temper` ran from 0 to 9. `level`
 * has a name of its own, so nothing is ever converted twice.
 */
type Before = { weaponRank?: number; gunRank?: number; temper?: number }
/** Keeps what still exists out of an unknown save, so renaming a piece of gear never breaks an old one. */
function readLook(s: Partial<Look> & Before = {}, plain: Look): Look {
  const before = fromScaleOfTen(s.temper ?? [0, 4, 7][Math.max(s.weaponRank ?? 0, s.gunRank ?? 0)])
  // A look saved before the five pieces keeps the whole suit its chest came with.
  const { gloves, legs, boots } = built(s.chest ?? '') ? outfit(s.chest!).look : plain
  const base = { ...plain, gloves, legs, boots }
  const fits = (slot: Slot, id = '') => built(id) && (isKnight(id) || !LIMB_SLOTS.some((k) => k === slot))
  const worn = Object.fromEntries(SLOTS.map((k) => [k, fits(k, s[k]) ? s[k] : base[k]])) as Omit<Look, 'level'>
  return { ...worn, level: LEVELS.includes(s.level as Level) ? s.level! : before }
}

export function loadSettings(): Settings {
  const d = defaults()
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    // Arms used to be models hung from a set, picked by class. A save from then gets what suits the set it wears.
    const { loadout: _, ...rest } = s
    const look = readLook(s.look, d.look)
    return { ...d, ...rest, tune: { ...d.tune, ...s.tune }, look, arms: knownArms(s.arms ?? {}, outfit(look.chest, look.level, d.arms).arms) }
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
