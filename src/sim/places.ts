import { type Area, draw, type Kind, type Marks, type Wave } from './area.ts'
import { DUNGEONS, type Grade, GRADES } from './dungeon.ts'
import { CHARTS, drawRoom, drawZone, flaws, pick, type Rng, shuffled } from './layout.ts'

/**
 * Every place there is. The first dive is drawn by hand twice, as rooms joined by doors and as one open zone, and `layout.ts` draws a zone for
 * every seed. All of them hold the same encounters, so what differs is only how they are reached. In a room the waves of an encounter follow each other in one place, and in the zone they are spread over camps, a few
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
#..##....##..#
#..##....##..#
#............#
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
#..##.........#
#..##.........#
#.............#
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

/** What the letters stand for in every zone, however it was drawn. */
export const IN_ZONES: Marks = {
  groups: {
    a: { part: 'way in', waves: [WAY_IN[0]] }, b: { part: 'way in', waves: [WAY_IN[1]] }, c: { part: 'way in', waves: WAY_IN.slice(2) },
    d: { part: 'first crowd', waves: [FIRST_CROWD[0]] }, e: { part: 'first crowd', waves: [FIRST_CROWD[1]] }, f: { part: 'first crowd', waves: [FIRST_CROWD[2]] }, g: { part: 'first crowd', waves: [FIRST_CROWD[3]] }, h: { part: 'first crowd', waves: FIRST_CROWD.slice(4) },
    i: { part: 'two ways', waves: [TWO_WAYS[0]] }, j: { part: 'two ways', waves: [TWO_WAYS[1]] }, k: { part: 'two ways', waves: [TWO_WAYS[2]] }, l: { part: 'two ways', waves: TWO_WAYS.slice(3) },
    m: { part: 'harder', waves: [HARDER[0]] }, n: { part: 'harder', waves: [HARDER[1]] }, o: { part: 'harder', waves: [HARDER[2]] }, p: { part: 'harder', waves: HARDER.slice(3) },
    q: { part: 'safer', waves: [SAFER[0]] }, r: { part: 'safer', waves: [SAFER[1]] }, s: { part: 'safer', waves: SAFER.slice(2) },
    J: { part: 'doorkeeper', waves: KEEPER, room: 1, after: 't' }, t: { part: 'doorkeeper', waves: KEEPERS_CROWD },
  },
  exits: { X: { to: null, sign: 'The way down', needs: ['J', 't'] } },
  finds: {
    // The first fight gives the first piece. The one lying in plain sight up the side passage is there for looking around.
    E: { holds: ['hound'], after: 'a' }, F: { holds: ['first'] }, G: { holds: ['houndArms'], after: 'd' }, H: { holds: ['hound', 'hound'], after: 'p' }, I: { holds: ['first'], after: 's' }, D: { holds: ['drake'], after: 'J' },
  },
}

/** Set `world` to `grey` to see it plain. */
const zone = (id: string, name: string, drawing: string): Area => ({ ...draw(id, name, drawing, IN_ZONES), world: 'crypt-zone' })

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
const dungeon = (grade: Grade, id: string, rooms: { room: Area; waves: Wave[] }[], kinds: Kind[]): Area[] => rooms.map(({ room, waves }, i) => {
  const { trove, temper } = DUNGEONS[grade]
  const last = i === rooms.length - 1
  const { at } = room.groups[0]
  return {
    ...room, id: `${id}-${i + 1}`, name: `Dungeon, room ${i + 1} of ${rooms.length}`,
    world: 'crypt-zone', deep: true, kind: last ? 'threshold' : kinds[i],
    // No health lies about down here, so what the hero came in with matters.
    orbs: [],
    groups: [{ ...room.groups[0], waves }],
    exits: [{ at: room.exits[0].at, to: last ? null : `${id}-${i + 2}`, sign: last ? 'Back up' : 'Deeper', needs: [0] }],
    finds: last ? [{ trove, temper, at, after: 0, prize: true }] : [],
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
export const EDITION = 1
const DELVE = `delve-${EDITION}`
/** How often a zone is drawn again before the hand-drawn one has to do. None of the first 20,000 seeds needs a third of this. */
export const TRIES = 300

/** The zone of one seed, and how many tries it took. */
export function zoneFrom(seed: number): { zone: Area; tries: number } {
  const s: Rng = { rng: seed ^ 0x1a7e }
  let chart = pick(s, CHARTS)
  for (let tries = 1; tries <= TRIES; tries++) {
    // Every chart comes up as often as any other, however hard it is to draw. One that will not come out in the end gives way.
    if (tries % 60 === 0) chart = pick(s, CHARTS)
    const sketch = drawZone(s, chart)
    const drawn = sketch && zone(DELVE, sketch.name, sketch.drawing)
    if (drawn && flaws(drawn).next().done) return { zone: drawn, tries }
  }
  return { zone: { ...ZONE, id: DELVE }, tries: TRIES + 1 }
}

/** The dungeon of one seed: a shape for each room, larger toward the prize, and one of the fights that can be this far in. */
export function deepFrom(seed: number, grade: Grade): Area[] {
  const s: Rng = { rng: seed ^ 0xdeeb }
  const { rooms } = DUNGEONS[grade]
  const used: string[] = []
  return dungeon(grade, `${DELVE}-${grade}`, rooms.map(({ fights }, i) => {
    const drawing = drawRoom(s, i === rooms.length - 1 ? ['large', 'hall'] : i > 1 ? ['large', 'medium'] : ['medium'], used)
    const waves = pick(s, fights)
    return { waves, room: draw('', '', drawing, { groups: { 1: { waves, room: drawing.match(/[^#\s]/g)!.length < 170 ? 5 : 7 } }, exits: { A: { to: null, sign: '' } } }) }
  }), shuffled(s, DEPTHS))
}

/** Remembers the latest few, so that an area stays one object for as long as anyone plays in it. The only place areas from a seed are kept. */
function latest(make: (seed: number, grade: Grade) => readonly Area[], keyOf: (seed: number, grade: Grade) => string) {
  const known = new Map<string, readonly Area[]>()
  /** Takes in what was drawn elsewhere, unless there is one already, which somebody may be playing in. Gives whichever it keeps. */
  const learn = (seed: number, grade: Grade, made: readonly Area[]) => {
    const key = keyOf(seed, grade)
    const old = known.get(key)
    if (old) return old
    if (known.size >= 4) known.delete(known.keys().next().value!)
    known.set(key, made)
    return made
  }
  const look = (seed: number, grade: Grade) => known.get(keyOf(seed, grade))
  return { learn, look, ask: (seed: number, grade: Grade) => look(seed, grade) ?? learn(seed, grade, make(seed, grade)) }
}
const SEEDED = { above: latest((seed) => [zoneFrom(seed).zone], String), deep: latest(deepFrom, (seed, grade) => `${seed} ${grade}`) }

/** The ways to dive: a zone and a dungeon from the seed, or either of the two drawn by hand, which have the hand-drawn dungeons under them. */
export const DIVES = ['delve', 'zone', 'rooms'] as const
export type DiveId = (typeof DIVES)[number]

/** What says which areas a dive goes through. */
export type Places = { id: DiveId; seed: number; grade: Grade }
/** A dive has two levels: the way down, and the dungeon on it. */
export const LEVELS = ['above', 'deep'] as const
export type Level = (typeof LEVELS)[number]

const byHand = (level: Level, { id, grade }: Places): readonly Area[] => (level === 'deep' ? DEEP[grade] : id === 'zone' ? [ZONE] : ROOMS)
/** The areas of one level, first to last. Those from a seed are drawn here and now unless they are known already. */
export const areasOf = (level: Level, of: Places) => (of.id === 'delve' ? SEEDED[level].ask(of.seed, of.grade) : byHand(level, of))
/** The same, but nothing at all where they would have to be drawn. */
export const knownOf = (level: Level, of: Places) => (of.id === 'delve' ? SEEDED[level].look(of.seed, of.grade) : byHand(level, of))
/** Takes in the areas of a level that a worker drew. Gives the ones to use from now on, which are older if there were any. */
export const learnAreas = (level: Level, of: Places, drawn: readonly Area[]) => (of.id === 'delve' ? SEEDED[level].learn(of.seed, of.grade, drawn) : byHand(level, of))
/** Every area of a dive. */
export const placesOf = (of: Places) => ({ above: areasOf('above', of), deep: areasOf('deep', of) })
