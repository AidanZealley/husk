import type { Area } from './area.ts'
import { FOES, PLAYS } from './foes.ts'
import type { TroveId } from './loot.ts'
import type { BodyKind, BossKind, CommonKind, FoeKind, Role, WorksKind } from './run.ts'
import type { SkillId } from './skills.ts'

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
  /** Who lives there and plays the parts its line-ups name. A part nobody here plays is played by its namesake from the Crypt. */
  cast: readonly WorksKind[]
  /** What there is to find: its set, and its weapon and gun. A place only says which of the two it holds. */
  troves: { set: TroveId; arms: TroveId }
  /** What the teacher shows of heavy attacks and spells once someone has got this far. Never better than what there was, only other. */
  teaches: readonly SkillId[]
  /** Who has to be beaten before the way out opens, and how far the region's set should be tempered to beat them. */
  boss: { kind: BossKind; name: string; temper: number } | null
  /** The region that has to be beaten before this one opens, or null for the first. One is beaten once the way home at its end opens. */
  after: RegionId | null
}

export const REGIONS: Record<RegionId, Region> = {
  crypt: {
    name: 'The Crypt', world: 'crypt-zone', foes: { damage: 0.85, health: 1 }, cast: [], troves: { set: 'leather', arms: 'wornArms' },
    teaches: ['undertow', 'millstone', 'lash', 'gyre'],
    boss: { kind: 'doorkeeper', name: 'the Doorkeeper', temper: 3 }, after: null,
  },
  /** Dead machinery that the forest has swallowed. */
  works: {
    name: 'The Overgrown Works', world: 'wilds-zone', foes: { damage: 1.4, health: 1.8 }, troves: { set: 'hound', arms: 'houndArms' },
    teaches: ['wings', 'headsman', 'cinder'],
    boss: { kind: 'stag', name: 'the Iron Stag', temper: 3 }, after: 'crypt',
    cast: ['briarling', 'hound', 'boar', 'bear', 'tortoise', 'owl', 'toad', 'wasp', 'doe'],
  },
}
export const FIRST_REGION: RegionId = REGION_IDS[0]
/** What beating a region opens. */
export const opensAfter = (region: RegionId) => REGION_IDS.filter((id) => REGIONS[id].after === region)

const ROLES = (Object.keys(FOES) as CommonKind[]).filter((k): k is Role => !(k in PLAYS) && k !== 'hound')
const castIn = (world: Area['world']) => REGION_IDS.flatMap((id) => (REGIONS[id].world === world ? REGIONS[id].cast : []))
/** The boss of one of the renderer's worlds. The arenas have the Doorkeeper's to lend. */
export const bossIn = (world: Area['world']): BossKind => REGION_IDS.map((id) => REGIONS[id]).find((r) => r.world === world)?.boss?.kind ?? 'doorkeeper'
/** Who plays a part in one of the renderer's worlds. The Doorkeeper's is the boss. */
export const playerIn = (world: Area['world'], part: FoeKind): FoeKind => part === 'doorkeeper' ? bossIn(world) : castIn(world).find((c) => c !== 'hound' && PLAYS[c] === part) ?? part
/** Everyone who can turn up in one, so that it builds nobody else. Where a region is there is a camp, which has dummies. */
export const kindsIn = (world: Area['world']): BodyKind[] => [...new Set([...ROLES.map((r) => playerIn(world, r) as CommonKind), ...castIn(world)]), ...(REGION_IDS.some((id) => REGIONS[id].world === world) ? ['dummy' as const] : [])]
