import type { Area, Part } from './area.ts'
import type { Grade } from './dungeon.ts'
import { FOES, PLAYS } from './foes.ts'
import type { TroveId } from './loot.ts'
import type { BodyKind, Bond, BossKind, CommonKind, FoeKind, Role, WorksKind } from './run.ts'
import type { SkillId } from './skills.ts'

/**
 * The stretches of the ruins, in the order they open. This table is the only place that says what one is. A dive goes to one of them
 * (`Dive.region`), and the profile knows which are open. The reasoning is in `docs/upgrades.md`.
 */
export const REGION_IDS = ['crypt', 'works'] as const
export type RegionId = (typeof REGION_IDS)[number]

/** One floor of a region's delve: a zone of its own with a dungeon in it, harder than the one above. */
export type Floor = {
  /** Of its dungeon. Where there is only one floor this is null, and the options say. */
  grade: Grade | null
  /** Multiplies the damage and the health of everyone on it and in its dungeon, on top of the region's own. */
  damage: number
  health: number
  /** How many more there are of everyone bigger than a husk, as a share of what a line-up has. */
  more: number
  /** How many elites come with the last camp of each part, on top of its own. */
  elites: number
  /**
   * In which parts three linked ones come too: what links them, and which kinds they can be. Small ones share their health, and take the place of one of those
   * elites. Big ones have burning links, and take the place of all of them. No rams, because nobody could get out of the way of a link that charges.
   */
  trios: Partial<Record<Part, { bond: Bond; of: readonly CommonKind[] }>>
  /**
   * The water that lies about, if any. It is mire: whoever wades is slow. First how many of the camps have a pool beside them, as a share, and then for how
   * many cells of floor there is one more somewhere.
   */
  water?: readonly [number, number]
}

export type Region = {
  name: string
  /** Which of the renderer's worlds its places are drawn in. */
  world: Area['world']
  /** Multiplies the damage and the health of every enemy in it. */
  foes: { damage: number; health: number }
  /** From the top down. The boss is on the last. */
  floors: readonly Floor[]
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
    floors: [
      { grade: 'low', damage: 1, health: 1, more: 0, elites: 0, trios: {}, water: [0.7, 700] },
      { grade: 'middle', damage: 1.1, health: 1.2, more: 0.3, elites: 1, trios: { 'two ways': { bond: 'shared', of: ['acolyte'] } }, water: [0.95, 400] },
      { grade: 'high', damage: 1.2, health: 1.4, more: 0.5, elites: 2, trios: { 'first crowd': { bond: 'shared', of: ['husk'] }, 'two ways': { bond: 'shared', of: ['acolyte'] }, doorkeeper: { bond: 'burning', of: ['brute', 'bulwark'] } } },
    ],
    teaches: ['undertow', 'millstone', 'lash', 'gyre'],
    boss: { kind: 'doorkeeper', name: 'the Doorkeeper', temper: 3 }, after: null,
  },
  /** Dead machinery that the forest has swallowed. */
  works: {
    name: 'The Overgrown Works', world: 'wilds-zone', foes: { damage: 1.2, health: 1.6 }, troves: { set: 'hound', arms: 'houndArms' },
    floors: [{ grade: null, damage: 1, health: 1, more: 0, elites: 0, trios: {}, water: [0.7, 700] }],
    teaches: ['wings', 'cinder'],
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
/** Everyone who can turn up in one, so that it builds nobody else. */
export const kindsIn = (world: Area['world']): BodyKind[] => world === 'nexus' ? ['dummy'] : [...new Set([...ROLES.map((r) => playerIn(world, r) as CommonKind), ...castIn(world)])]
