import { PREVIEW } from '../render/gear/catalogue'
import { BUILD } from '../render/frame'
import type { ArenaId } from '../sim/arenas'
import type { Grade } from '../sim/dungeon'
import { NORMAL, tuneAt } from '../sim/difficulty'
import { defaultTune, type Tune } from '../sim/tune'
import type { MotionWay, Low } from '../render/motions'
import type { ExaltedWay } from '../render/temper'
import type { SpellId, SpellLevel } from '../sim/spells'
import type { SignatureId } from '../sim/weapons'
import type { CombatSound } from './sound'

export type Settings = { scheme: 'keys' | 'mouse'; rows: number; arena: ArenaId; volume: number; /** How loud the bed of each place is, beside everything else. */ ambience: number; /** How combat sounds, only until one is chosen. It was called `combat` before there were layers, so that everyone starts on them. */ blows: CombatSound; /** How many heads tall the hero is. */ build: number; /** Of the dungeon in the next dive, for trying them out. */ grade: Grade; /** Which way of moving is being tried. Goes when the trial does. */ motion: MotionWay; /** How many degrees the blade points down at rest under B, while that is being chosen. */ low: Low; /** Which signature a held button gathers for, whatever is in hand, to try them all out. `own` is the weapon's. */ signature: 'own' | SignatureId; /** What is in the other hand, to try spells out before any can be found: the player's own gun, or a spell at this level. */ off: 'own' | SpellId; level: SpellLevel; /** Which look of temper 5 is being tried. Goes when that trial does. */ exalted: ExaltedWay; /** From 0 to 10. Says where the sliders of `tune` start. */ difficulty: number; tune: Tune }
const KEY = 'husk.settings'
const defaults = (): Settings => ({
  scheme: 'keys', rows: 360, arena: 'crypt', volume: 0.7, ambience: 0.5, blows: 'layered', build: BUILD.base, grade: 'low', motion: 'b', low: 25, exalted: 'b', signature: 'own', off: 'own', level: 1, difficulty: NORMAL, tune: defaultTune(),
  ...(PREVIEW && { rows: 540 }),
})

export function loadSettings(): Settings {
  const d = defaults()
  try {
    // Only what is still a setting. What the hero wears was one, before gear had to be found.
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const kept = Object.fromEntries(Object.entries(s).filter(([k]) => k in d))
    return { ...d, ...kept, tune: { ...tuneAt(s.difficulty ?? NORMAL), ...s.tune } }
  } catch {
    return d
  }
}
/** The sliders that are not where the dial has them. Only these are stored, so better defaults in a new build still reach the player. */
export function movedOf({ tune, difficulty }: Settings) {
  const d = tuneAt(difficulty)
  return Object.fromEntries(Object.entries(tune).filter(([k, v]) => d[k as keyof Tune] !== v))
}
export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...s, tune: movedOf(s) }))
  } catch { /* private window: settings last for this visit */ }
}
