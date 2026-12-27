import type { Area } from './area.ts'
import { random } from './math.ts'
import { BOSSES } from './foes.ts'
import { TRIO } from './trios.ts'
import type { FoeKind, Placed } from './run.ts'

/**
 * What a beaten group leaves behind, by who was in it. This table is the only place that says so. In a dungeon that is trophies alone, beside its prize, and maybe splinters, which
 * are in `dungeon.ts`.
 */
const PAYS = {
  /** Ore, for the camp itself and for each of its waves. The first three camps always come to enough for one first upgrade. */
  camp: 3,
  wave: 1,
  /** Scrap electronics, for each camp, however big. */
  scrap: 1,
  /** Cores, for one with an elite in it, however many there are. */
  elite: 1,
  /** Trophies, for each elite and for a boss. */
  trophy: { elite: 1, boss: 4 },
  /** Cores for one with a boss in it, by which boss, and how often there is a prize of so many more as well. */
  bosses: { doorkeeper: { cores: 1, prize: { cores: 6, chance: 0.25 } } } as Partial<Record<FoeKind, { cores: number; prize: { cores: number; chance: number } }>>,
}

export type Spoil = Omit<Placed, 'id'> & { /** How often it is there at all, if not always. */ chance?: number }

/**
 * Everything the groups of an area can leave behind. It is worked out from who is in them, so a new layout pays without being told to.
 * The order never changes, because a saved dive counts by it. Whatever is only there sometimes comes after what always is, so that it moves nothing else, and scrap
 * and then trophies come last of all, because they were the last to be added.
 */
export function spoilsOf(area: Area): Spoil[] {
  const prizes: Spoil[] = [], scrap: Spoil[] = [], trophies: Spoil[] = []
  const rest = area.groups.flatMap(({ at, waves }, after): Spoil[] => {
    if (!Array.isArray(waves)) return []
    const heads = waves.reduce((n, { elite = [], trio, ...kinds }) => n + ([elite].flat().length + (trio ? TRIO : 0)) * PAYS.trophy.elite + Object.keys(kinds).filter((k) => k in BOSSES).length * PAYS.trophy.boss, 0)
    if (heads) trophies.push({ item: 'trophies', n: heads, at, after })
    if (area.deep) return []
    const boss = waves.flatMap((w) => Object.keys(w)).map((who) => PAYS.bosses[who as FoeKind]).find(Boolean)
    // It rises before everyone, as a dungeon's prize does.
    if (boss) prizes.push({ item: 'cores', n: boss.prize.cores, at, after, prize: true, chance: boss.prize.chance })
    scrap.push({ item: 'scrap', n: PAYS.scrap, at, after })
    const cores = boss?.cores ?? (waves.some((w) => w.elite || w.trio) ? PAYS.elite : 0)
    const ore = { item: 'ore', n: PAYS.camp + PAYS.wave * waves.length, at, after }
    return cores ? [ore, { item: 'cores', n: cores, at, after }] : [ore]
  })
  return [...rest, ...prizes, ...scrap, ...trophies]
}

/** What they leave on the dive with this seed. It has dice of its own, so it never changes what else that dive has to find. */
export function spoilsOn(area: Area, seed: number): Omit<Placed, 'id'>[] {
  const s = { rng: seed ^ 0x4ea7 }
  return spoilsOf(area).flatMap(({ chance = 1, ...spoil }) => (chance === 1 || random(s) < chance ? [spoil] : []))
}
