import { type Area, CELL, cellAt, middle, type Plan } from './area.ts'
import { dist, type Vec } from './math.ts'
import { STEP } from './run.ts'

/** What walls and pillars do to anything that moves. Nothing else asks what shape an area is. */

export const HERO_SIZE = 0.4

export function toward(a: Vec, b: Vec): Vec | null {
  const d = dist(a, b)
  return d < 1e-4 ? null : { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
}
export const unit = (v: Vec) => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l } }
export const clampUnit = (v: Vec) => (Math.hypot(v.x, v.z) > 1 ? unit(v) : v)

export function glide(o: { vx: number; vz: number }, want: Vec, speed: number, grip = 1) {
  const k = Math.min(1, STEP * 13 * grip)
  o.vx += (want.x * speed - o.vx) * k
  o.vz += (want.z * speed - o.vz) * k
}

/**
 * The direction to walk to reach a target: around a pillar in a hall, and around any number of walls in a plan.
 * Zero when the way there is longer than `reach` cells, so a fight left far behind is given up.
 */
export function steer(from: Vec, to: Vec, { shape }: Area, size: number, reach = REACH): Vec {
  const dir = toward(from, to)
  if (!dir) return { x: 0, z: 0 }
  if (shape.kind === 'plan') {
    const map = mapTo(shape, cellAt(shape, to), reach)
    const cell = cellAt(shape, from)
    if (inSight(shape, map, cell)) return dir
    const next = nextCell(shape, map, cell)
    return (next >= 0 && toward(from, middle(shape, next))) || { x: 0, z: 0 }
  }
  const far = dist(from, to)
  let best = Infinity
  let out = dir
  for (const b of shape.blockers) {
    const [x, z] = [b.x - from.x, b.z - from.z]
    const along = x * dir.x + z * dir.z
    const off = x * dir.z - z * dir.x
    const clear = b.r + size + 0.15
    if (along <= 0 || along > far || Math.abs(off) >= clear || along - clear > 2.5 || along >= best) continue
    best = along
    // Follow the tangent on whichever side is already closer.
    const d = Math.max(clear, Math.hypot(x, z))
    const a = Math.asin(Math.min(1, clear / d)) * (off > 0 ? -1 : 1)
    const base = Math.atan2(x, z) + a
    out = { x: Math.sin(base), z: Math.cos(base) }
  }
  return out
}

/** Whether a hero could stand somewhere. */
export const open = ({ shape }: Area, p: Vec) =>
  shape.kind === 'plan' ? !isSolid(shape, cellAt(shape, p)) : Math.hypot(p.x, p.z) < shape.radius - HERO_SIZE && shape.blockers.every((b) => dist(b, p) > b.r + HERO_SIZE)

/** Whether one of two points is on raised ground and the other on the floor below, so that no hand reaches across. Stairs are near enough to both. */
export const parted = ({ shape }: Area, a: Vec, b: Vec) => shape.kind === 'plan' && !!shape.level && parts(shape, cellAt(shape, a), cellAt(shape, b))

/** Whether nothing stands between two points. The pillars of a hall are too narrow to hide behind, and a drop hides nobody. */
export const sees = ({ shape }: Area, from: Vec, to: Vec) => shape.kind === 'hall' || (shape.level ? isClear(shape, from, to) : inSight(shape, mapTo(shape, cellAt(shape, to)), cellAt(shape, from)))

/** How many cells a walk between two points takes, or Infinity if there is no way. Only for plans, because it exists for bots. */
export function walk({ shape }: Area, from: Vec, to: Vec) {
  if (shape.kind === 'hall') return dist(from, to)
  const n = mapTo(shape, cellAt(shape, to), Infinity).steps[cellAt(shape, from)]
  return n >= 0 ? n : Infinity
}

/** Whether a shot is stopped here. */
export const stops = ({ shape }: Area, p: Vec) =>
  shape.kind === 'plan' ? isSolid(shape, cellAt(shape, p)) : shape.blockers.some((b) => dist(b, p) < b.r * 0.85)

/** Whether something charging this way has run into anything. */
export const crashes = ({ shape }: Area, p: Vec, size: number, facing: number) =>
  shape.kind === 'plan'
    ? blocks(shape, cellAt(shape, p), cellAt(shape, { x: p.x + Math.sin(facing) * (size + 0.1), z: p.z + Math.cos(facing) * (size + 0.1) }))
    : shape.blockers.some((b) => dist(p, b) < b.r + size + 0.02)

/** Whether someone stands in mire. */
export const inMire = ({ shape }: Area, p: Vec) => (shape.kind === 'plan' ? !!shape.mire?.[cellAt(shape, p)] : !!shape.pools?.some((o) => dist(o, p) < o.r))

/** Pushes something out of pillars and walls and back inside the area. */
export function contain(o: Vec, size: number, { shape }: Area) {
  if (shape.kind === 'plan') return containInPlan(o, size, shape)
  for (const b of shape.blockers) {
    const d = dist(o, b) || 1e-3
    if (d >= b.r + size) continue
    o.x = b.x + ((o.x - b.x) / d) * (b.r + size)
    o.z = b.z + ((o.z - b.z) / d) * (b.r + size)
  }
  const d = Math.hypot(o.x, o.z)
  const max = shape.radius - size
  if (d > max) { o.x *= max / d; o.z *= max / d }
  const over = (o.x + o.z) * Math.SQRT1_2 - shape.front
  if (over > 0) { o.x -= over * Math.SQRT1_2; o.z -= over * Math.SQRT1_2 }
}

// ------------------------------------------------------------------ plans

const isSolid = (plan: Plan, cell: number) => cell < 0 || plan.solid[cell]
/** Whether there is a drop between two cells, one way or the other. */
const parts = ({ level }: Plan, a: number, b: number) => !!level && Math.abs(level[a] - level[b]) === 1
/** Whether nobody can walk from one cell into the next. */
const blocks = (plan: Plan, from: number, to: number) => isSolid(plan, to) || parts(plan, from, to)
const isClear = (plan: Plan, a: Vec, b: Vec) => {
  const n = Math.ceil(dist(a, b) / 0.5)
  for (let i = 1; i < n; i++) if (isSolid(plan, cellAt(plan, { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }))) return false
  return true
}

function containInPlan(o: Vec, size: number, plan: Plan) {
  const { cols, rows } = plan
  if (isSolid(plan, cellAt(plan, o))) {
    // Only something thrown over a wall gets here. It lands on the nearest floor.
    const cells = plan.solid.flatMap((s, i) => (s ? [] : [middle(plan, i)]))
    const near = cells.reduce((a, b) => (dist(b, o) < dist(a, o) ? b : a))
    o.x = near.x
    o.z = near.z
  }
  const i = Math.floor(o.x / CELL + cols / 2)
  const j = Math.floor(o.z / CELL + rows / 2)
  const left = (i - cols / 2) * CELL
  const top = (j - rows / 2) * CELL
  const right = left + CELL
  const bottom = top + CELL
  const cell = j * cols + i
  const solid = (to: number) => blocks(plan, cell, to)
  // Flat walls first, so that sliding along one never catches on the corners between its cells.
  if (solid(cell - 1)) o.x = Math.max(o.x, left + size)
  if (solid(cell + 1)) o.x = Math.min(o.x, right - size)
  if (solid(cell - cols)) o.z = Math.max(o.z, top + size)
  if (solid(cell + cols)) o.z = Math.min(o.z, bottom - size)
  if (solid(cell - cols - 1)) offCorner(o, size, left, top)
  if (solid(cell - cols + 1)) offCorner(o, size, right, top)
  if (solid(cell + cols - 1)) offCorner(o, size, left, bottom)
  if (solid(cell + cols + 1)) offCorner(o, size, right, bottom)
}

function offCorner(o: Vec, size: number, x: number, z: number) {
  const d = Math.hypot(o.x - x, o.z - z) || 1e-3
  if (d >= size) return
  o.x = x + ((o.x - x) / d) * size
  o.z = z + ((o.z - z) / d) * size
}

/** How many cells away a chase is given up. */
const REACH = 26

/**
 * The way to one cell from everywhere near it: how many steps each cell is from it, or -1 when too far, and which cells can see it.
 * One of these serves a whole crowd, and it only changes when the one being chased enters another cell.
 */
type WayMap = { steps: Int16Array; /** 0 until someone asks, then 1 for yes and 2 for no. */ sight: Uint8Array; goal: number }

/** The latest few. Each depends only on its plan, goal and reach, so an old one is never wrong. */
const kept = new WeakMap<Plan, Map<number, WayMap>>()
const KEEP = 24

function mapTo(plan: Plan, goal: number, reach = REACH): WayMap {
  let maps = kept.get(plan)
  if (!maps) kept.set(plan, (maps = new Map()))
  const key = reach === REACH ? goal : -2 - goal
  const known = maps.get(key)
  if (known) return known
  const { cols, solid } = plan
  const steps = new Int16Array(solid.length).fill(-1)
  if (goal >= 0) {
    steps[goal] = 0
    const queue = [goal]
    for (let q = 0; q < queue.length; q++) {
      const cell = queue[q]
      if (steps[cell] >= reach) break
      // The edge of every plan is wall, so a neighbour is never off the drawing.
      for (const next of [cell - 1, cell + 1, cell - cols, cell + cols])
        if (!blocks(plan, cell, next) && steps[next] < 0) { steps[next] = steps[cell] + 1; queue.push(next) }
    }
  }
  const map = { steps, sight: new Uint8Array(solid.length), goal }
  if (maps.size >= KEEP) maps.delete(maps.keys().next().value!)
  maps.set(key, map)
  return map
}

/** The neighbour nearest the goal. Never cuts a corner. */
function nextCell(plan: Plan, { steps }: WayMap, cell: number) {
  const { cols } = plan
  let best = -1
  let least = steps[cell] < 0 ? Infinity : steps[cell]
  for (const di of [0, -1, 1])
    for (const dj of [0, -1, 1]) {
      const next = cell + di + dj * cols
      if (steps[next] < 0 || steps[next] >= least || (di && blocks(plan, cell, cell + di)) || (dj && blocks(plan, cell, cell + dj * cols)) || parts(plan, cell, next)) continue
      best = next
      least = steps[next]
    }
  return best
}

/** Room a body needs on either side of its middle to walk straight there. */
const SHOULDER = 0.55

/** Whether someone in a cell could walk straight to the goal. */
function inSight(plan: Plan, { sight, goal }: WayMap, cell: number) {
  if (cell < 0 || goal < 0) return false
  if (!sight[cell]) {
    const [a, b] = [middle(plan, cell), middle(plan, goal)]
    const d = toward(a, b)
    sight[cell] = !d || [-SHOULDER, SHOULDER].every((side) => {
      const n = Math.ceil(dist(a, b) / 0.5)
      let from = cell
      for (let i = 0; i <= n; i++) {
        const at = cellAt(plan, { x: a.x + d.z * side + ((b.x - a.x) * i) / n, z: a.z - d.x * side + ((b.z - a.z) * i) / n })
        if (blocks(plan, from, at)) return false
        from = at
      }
      return true
    }) ? 1 : 2
  }
  return sight[cell] === 1
}

/** How far one can go from a point some way before there is a wall, up to `far`. The pillars of a hall are too narrow to count. */
export function inTheWay(area: Area, { x, z }: Vec, way: Vec, far: number) {
  if (area.shape.kind === 'hall') return far
  for (let d = 0; d < far; d += 0.2) if (stops(area, { x: x + way.x * d, z: z + way.z * d })) return Math.max(0, d - 0.3)
  return far
}
