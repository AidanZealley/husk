import { type DiveId, DIVES, placeOf } from './places.ts'
import { newRun, type Run } from './run.ts'
import type { Tune } from './tune.ts'
import type { Loadout } from './weapons.ts'

/** One way down, through one area or several. Each area is a run of its own, and this is all that passes between them. */
export type Dive = {
  id: DiveId
  seed: number
  /** The areas entered so far. The last is where the hero is now. */
  path: string[]
  hp: number
  ammo: number
  /** Totals from the areas already left. */
  time: number
  kills: number
}

export const begin = (id: DiveId, seed: number, tune: Tune): Dive => ({ id, seed, path: [DIVES[id]], hp: tune.health, ammo: tune.ammo, time: 0, kills: 0 })

/** The run for the area a dive has reached. The same dive always gives the same run. */
export function enter({ seed, path, hp, ammo }: Dive, tune: Tune, loadout?: Loadout): Run {
  const run = newRun(placeOf(path.at(-1)!), (seed + path.length * 7919) | 0, tune, loadout)
  Object.assign(run.hero, { hp, ammo })
  return run
}

/** Through the exit a run was left by, to the next area. Null once that leads home. */
export function onward(dive: Dive, { left, hero, time, kills }: Run): Dive | null {
  if (!left?.to) return null
  return { ...dive, path: [...dive.path, left.to], hp: hero.hp, ammo: hero.ammo, time: dive.time + time, kills: dive.kills + kills }
}

/** Whether something out of a save is a dive this build can carry on with. */
export const isDive = (d: Dive) =>
  Object.hasOwn(DIVES, d.id) && Array.isArray(d.path) && d.path.length > 0 && d.path.every((id) => placeOf(id)) && [d.seed, d.hp, d.ammo, d.time, d.kills].every(Number.isFinite)
