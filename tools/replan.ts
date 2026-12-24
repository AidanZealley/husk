import { type Area, CELL, type Plan, middle } from '../src/sim/area.ts'
import { random, type Vec } from '../src/sim/math.ts'

/** Plans nobody drew, to check that scenery follows from any drawing by itself. */

/** The same area with every cell and every place moved. */
function moved(area: Area, id: string, cols: number, rows: number, from: (i: number, j: number) => [number, number], at: (p: Vec) => Vec): Area {
  const old = area.shape as Plan
  const solid = Array.from({ length: cols * rows }, (_, c) => { const [i, j] = from(c % cols, Math.floor(c / cols)); return old.solid[j * old.cols + i] })
  const put = <T extends { at: Vec }>(t: T) => ({ ...t, at: at(t.at) })
  return { ...area, id, shape: { kind: 'plan', cols, rows, solid }, start: at(area.start), groups: area.groups.map(put), exits: area.exits.map(put), finds: area.finds.map(put), orbs: area.orbs.map(at), ...(area.pit && { pit: at(area.pit) }) }
}
const sizeOf = (a: Area) => a.shape as Plan
/** Left for right. */
export const mirror = (a: Area) => { const { cols, rows } = sizeOf(a); return moved(a, `${a.id}-mirrored`, cols, rows, (i, j) => [cols - 1 - i, j], ({ x, z }) => ({ x: -x, z })) }
/** A quarter turn, so that every wall faces another way. */
export const turn = (a: Area) => { const { cols, rows } = sizeOf(a); return moved(a, `${a.id}-turned`, rows, cols, (i, j) => [j, rows - 1 - i], ({ x, z }) => ({ x: -z, z: x })) }

/** Rooms on a loose grid, joined by passages, with blocks standing in some of them. */
export function invent(seed: number): Area {
  const s = { rng: seed * 7919 }
  const roll = (from: number, to: number) => from + Math.floor(random(s) * (to - from + 1))
  const [across, down, side] = [3, 3, 18]
  const [cols, rows] = [across * side + 4, down * side + 4]
  const solid: boolean[] = new Array(cols * rows).fill(true)
  const dig = (l: number, t: number, r: number, b: number) => { for (let j = t; j <= b; j++) for (let i = l; i <= r; i++) solid[j * cols + i] = false }
  const rooms = Array.from({ length: across * down }, (_, n) => {
    const [w, h] = [roll(9, 14), roll(9, 14)]
    const l = 2 + (n % across) * side + roll(1, side - w - 2)
    const t = 2 + Math.floor(n / across) * side + roll(1, side - h - 2)
    dig(l, t, l + w - 1, t + h - 1)
    if (random(s) < 0.7) for (const [a, b] of [[2, 2], [w - 4, h - 4]]) for (const c of [0, 1]) for (const d of [0, 1]) solid[(t + b + c) * cols + l + a + d] = true
    return { i: l + Math.floor(w / 2), j: t + Math.floor(h / 2) }
  })
  // Each joins one already joined, so that everything can be reached, and one more pair makes a loop.
  const join = (a: number, b: number) => {
    const [p, q] = [rooms[a], rooms[b]]
    dig(Math.min(p.i, q.i) - 1, p.j - 1, Math.max(p.i, q.i) + 1, p.j + 1)
    dig(q.i - 1, Math.min(p.j, q.j) - 1, q.i + 1, Math.max(p.j, q.j) + 1)
  }
  for (let n = 1; n < rooms.length; n++) join(n, n % across && (n < across || random(s) < 0.5) ? n - 1 : n >= across ? n - across : n - 1)
  join(roll(0, 1), 2 + roll(0, 1) + across)
  const plan: Plan = { kind: 'plan', cols, rows, solid }
  const at = (n: number): Vec => middle(plan, rooms[n].j * cols + rooms[n].i)
  const [first, last] = random(s) < 0.5 ? [8, 0] : [6, 2]
  return {
    id: `invented-${seed}`, name: 'Invented', world: 'crypt-zone', shape: plan, start: at(first),
    groups: rooms.flatMap((_, n) => (n === first ? [] : [{ at: at(n), room: 5, waves: [{ husk: 8 }] }])),
    exits: [{ at: { ...at(last), z: at(last).z - CELL }, to: null, sign: 'The way out', needs: [] }], finds: [], orbs: [],
  }
}
