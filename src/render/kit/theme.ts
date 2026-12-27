import type { Kind } from '../../sim/area.ts'
import type { Face, Spots } from './faces.ts'
import type { Kit } from './kit.ts'
import type * as crypt from './parts.ts'
import type { Chamber } from './survey.ts'

/**
 * What makes one region's scenery its own. The pipeline works out where things go, and asks a theme what they are. So a region is a theme
 * (its parts and its kinds of chamber) and a `Surface` in `zone.ts` (its colours and light), and never a second pipeline.
 */
export type Theme = {
  parts: Parts
  /** What stands further out than any wall, up to this many cells from the floor. Without it there is only the dark. */
  beyond?: { cells: number; build(kit: Kit, x: number, z: number): void }
  /** The great beast an area may have a place for: a hill ten cells long behind `f`, three deep. The beast itself is a boss. */
  beast?(kit: Kit, f: Face): void
  /** Every kind a chamber can be. A theme leaves out those that are not its own, and always has the two that every map needs. */
  kinds: Partial<Record<Kind, Style>> & Record<'hall' | 'threshold', Style>
  /** What is different in its dungeons, if they are not simply more of the same. */
  below?: Partial<Theme>
  /** What is different on each floor of its delve and in the dungeon under it, from the first. */
  floors?: readonly Partial<Theme>[]
  /** How many cells of open floor make one place. Without it, only walls divide a map. */
  place?: number
  /** Those dealt to chambers the way on runs through, and to those beside it. */
  along: readonly Kind[]
  aside: readonly Kind[]
}

/** The parts `lay` asks for by name, wherever it is. Each region builds them its own way, for the same places. */
export type Parts = Pick<typeof crypt, 'wall' | 'buttress' | 'vein' | 'hearth' | 'cornerHearth' | 'lamp' | 'ledge' | 'mass' | 'ground' | 'rubble' | 'candles' | 'step' | 'brazier' | 'ring' | 'pit' | 'gate' | 'shrine' | 'moonlight'>

export type Style = {
  /** One cell of wall in every four, masonry and all. */
  bay(kit: Kit, f: Face, height: number, odd: boolean, lively: boolean): void
  /** What stands on a block with no fire on it. */
  pier(kit: Kit, cells: Spots): void
  /** Built once, into the clearest stretch of wall this many cells wide. */
  landmark?: { wide: 2 | 4; build(kit: Kit, f: Face): void; /** It is taller and wider than its stretch, so it wants rock behind it and to either side more than it wants the middle. */ broad?: true }
  /** What its way out goes through, if not the region's usual gate. As wide as that one, though it may reach over the walls beside it. */
  gate?(kit: Kit, f: Face, exit: number): void
  /** The two colours of its stones. */
  tones: readonly [string, string]
  /** How much of its floor is left, set against the rest. */
  kept: number
  /** How deep the water stands, from 0 to 1. */
  wet: number
  /** Extra bits on one cell of floor. */
  litter?(kit: Kit, x: number, z: number): void
  /** The radius of a ring of stones around its most open spot. */
  ring?: number
  /** A fire on every block, whether or not the way passes it. */
  bright?: true
}

/**
 * What each chamber is, from its part in the map. The way out is always guarded. Those the way on runs through and those beside it are dealt
 * from a list each, in the order they are come to, so that no two neighbours are alike. `asked` is what the plan wants its largest to be.
 */
export function kindsOf(chambers: Chamber[], { along, aside }: Pick<Theme, 'along' | 'aside'>, asked?: Kind) {
  const kinds = new Map<Chamber, Kind>()
  if (asked) kinds.set(chambers.reduce((a, b) => (b.cells.length > a.cells.length ? b : a)), asked)
  for (const c of chambers) if (!kinds.has(c) && (c.exit || c.start)) kinds.set(c, c.exit ? 'threshold' : 'hall')
  const deal = (list: readonly Kind[], to: Chamber[]) => {
    const deck = [...list]
    for (const c of to.sort((a, b) => a.far - b.far)) {
      const beside = [...c.links].map((l) => kinds.get(l))
      const n = Math.max(0, deck.findIndex((k) => !beside.includes(k)))
      kinds.set(c, deck[n])
      deck.push(...deck.splice(n, 1))
    }
  }
  const rest = chambers.filter((c) => !kinds.has(c))
  deal(along, rest.filter((c) => c.onWay))
  deal(aside, rest.filter((c) => !c.onWay))
  return kinds
}
