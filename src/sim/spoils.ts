import type { Area } from './area.ts'
import { DEEP } from './places.ts'
import type { Placed } from './run.ts'

/** What each wave of a group is worth in ore. A whole zone comes to about 55. */
const ORE = 2
/** What a group with an elite or a boss in it is worth in cores, however many there are. */
const CORES = 1

const DUNGEONS = new Set(Object.values(DEEP).flat())

/**
 * The ore and cores that each group of an area leaves behind. They are worked out from who is in it, so a new layout pays without being
 * told to. The order never changes, because a saved dive counts by it. A dungeon gives only its prize.
 */
export function spoilsOf(area: Area): Omit<Placed, 'id'>[] {
  if (DUNGEONS.has(area)) return []
  return area.groups.flatMap(({ at, waves }, after) => {
    if (!Array.isArray(waves)) return []
    const ore = { item: 'ore', n: ORE * waves.length, at, after }
    return waves.some((w) => w.elite || w.doorkeeper) ? [ore, { item: 'cores', n: CORES, at, after }] : [ore]
  })
}
