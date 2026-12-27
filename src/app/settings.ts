import { debris, debrisDefaults } from '../render/debris'
import { BUILD } from '../render/frame'
import type { ArenaId } from '../sim/arenas'
import type { Grade } from '../sim/dungeon'
import { NORMAL, tuneAt } from '../sim/difficulty'
import { defaultTune, type Tune } from '../sim/tune'
import type { ExaltedWay } from '../render/temper'
import { DEV } from './page'
import type { CombatSound } from './sound'

export type Settings = { debris: typeof debrisDefaults; minimap: boolean; rows: number; arena: ArenaId; volume: number; /** How loud the bed of each place is, beside everything else. */ ambience: number; /** How combat sounds, only until one is chosen. It was called `combat` before there were layers, so that everyone starts on them. */ blows: CombatSound; /** How many heads tall the hero is. */ build: number; /** Of the dungeon in the next dive, for trying them out. */ grade: Grade; /** Which look of temper 5 is being tried. Goes when that trial does. */ exalted: ExaltedWay; /** From 0 to 10. Says where the sliders of `tune` start. */ difficulty: number; tune: Tune }
const KEY = 'husk.settings'
/** The size of the picture is settled. Only a page being worked on may still change it, and the tools that drive a browser. */
const ROWS = 360
const mayResize = () => DEV || navigator.webdriver
const defaults = (): Settings => ({
  debris: Object.assign(debris, debrisDefaults), minimap: true, rows: ROWS, arena: 'crypt', volume: 0.7, ambience: 0.5, blows: 'layered', build: BUILD.base, grade: 'low', exalted: 'b', difficulty: NORMAL, tune: defaultTune(),
})

export function loadSettings(): Settings {
  const d = defaults()
  try {
    // Only what is still a setting. What the hero wears was one, before gear had to be found.
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const kept = Object.fromEntries(Object.entries(s).filter(([k]) => k in d))
    return { ...d, ...kept, debris: Object.assign(d.debris, s.debris), ...(!mayResize() && { rows: ROWS }), tune: { ...tuneAt(s.difficulty ?? NORMAL), ...s.tune } }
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
    localStorage.setItem(KEY, JSON.stringify({ ...s, debris: Object.fromEntries(Object.entries(s.debris).filter(([k, v]) => debrisDefaults[k as keyof typeof debrisDefaults] !== v)), tune: movedOf(s) }))
  } catch { /* private window: settings last for this visit */ }
}
