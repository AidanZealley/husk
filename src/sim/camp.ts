import { type Area, CELL, doorAt, draw, middle, type Plan, teacherIn } from './area.ts'
import { dist, type Vec } from './math.ts'
import type { Hero, Run } from './run.ts'
import { REGION_IDS, type RegionId, REGIONS } from './regions.ts'

/** The Nexus. S wakes beside the tree O. The counters x enclose the smith and trader.
 * The teacher m and dummies d stand in the open. Digits reserve thresholds in region order. */
const drawing = `
###########################
#########..1...5.##########
########..........#########
########..........#########
########..........#########
########..........#########
########..........#########
########..........#########
############|||############
############|||#####...3..#
############|||#####......#
##.xxx#####.....####.xxx..#
#..xsx.###oo.....###.xtx..#
#..xxx.###oO.....###.xxx..#
#......---.......---......#
#......---...S...---......#
#2.....---.......---......#
#......###.......###......#
#......###.......###......#
##....#####.....#####....##
############|||############
############|||############
############|||############
########..........#########
########.......d..#########
########4.d.....m.#########
########.....d....#########
########..........#########
#########........##########
###########################
###########################`
export const marks = drawing.replace(/\s/g, '')
const base = draw('camp', 'The Nexus', drawing.replace(/[xoO]/g, '#').replace(/[stmd1-5|-]/g, '.'), { groups: {}, exits: {} })
const plan = base.shape as Plan
const marked = (mark: string) => [...marks].flatMap((c, i) => c === mark ? [middle(plan, i)] : [])
export const tree = marked('O')[0]
export const thresholds = [...'12345'].map(n => marked(n)[0])
const teacher = marked('m')[0]
const residents = [{ id: 'smith', at: marked('s')[0] }, { id: 'trader', at: marked('t')[0] }, { id: 'teacher', at: teacher }] as const
export type Person = typeof residents[number]['id']

/** Each bridge climbs twelve treads. The two side islands extend past the ends of the north and south flights. */
const flight = (cells: number) => Math.min(12, Math.max(0, Math.ceil(cells * 4)))
const terrain = {
  tread: CELL / 4, rise: 0.18, steps: 24,
  height(p: Vec) {
    const x = p.x / CELL, z = p.z / CELL
    const side = Math.abs(x) > 5.5 || Math.abs(z) < 4.5
    const along = side ? x : z, start = side ? 3.5 : 4.5
    return this.rise * (12 + flight(-along - start) - flight(along - start))
  },
}
const yard = { teacher, dummies: marked('d') }
const gates = REGION_IDS.map((region, i) => ({ at: thresholds[i], to: null, region, sign: REGIONS[region].name, needs: [] }))
// Regions open in order. Only the list of exits changes.
const homes: Area[] = gates.map((_, i) => ({ ...base, world: 'nexus', terrain, yard, exits: gates.slice(0, i + 1) }))
export const campWith = (open: readonly RegionId[]) => homes[open.length - 1]
export const CAMP = homes[0]
export const isCamp = (area: Area) => area.world === 'nexus'
type Company = readonly { id: Person; at: Vec }[]
export const livingIn = (area: Area): Company => isCamp(area) ? residents : []
/** Who is there to deal with now: whoever lives there, or at the end of a floor the teacher. */
export function peopleIn(run: Run): Company {
  const at = teacherIn(run)
  return isCamp(run.area) || !at ? livingIn(run.area) : [{ id: 'teacher', at }]
}

/** How near the hero has to be to deal with someone, which reaches over their counter. */
const REACH = 4.4
/** Whoever the hero stands by, if anyone. At a door the same button goes through it, so nobody speaks up there. */
export const beside = (run: Run, hero: Hero) => doorAt(run, hero) ? undefined : peopleIn(run).find((p) => dist(p.at, hero) < REACH)
