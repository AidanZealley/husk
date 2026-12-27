import { type Area, CELL, cellAt, middle, type Plan } from '../../sim/area.ts'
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

/** A part of the drawing with room to move in, and the passages nearest to it. */
export type Chamber = {
  cells: number[]
  /** The most open spot in it. */
  heart: number
  /** Whether the hero begins here, whether the way out is here, and whether the shortest way out runs through. */
  start: boolean
  exit: boolean
  onWay: boolean
  /** Steps from the start. */
  far: number
  /** Others that touch it. */
  links: Set<Chamber>
}

/** `place` is how much floor makes one place, where ground is so open that walls alone don't divide it. */
export function survey(area: Area, place = Infinity) {
  const plan = area.shape as Plan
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
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const out = Math.min(floor(i + 1, j) ? Infinity : (i + 1 - u) * CELL, floor(i, j + 1) ? Infinity : (j + 1 - v) * CELL)
      far = (out < SKIRT ? SKIRT + 0.02 - out : SKIRT + 0.02) / CELL
      u -= far
      v -= far
    }
    while (far * CELL * Math.SQRT2 * RISE < HIGHEST) {
      const [i, j] = [Math.floor(u - 1e-6), Math.floor(v - 1e-6)]
      if (floor(i, j)) return LOW + far * CELL * Math.SQRT2 * RISE
      const by = Math.max(1e-4, Math.min(u - i, v - j))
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

  // ---------------------------------------------------------------- the ways out
  const steps = [1, cols, -1, -cols]
  const outs = area.exits.map((e) => cellAt(plan, e.at))
  // An endless arena leads towards the fight.
  if (!outs.length && plan.level) outs.push(...area.groups.map(g => cellAt(plan, g.at)))
  const best = new Int32Array(solid.length * 4).fill(1e9)
  const back = new Int32Array(solid.length * 4).fill(-1)
  {
    // One search from the way out settles the cheapest way there from everywhere. It likes open floor and dislikes turning, as a road
    // would. Costs are small whole numbers, so states wait in one list for each cost.
    const waiting: number[][] = [outs.flatMap((c) => [0, 1, 2, 3].map((d) => c * 4 + d))]
    for (const s of waiting[0]) best[s] = 0
    for (let cost = 0; cost < waiting.length; cost++)
      for (const s of waiting[cost] ?? []) {
        if (best[s] !== cost) continue
        steps.forEach((step, d) => {
          const to = (s >> 2) + step
          if (solid[to]) return
          const next = cost + [9, 5, 2, 1][space[to]] + (d === (s & 3) ? 0 : 5)
          if (next >= best[to * 4 + d]) return
          best[to * 4 + d] = next
          back[to * 4 + d] = s
          ;(waiting[next] ??= []).push(to * 4 + d)
        })
      }
  }
  const cost = (cell: number) => Math.min(...[0, 1, 2, 3].map((d) => best[cell * 4 + d]))
  /** The next cell on the way out. Every way ends in one already here, so together they are a tree with the way out as its root. */
  const next = new Map<number, number>()
  /** Lays the way from a cell as far as the first cell that has one, which it includes. */
  function join(from: number) {
    let s = from * 4 + [0, 1, 2, 3].reduce((a, b) => (best[from * 4 + b] < best[from * 4 + a] ? b : a))
    const path = [from]
    while (!next.has(path.at(-1)!) && back[s] >= 0) {
      s = back[s]
      if (s >> 2 === path.at(-1)) continue
      next.set(path.at(-1)!, s >> 2)
      path.push(s >> 2)
    }
    return path
  }
  /** Every cell from here to the way out. */
  const ahead = (cell: number) => {
    const path = [cell]
    for (let to = next.get(cell); to !== undefined; to = next.get(to)) path.push(to)
    return path
  }
  /** The way on: from the start to the way out. */
  const trunk = join(cellAt(plan, area.start))

  // ---------------------------------------------------------------- chambers
  /** Wall that divides, which blocks standing free in a room do not. */
  const free = new Set(piers.flat())
  const open = (i: number, j: number) => floor(i, j) || free.has(j * cols + i)
  const owner: (Chamber | undefined)[] = new Array(solid.length)
  const chambers: Chamber[] = []
  {
    const wide = new Uint8Array(solid.length)
    const all = Array.from({ length: ROOMY * ROOMY }, (_, n) => [n % ROOMY, Math.floor(n / ROOMY)])
    for (let j = 0; j + ROOMY <= rows; j++) for (let i = 0; i + ROOMY <= cols; i++)
      if (all.every(([a, b]) => open(i + a, j + b))) for (const [a, b] of all) wide[(j + b) * cols + i + a] = 1
    const walked = new Int32Array(solid.length).fill(-1)
    const from = [cellAt(plan, area.start)]
    walked[from[0]] = 0
    for (let q = 0; q < from.length; q++) for (const s of steps) if (!solid[from[q] + s] && walked[from[q] + s] < 0) { walked[from[q] + s] = walked[from[q]] + 1; from.push(from[q] + s) }
    const make = (cells: number[]): Chamber => ({ cells, heart: -1, start: false, exit: false, onWay: false, far: Math.min(...cells.filter((c) => walked[c] >= 0).map((c) => walked[c])), links: new Set() })
    wide.forEach((w, c) => {
      if (!w || owner[c]) return
      const cells = [c]
      const own = make(cells)
      owner[c] = own
      for (let q = 0; q < cells.length; q++) for (const s of steps) { const n = cells[q] + s; if (wide[n] && !owner[n]) { owner[n] = own; cells.push(n) } }
      own.far = Math.min(...cells.filter((c) => walked[c] >= 0).map((c) => walked[c]))
      chambers.push(own)
    })
    // Open country can be one ground from end to end. It is shared out between the spots furthest from each other, each cell to the nearest on foot.
    for (const whole of [...chambers]) {
      const parts = Math.round(whole.cells.length / place)
      if (parts < 2) continue
      const inside = new Set(whole.cells)
      const reach = (seeds: number[]) => {
        const to = new Map(seeds.map((s) => [s, s]))
        const all = [...seeds]
        for (let q = 0; q < all.length; q++) for (const s of steps) { const n = all[q] + s; if (inside.has(n) && !to.has(n)) { to.set(n, to.get(all[q])!); all.push(n) } }
        return { to, last: all.at(-1)! }
      }
      const seeds = [reach([whole.cells[0]]).last]
      while (seeds.length < parts) seeds.push(reach(seeds).last)
      const { to } = reach(seeds)
      const own = seeds.map((s) => make(whole.cells.filter((c) => to.get(c) === s)))
      for (const o of own) for (const c of o.cells) owner[c] = o
      chambers.splice(chambers.indexOf(whole), 1, ...own)
    }
    if (!chambers.length) { chambers.push(make([...from])); for (const c of from) owner[c] = chambers[0] }
    const trod = trunk.filter((c) => owner[c])
    for (const own of chambers) own.onWay = trod.filter((c) => owner[c] === own).length > 2
    // Passages go to whichever is nearest.
    const edge = chambers.flatMap((o) => o.cells)
    for (let q = 0; q < edge.length; q++) for (const s of steps) {
      const n = edge[q] + s
      if (solid[n] && !free.has(n)) continue
      const own = owner[edge[q]]!
      if (!owner[n]) { owner[n] = own; own.cells.push(n); edge.push(n) }
      else if (owner[n] !== own) { own.links.add(owner[n]!); owner[n]!.links.add(own) }
    }
    const roomy = (c: number) => { let r = 1; while (r < 9 && [-r, 0, r].every((a) => [-r, 0, r].every((b) => floor((c % cols) + a, Math.floor(c / cols) + b)))) r++; return r }
    for (const own of chambers) {
      own.cells = own.cells.filter((c) => !solid[c])
      const mid = own.cells.reduce((m, c) => ({ x: m.x + (c % cols) / own.cells.length, y: m.y + Math.floor(c / cols) / own.cells.length }), { x: 0, y: 0 })
      const worth = (c: number) => roomy(c) * 4 - Math.hypot((c % cols) - mid.x, Math.floor(c / cols) - mid.y)
      own.heart = own.cells.reduce((a, b) => (worth(b) > worth(a) ? b : a))
      own.start = own.cells.includes(cellAt(plan, area.start))
      own.exit = outs.some((c) => own.cells.includes(c))
    }
  }

  // Side ways: from every camp, the way down and the middle of each chamber. The furthest are laid first, so that the nearer join them.
  const far = (cells: number[]) => cells.filter((c) => c >= 0 && !solid[c]).sort((a, b) => cost(b) - cost(a))
  const sides = far([...area.groups.map((g) => cellAt(plan, g.at)), ...(area.pit ? [cellAt(plan, area.pit)] : []), ...chambers.map((c) => c.heart)]).map(join)
  // What lies in the open from the start is worth a trail. What an enemy carries is not.
  const trails = far(area.finds.flatMap((f) => (f.after === undefined ? [cellAt(plan, f.at)] : []))).map(join)

  const middles = (cells: number[]) => cells.map((c) => middle(plan, c))
  return {
    plan, floor, isFloor, room, near, piers, trunk, onWay: new Set(trunk), sides, trodden: new Set([trunk, ...sides].flat()), trail: new Set(trails.flat()), next, ahead,
    chambers, owner, worn: wear(plan, [middles(trunk), ...sides.map(middles)], isFloor), middle: (cell: number) => middle(plan, cell),
  }
}

/** A chamber holds a square of open floor this many cells wide. */
const ROOMY = 6

/** Samples of wear for each metre. */
const FINE = 2
/** Nobody walks closer to a wall than this. */
const ELBOW = 0.9

export type Worn = { cols: number; rows: number; data: Uint8Array; at(x: number, z: number): number }

/**
 * How worn the floor is, from 0 to 1, where many feet have gone. The first of `ways` is the way on, and fewer went down the others. People cut corners and never all take the same line, so
 * two lines are pulled taut round the corners, wander, widen and fade out, each in its own time.
 */
function wear(plan: Plan, ways: Vec[][], isFloor: (x: number, z: number) => boolean): Worn {
  const [cols, rows] = [plan.cols * CELL * FINE, plan.rows * CELL * FINE]
  const data = new Uint8Array(cols * rows)
  const clear = (x: number, z: number) => {
    for (let a = -ELBOW; a <= ELBOW; a += ELBOW) for (let b = -ELBOW; b <= ELBOW; b += ELBOW) if (!isFloor(x + a, z + b)) return false
    return true
  }
  /** Slow waves that never line up, from -1 to 1. */
  const drift = (t: number) => (Math.sin(t) + Math.sin(t * 0.43 + 2) + Math.sin(t * 1.71 + 5) * 0.6) / 2.6

  ways.forEach((way, n) => {
    const often = n ? 0.75 : 1
    const line = way.map(({ x, z }) => ({ x, z }))
    for (let r = 0, moved = true; moved && r < 90; r++) {
      moved = false
      for (let i = 1; i < line.length - 1; i++) {
        const [a, p, b] = [line[i - 1], line[i], line[i + 1]]
        const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2]
        if (Math.abs(x - p.x) + Math.abs(z - p.z) < 0.01) continue
        // A road that begins too near a wall may still move away from it.
        if (clear(x, z) || !clear(p.x, p.z)) { p.x = x; p.z = z; moved = true }
      }
    }
    for (const own of [n * 17, n * 17 + 40]) {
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
            if (d < 1) data[j * cols + i] = Math.max(data[j * cols + i], 255 * often * deep * (1 - d * d))
          }
        }
      }
    }
  })
  return { cols, rows, data, at: (x, z) => data[Math.floor(z * FINE + rows / 2) * cols + Math.floor(x * FINE + cols / 2)] / 255 }
}
