import { type Area, draw, type Kind, type Wave } from './area.ts'
import { DUNGEONS, type Grade, GRADES } from './dungeon.ts'

/**
 * The first dive, laid out twice: as rooms joined by doors, and as one open zone. Both hold the same encounters, so what differs is only
 * how they are reached. In a room the waves of an encounter follow each other in one place, and in the zone they are spread over camps, a few
 * of which have a second wave that rises once the first is dead.
 */

const WAY_IN: Wave[] = [{ husk: 6 }, { husk: 10 }, { husk: 10, acolyte: 2 }, { husk: 8, brute: 1 }]
const FIRST_CROWD: Wave[] = [
  { husk: 16, mite: 10 }, { husk: 14, acolyte: 4 }, { husk: 10, mite: 30 }, { husk: 14, bloat: 4 }, { husk: 12, brute: 2, mite: 10 }, { husk: 16, brute: 2, acolyte: 2 },
]
const TWO_WAYS: Wave[] = [
  { husk: 10, acolyte: 2, bulwark: 3 }, { husk: 10, ram: 4 }, { husk: 8, acolyte: 3, mite: 15, bulwark: 2 }, { husk: 10, brute: 3 }, { husk: 10, brute: 2, bulwark: 2, acolyte: 2 },
]
/** One of these two is chosen. */
const SAFER: Wave[] = [{ husk: 14 }, { husk: 10, mite: 15 }, { husk: 14, acolyte: 3, brute: 1 }, { husk: 14, ram: 2 }]
const HARDER: Wave[] = [
  { husk: 10, ram: 4, brute: 1 }, { husk: 12, choir: 2, bulwark: 3 }, { husk: 10, brute: 3, acolyte: 3 }, { elite: 'ram', husk: 12, acolyte: 2, bulwark: 1 }, { elite: 'bulwark', husk: 12, bloat: 3, brute: 2 },
]
/** The keeper stands by the way out and lets its crowd do the fighting. It wakes once they are beaten. */
const KEEPER: Wave[] = [{ doorkeeper: 1 }]
const KEEPERS_CROWD: Wave[] = [{ husk: 12, mite: 10 }, { husk: 12, acolyte: 3, bulwark: 2 }, { husk: 10, mite: 20, ram: 2 }, { husk: 12, brute: 2, acolyte: 2 }]

export const ROOMS: Area[] = [
  draw('way-in', 'The way in', `
##############
#.....A......#
#............#
#..##....##..#
#..##....##..#
#............#
#.....1......#
#...F........#
#..##........#
#..##....##..#
#........##..#
#...........S#
##############`, {
    groups: { 1: { waves: WAY_IN } },
    exits: { A: { to: 'first-crowd', sign: 'Onward' } },
    finds: { F: { holds: ['hound'], after: '1' } },
  }),
  draw('first-crowd', 'First crowd', `
###################
###......A......###
##...............##
#.................#
#...##.......##...#
#...##.......##...#
#.................#
#.................#
#.......##........#
#.......##1.......#
#.........F.......#
#.................#
#...##............#
#...##.......##...#
#............##...#
#+................#
##+.............S##
###.............###
###################`, {
    groups: { 1: { waves: FIRST_CROWD, room: 8 } },
    exits: { A: { to: 'two-doors', sign: 'Onward' } },
    finds: { F: { holds: ['houndArms'], after: '1' } },
  }),
  draw('two-doors', 'Two doors', `
################
#.......B......#
#..............#
#..##......##..#
#..##......##..#
#..............#
#..............#
#A.....1.......#
#..............#
#..............#
#..##......##..#
#..##......##..#
#..............#
#++...........S#
################`, {
    groups: { 1: { waves: TWO_WAYS, room: 6 } },
    exits: {
      A: { to: 'quiet-room', sign: 'Safer. A copy of your first gear' },
      B: { to: 'hard-room', sign: 'Harder: an elite and its crowd. Two pieces of Hound' },
    },
  }),
  draw('quiet-room', 'The quiet room', `
###############
#......A......#
#.............#
#..##.....##..#
#..##.....##..#
#......1......#
#......F......#
#.............#
#..##.........#
#..##.........#
#+...........S#
###############`, {
    groups: { 1: { waves: SAFER } },
    exits: { A: { to: 'doorkeeper', sign: 'The doorkeeper' } },
    finds: { F: { holds: ['first'], after: '1' } },
  }),
  draw('hard-room', 'The hard room', `
##################
##......A.......##
#................#
#................#
#...##......##...#
#...##......##...#
#................#
#........1.......#
#........F.......#
#................#
#...##......##...#
#...##......##...#
#................#
#+...............#
##+............S##
##################`, {
    groups: { 1: { waves: HARDER, room: 7 } },
    exits: { A: { to: 'doorkeeper', sign: 'The doorkeeper' } },
    finds: { F: { holds: ['hound', 'hound'], after: '1' } },
  }),
  draw('doorkeeper', 'The doorkeeper', `
##################
##......X.......##
#...............##
#......K.........#
#................#
#...##......##...#
#...##......##...#
#................#
#........C.......#
#.........F......#
#................#
#...##......##...#
#...##......##...#
#................#
#++..............#
##+............S##
##################`, {
    groups: { K: { waves: KEEPER, room: 1, after: 'C' }, C: { waves: KEEPERS_CROWD, room: 7 } },
    exits: { X: { to: null, sign: 'The way down' } },
    finds: { F: { holds: ['drake'], after: 'K' } },
  }),
]

/** Set `world` to `grey` to see it plain. The hall before the way down keeps 10 m of floor clear in its middle, for the fight to come. */
export const ZONE: Area = { ...draw('zone', 'The open zone', `
##########################################################
##########################################################
##########################################################
##...........#############################............####
##.X....J....###########################..............####
##..##...##....#########################..+.....o.......##
##..##...##....#########################.....##.........##
##.............#########################.....##.........##
##.............#####.............#######.............p..##
##................##.............#######..........##....##
##......t.................l........#####.....#....##....##
##...........................................#..........##
##....................##.....##............m....n.......##
##.............###....##.....##......................+H.##
##..##..D##....###......................................##
##..##...##....###..j..............#######################
##.............###.......###....k..#######################
##.............###.................#############........##
#####....#########.................#############.....++.##
#####....#########..+.....i......+.#############.F......##
#####..+.#########.................#############........##
#####.+..###############.....###################........##
#####....###############............###############....###
#####....###############........#.#.###############....###
#####....##########..............V...##############....###
#####....##########.............#....##############....###
#####....########....................######.............##
#####....########.......f............######.............##
#####....########....##........##....####...........#...##
###..........####....##........##....####....##.....#...##
###..........####....................####....##.........##
##...........####.........##....................b.......##
##.+.........####..h......##.....e......................##
##....##..................##......................##....##
##....##..........................................##....##
##........q..........##........##....####............c..##
##...................##.g......##....####...............##
##...........####....................####.............####
##..r...##...####....................####.............####
##...........######................############....#######
##...........######................############....#######
####.........#################....#############....#######
###..........#################....#############....#######
###....#######################....#############....#######
###....#####################..........#####.............##
###....#####################..........#####.............##
###............#############..........#####...a..E......##
###............#############...##..............##.......##
###............#############...##..............##.......##
###....##...s..#############............................##
###............#############.G.....d....................##
###.I+.........#############.+........#####.............##
###..........+.#############..........#####..........S..##
###########################################.............##
##########################################################
##########################################################`, {
  groups: {
    a: { waves: [WAY_IN[0]] }, b: { waves: [WAY_IN[1]] }, c: { waves: WAY_IN.slice(2) },
    d: { waves: [FIRST_CROWD[0]] }, e: { waves: [FIRST_CROWD[1]] }, f: { waves: [FIRST_CROWD[2]] }, g: { waves: [FIRST_CROWD[3]] }, h: { waves: FIRST_CROWD.slice(4) },
    i: { waves: [TWO_WAYS[0]] }, j: { waves: [TWO_WAYS[1]] }, k: { waves: [TWO_WAYS[2]] }, l: { waves: TWO_WAYS.slice(3) },
    m: { waves: [HARDER[0]] }, n: { waves: [HARDER[1]] }, o: { waves: [HARDER[2]] }, p: { waves: HARDER.slice(3) },
    q: { waves: [SAFER[0]] }, r: { waves: [SAFER[1]] }, s: { waves: SAFER.slice(2) },
    J: { waves: KEEPER, room: 1, after: 't' }, t: { waves: KEEPERS_CROWD },
  },
  exits: { X: { to: null, sign: 'The way down', needs: ['J', 't'] } },
  finds: {
    // The first fight gives the first piece. The one lying in plain sight up the side passage is there for looking around.
    E: { holds: ['hound'], after: 'a' }, F: { holds: ['first'] }, G: { holds: ['houndArms'], after: 'd' }, H: { holds: ['hound', 'hound'], after: 'p' }, I: { holds: ['first'], after: 's' }, D: { holds: ['drake'], after: 'J' },
  },
}), world: 'crypt-zone' }

/** The two ways to play the dive. Each begins in its first area. */
export const DIVES = { rooms: ROOMS, zone: [ZONE] } as const satisfies Record<string, readonly Area[]>
export type DiveId = keyof typeof DIVES

/** What the rooms of a dungeon once were, in order. The last, where the prize is, is always a hall that something guards. */
const DEPTHS: Kind[] = ['ossuary', 'flooded', 'engine']
/** The rooms of each dungeon, first to last. The layouts are borrowed, and the table in `dungeon.ts` says who is in them. */
export const DEEP = Object.fromEntries(GRADES.map((grade) => {
  const { rooms, trove, temper } = DUNGEONS[grade]
  return [grade, rooms.map(({ layout, waves }, i): Area => {
    const room = ROOMS.find((r) => r.id === layout)!
    const last = i === rooms.length - 1
    const { at } = room.groups[0]
    return {
      ...room, id: `${grade}-${i + 1}`, name: `Dungeon, room ${i + 1} of ${rooms.length}`,
      world: 'crypt-zone', deep: true, kind: last ? 'threshold' : DEPTHS[i],
      // No health lies about down here, so what the hero came in with matters.
      orbs: [],
      groups: [{ ...room.groups[0], waves }],
      exits: [{ at: room.exits[0].at, to: last ? null : `${grade}-${i + 2}`, sign: last ? 'Back up' : 'Deeper', needs: [0] }],
      finds: last ? [{ trove, temper, at, after: 0, prize: true }] : [],
    }
  })]
})) as Record<Grade, Area[]>

const AREAS = [...ROOMS, ZONE, ...Object.values(DEEP).flat()]
export const areaOf = (id: string) => AREAS.find((a) => a.id === id)
