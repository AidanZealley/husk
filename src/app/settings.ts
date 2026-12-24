import { armsOf, built, isKnight, type Look, outfit, PLAIN, PREVIEW } from '../render/gear'
import { BUILD } from '../render/frame'
import { fromScaleOfTen, type Level, LEVELS } from '../render/temper'
import type { ArenaId } from '../sim/arenas'
import { defaultTune, type Tune } from '../sim/tune'
import { type ArmId, isWeapon, type Loadout, OFFHANDS, STARTER, WEAPONS } from '../sim/weapons'

export type Settings = { scheme: 'keys' | 'mouse'; rows: number; arena: ArenaId; volume: number; look: Look; /** How many heads tall the hero is. */ build: number; loadout: Loadout; tune: Tune }
const KEY = 'husk.settings'
const defaults = (): Settings => ({
  scheme: 'keys', rows: 360, arena: 'crypt', volume: 0.7, look: PLAIN, build: BUILD.base, loadout: { ...STARTER }, tune: defaultTune(),
  ...(PREVIEW && { rows: 540, ...outfit('leather') }),
})

/** Keeps what still exists out of an unknown save, so renaming a piece of gear never breaks an old one. */
const known = <K extends string, V extends string>(base: Record<K, V>, saved: Partial<Record<string, string>> = {}, exists: (id: string, k: K) => boolean) =>
  Object.fromEntries((Object.keys(base) as K[]).map((k) => [k, exists(saved[k] ?? '', k) ? (saved[k] as V) : base[k]])) as Record<K, V>

/**
 * Before the ladder, a look had one theme for all weapons, one for all guns, and a rank of 0 to 2 for each. After that, `temper`
 * ran from 0 to 9. `level` has a name of its own, so nothing is ever converted twice.
 */
type Before = { weapon?: string; gun?: string; weaponRank?: number; gunRank?: number; temper?: number }
function readLook(s: Partial<Look> & Before = {}, plain: Look): Look {
  const arms = s.arms ?? Object.fromEntries((Object.keys(plain.arms) as ArmId[]).map((id) => [id, isWeapon(id) ? s.weapon : s.gun]))
  const before = fromScaleOfTen(s.temper ?? [0, 4, 7][Math.max(s.weaponRank ?? 0, s.gunRank ?? 0)])
  const { helm, chest, cloak } = plain
  const worn = known({ helm, chest, cloak }, s as Record<string, string>, built)
  // A look saved before the five pieces keeps the whole suit its chest came with.
  const { gloves, legs, boots } = isKnight(worn.chest) ? outfit(worn.chest).look : plain
  return {
    ...worn,
    ...known({ gloves, legs, boots }, s as Record<string, string>, (id) => built(id) && isKnight(id)),
    // A set of the ladder makes only one weapon and one off-hand, so being a real set is not enough.
    arms: known(plain.arms, arms, (id, arm) => built(id) && armsOf(id).includes(arm)),
    level: LEVELS.includes(s.level as Level) ? s.level! : before,
  }
}

export function loadSettings(): Settings {
  const d = defaults()
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return {
      ...d, ...s, tune: { ...d.tune, ...s.tune },
      look: readLook(s.look, d.look),
      loadout: {
        weapon: s.loadout?.weapon in WEAPONS ? s.loadout.weapon : d.loadout.weapon,
        offhand: [s.loadout?.offhand, s.loadout?.gun].find((id) => id in OFFHANDS) ?? d.loadout.offhand,
      },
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
