import { type Area, draw, type Kind, type Marks, type Part, type Wave } from './area.ts'
import { DUNGEONS, fightsIn, type Grade, GRADES } from './dungeon.ts'
import { type Deal, deal, LINEUPS, linesOf, type Lines, people } from './lineups.ts'
import { drawRoom, drawZone, flaws, LANDS, pick, type Rng, shuffled } from './layout.ts'
import type { RegionId } from './regions.ts'

/**
 * Every place there is. The first dive is drawn by hand twice, as rooms joined by doors and as one open zone, and `layout.ts` draws a zone for
 * every seed. The fights come in the same order in all of them, and `lineups.ts` says who is in them. In a room the waves of an encounter follow
 * each other in one place, and in the zone they are spread over camps, a few of which have a second wave that rises once the first is dead.
 */

/** Everyone in a part of the places drawn by hand, one wave after another. In a zone they are spread over its camps instead. */
const all = (part: Part): Wave[] => LINEUPS[part][0].camps.flatMap((c) => c.waves)
/** The keeper stands by the way out and lets its crowd do the fighting. It wakes once they are beaten. */
const KEEPER: Wave[] = [{ doorkeeper: 1 }]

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
    groups: { 1: { waves: all('first crowd'), room: 8 } },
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
    groups: { 1: { waves: all('two ways'), room: 6 } },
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
    groups: { 1: { waves: all('safer') } },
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
    groups: { 1: { waves: all('harder'), room: 7 } },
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
    groups: { K: { waves: KEEPER, room: 1, after: 'C' }, C: { waves: all('doorkeeper'), room: 7 } },
    exits: { X: { to: null, sign: 'The way down' } },
    finds: { F: { holds: ['drake'], after: 'K' } },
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
    E: { holds: ['hound'], after: 'a' }, F: { holds: ['first'] }, G: { holds: ['houndArms'], after: 'd' }, H: { holds: ['hound', 'hound'], after: 'p' }, I: { holds: ['first'], after: 's' }, D: { holds: ['drake'], after: 'J' },
  },
}

/**
 * The same for the open country of the second region. Nobody keeps its way out yet: whoever is at `t` is the end of it. Its drawings have a `J`
 * all the same, where a boss would stand, so one needs only the two lines for it that the Crypt has above, and `J` among the needs of `X`.
 */
const IN_THE_OPEN: Marks = {
  groups: { ...camps(linesOf('second')), t: { part: 'doorkeeper', room: 7, waves: linesOf('second').doorkeeper[0].camps[0].waves } },
  exits: { X: { to: null, sign: 'The way home', needs: ['t'] } },
  finds: { E: { holds: ['hound'], after: 'a' }, F: { holds: ['houndArms'] }, G: { holds: ['hound'], after: 'd' }, H: { holds: ['hound', 'houndArms'], after: 'p' }, I: { holds: ['hound'], after: 's' }, D: { holds: ['drake'], after: 't' } },
}

/** Set `world` to `grey` to see it plain. */
const zone = (id: string, name: string, drawing: string): Area => ({ ...draw(id, name, drawing, IN_ZONES), world: 'crypt-zone' })
const country = (id: string, name: string, drawing: string): Area => ({ ...draw(id, name, drawing, IN_THE_OPEN), world: 'wilds-zone' })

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
export const EDITION = 2
const NAMES: Record<RegionId, string> = { crypt: `delve-${EDITION}`, second: `second-${EDITION}` }
/** How often a zone is drawn again before the hand-drawn one has to do. None of the first 2,000 seeds needs more than 76. */
export const TRIES = 300

/** Who is in each part of the zone of one seed. From chance of its own, so that a new line-up never moves a wall. */
export function dealOf(seed: number, region: RegionId = 'crypt'): Deal {
  const s: Rng = { rng: seed ^ 0xca3b }
  return deal((all) => pick(s, all), region)
}
/** The zone of one seed, and how many tries it took. Tools may ask for other line-ups in the same place. */
export function zoneFrom(seed: number, region: RegionId = 'crypt', dealt = dealOf(seed, region)): { zone: Area; tries: number } {
  const s: Rng = { rng: seed ^ 0x1a7e }
  const land = LANDS[region]
  const [make, id] = [region === 'crypt' ? zone : country, NAMES[region]]
  let chart = pick(s, land.charts)
  for (let tries = 1; tries <= TRIES; tries++) {
    // Every chart comes up as often as any other, however hard it is to draw. One that will not come out in the end gives way.
    if (tries % 60 === 0) chart = pick(s, land.charts)
    const sketch = drawZone(s, chart)
    const drawn = sketch && make(id, sketch.name, sketch.drawing)
    if (drawn && flaws(drawn, land).next().done) return { zone: people(drawn, dealt), tries }
  }
  return { zone: people({ ...ZONE, id }, dealt), tries: TRIES + 1 }
}

/** The dungeon of one seed: a shape for each room, larger toward the prize, and one of the fights that can be this far in. */
export function deepFrom(seed: number, grade: Grade, region: RegionId = 'crypt'): Area[] {
  const s: Rng = { rng: seed ^ 0xdeeb }
  const rooms = fightsIn(region, grade)
  const used: string[] = []
  return dungeon(grade, `${NAMES[region]}-${grade}`, rooms.map((fights, i) => {
    const drawing = drawRoom(s, i === rooms.length - 1 ? ['large', 'hall'] : i > 1 ? ['large', 'medium'] : ['medium'], used)
    const waves = pick(s, fights)
    return { waves, room: draw('', '', drawing, { groups: { 1: { waves, room: drawing.match(/[^#\s]/g)!.length < 170 ? 5 : 7 } }, exits: { A: { to: null, sign: '' } } }) }
  }), shuffled(s, DEPTHS))
}

/** Remembers the latest few, so that an area stays one object for as long as anyone plays in it. The only place areas from a seed are kept. */
function latest(make: (of: Places) => readonly Area[], keyOf: (of: Places) => string) {
  const known = new Map<string, readonly Area[]>()
  /** Takes in what was drawn elsewhere, unless there is one already, which somebody may be playing in. Gives whichever it keeps. */
  const learn = (of: Places, made: readonly Area[]) => {
    const key = keyOf(of)
    const old = known.get(key)
    if (old) return old
    if (known.size >= 4) known.delete(known.keys().next().value!)
    known.set(key, made)
    return made
  }
  const look = (of: Places) => known.get(keyOf(of))
  return { learn, look, ask: (of: Places) => look(of) ?? learn(of, make(of)) }
}
const SEEDED = {
  above: latest(({ seed, region }) => [zoneFrom(seed, region).zone], ({ seed, region }) => `${region} ${seed}`),
  deep: latest(({ seed, grade, region }) => deepFrom(seed, grade, region), ({ seed, grade, region }) => `${region} ${seed} ${grade}`),
}

/** The ways to dive: a zone and a dungeon from the seed, or either of the two drawn by hand, which have the hand-drawn dungeons under them. */
export const DIVES = ['delve', 'zone', 'rooms'] as const
export type DiveId = (typeof DIVES)[number]

/** What says which areas a dive goes through. Those drawn by hand are the same in every region. */
export type Places = { id: DiveId; seed: number; grade: Grade; region: RegionId }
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
