import { type Trove, TROVES } from './loot.ts'
import { random } from './math.ts'
import { type DiveId, DIVES, placeOf } from './places.ts'
import { type Find, newRun, type Run } from './run.ts'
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

export const begin = (id: DiveId, seed: number, tune: Tune): Dive => ({ id, seed, path: [DIVES[id][0].id], hp: tune.health, ammo: tune.ammo, time: 0, kills: 0 })

/**
 * Everything a dive has to find, by area. It depends on the seed alone, so loading a dive again gives the same. Each trove is shuffled
 * once and dealt out over the whole dive, so no two finds are the same thing until the trove runs out.
 */
export function findsOf({ id, seed }: Pick<Dive, 'id' | 'seed'>): Record<string, Find[]> {
  const s = { rng: seed ^ 0x5eed }
  const decks = Object.fromEntries(Object.entries(TROVES).map(([trove, all]) => {
    const deck: string[] = [...all]
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
    return [trove, deck]
  })) as Record<Trove, string[]>
  const deal = (trove: Trove) => { const item = decks[trove].shift()!; decks[trove].push(item); return item }
  return Object.fromEntries(DIVES[id].map((area) => [area.id, area.finds.map(({ trove }, n) => ({ id: `${seed}:${area.id}:${n}`, item: deal(trove) }))]))
}

/** The run for the area a dive has reached, without the finds already `taken`. The same dive always gives the same run. */
export function enter(dive: Dive, tune: Tune, loadout?: Loadout, taken: readonly { id: string }[] = []): Run {
  const { seed, path, hp, ammo } = dive
  const area = placeOf(path.at(-1)!)
  const run = newRun(area, (seed + path.length * 7919) | 0, tune, loadout, findsOf(dive)[area.id])
  for (const f of run.finds) if (taken.some(({ id }) => id === f.id)) f.now = { kind: 'taken' }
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
