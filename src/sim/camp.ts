import { type Area, draw, middle, type Plan, teacherIn } from './area.ts'
import { dist, type Vec } from './math.ts'
import type { Run } from './run.ts'
import { REGION_IDS, type RegionId, REGIONS } from './regions.ts'

/**
 * Where the hero is between dives: beside the region that opened last, with a gate for each that is open. It is an area like any other, with
 * nobody in it who fights, so it is walked, drawn and left by what already does that for the rest. This says who is here and where, and nothing about what they do.
 */

/**
 * The camp of each region. The digits are the gates, one for each region in their order, and where one is still shut there is only floor. `s` is the
 * smith and `t` the trader. Each stands behind a counter, out of reach. `m` teaches skills out in the open, beside the dummies, `d`. All of them and the gates are on
 * the screen from where the hero wakes, so the corner around `S` is the same in every camp, and a larger one grows down the screen. A block is near enough to `S` for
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
###....m.###......###
###..d...###......###
###...............###
####...d.d.......####
####.............####
#####...........#####
#####################
#####################`,
  works: `
###############################
###############################
###############################
####...#######...##############
####.s.##.2.##.t.##############
#########...###################
####..............#############
###.......S............########
###......................######
###1......................#####
###.....m..................####
###..d...###......###......####
###......###......###......####
###....d.d.................####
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

export type Person = 'smith' | 'trader' | 'teacher'
type Camp = { area: Area; people: readonly { id: Person; at: Vec }[] }

/** The camp for when these regions are open. */
function pitch(open: readonly RegionId[]): Camp {
  const home = open.at(-1)!
  const gates = Object.fromEntries(open.map((region) => [String(REGION_IDS.indexOf(region) + 1), { to: null, region, sign: REGIONS[region].name }]))
  const plan = PLANS[home].replace(/\d/g, (n) => (n in gates ? n : '.'))
  // The people are no part of an area, so their marks come out before it is read.
  const drawn = draw('camp', 'The camp', plan.replace(/[stmd]/g, '.'), { groups: {}, exits: gates })
  const marked = (mark: string) => [...plan.replace(/\s/g, '')].flatMap((c, cell) => (c === mark ? [middle(drawn.shape as Plan, cell)] : []))
  const [[smith], [trader], [teacher]] = ['s', 't', 'm'].map(marked)
  const area: Area = { ...drawn, world: REGIONS[home].world, kind: 'hall', yard: { teacher, dummies: marked('d') } }
  return { area, people: [{ id: 'smith', at: smith }, { id: 'trader', at: trader }, { id: 'teacher', at: teacher }] }
}
/** Regions open one after another, so there is one camp for each number of them. */
const CAMPS = REGION_IDS.map((_, i) => pitch(REGION_IDS.slice(0, i + 1)))
export const campWith = (open: readonly RegionId[]) => CAMPS[open.length - 1].area
/** The camp as a new player finds it. */
export const CAMP = CAMPS[0].area
export const isCamp = (area: Area) => CAMPS.some((c) => c.area === area)
type Company = readonly { id: Person; at: Vec }[]
/** Who lives in an area, which outside a camp is nobody. */
export const livingIn = (area: Area): Company => CAMPS.find((c) => c.area === area)?.people ?? []
/** Who is there to deal with now: whoever lives there, or at the end of a floor the teacher. */
export function peopleIn(run: Run): Company {
  const at = teacherIn(run)
  return isCamp(run.area) || !at ? livingIn(run.area) : [{ id: 'teacher', at }]
}

/** How near the hero has to be to deal with someone, which reaches over their counter. */
const REACH = 4.4
/** Whoever the hero stands by, if anyone. */
export const beside = (run: Run, hero: Vec) => peopleIn(run).find((p) => dist(p.at, hero) < REACH)
