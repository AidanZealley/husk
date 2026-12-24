import { CELL, cellAt, middle, type Plan } from '../../sim/area.ts'
import type { Vec } from '../../sim/math.ts'

/** Facts about a drawing that scenery is laid by. All of it is worked out from the plan, and none of it changes. */

/** What may stand at the very edge of floor: too low to hide anyone's feet. */
export const LOW = 0.42
/** How far stone may lean out over the floor. No body's middle ever comes this close to a wall. */
export const SKIRT = 0.3
/** The camera looks down at 35 degrees. */
const RISE = Math.tan((35 * Math.PI) / 180)
const HIGHEST = 12

export type Survey = ReturnType<typeof survey>

/** `road` is the places the way on runs through, in order, and `finds` where a trail should lead. */
export function survey(plan: Plan, road: Vec[], finds: Vec[]) {
  const { cols, rows, solid } = plan
  const floor = (i: number, j: number) => i >= 0 && j >= 0 && i < cols && j < rows && !solid[j * cols + i]
  const isFloor = (x: number, z: number) => floor(Math.floor(x / CELL + cols / 2), Math.floor(z / CELL + rows / 2))

  /** How high something may reach at a point before it hides floor behind it. Follows the line of sight from cell to cell until it meets floor. */
  function room(x: number, z: number) {
    let u = x / CELL + cols / 2
    let v = z / CELL + rows / 2
    let far = 0
    if (isFloor(x, z)) {
      // Nobody can stand on the strip along the foot of a wall, so stone may hide that, less what it already leans out behind its wall.
      let out = 0
      while (out < SKIRT && isFloor(x + out, z) && isFloor(x, z + out)) out += 0.02
      far = (out < SKIRT ? SKIRT + 0.02 - out : SKIRT + 0.02) / CELL
      u -= far
      v -= far
    }
    while (far * CELL * Math.SQRT2 * RISE < HIGHEST) {
      if (floor(Math.floor(u - 1e-6), Math.floor(v - 1e-6))) return LOW + far * CELL * Math.SQRT2 * RISE
      const [fu, fv] = [u - Math.floor(u - 1e-6), v - Math.floor(v - 1e-6)]
      const by = Math.max(1e-4, Math.min(fu, fv))
      u -= by
      v -= by
      far += by
    }
    return HIGHEST
  }

  /** How many steps each cell is from the nearest wall, up to 3. */
  const space = solid.map((s, c) => {
    if (s) return 0
    const [i, j] = [c % cols, Math.floor(c / cols)]
    for (let r = 1; r < 3; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (!floor(i + a, j + b)) return r
    return 3
  })

  /** The cheapest way between cells. It likes open floor and dislikes turning, as a road would. */
  function way(from: number, done: (cell: number) => boolean): number[] {
    const steps = [1, cols, -1, -cols]
    const best = new Int32Array(solid.length * 4).fill(1e9)
    const back = new Int32Array(solid.length * 4).fill(-1)
    // Costs are small whole numbers, so states wait in one list for each cost.
    const waiting: number[][] = [[0, 1, 2, 3].map((d) => from * 4 + d)]
    for (const s of waiting[0]) best[s] = 0
    for (let cost = 0; cost < waiting.length; cost++)
      for (const s of waiting[cost] ?? []) {
        if (best[s] !== cost) continue
        const cell = s >> 2
        if (done(cell)) {
          const path = []
          for (let at = s; at >= 0; at = back[at]) if (path.at(-1) !== at >> 2) path.push(at >> 2)
          return path.reverse()
        }
        steps.forEach((step, d) => {
          const to = cell + step
          if (solid[to]) return
          const next = cost + [9, 5, 2, 1][space[to]] + (d === (s & 3) ? 0 : 5)
          if (next >= best[to * 4 + d]) return
          best[to * 4 + d] = next
          back[to * 4 + d] = s
          ;(waiting[next] ??= []).push(to * 4 + d)
        })
      }
    return []
  }

  const spine: number[] = []
  for (let n = 1; n < road.length; n++) spine.push(...way(cellAt(plan, road[n - 1]), (c) => c === cellAt(plan, road[n])))
  const onRoad = new Set(spine)
  const trails = finds.map((f) => (onRoad.size ? way(cellAt(plan, f), (c) => onRoad.has(c)).reverse() : []))

  /** Whether any of `cells` is within `r` cells. */
  const near = (cell: number, cells: ReadonlySet<number>, r: number) => {
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (cells.has(cell + a + b * cols)) return true
    return false
  }

  /** Blocks of wall standing free inside a room, as the cells of each. */
  const piers: number[][] = []
  const counted = new Set<number>()
  solid.forEach((s, c) => {
    if (!s || counted.has(c)) return
    const all = [c]
    counted.add(c)
    for (let q = 0; q < all.length; q++)
      for (const n of [all[q] - 1, all[q] + 1, all[q] - cols, all[q] + cols]) if (solid[n] && !counted.has(n)) { counted.add(n); all.push(n) }
    if (all.length <= 9) piers.push(all)
  })

  return { plan, floor, isFloor, room, spine, onRoad, worn: wear(plan, spine.map((c) => middle(plan, c)), isFloor), trails, trail: new Set(trails.flat()), near, piers, middle: (cell: number) => middle(plan, cell) }
}

/** Samples of wear for each metre. */
const FINE = 2
/** Nobody walks closer to a wall than this. */
const ELBOW = 0.9

export type Worn = { cols: number; rows: number; data: Uint8Array; at(x: number, z: number): number }

/**
 * How worn the floor is, from 0 to 1, where many feet have gone along `road`. People cut corners and never all take the same line, so
 * two lines are pulled taut round the corners, wander, widen and fade out, each in its own time.
 */
function wear(plan: Plan, road: Vec[], isFloor: (x: number, z: number) => boolean): Worn {
  const [cols, rows] = [plan.cols * CELL * FINE, plan.rows * CELL * FINE]
  const data = new Uint8Array(cols * rows)
  const clear = (x: number, z: number) => [-ELBOW, 0, ELBOW].every((a) => [-ELBOW, 0, ELBOW].every((b) => isFloor(x + a, z + b)))
  /** Slow waves that never line up, from -1 to 1. */
  const drift = (t: number) => (Math.sin(t) + Math.sin(t * 0.43 + 2) + Math.sin(t * 1.71 + 5) * 0.6) / 2.6

  const line = road.map(({ x, z }) => ({ x, z }))
  for (let n = 0; n < 90; n++) for (let i = 1; i < line.length - 1; i++) {
    const [a, p, b] = [line[i - 1], line[i], line[i + 1]]
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2]
    // A road that begins too near a wall may still move away from it.
    if (clear(x, z) || !clear(p.x, p.z)) line[i] = { x, z }
  }
  for (const own of [0, 40]) {
    let far = own
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const long = Math.hypot(b.x - a.x, b.z - a.z)
      if (!long) continue
      for (let t = 0; t < long; t += 0.4, far += 0.4) {
        const off = drift(far * 0.21) * 1.5
        let [x, z] = [a.x + ((b.x - a.x) * t) / long, a.z + ((b.z - a.z) * t) / long]
        const [ox, oz] = [x - ((b.z - a.z) / long) * off, z + ((b.x - a.x) / long) * off]
        if (clear(ox, oz)) [x, z] = [ox, oz]
        const wide = 1.35 + drift(far * 0.33 + 9) * 0.6
        const deep = Math.min(1, Math.max(0, 0.68 + drift(far * 0.27 + 4) * 0.85))
        const [ci, cj] = [Math.floor(x * FINE + cols / 2), Math.floor(z * FINE + rows / 2)]
        const r = Math.ceil(wide * FINE)
        for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
          const d = Math.hypot((i + 0.5 - cols / 2) / FINE - x, (j + 0.5 - rows / 2) / FINE - z) / wide
          if (d < 1) data[j * cols + i] = Math.max(data[j * cols + i], 255 * deep * (1 - d * d))
        }
      }
    }
  }
  return { cols, rows, data, at: (x, z) => data[Math.floor(z * FINE + rows / 2) * cols + Math.floor(x * FINE + cols / 2)] / 255 }
}
