import { type Area, draw, middle, type Plan } from './area.ts'
import { dist, type Vec } from './math.ts'
import { REGION_IDS, type RegionId, REGIONS } from './regions.ts'

/**
 * Where the hero is between dives. It is an area like any other, with nobody in it to fight and a gate for each region that is open, so it is walked, drawn and
 * left by what already does that for the rest. This says who is here and where, and nothing about what they do.
 */

/** The digits are the gates, one for each region in their order. Where a region is still shut there is only floor by a wall. `s` is the smith and `t` the trader. Each stands behind a counter, out of reach. Both and the gates are on the screen from where the hero wakes.
 * The block is near enough to the way through for `src/render/kit/fires.ts` to light a fire on it. */
const PLAN = `
#####################
#####################
#####################
####...#######...####
####.s.##.1.##.t.####
#########...#########
####.............####
###...............###
###2......S.......###
###...............###
###......###......###
###......###......###
###...............###
####.............####
#####################
#####################`

/** The camp with a gate for each of these regions. */
const pitch = (open: readonly RegionId[]): Area => {
  const gates = Object.fromEntries(open.map((region) => [String(REGION_IDS.indexOf(region) + 1), { to: null, region, sign: REGIONS[region].name }]))
  const drawing = PLAN.replace(/\d/g, (n) => (n in gates ? n : '.'))
  return { ...draw('camp', 'The camp', drawing, { groups: {}, exits: gates }), world: 'crypt-zone', kind: 'hall' }
}
/** Regions open one after another, so there is one camp for each number of them. */
const CAMPS = REGION_IDS.map((_, i) => pitch(REGION_IDS.slice(0, i + 1)))
export const campWith = (open: readonly RegionId[]) => CAMPS[open.length - 1]
/** The camp as a new player finds it. */
export const [CAMP] = CAMPS
export const isCamp = (area: Area) => CAMPS.includes(area)

export type Person = 'smith' | 'trader'
const marked = (mark: string) => middle(CAMP.shape as Plan, PLAN.replace(/\s/g, '').indexOf(mark))
export const PEOPLE: readonly { id: Person; at: Vec }[] = [{ id: 'smith', at: marked('s') }, { id: 'trader', at: marked('t') }]

/** How near the hero has to be to deal with someone, which reaches over their counter. */
const REACH = 4.4
/** Whoever the hero stands by, if anyone. */
export const beside = (area: Area, hero: Vec) => (isCamp(area) ? PEOPLE.find((p) => dist(p.at, hero) < REACH) : undefined)
