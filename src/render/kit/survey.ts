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
      // Nobody can stand on the strip along the foot of a wall, so stone may hide that.
      far = (SKIRT + 0.02) / CELL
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
  /** Two cells wide where there is room. */
  const paved = new Set(spine.flatMap((c) => [c, c - 1, c - cols, c - cols - 1].filter((n) => !solid[n])))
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

  return { plan, floor, isFloor, room, spine, paved, trails, trail: new Set(trails.flat()), near, piers, middle: (cell: number) => middle(plan, cell) }
}
