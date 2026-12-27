import type { Level } from '../render/gear/look.ts'
import type { SkillLevel } from '../sim/skills.ts'
import { isArm, type Item, placeOf } from './items.ts'

/**
 * Everything that is taken apart, tempered and traded with, and every number of it, so that the pace is tuned here. What a beaten camp
 * leaves belongs to the simulation, and is in `PAYS` in `src/sim/spoils.ts`. `pnpm climb` says what a change does to the pace.
 */

/**
 * Each is also the name of its count in the profile. Ore and scrap are the basic ones, trophies are for the teacher alone, and splinters only come from the hardest
 * dungeons, for the last step of anything.
 */
export const MATERIALS = ['ore', 'scrap', 'cores', 'splinters', 'trophies'] as const
export type Material = (typeof MATERIALS)[number]
export const isMaterial = (name: string): name is Material => (MATERIALS as readonly string[]).includes(name)
/** What the smith and the trader take, and what the teacher does. */
export const [FOR_GEAR, FOR_SKILLS]: (readonly Material[])[] = [['ore', 'scrap', 'cores', 'splinters'], ['trophies', 'splinters']]
export type Cost = Partial<Record<Material, number>>
/** What something is made of: what it is tempered with, and what it gives back. */
export type Basic = 'ore' | 'scrap'

export const ECONOMY = {
  /** What it takes to reach each temper, in whatever the thing is made of and in the rare ones. */
  tempers: { 2: { basic: 10 }, 3: { basic: 40 }, 4: { basic: 60, cores: 1 }, 5: { basic: 150, cores: 6, splinters: 2 } } as Partial<Record<Level, { basic: number; cores?: number; splinters?: number }>>,
  /** What anything gives when it is dismantled, in what it is made of, and the share of what its tempers cost that comes back as well. */
  dismantled: { made: 15, back: 0.5 },
  /** What the teacher takes for each level of a skill. */
  skills: { 1: { trophies: 2 }, 2: { trophies: 6 }, 3: { trophies: 12, splinters: 1 } } as Record<SkillLevel, Cost>,
  trade: {
    piece: { ore: 60, cores: 1 } as Cost,
    sealed: { ore: 80 } as Cost,
    /** Never the other way: what lies deep has to be fetched from there. */
    swap: [{ cores: 1 }, { ore: 25 }] as readonly [Cost, Cost],
  },
}

/** Guns are electronics, and everything else is metal. */
export const madeOf = (kind: Item): Basic => (isArm(kind) && placeOf(kind) === 'gun' ? 'scrap' : 'ore')
/** What it takes to bring something to a temper from the one before, or null if there is no such step. */
export function costOf(kind: Item, to: number): Cost | null {
  const step = ECONOMY.tempers[to as Level]
  if (!step) return null
  const { basic, ...rare } = step
  return { [madeOf(kind)]: basic, ...rare }
}
/** What dismantling something gives. A temper it was found with counts as one that was paid for. */
export function givesBack({ kind, temper }: { kind: Item; temper: Level }): Cost {
  const { made, back } = ECONOMY.dismantled
  const spent: Cost = {}
  for (let to = 2; to <= temper; to++) add(spent, costOf(kind, to)!)
  const out: Cost = {}
  for (const m of MATERIALS) { const n = Math.floor((spent[m] ?? 0) * back) + (m === madeOf(kind) ? made : 0); if (n) out[m] = n }
  return out
}
const add = (to: Cost, more: Cost) => { for (const m of MATERIALS) if (more[m]) to[m] = (to[m] ?? 0) + more[m]! }
export const sum = (all: readonly Cost[]) => { const out: Cost = {}; for (const c of all) add(out, c); return out }

const ONE: Record<Material, string> = { ore: 'ore', scrap: 'scrap', cores: 'core fragment', splinters: 'splinter', trophies: 'trophy' }
/** What so many of them are called. */
export const wordFor = (m: Material, n: number) => (n === 1 || m === 'ore' || m === 'scrap' ? ONE[m] : m === 'trophies' ? m : `${ONE[m]}s`)
/** As in "10 ore" or "150 ore and 9 core fragments". */
export const say = (cost: Cost) => MATERIALS.filter((m) => cost[m]).map((m) => `${cost[m]} ${wordFor(m, cost[m]!)}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')
