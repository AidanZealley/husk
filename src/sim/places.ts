import { type Area, draw, type Kind, type Marks, type Part, type Wave } from './area.ts'
import { DUNGEONS, type Grade, GRADES } from './dungeon.ts'
import { type Deal, deal, LINEUPS, people } from './lineups.ts'
import { CHARTS, drawRoom, drawZone, flaws, pick, type Rng, shuffled } from './layout.ts'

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
/** What the letters stand for in every zone, however it was drawn. A zone from a seed has other line-ups put in afterwards. */
export const IN_ZONES: Marks = {
  groups: {
    ...Object.fromEntries(CAMPS.flatMap(([part, letters]) => [...letters].map((c, i) => [c, { part, waves: LINEUPS[part][0].camps[i].waves }]))),
    J: { part: 'doorkeeper', waves: KEEPER, room: 1, after: 't' }, t: { part: 'doorkeeper', waves: all('doorkeeper') },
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
export const EDITION = 2
const DELVE = `delve-${EDITION}`
/** How often a zone is drawn again before the hand-drawn one has to do. None of the first 2,000 seeds needs more than 76. */
export const TRIES = 300

/** Who is in each part of the zone of one seed. From chance of its own, so that a new line-up never moves a wall. */
export function dealOf(seed: number): Deal {
  const s: Rng = { rng: seed ^ 0xca3b }
  return deal((all) => pick(s, all))
}
/** The zone of one seed, and how many tries it took. Tools may ask for other line-ups in the same place. */
export function zoneFrom(seed: number, dealt = dealOf(seed)): { zone: Area; tries: number } {
  const s: Rng = { rng: seed ^ 0x1a7e }
  let chart = pick(s, CHARTS)
  for (let tries = 1; tries <= TRIES; tries++) {
    // Every chart comes up as often as any other, however hard it is to draw. One that will not come out in the end gives way.
    if (tries % 60 === 0) chart = pick(s, CHARTS)
    const sketch = drawZone(s, chart)
    const drawn = sketch && zone(DELVE, sketch.name, sketch.drawing)
    if (drawn && flaws(drawn).next().done) return { zone: people(drawn, dealt), tries }
  }
  return { zone: people({ ...ZONE, id: DELVE }, dealt), tries: TRIES + 1 }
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
