import { dist, type Vec } from './math.ts'
import type { Hoard } from './loot.ts'
import type { RegionId } from './regions.ts'
import { type Bond, type CommonKind, type FoeKind, type Hero, type Run, stands } from './run.ts'

/**
 * Somewhere to fight. It never changes while it is played, so everything that does change is in the run.
 * A room is a small one with one group, a zone is a large one with many, and the endless arena has one group that never runs out.
 */
export type Area = {
  id: string
  name: string
  /** Which of the renderer's worlds it is drawn in. */
  world: 'crypt' | 'reliquary' | 'wilds' | 'grey' | 'crypt-zone' | 'wilds-zone' | 'nexus' | 'terrace' | 'gallery'
  /** How high the ground is, for the picture. What it means for whoever moves is in the shape. */
  terrain?: { tread: number; rise: number; steps: number; height(p: Vec): number }
  shape: Hall | Plan
  /** What its scenery should make of its largest part, if not whatever suits it. Like `world`, only the renderer reads this and `deep`. */
  kind?: Kind
  /** Underground, where it is darker and fires are fewer. */
  deep?: true
  /** How many floors of a delve are over it, if any: the deeper, the finer its enemies are made. */
  floor?: number
  start: Vec
  groups: Group[]
  exits: Exit[]
  /** What there is to find. */
  finds: Lair[]
  /** Where a way down into a dungeon lies, if there is one. */
  pit?: Vec
  /** Where a great beast lies in the scenery, as part of the ground: the middle of the edge its head comes out of, and the way it faces. */
  beast?: Beast
  /** Health lying about. */
  orbs: Vec[]
  /** Where the teacher waits, once the way down is open. */
  rest?: Vec
  /** Where skills are taught and tried: whoever teaches, whom nobody walks through, and dummies to strike. Dust comes by itself there. */
  yard?: { teacher: Vec; dummies: Vec[] }
}

export type Beast = Vec & { out: 'x' | 'z' }
/** From the cell its drawing marks. Its head comes out between that one and the one before it. */
export const beastAt = ({ x, z }: Vec, out: Beast['out']): Beast => (out === 'x' ? { x: x + CELL / 2, z: z - CELL / 2, out } : { x: x - CELL / 2, z: z + CELL / 2, out })
/** Where a boss lies that has a place of its own in the scenery, and the way it faces: just inside the hall, with the hill over its back. */
export const denOf = ({ beast }: Area) => beast && { x: beast.x + (beast.out === 'x' ? CELL / 2 : 0), z: beast.z + (beast.out === 'z' ? CELL / 2 : 0), facing: beast.out === 'x' ? Math.PI / 2 : 0 }
/** Whether a point is in the ground a beast takes: ten cells along that edge and three deep, and its head's side of it. No wall there is a wall like others. */
export const isBeasts = ({ x, z, out }: Beast, p: Vec) => {
  const [n, u] = out === 'x' ? [p.x - x, p.z - z] : [p.z - z, p.x - x]
  return Math.abs(n) < 3 * CELL && Math.abs(u) < (n < 0 ? 5 : 3) * CELL
}
/** Where a fire burns at each end of it. */
export const beastFires = ({ x, z, out }: Beast): Vec[] => [-1, 1].map((s) => (out === 'x' ? { x: x - 0.42, z: z + s * 4.4 * CELL } : { x: x + s * 4.4 * CELL, z: z - 0.42 }))

/** What a part of a place once was. `src/render/kit/kinds.ts` says what each looks like. */
export type Kind = 'hall' | 'god' | 'chapel' | 'ossuary' | 'engine' | 'flooded' | 'threshold'

export type Lair = {
  hoard: Hoard
  /** Where it lies from the start, unless a group has it. A prize rises here. */
  at: Vec
  /** The group that drops it, where the last of them falls. */
  after?: number
  /** The least and most temper it can have, if it is not as made. */
  temper?: readonly [number, number]
  /** What a dungeon was fought for. */
  prize?: true
}

/** A round floor with round pillars, open to the front. */
export type Hall = {
  kind: 'hall'
  radius: number
  /** How far toward the screen's bottom edge the floor extends. */
  front: number
  blockers: { x: number; z: number; r: number }[]
  /** Round pools, which are mire as a plan has it. */
  pools?: { x: number; z: number; r: number }[]
}

/** Floor and wall in square cells, centred on the origin. The top left corner of the drawing is the top of the screen. */
export type Clutter = 'clay' | 'wood' | 'bone'
export type Plan = {
  kind: 'plan'
  cols: number
  rows: number
  solid: boolean[]
  /** The cells of floor that are mire, if there is any. Whoever is in it is slow, and a charge ends there. */
  mire?: boolean[]
  /** For ground on two levels: 0 for the floor, 1 for what is raised and 0.5 for stairs. The rules are in `levels.ts`. */
  level?: number[]
  clutter?: { id: number; at: Vec; material: Clutter }[]
}

/** The width of a cell. */
export const CELL = 1.5

/** The groups a place ends with, in order: whoever waits for others to fall behind the crowd they wait for, or where there is no boss, whoever keeps the way home shut. The last is the end of it. */
export const lastOf = ({ groups, exits }: Area) => {
  const waits = groups.flatMap((g, i) => (g.after === undefined ? [] : [g.after, i]))
  return waits.length ? waits : exits.find((e) => !e.to && e.needs.length < groups.length)?.needs ?? []
}

/** Who lives in an endless place, and the first wave each appears in. */
export type Roster = Partial<Record<CommonKind, number>>
export type Wave = Partial<Record<FoeKind, number>> & { /** One of these with a crown, or several. */ elite?: CommonKind | readonly CommonKind[]; /** Three of these with crowns, linked. */ trio?: { kind: CommonKind; bond: Bond } }
export type Group = {
  at: Vec
  /** How far from there its enemies may stand. */
  room: number
  /** Each wave comes once the one before is dead. An endless group makes up its own. */
  waves: Wave[] | { endless: Roster }
  /** Which part of a dive it belongs to, for tools and checks. No fight asks. */
  part?: Part
  /** Sleeps through everything until this group is beaten, unless it is struck itself. */
  after?: number
}
export type Part = 'way in' | 'first crowd' | 'two ways' | 'harder' | 'safer' | 'doorkeeper'

export type Exit = {
  at: Vec
  /** The area behind it, or null for the way home. */
  to: string | null
  /** Whether it leads down to the next floor of the delve, which is a place of its own. */
  deeper?: true
  /** The region behind it, for a gate of the camp. */
  region?: RegionId
  /** What a door says about what is behind it. */
  sign: string
  /** The groups that must be dead before it opens. */
  needs: number[]
}

export const isOpen = (run: Run, exit: Exit) => exit.needs.every((i) => run.groups[i].kind === 'clear')
/** How near an open way out someone has to stand to go through it. */
const DOORSTEP = 2.4
/** The way out that whoever stands there can take. Nobody leaves while someone is down, because beyond the door there would be no fight left to save them in. */
export const doorAt = (run: Run, hero: Hero) => run.heroes.every(stands) ? run.area.exits.find((e) => dist(e.at, hero) < DOORSTEP && isOpen(run, e)) : undefined
/** Where the teacher stands, if they are here now. In a camp they always are, and at the end of a floor they come once the way down is open. */
export const teacherIn = (run: Run) => run.area.yard?.teacher ?? (run.area.rest && run.area.exits.some((e) => isOpen(run, e)) ? run.area.rest : null)
export const isEndless = (area: Area) => !area.exits.length

/** An arena: endless waves in a round hall. */
export const arena = (id: string, world: Area['world'], name: string, shape: Omit<Hall, 'kind'>, endless: Roster): Area => ({
  id, name, world, shape: { kind: 'hall', ...shape }, start: { x: 3.1, z: 3.1 },
  groups: [{ at: { x: 0, z: 0 }, room: shape.radius, waves: { endless } }], exits: [], finds: [], orbs: [],
})

export type Marks = {
  /** What stands at each letter or digit in the drawing. */
  groups: Record<string, { waves: Wave[]; room?: number; part?: Part; after?: string }>
  exits: Record<string, Omit<Exit, 'at' | 'needs'> & { needs?: string[] }>
  finds?: Record<string, { holds: Hoard[]; after?: string }>
  /** Where the teacher waits at the end of a floor. */
  rest?: string
}

/**
 * Reads an area from a drawing: `#` is wall, `~` mire, `S` the start, `+` health, `V` a way down into a dungeon, `>` or `v` ground that a great beast's head comes out of to the right or down, and any other mark is looked up in `marks`.
 * An exit needs every group dead unless it says otherwise.
 */
export function draw(id: string, name: string, drawing: string, marks: Marks): Area {
  const lines = drawing.trim().split('\n').map((l) => l.trim())
  const [cols, rows] = [lines[0].length, lines.length]
  const every = (mark: string) => lines.flatMap((l) => [...l].map((c) => c === mark))
  const plan: Plan = { kind: 'plan', cols, rows, solid: lines.flatMap((l) => [...l].map((c) => '#>v'.includes(c))), ...(drawing.includes('~') && { mire: every('~') }) }
  if (plan.solid.length !== cols * rows) throw new Error(`${id}: every line must be ${cols} long`)
  const marked = lines.flatMap((l, j) => [...l].flatMap((c, i) => ('#.~=/'.includes(c) ? [] : [{ c, at: middle(plan, j * cols + i) }])))
  const all = (mark: string) => marked.flatMap(({ c, at }) => (c === mark ? [{ ...at }] : []))
  const at = (mark: string) => {
    const found = all(mark)
    if (found.length !== 1) throw new Error(`${id}: ${found.length} places marked ${mark}`)
    return found[0]
  }
  const names = Object.keys(marks.groups)
  const [pit] = all('V')
  const [right, down] = [all('>')[0], all('v')[0]]
  const beast = right ? beastAt(right, 'x') : down && beastAt(down, 'z')
  return {
    id, name, world: 'grey', shape: plan, start: at('S'), orbs: all('+'), ...(pit && { pit }), ...(beast && { beast }), ...(marks.rest && { rest: at(marks.rest) }),
    groups: names.map((m) => { const { after, ...g } = marks.groups[m]; return { room: 5, ...g, at: at(m), ...(after && { after: names.indexOf(after) }) } }),
    exits: Object.entries(marks.exits).map(([m, { needs = names, ...e }]) => ({ ...e, at: at(m), needs: needs.map((n) => names.indexOf(n)) })),
    finds: Object.entries(marks.finds ?? {}).flatMap(([m, { holds, after }]) => holds.map((hoard) => ({ hoard, at: at(m), after: after ? names.indexOf(after) : undefined }))),
  }
}

/** The cell a point is in, as an index into `solid`, or -1 outside the drawing. */
export function cellAt({ cols, rows }: Plan, p: Vec) {
  const i = Math.floor(p.x / CELL + cols / 2)
  const j = Math.floor(p.z / CELL + rows / 2)
  return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : j * cols + i
}
export const middle = ({ cols, rows }: Plan, cell: number): Vec => ({ x: ((cell % cols) + 0.5 - cols / 2) * CELL, z: (Math.floor(cell / cols) + 0.5 - rows / 2) * CELL })
