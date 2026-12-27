import { CELL, draw, middle, type Plan } from '../sim/area.ts'
import type { Person } from '../sim/camp.ts'
import type { Vec } from '../sim/math.ts'
import { REGIONS } from '../sim/regions.ts'

/** S wakes, O is the landmark, s and t have counters, m teaches beside the dummies d.
 * The digits are thresholds. Only the view knows which doors are lit, so none can end the walk.
 * The bridges run along their planks' short axis. Each drawing is centred on S. */
const plans = {
  a: { name: 'The hollow', drawing: `
#######################
######..1.......5######
#####.............#####
####.......xtx.....####
###........xxx.....####
##...##.........##..4##
#....##.........##....#
#.....................#
#.xsx...ooo...........#
#.xxx...oOo...........#
#.......ooo...........#
#..........S..........#
#..............d......#
#2....................#
#..............m......#
#..........d..d.......#
#....##.........##....#
###..##.........##...##
###3................###
####...............####
#####.............#####
######...........######
#######################` },
  b: { name: 'The bell stair', drawing: `
#######################
##..2.....4...5....####
##...................##
##...................##
##...................##
##.................####
##....#################
##....#################
##....#################
##........ooo........##
##...xsx..oOo.xtx.....#
##...xxx..ooo.xxx.....#
##.................d..#
##.........S..........#
##1.............m.....#
##................d.d.#
##....................#
################.....##
################.....##
################.....##
################.....##
######...............##
####.................##
####3................##
####.................##
#######################
#######################` },
  c: { name: 'The broken orchard', drawing: `
###########################
#########..1...5.##########
########..........#########
########..........#########
########..........#########
########..........#########
########..........#########
########..........#########
############|||############
############|||############
############|||######..3.##
##....#####.....####......#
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
###########################` },
}
export type Layout = keyof typeof plans
export type Home = ReturnType<typeof nexus>

export function nexus(id: Layout, works: boolean) {
  const { name, drawing } = plans[id]
  const marks = drawing.replace(/\s/g, '')
  const area = draw(id, name, drawing.replace(/[xstoO]/g, '#').replace(/[md1-5|-]/g, '.'), { groups: {}, exits: {} })
  const plan = area.shape as Plan
  const all = (mark: string) => [...marks].flatMap((c, i) => c === mark ? [middle(plan, i)] : [])
  const at = (mark: string) => all(mark)[0]
  const teacher = at('m')
  area.yard = { teacher, dummies: all('d') }
  const people: { id: Person; at: Vec }[] = [{ id: 'smith', at: at('s') }, { id: 'trader', at: at('t') }, { id: 'teacher', at: teacher }]
  const gates = [...'12345'].map((mark) => {
    const region = mark === '1' ? 'crypt' : mark === '2' && works ? 'works' : null
    const west = marks[marks.indexOf(mark) - 1] === '#' && marks[marks.indexOf(mark) - plan.cols] !== '#'
    return { at: at(mark), west, region, name: region ? REGIONS[region].name : 'Sealed' }
  })
  return { id, plan, marks, area, people, gates, heart: at('O') }
}

export const RISE = 0.18
export const TREAD = CELL / 4
/** Four treads per cell. A flight starts at a cell edge and finishes level with the next landing. */
const flight = (cells: number, length: number) => Math.min(length * 4, Math.max(0, Math.ceil(cells * 4)))

/** All heights are measured from the lowest floor. The simulation only sees the drawing. */
export function height(id: Layout, p: Vec) {
  const x = p.x / CELL, z = p.z / CELL
  switch (id) {
    case 'a': return RISE * flight(Math.max(Math.abs(x), Math.abs(z)) - 4.5, 2)
    case 'b': {
      // The upper road folds east and the lower road folds west.
      if (z < -7.5) return RISE * (32 + flight(x + 5.5, 2))
      if (z > 7.5) return RISE * flight(x + 1.5, 2)
      return RISE * (20 + flight(-z - 4.5, 3) - flight(z - 4.5, 3))
    }
    case 'c': {
      if (Math.abs(x) > 5.5 || Math.abs(z) < 4.5) return RISE * (12 + flight(-x - 3.5, 3) - flight(x - 3.5, 3))
      return RISE * (12 + flight(-z - 4.5, 3) - flight(z - 4.5, 3))
    }
  }
}
