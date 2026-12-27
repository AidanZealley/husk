import { type Area, draw, type Kind, type Marks, type Part, type Wave } from './area.ts'
import { DUNGEONS, fightsIn, type Grade, GRADES } from './dungeon.ts'
import { KEEPER, type Deal, deal, further, LINEUPS, linesOf, type Lines, people } from './lineups.ts'
import { drawRoom, drawZone, flaws, LANDS, pick, type Rng, shuffled } from './layout.ts'
import { type RegionId, REGIONS } from './regions.ts'

/**
 * Every place there is. The first dive is drawn by hand twice, as rooms joined by doors and as one open zone, and `layout.ts` draws a zone for
 * every seed. The fights come in the same order in all of them, and `lineups.ts` says who is in them. In a room the waves of an encounter follow
 * each other in one place, and in the zone they are spread over camps, a few of which have a second wave that rises once the first is dead.
 */

/** Everyone in a part of the places drawn by hand, one wave after another. In a zone they are spread over its camps instead. */
const all = (part: Part): Wave[] => LINEUPS[part][0].camps.flatMap((c) => c.waves)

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
#..##....##..#
#..##....##..#
#............#
#...........S#
##############`, {
    groups: { 1: { waves: all('way in') } },
    exits: { A: { to: 'first-crowd', sign: 'Onward' } },
    finds: { F: { holds: ['set'], after: '1' } },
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
    groups: { 1: { waves: all('first crowd'), room: 8 } },
    exits: { A: { to: 'two-doors', sign: 'Onward' } },
    finds: { F: { holds: ['arms'], after: '1' } },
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
    groups: { 1: { waves: all('two ways'), room: 6 } },
    exits: {
      A: { to: 'quiet-room', sign: 'Safer. A pile of ore' },
      B: { to: 'hard-room', sign: 'Harder: an elite and its crowd. A piece of armour' },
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
#..##.........#
#..##.........#
#.............#
#+...........S#
###############`, {
    groups: { 1: { waves: all('safer') } },
    exits: { A: { to: 'doorkeeper', sign: 'The doorkeeper' } },
    finds: { F: { holds: ['ore'], after: '1' } },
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
    groups: { 1: { waves: all('harder'), room: 7 } },
    exits: { A: { to: 'doorkeeper', sign: 'The doorkeeper' } },
    finds: { F: { holds: ['set'], after: '1' } },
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
    groups: { K: { waves: KEEPER, room: 1, after: 'C' }, C: { waves: all('doorkeeper'), room: 7 } },
    exits: { X: { to: null, sign: 'The way down' } },
    finds: { F: { holds: ['set'], after: 'K' } },
  }),
]

/** The letters of the camps of each part. The last is its hardest. */
const CAMPS: [Part, string][] = [['way in', 'abc'], ['first crowd', 'defgh'], ['two ways', 'ijkl'], ['harder', 'mnop'], ['safer', 'qrs']]
const camps = (lines: Lines) => Object.fromEntries(CAMPS.flatMap(([part, letters]) => [...letters].map((c, i) => [c, { part, waves: lines[part][0].camps[i].waves }])))
/** What the letters stand for in every zone of the Crypt, however it was drawn. A zone from a seed has other line-ups put in afterwards. */
export const IN_ZONES: Marks = {
  groups: {
    ...camps(LINEUPS),
    J: { part: 'doorkeeper', waves: KEEPER, room: 1, after: 't' }, t: { part: 'doorkeeper', waves: all('doorkeeper') },
  },
  exits: { X: { to: null, sign: 'The way down', needs: ['J', 't'] } },
  finds: {
    // The first fight gives the first piece. The one lying in plain sight up the side passage is there for looking around.
    E: { holds: ['set'], after: 'a' }, F: { holds: ['ore'] }, G: { holds: ['arms'], after: 'd' }, H: { holds: ['set'], after: 'p' }, I: { holds: ['ore'], after: 's' }, D: { holds: ['set'], after: 'J' },
  },
}

/**
 * The same for the open country of the second region. Its boss lies in the hill beside the last hall and has no crowd before it, so it is all there is at `t`,
 * the middle of that hall. Where it lies is `denOf`.
 */
const IN_THE_OPEN: Marks = {
  groups: { ...camps(linesOf('works')), t: { part: 'doorkeeper', room: 7, waves: KEEPER } },
  exits: { X: { to: null, sign: 'The way home', needs: ['t'] } },
  finds: { ...IN_ZONES.finds, D: { holds: ['set'], after: 't' } },
}

/** What a zone without side ways has. */
const less = <T>(all: Record<string, T>, gone: string) => Object.fromEntries(Object.entries(all).filter(([mark]) => !gone.includes(mark)))
/** The last of several floors, which has everything but the side ways. */
const DOWN_HERE: Marks = { ...IN_ZONES, groups: less(IN_ZONES.groups, 'mnopqrs'), finds: less(IN_ZONES.finds!, 'HI') }
/** A floor with another under it. Its hall has a crowd and no boss, one gate, down, and a place beside that for the teacher. */
const ON_THE_WAY: Marks = {
  groups: less(DOWN_HERE.groups, 'J'),
  exits: { X: { to: null, deeper: true, sign: 'Deeper', needs: ['t'] } },
  rest: 'Y',
  finds: { ...DOWN_HERE.finds, D: { holds: ['set'], after: 't' } },
}

/** Set `world` to `grey` to see it plain. */
const zone = (id: string, name: string, drawing: string): Area => ({ ...draw(id, name, drawing, IN_ZONES), world: REGIONS.crypt.world })
const country = (id: string, name: string, drawing: string): Area => ({ ...draw(id, name, drawing, IN_THE_OPEN), world: REGIONS.works.world })

/** The zone drawn by hand. The hall before the way down keeps 10 m of floor clear in its middle, for the fight to come. */
export const ZONE: Area = zone('zone', 'The open zone', `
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
#####....###############.............##############....###
#####....###############.............##############....###
#####....##########.............###..##############....###
#####....##########.............#V...##############....###
#####....########...............#....######.............##
#####....########.......f............######.............##
#####....########....................####...........#...##
###..........####....##........##....####....##.....#...##
###..........####....##........##....####....##.........##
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
##########################################################`)

/** What the rooms of a dungeon once were. The last, where the prize is, is always a hall that something guards. */
const DEPTHS: Kind[] = ['ossuary', 'flooded', 'engine']
/** The rooms of a dungeon, from an area for each and who is in it. */
const dungeon = (grade: Grade, id: string, rooms: { room: Area; waves: Wave[] }[], kinds: Kind[], region: RegionId = 'crypt'): Area[] => rooms.map(({ room, waves }, i) => {
  const { temper, splinters } = DUNGEONS[grade]
  const last = i === rooms.length - 1
  const { at } = room.groups[0]
  return {
    ...room, id: `${id}-${i + 1}`, name: `Dungeon, room ${i + 1} of ${rooms.length}`,
    world: REGIONS[region].world, deep: true, kind: last ? 'threshold' : kinds[i],
    // No health lies about down here, so what the hero came in with matters.
    orbs: [],
    groups: [{ ...room.groups[0], waves }],
    exits: [{ at: room.exits[0].at, to: last ? null : `${id}-${i + 2}`, sign: last ? 'Back up' : 'Deeper', needs: [0] }],
    finds: last ? [{ hoard: 'set', temper, at, after: 0, prize: true }, ...(splinters ? [{ hoard: 'splinters', at, after: 0 } as const] : [])] : [],
  }
})
/** The dungeons drawn by hand, whose rooms borrow the layouts above. */
export const DEEP = Object.fromEntries(GRADES.map((grade) => [
  grade, dungeon(grade, grade, DUNGEONS[grade].rooms.map(({ layout, fights: [waves] }) => ({ room: ROOMS.find((r) => r.id === layout)!, waves })), DEPTHS),
])) as Record<Grade, Area[]>

// ------------------------------------------------------------------ from a seed

/**
 * Goes up whenever a seed no longer gives what it gave before, which a test notices. A saved dive holds places on the floor, so one from an
 * earlier edition cannot be carried on. Its areas have other names, and that is how it is told apart.
 */
export const EDITION = 15
const NAMES: Record<RegionId, string> = { crypt: 'delve', works: 'works' }
const nameOf = (region: RegionId, floor: number) => `${NAMES[region]}-${EDITION}-${floor + 1}`
/** Every floor has chance of its own. The first has that of the dive. */
export const seedOn = (seed: number, floor: number) => (seed + floor * 15485863) | 0
export const isLastFloor = (region: RegionId, floor: number) => floor === REGIONS[region].floors.length - 1
/** How often a zone is drawn again before the hand-drawn one has to do. None of the first 2,000 seeds needs more than 76. */
export const TRIES = 300

/** Who is in each part of the zone of one seed. From chance of its own, so that a new line-up never moves a wall. */
export function dealOf(seed: number, region: RegionId = 'crypt', floor = 0): Deal {
  const s: Rng = { rng: seedOn(seed, floor) ^ 0xca3b }
  return further(deal((all) => pick(s, all), region), REGIONS[region].floors[floor])
}
/** The zone of one floor of a seed, and how many tries it took. Tools may ask for other line-ups in the same place. */
export function zoneFrom(seed: number, region: RegionId = 'crypt', floor = 0, dealt = dealOf(seed, region, floor)): { zone: Area; tries: number } {
  const s: Rng = { rng: seedOn(seed, floor) ^ 0x1a7e }
  const [land, last, id] = [LANDS[region], isLastFloor(region, floor), nameOf(region, floor)]
  const { length, [floor]: { water } } = REGIONS[region].floors
  const make = region === 'works' ? country : (id: string, name: string, drawing: string) => ({ ...draw(id, `Floor ${floor + 1} of ${length}: ${name}`, drawing, last ? DOWN_HERE : ON_THE_WAY), world: REGIONS.crypt.world })
  let chart = pick(s, land.charts)
  for (let tries = 1; tries <= TRIES; tries++) {
    // Every chart comes up as often as any other, however hard it is to draw. One that will not come out in the end gives way.
    if (tries % 60 === 0) chart = pick(s, land.charts)
    const sketch = drawZone(s, chart, last, water)
    const drawn = sketch && make(id, sketch.name, sketch.drawing)
    if (drawn && flaws(drawn, land).next().done) return { zone: { ...people(drawn, dealt), floor }, tries }
  }
  return { zone: { ...people({ ...ZONE, id }, dealt), floor }, tries: TRIES + 1 }
}

/** The dungeon of one seed: a shape for each room, and one of the fights that can be this far in. Every room is large, because all of them are full. */
export function deepFrom(seed: number, grade: Grade, region: RegionId = 'crypt', floor = 0): Area[] {
  const s: Rng = { rng: seedOn(seed, floor) ^ 0xdeeb }
  const rooms = fightsIn(region, grade)
  const used: string[] = []
  const kinds = shuffled(s, DEPTHS)
  /** The gut of the Works has run dry. */
  const wet = region === 'crypt' && !!REGIONS[region].floors[floor].water
  return dungeon(grade, `${nameOf(region, floor)}-${grade}`, rooms.map((fights, i) => {
    const last = i === rooms.length - 1
    const drawing = drawRoom(s, last ? ['large', 'field'] : ['large'], used, wet && !last && kinds[i] === 'flooded')
    const waves = pick(s, fights)
    return { waves, room: draw('', '', drawing, { groups: { 1: { waves, room: 7 } }, exits: { A: { to: null, sign: '' } } }) }
  }), kinds, region).map((area) => ({ ...area, floor }))
}

/** Remembers the latest few, so that an area stays one object for as long as anyone plays in it. The only place areas from a seed are kept. */
function latest(make: (of: Places) => readonly Area[], keyOf: (of: Places) => string) {
  const known = new Map<string, readonly Area[]>()
  /** Takes in what was drawn elsewhere, unless there is one already, which somebody may be playing in. Gives whichever it keeps. */
  const learn = (of: Places, made: readonly Area[]) => {
    const key = keyOf(of)
    const old = known.get(key)
    if (old) return old
    if (known.size >= 8) known.delete(known.keys().next().value!)
    known.set(key, made)
    return made
  }
  const look = (of: Places) => known.get(keyOf(of))
  return { learn, look, ask: (of: Places) => look(of) ?? learn(of, make(of)) }
}
const SEEDED = {
  above: latest(({ seed, region, floor }) => [zoneFrom(seed, region, floor).zone], ({ seed, region, floor }) => `${region} ${seed} ${floor}`),
  deep: latest(({ seed, grade, region, floor }) => deepFrom(seed, grade, region, floor), ({ seed, grade, region, floor }) => `${region} ${seed} ${floor} ${grade}`),
}

/** The ways to dive: a zone and a dungeon from the seed, or either of the two drawn by hand, which have the hand-drawn dungeons under them. */
export const DIVES = ['delve', 'zone', 'rooms'] as const
export type DiveId = (typeof DIVES)[number]

/** What says which areas a dive goes through. Those drawn by hand are the same in every region. */
export type Places = { id: DiveId; seed: number; grade: Grade; region: RegionId; /** Which floor of its region, from 0. Those drawn by hand have only one. */ floor: number }
/** The floor a dive is on, as its region's table has it. Those drawn by hand are like the first. */
export const floorOf = ({ region, floor }: Pick<Places, 'region' | 'floor'>) => REGIONS[region].floors[floor]
/** One floor of a dive. The only place that says which dungeon is on it: `asked` counts only where the region does not say. */
export const wayTo = (id: DiveId, seed: number, region: RegionId, floor = 0, asked: Grade = 'low'): Places => ({ id, seed, region, floor, grade: (id === 'delve' && REGIONS[region].floors[floor].grade) || asked })
/** Whether this floor has the boss and the end of the region. */
export const isLast = ({ id, region, floor }: Pick<Places, 'id' | 'region' | 'floor'>) => id !== 'delve' || isLastFloor(region, floor)
/** The floor under this one. */
export const under = ({ id, seed, region, floor }: Places) => wayTo(id, seed, region, floor + 1)
/** A dive has two levels: the way down, and the dungeon on it. */
export const LEVELS = ['above', 'deep'] as const
export type Level = (typeof LEVELS)[number]

const byHand = (level: Level, { id, grade }: Places): readonly Area[] => (level === 'deep' ? DEEP[grade] : id === 'zone' ? [ZONE] : ROOMS)
/** The areas of one level, first to last. Those from a seed are drawn here and now unless they are known already. */
export const areasOf = (level: Level, of: Places) => (of.id === 'delve' ? SEEDED[level].ask(of) : byHand(level, of))
/** The same, but nothing at all where they would have to be drawn. */
export const knownOf = (level: Level, of: Places) => (of.id === 'delve' ? SEEDED[level].look(of) : byHand(level, of))
/** Takes in the areas of a level that a worker drew. Gives the ones to use from now on, which are older if there were any. */
export const learnAreas = (level: Level, of: Places, drawn: readonly Area[]) => (of.id === 'delve' ? SEEDED[level].learn(of, drawn) : byHand(level, of))
/** Every area of a dive. */
export const placesOf = (of: Places) => ({ above: areasOf('above', of), deep: areasOf('deep', of) })
