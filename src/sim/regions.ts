import type { Area } from './area.ts'
import { FOES, PLAYS } from './foes.ts'
import type { TroveId } from './loot.ts'
import type { CommonKind, FoeKind, Role, WorksKind } from './run.ts'

/**
 * The stretches of the ruins, in the order they open. This table is the only place that says what one is. A dive goes to one of them
 * (`Dive.region`), and the profile knows which are open. The reasoning is in `docs/upgrades.md`.
 */
export const REGION_IDS = ['crypt', 'works'] as const
export type RegionId = (typeof REGION_IDS)[number]

export type Region = {
  name: string
  /** Which of the renderer's worlds its places are drawn in. */
  world: Area['world']
  /** Multiplies the damage and the health of every enemy in it. */
  foes: { damage: number; health: number }
  /** Who lives there and plays the parts its line-ups name. Whoever is not listed is played by their namesake in the Crypt. */
  cast: readonly WorksKind[]
  /** What there is to find: its set, and its weapon and gun. A place only says which of the two it holds. */
  troves: { set: TroveId; arms: TroveId }
  /** Who stands before the way out, and how far its set should be tempered to beat them. Null while there is nobody like that yet. */
  boss: { name: string; temper: number } | null
  /** The region that has to be beaten before this one opens, or null for the first. One is beaten once the way home at its end opens. */
  after: RegionId | null
}

export const REGIONS: Record<RegionId, Region> = {
  crypt: {
    name: 'The Crypt', world: 'crypt-zone', foes: { damage: 0.85, health: 1 }, cast: [], troves: { set: 'leather', arms: 'wornArms' },
    boss: { name: 'the Doorkeeper', temper: 3 }, after: null,
  },
  /** Dead machinery that the forest has swallowed. It is drawn in a plain world until its own is finished. */
  works: {
    name: 'The Overgrown Works', world: 'wilds-zone', foes: { damage: 2.2, health: 1.8 }, troves: { set: 'hound', arms: 'houndArms' },
    boss: null, after: 'crypt',
    cast: ['briarling', 'wasp', 'owl', 'bear', 'boar', 'tortoise', 'toad', 'doe', 'hound'],
  },
}
export const FIRST_REGION: RegionId = REGION_IDS[0]
/** What beating a region opens. */
export const opensAfter = (region: RegionId) => REGION_IDS.filter((id) => REGIONS[id].after === region)

const ROLES = (Object.keys(FOES) as CommonKind[]).filter((k): k is Role => !(k in PLAYS) && k !== 'hound')
/** Who plays a part in a region. */
export const playerOf = (region: RegionId, kind: FoeKind): FoeKind => REGIONS[region].cast.find((c) => c !== 'hound' && PLAYS[c] === kind) ?? kind
/** Everyone who can turn up in one of the renderer's worlds, so that it builds nobody else. */
export const kindsIn = (world: Area['world']): CommonKind[] => {
  const here = REGION_IDS.filter((id) => REGIONS[id].world === world)
  return here.length ? [...new Set(here.flatMap((id) => [...ROLES.map((r) => playerOf(id, r) as CommonKind), ...REGIONS[id].cast]))] : ROLES
}
