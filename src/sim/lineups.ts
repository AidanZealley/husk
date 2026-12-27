import { type Area, middle, type Part, type Plan, type Wave } from './area.ts'
import { dist } from './math.ts'
import { type Floor, type RegionId } from './regions.ts'
import type { CommonKind } from './run.ts'

/**
 * Who is in the camps. Every part of a dive has a few line-ups made by hand, and a seed deals one to each part, so that two dives are fought
 * differently and not only walked differently. All line-ups of a part are about as hard as each other, pay the same, and keep to its place
 * in the order of fights: `pnpm pace lineups` measures the first, and a test holds the other two.
 */
export type Lineup = {
  /** For tools and for whoever changes this table. No player sees it. */
  name: string
  /** One for each camp of the part. The last is the hardest, and is the last one come to. */
  camps: Camp[]
}
/** The line-ups there are for each part. */
export type Lines = Record<Part, readonly Lineup[]>
type Camp = {
  /** Each follows the one before. */
  waves: Wave[]
  /** Stands where there is most to run into, because a charge that ends in stone is what makes it fair. */
  among?: 'pillars'
}
const camp = (...waves: Wave[]): Camp => ({ waves })
const amongPillars = (...waves: Wave[]): Camp => ({ waves, among: 'pillars' })

/** The boss of a region, alone. It plays the part, as an ordinary enemy of the region plays a husk's. */
export const KEEPER: Wave[] = [{ doorkeeper: 1 }]

/**
 * A choir keeps one of the big ones from all harm, so there are never more choirs in a wave than big ones. Bombs come with a crowd to knock
 * them into. Neither is in the first two camps. A test holds all three.
 *
 * The first of each mixes everything, and is what the places drawn by hand have.
 */
export const LINEUPS: Lines = {
  'way in': [
    { name: 'husks', camps: [camp({ husk: 6 }), camp({ husk: 10 }), camp({ husk: 10, acolyte: 2 }, { husk: 8, brute: 1 })] },
    // Quick and weak, so the first thing asked for is a wide swing.
    { name: 'vermin', camps: [camp({ husk: 4, mite: 5 }), camp({ husk: 8, mite: 10 }), camp({ husk: 8, mite: 10, acolyte: 2 }, { husk: 8, mite: 10, brute: 1 })] },
    // Somebody to reach past the others.
    { name: 'casters', camps: [camp({ husk: 6 }), camp({ husk: 8, acolyte: 1 }), camp({ husk: 8, acolyte: 2 }, { husk: 8, acolyte: 1, brute: 1 })] },
  ],
  'first crowd': [
    { name: 'a bit of all', camps: [camp({ husk: 16, mite: 10 }), camp({ husk: 14, acolyte: 4, brute: 1 }), camp({ husk: 10, mite: 30 }), camp({ husk: 14, bloat: 4 }), camp({ husk: 12, brute: 2, mite: 10 }, { husk: 16, brute: 2, ram: 2, acolyte: 2 })] },
    // Never stand still, and cut wide.
    { name: 'the swarm', camps: [camp({ husk: 12, mite: 20 }), camp({ husk: 12, mite: 15, brute: 2 }), camp({ husk: 8, mite: 25, acolyte: 2 }), camp({ husk: 10, mite: 20, bloat: 4 }), camp({ husk: 10, mite: 15, brute: 2 }, { husk: 14, mite: 20, brute: 1, ram: 2, bloat: 3 })] },
    // Everything here can be made to blow up everything else.
    { name: 'the powder store', camps: [camp({ husk: 14, bloat: 3, acolyte: 2 }), camp({ husk: 12, bloat: 3, acolyte: 3 }), camp({ husk: 12, mite: 15, bloat: 4 }), camp({ husk: 12, bloat: 4, brute: 2 }), camp({ husk: 14, bloat: 4, acolyte: 4 }, { husk: 14, bloat: 3, brute: 2, ram: 2, acolyte: 2 })] },
    // Casters stand behind shields that have to be got round.
    { name: 'the firing line', camps: [camp({ husk: 14, acolyte: 3, mite: 5 }), camp({ husk: 12, acolyte: 3, bulwark: 2, ram: 1 }), camp({ husk: 10, mite: 25, bloat: 3 }), camp({ husk: 12, acolyte: 2, bulwark: 2, bloat: 2 }), camp({ husk: 12, acolyte: 3, bulwark: 2, mite: 10 }, { husk: 16, acolyte: 3, bulwark: 2, ram: 2, bloat: 2 })] },
  ],
  'two ways': [
    { name: 'a bit of all', camps: [camp({ husk: 10, acolyte: 2, bulwark: 3 }), amongPillars({ husk: 10, ram: 5 }), camp({ husk: 8, acolyte: 3, mite: 15, bulwark: 2, bloat: 3 }), camp({ husk: 10, brute: 3, acolyte: 2 }, { husk: 12, brute: 2, bulwark: 2, ram: 3, acolyte: 2 })] },
    // Stand in front of something hard and step aside.
    { name: 'the stampede', camps: [amongPillars({ husk: 10, ram: 3 }), amongPillars({ husk: 10, ram: 4 }), camp({ husk: 14, ram: 2, choir: 1, acolyte: 2 }), camp({ husk: 14, ram: 3 }, { husk: 14, ram: 2, brute: 1, acolyte: 2 })] },
    // Whoever is behind the shields has to go first.
    { name: 'the shield wall', camps: [camp({ husk: 12, bulwark: 2, choir: 1, ram: 2, acolyte: 2 }), camp({ husk: 12, bulwark: 4, ram: 1, bloat: 3 }), camp({ husk: 14, brute: 2, choir: 2, acolyte: 2 }), camp({ husk: 12, bulwark: 3, acolyte: 3 }, { husk: 14, bulwark: 2, ram: 3, choir: 1, bloat: 3, acolyte: 2 })] },
    // Bombs among a crowd so thick that where one goes off matters more than any blow.
    { name: 'the fuses', camps: [camp({ husk: 14, bloat: 2, bulwark: 2, ram: 1, acolyte: 2 }), camp({ husk: 12, mite: 25, bloat: 2, brute: 1 }), camp({ husk: 14, bloat: 2, ram: 3, acolyte: 2 }), camp({ husk: 12, brute: 2, bloat: 2, ram: 3 }, { husk: 14, mite: 15, bloat: 2, ram: 3, brute: 1, acolyte: 2 })] },
  ],
  safer: [
    { name: 'husks', camps: [camp({ husk: 14 }), camp({ husk: 10, mite: 15 }), camp({ husk: 14, acolyte: 3, brute: 1 }, { husk: 14, ram: 1 })] },
    { name: 'vermin', camps: [camp({ husk: 12, mite: 15 }), camp({ husk: 10, mite: 15, acolyte: 2 }), camp({ husk: 12, mite: 15, brute: 1 }, { husk: 14, mite: 10, acolyte: 3, bulwark: 1 })] },
    { name: 'powder', camps: [camp({ husk: 14, bloat: 2 }), camp({ husk: 12, bloat: 2, acolyte: 2 }), camp({ husk: 14, bloat: 2, acolyte: 3 }, { husk: 14, bloat: 2, brute: 1, acolyte: 1 })] },
  ],
  harder: [
    { name: 'a bit of all', camps: [amongPillars({ husk: 10, ram: 4, brute: 1 }), camp({ husk: 12, choir: 1, bulwark: 3 }), camp({ husk: 10, brute: 3, acolyte: 3 }), camp({ elite: 'ram', husk: 12, acolyte: 4, ram: 2 }, { elite: 'bulwark', husk: 14, bloat: 3, brute: 2, ram: 2 })] },
    { name: 'the stampede', camps: [amongPillars({ husk: 12, ram: 4 }), amongPillars({ husk: 12, ram: 2, acolyte: 2 }), camp({ husk: 12, ram: 2, brute: 2 }), camp({ elite: 'ram', husk: 12, acolyte: 3, ram: 2 }, { elite: 'brute', husk: 14, ram: 2 })] },
    { name: 'the choir', camps: [camp({ husk: 14, choir: 1, brute: 2, acolyte: 2 }), camp({ husk: 14, choir: 1, ram: 2, acolyte: 1, bloat: 3 }), camp({ husk: 12, choir: 1, brute: 2, ram: 1 }), camp({ elite: 'bulwark', husk: 14, choir: 1, ram: 2, acolyte: 3 }, { elite: 'brute', husk: 14, choir: 1, ram: 2, bloat: 3 })] },
  ],
  // The boss sleeps beside them, so nobody in here goes off with a bang.
  doorkeeper: [
    { name: 'a bit of all', camps: [camp({ husk: 12, mite: 10 }, { husk: 12, acolyte: 3, bulwark: 2 }, { husk: 10, mite: 20, ram: 2 }, { husk: 12, brute: 2, acolyte: 2 })] },
    { name: 'the guard', camps: [camp({ husk: 12, bulwark: 1 }, { husk: 10, bulwark: 2, choir: 1 }, { husk: 12, bulwark: 2, acolyte: 2 }, { husk: 10, bulwark: 2, brute: 1 })] },
    { name: 'the brutes', camps: [camp({ husk: 12, brute: 1 }, { husk: 12, mite: 10 }, { husk: 14, acolyte: 1 }, { husk: 12, brute: 1, acolyte: 1 })] },
  ],
}
/**
 * The second region, for a hero in tempered Leather who is putting Hound together. Its ground is open, so more can come at once and from all
 * sides, and there is mire to draw them into. Nobody here is first met in a crowd of thirty.
 */
const OPEN: Lines = {
  'way in': [
    { name: 'husks', camps: [camp({ husk: 8 }), camp({ husk: 9, hound: 2 }), camp({ husk: 12, acolyte: 3 }, { husk: 10, brute: 1, hound: 2 })] },
    { name: 'vermin', camps: [camp({ husk: 6, mite: 5 }), camp({ husk: 8, mite: 15 }), camp({ husk: 10, mite: 15, acolyte: 2 }, { husk: 8, mite: 10, hound: 4 })] },
    { name: 'the pack', camps: [camp({ husk: 7, acolyte: 1 }), camp({ husk: 8, hound: 3 }), camp({ husk: 10, hound: 3 }, { husk: 8, hound: 4, ram: 1 })] },
  ],
  'first crowd': [
    { name: 'a bit of all', camps: [camp({ husk: 18, mite: 10, ram: 1 }), camp({ husk: 14, acolyte: 3, hound: 3 }), camp({ husk: 12, mite: 30, acolyte: 1 }), camp({ husk: 16, bloat: 4, ram: 1 }), camp({ husk: 14, brute: 2, ram: 2 }, { husk: 18, brute: 2, hound: 4, acolyte: 2 })] },
    { name: 'the herd', camps: [camp({ husk: 16, ram: 3 }), camp({ husk: 14, hound: 4, mite: 10 }), camp({ husk: 14, ram: 2, acolyte: 3 }), camp({ husk: 14, mite: 20, ram: 2 }), camp({ husk: 14, ram: 4, mite: 10 }, { husk: 16, ram: 3, hound: 4, acolyte: 1 })] },
    { name: 'the swarm', camps: [camp({ husk: 14, mite: 20 }), camp({ husk: 12, mite: 25, ram: 1 }), camp({ husk: 10, mite: 20, hound: 4 }), camp({ husk: 12, mite: 25, bloat: 3 }), camp({ husk: 12, mite: 20, brute: 2 }, { husk: 16, mite: 20, brute: 1, hound: 4, bloat: 2 })] },
  ],
  'two ways': [
    { name: 'a bit of all', camps: [camp({ husk: 12, acolyte: 3, bulwark: 3 }), camp({ husk: 12, ram: 3, hound: 3 }), camp({ husk: 12, choir: 1, brute: 1, mite: 15, acolyte: 2 }), camp({ husk: 12, brute: 3, acolyte: 3 }, { husk: 14, brute: 2, bulwark: 2, hound: 5, acolyte: 2 })] },
    { name: 'the hunt', camps: [camp({ husk: 12, hound: 6 }), camp({ husk: 14, ram: 4, mite: 10 }), camp({ husk: 12, hound: 5, brute: 1 }), camp({ husk: 14, ram: 3, hound: 4 }, { husk: 14, hound: 7, brute: 2, acolyte: 3 })] },
    { name: 'the shield wall', camps: [camp({ husk: 14, bulwark: 3, choir: 1, acolyte: 2 }), camp({ husk: 14, bulwark: 3, hound: 4 }), camp({ husk: 14, brute: 2, choir: 1, acolyte: 2 }), camp({ husk: 14, bulwark: 4, acolyte: 3 }, { husk: 16, bulwark: 3, hound: 4, choir: 1, acolyte: 3 })] },
  ],
  safer: [
    { name: 'husks', camps: [camp({ husk: 16, ram: 1 }), camp({ husk: 12, mite: 20 }), camp({ husk: 14, acolyte: 3, brute: 1 }, { husk: 14, hound: 5 })] },
    { name: 'vermin', camps: [camp({ husk: 14, mite: 15 }), camp({ husk: 12, mite: 20, acolyte: 2 }), camp({ husk: 14, mite: 15, brute: 1 }, { husk: 12, mite: 15, hound: 4 })] },
    { name: 'the pack', camps: [camp({ husk: 14, hound: 3 }), camp({ husk: 14, ram: 1, acolyte: 2 }), camp({ husk: 12, hound: 5 }, { husk: 12, hound: 4, brute: 1 })] },
  ],
  harder: [
    { name: 'a bit of all', camps: [camp({ husk: 12, hound: 4, brute: 2 }), camp({ husk: 14, choir: 1, bulwark: 3, acolyte: 2 }), camp({ husk: 12, brute: 3, acolyte: 4 }), camp({ elite: 'ram', husk: 14, acolyte: 4, hound: 5 }, { elite: 'brute', husk: 14, bloat: 3, bulwark: 2, ram: 2 })] },
    { name: 'the hunt', camps: [camp({ husk: 14, ram: 3, hound: 4 }), camp({ husk: 14, hound: 6, acolyte: 2 }), camp({ husk: 14, ram: 3, brute: 2 }), camp({ elite: 'hound', husk: 14, hound: 5, acolyte: 3 }, { elite: 'ram', husk: 14, hound: 7, brute: 1 })] },
    { name: 'the choir', camps: [camp({ husk: 14, choir: 1, brute: 2, acolyte: 3 }), camp({ husk: 14, choir: 1, ram: 1, hound: 4, bloat: 2 }), camp({ husk: 14, choir: 1, brute: 2, ram: 2 }), camp({ elite: 'bulwark', husk: 14, choir: 1, hound: 5, acolyte: 3 }, { elite: 'brute', husk: 14, choir: 1, ram: 3, bloat: 2 })] },
  ],
  // The stag, and nobody before it. It calls whom it wants.
  doorkeeper: [
    { name: 'the stag', camps: [{ waves: KEEPER }] },
  ],
}
const LINES: Record<RegionId, Lines> = { crypt: LINEUPS, works: OPEN }
export const linesOf = (region: RegionId) => LINES[region]

/** Which line-up each part of a dive has. */
export type Deal = Record<Part, Lineup>
export const PARTS = Object.keys(LINEUPS) as Part[]
/** The one for each part that `pick` chooses. */
export const deal = (pick: (all: readonly Lineup[]) => Lineup, region: RegionId = 'crypt') => Object.fromEntries(PARTS.map((part) => [part, pick(linesOf(region)[part])])) as Deal

/** Who is bigger than a husk and comes in greater numbers further down. A choir keeps to one, and vermin are a crowd already. */
const BIG = ['brute', 'ram', 'bulwark', 'hound', 'acolyte', 'bloat'] as const satisfies readonly CommonKind[]
/** Of those, who can wear a crown. */
const CROWNED = ['ram', 'bulwark', 'brute', 'hound'] as const
/**
 * The same line-ups as they are further down: more of everyone big, and elites with the last wave of each part's last camp. They are of kinds that are in it
 * already, so that a line-up keeps what it asks of the player.
 */
export function further(dealt: Deal, { more, elites, trios }: Floor): Deal {
  if (!more && !elites) return dealt
  const fuller = (w: Wave): Wave => ({ ...w, ...Object.fromEntries(BIG.flatMap((k) => (w[k] ? [[k, Math.round(w[k] * (1 + more))]] : []))) })
  const crowned = (w: Wave, three?: Floor['trios'][Part]): Wave => {
    // Whichever of its kinds there are most of here.
    const trio = three && { bond: three.bond, kind: [...three.of].sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0))[0] }
    if (trio?.bond === 'burning') return { ...w, trio }
    const own = [w.elite ?? []].flat()
    const able = [...CROWNED].filter((k) => k !== 'hound' || w.hound).sort((a, b) => (w[b] ?? 0) - (w[a] ?? 0))
    return { ...w, elite: [...own, ...able.filter((k) => !own.includes(k)).slice(0, elites - (trio ? 1 : 0))], ...(trio && { trio }) }
  }
  return Object.fromEntries(PARTS.map((part) => {
    const { name, camps } = dealt[part]
    return [part, { name, camps: camps.map((c, i) => {
      if (c.waves === KEEPER) return c
      const waves = c.waves.map(fuller)
      return { ...c, waves: elites && i === camps.length - 1 ? [...waves.slice(0, -1), crowned(waves.at(-1)!, trios[part])] : waves }
    }) }]
  })) as Deal
}

/** Wall in one piece of at most so many cells stands by itself in a room. Anything larger is the rock around it. */
const BLOCK = 40
/** Within this many metres of a camp is where it is fought. */
const AROUND = 8
/** Every cell of wall that stands by itself in the open. */
function blocks({ cols, rows, solid }: Plan) {
  const seen = new Set<number>()
  return solid.flatMap((s, from) => {
    if (!s || seen.has(from)) return []
    const block = [from]
    seen.add(from)
    for (const c of block) for (const n of [1, -1, cols, -cols]) {
      const next = c + n
      if (next < 0 || next >= cols * rows || !solid[next] || seen.has(next)) continue
      seen.add(next)
      block.push(next)
    }
    return block.length <= BLOCK ? block : []
  })
}

/** How many cells of such stone there are around each camp. */
export function coverOf({ shape, groups }: Area) {
  const plan = shape as Plan
  const stone = blocks(plan).map((c) => middle(plan, c))
  return groups.map(({ at }) => stone.filter((p) => dist(p, at) < AROUND).length)
}

/** Puts everyone in their camps. Where the camps are does not depend on who is in them, so this comes after an area is drawn. */
export function people(area: Area, dealt: Deal): Area {
  const cover = coverOf(area)
  const waves = new Map<number, Wave[]>()
  for (const part of PARTS) {
    const { camps } = dealt[part]
    // A boss is nobody's line-up.
    const own = area.groups.flatMap((g, i) => (g.part === part && g.after === undefined ? [i] : []))
    // A shorter zone has no side ways.
    if (!own.length) continue
    waves.set(own.pop()!, camps.at(-1)!.waves)
    const rest = camps.slice(0, -1)
    // Those who want pillars choose first, and everyone else stays in order.
    for (const c of rest.filter((c) => c.among)) waves.set(own.splice(own.indexOf(own.reduce((a, b) => (cover[b] > cover[a] ? b : a))), 1)[0], c.waves)
    for (const c of rest.filter((c) => !c.among)) waves.set(own.shift()!, c.waves)
  }
  return { ...area, groups: area.groups.map((g, i) => ({ ...g, waves: waves.get(i) ?? g.waves })) }
}
