import { type Area, draw, middle, type Plan } from './area.ts'
import { dist, type Vec } from './math.ts'

/**
 * Where the hero is between dives. It is an area like any other, with nobody in it to fight and one way out, so it is walked, drawn and
 * left by what already does that for the rest. This says who is here and where, and nothing about what they do.
 */

/** `s` is the smith and `t` the trader. Each stands behind a counter, out of reach. Both and the gate are on the screen from where the hero wakes.
 * The block is near enough to the way through for `src/render/kit/fires.ts` to light a fire on it. */
const PLAN = `
#####################
#####################
#####################
####...#######...####
####.s.##.G.##.t.####
#########...#########
####.............####
###...............###
###.......S.......###
###...............###
###......###......###
###......###......###
###...............###
####.............####
#####################
#####################`

export const CAMP: Area = { ...draw('camp', 'The camp', PLAN, { groups: {}, exits: { G: { to: null, sign: 'The next dive' } } }), world: 'crypt-zone', kind: 'hall' }
export const isCamp = (area: Area) => area === CAMP

export type Person = 'smith' | 'trader'
const marked = (mark: string) => middle(CAMP.shape as Plan, PLAN.replace(/\s/g, '').indexOf(mark))
export const PEOPLE: readonly { id: Person; at: Vec }[] = [{ id: 'smith', at: marked('s') }, { id: 'trader', at: marked('t') }]

/** How near the hero has to be to deal with someone, which reaches over their counter. */
const REACH = 4.4
/** Whoever the hero stands by, if anyone. */
export const beside = (area: Area, hero: Vec) => (isCamp(area) ? PEOPLE.find((p) => dist(p.at, hero) < REACH) : undefined)
