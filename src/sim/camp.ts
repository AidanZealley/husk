import { type Area, draw, middle, type Plan } from './area.ts'
import { dist, type Vec } from './math.ts'
import { REGION_IDS, type RegionId, REGIONS } from './regions.ts'

/**
 * Where the hero is between dives: beside the region that opened last, with a gate for each that is open. It is an area like any other, with
 * nobody in it to fight, so it is walked, drawn and left by what already does that for the rest. This says who is here and where, and nothing about what they do.
 */

/**
 * The camp of each region. The digits are the gates, one for each region in their order, and where one is still shut there is only floor. `s` is the
 * smith and `t` the trader. Each stands behind a counter, out of reach. They and the gates are on the screen from where the hero wakes, so
 * the corner around `S` is the same in every camp, and a larger one grows down the screen. A block is near enough to `S` for
 * `src/render/kit/fires.ts` to light a fire on it.
 */
const PLANS: Record<RegionId, string> = {
  crypt: `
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
#####################`,
  second: `
###############################
###############################
###############################
####...#######...##############
####.s.##.2.##.t.##############
#########...###################
####..............#############
###....................########
###.......S..............######
###1......................#####
###........................####
###......###......###......####
###......###......###......####
###........................####
####.......................####
####......................#####
#####.....###......###....#####
#####.....###......###...######
#####....................######
######..................#######
########..............#########
###############################
###############################`,
}

export type Person = 'smith' | 'trader'
type Camp = { area: Area; people: readonly { id: Person; at: Vec }[] }

/** The camp for when these regions are open. */
function pitch(open: readonly RegionId[]): Camp {
  const home = open.at(-1)!
  const gates = Object.fromEntries(open.map((region) => [String(REGION_IDS.indexOf(region) + 1), { to: null, region, sign: REGIONS[region].name }]))
  const plan = PLANS[home].replace(/\d/g, (n) => (n in gates ? n : '.'))
  // The people are no part of an area, so their marks come out before it is read.
  const area: Area = { ...draw('camp', 'The camp', plan.replace(/[st]/g, '.'), { groups: {}, exits: gates }), world: REGIONS[home].world, kind: home === 'crypt' ? 'hall' : 'god' }
  const marked = (mark: string) => middle(area.shape as Plan, plan.replace(/\s/g, '').indexOf(mark))
  return { area, people: [{ id: 'smith', at: marked('s') }, { id: 'trader', at: marked('t') }] }
}
/** Regions open one after another, so there is one camp for each number of them. */
const CAMPS = REGION_IDS.map((_, i) => pitch(REGION_IDS.slice(0, i + 1)))
export const campWith = (open: readonly RegionId[]) => CAMPS[open.length - 1].area
/** The camp as a new player finds it. */
export const CAMP = CAMPS[0].area
export const isCamp = (area: Area) => CAMPS.some((c) => c.area === area)
/** Who is in an area to deal with, which outside a camp is nobody. */
export const peopleIn = (area: Area) => CAMPS.find((c) => c.area === area)?.people ?? []

/** How near the hero has to be to deal with someone, which reaches over their counter. */
const REACH = 4.4
/** Whoever the hero stands by, if anyone. */
export const beside = (area: Area, hero: Vec) => peopleIn(area).find((p) => dist(p.at, hero) < REACH)
