import { type Area, CELL, type Plan } from '../../sim/area.ts'
import { Kit } from './kit.ts'
import * as part from './parts.ts'
import { survey } from './survey.ts'

/** What is chosen by hand for one area. Everything else follows from its drawing. Cells are [column, row], counted from 0 at the top left. */
type Places = {
  /** Which rectangles are finished, as [left, top, right, bottom]. The rest is plain. */
  finished: [number, number, number, number][]
  /** Where the way on runs, from the start. Each place is one of the area's groups, by its place in the list. */
  road: number[]
  colossus?: [number, number]
  /** Wall cells to stand something against, and the way it faces. */
  obelisks: { cell: [number, number]; out: 'x' | 'z' }[]
  descents: { cell: [number, number]; out: 'x' | 'z'; grade: part.Grade }[]
}

export const PLACES: Record<string, Places> = {
  zone: {
    finished: [[37, 15, 57, 55], [15, 21, 37, 42]],
    road: [2, 4, 6, 8, 10, 12, 19],
    colossus: [43, 26],
    obelisks: [{ cell: [46, 43], out: 'z' }],
    descents: [{ cell: [40, 28], out: 'x', grade: 1 }],
  },
}

/** Every piece of scenery in an area. The same area always gives the same pieces. */
export function lay(area: Area): Kit {
  const plan = area.shape as Plan
  const { cols, rows, solid } = plan
  const places = PLACES[area.id]
  // What lies in the open from the start is worth a trail. What an enemy carries is not.
  const open = area.finds.flatMap(({ at, after }, i) => (after === undefined ? [{ at, i }] : []))
  const land = survey(plan, [area.start, ...places.road.map((g) => area.groups[g].at)], open.map((f) => f.at))
  const kit = new Kit(land, 7)
  const { floor, middle, near, paved, trail } = land
  const done = (i: number, j: number) => places.finished.some(([l, t, r, b]) => i >= l && i <= r && j >= t && j <= b)
  const at = (i: number, j: number) => middle(j * cols + i)
  const face = (i: number, j: number, out: 'x' | 'z'): part.Face => { const { x, z } = at(i, j); return out === 'x' ? { x: x + CELL / 2, z, out } : { x, z: z + CELL / 2, out } }
  /** Cells whose wall belongs to something bigger. */
  const taken = new Set<number>()
  const take = (i: number, j: number) => taken.add(j * cols + i)

  // ---------------------------------------------------------------- landmarks
  if (places.colossus) {
    const [i, j] = places.colossus
    const { x, z } = at(i, j)
    part.colossus(kit, x - CELL / 2, z - CELL / 2)
    for (let b = 1; b <= 4; b++) for (let a = 1; a <= 4; a++) take(i - a, j - b)
    take(i, j - 1)
    take(i - 1, j)
  }
  for (const { cell: [i, j], out } of places.obelisks) { part.obelisk(kit, face(i, j, out), 5.2); take(i, j) }
  for (const { cell: [i, j], out, grade } of places.descents) {
    const f = face(i, j, out)
    // It stands between this cell and the next along the wall.
    part.descent(kit, out === 'z' ? { ...f, x: f.x + CELL / 2 } : { ...f, z: f.z + CELL / 2 }, grade)
    take(i, j)
    if (out === 'z') take(i + 1, j); else take(i, j + 1)
  }
  area.exits.forEach((exit, n) => {
    const i = Math.round(exit.at.x / CELL + cols / 2 - 0.5)
    const j = Math.round(exit.at.z / CELL + rows / 2 - 0.5)
    if (floor(i, j - 1)) return
    part.gate(kit, face(i, j - 1, 'z'), n)
    for (const a of [-1, 0, 1]) for (const b of [1, 2]) take(i + a, j - b)
  })
  for (const { at: f, i: n } of open) {
    const i = Math.floor(f.x / CELL + cols / 2)
    const j = Math.floor(f.z / CELL + rows / 2)
    if (!done(i, j)) continue
    part.moonlight(kit, f.x, f.z, n)
    // The knight stands against whichever far wall is near.
    for (let r = 1; r < 5; r++) if (!floor(i - r, j)) { part.shrine(kit, face(i - r, j, 'x')); for (const b of [-1, 0, 1]) take(i - r, j + b); break }
  }

  // ---------------------------------------------------------------- fires along the road, so that the next one is always in sight
  const pierOf = new Map(land.piers.flatMap((p) => p.map((c) => [c, p] as const)))
  const hearths = new Set<number>()
  const beacons = new Set<number[]>()
  const lit = kit.fires.filter((f) => f.power > 60).map(({ x, z }) => ({ x, z, great: true }))
  const dark = (p: { x: number; z: number }, great: boolean) => lit.every((l) => Math.hypot(l.x - p.x, l.z - p.z) > (great && l.great ? 13 : 7))
  for (const c of land.spine) {
    const [i, j] = [c % cols, Math.floor(c / cols)]
    if (!done(i, j)) continue
    for (const [cell, p] of pierOf) {
      const m = middle(p.at(-1)!)
      const here = middle(c)
      if (cell !== p[0] || Math.hypot(m.x - here.x, m.z - here.z) > 5.5 || !dark(m, true)) continue
      beacons.add(p)
      lit.push({ ...m, great: true })
    }
    // The nearest far wall, straight across.
    for (const [di, dj] of [[-1, 0], [0, -1]]) for (let r = 1; r < 5; r++) {
      const cell = c + r * (di + dj * cols)
      if (!solid[cell]) continue
      if (!taken.has(cell) && !pierOf.has(cell) && dark(middle(cell), false)) { hearths.add(cell); lit.push({ ...middle(cell), great: false }) }
      break
    }
  }

  // ---------------------------------------------------------------- everything else, cell by cell
  for (const p of land.piers) if (done(p[0] % cols, Math.floor(p[0] / cols))) part.pier(kit, p.map(middle), beacons.has(p))
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const cell = j * cols + i
    const { x, z } = middle(cell)
    if (!solid[cell]) {
      if (!done(i, j)) part.plain(kit, x, z, true)
      else if (paved.has(cell)) {
        const ends = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => floor(i + a, j + b) && !paved.has(cell + a + b * cols) && done(i + a, j + b)).map(([a, b]) => ({ x: a, z: b }))
        part.road(kit, x, z, i, j, ends)
      } else part.ground(kit, x, z, near(cell, trail, 1) ? 1 : near(cell, paved, 2) ? 0.85 : 0.6)
      continue
    }
    if (taken.has(cell) || (pierOf.has(cell) && done(i, j))) continue
    let edge = false
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) edge ||= floor(i + a, j + b)
    if (!edge) continue
    if (!done(i, j)) { part.plain(kit, x, z, false); continue }

    const outs = (['x', 'z'] as const).filter((o) => (o === 'x' ? floor(i + 1, j) : floor(i, j + 1)))
    if (!outs.length) {
      if (floor(i - 1, j) || floor(i, j - 1) || floor(i - 1, j - 1)) {
        part.ledge(kit, x, z)
        if (near(cell, trail, 2) && kit.random() < 0.55) part.candles(kit, x - 0.35, z - 0.35, 3, 0.4, 0.4)
      } else part.mass(kit, x, z, 2.2 + kit.random() * 1.6)
      continue
    }
    // The wall rises and falls in long waves, higher where there is rock to lean on.
    const height = 3.3 + Math.sin(i * 0.9 + j * 0.7) * 0.55 + kit.random() * 0.4
    for (const out of outs) {
      const f = face(i, j, out)
      const along = out === 'x' ? j : i
      const odd = along % 2 > 0
      if (hearths.has(cell)) { part.hearth(kit, f, height, odd); continue }
      part.wall(kit, f, height, odd)
      const lively = near(cell, paved, 4)
      part.vein(kit, f, lively)
      if (along % 4 === 0) part.buttress(kit, f, height + 0.3)
      else if (along % 8 === 2 && lively) part.banner(kit, f, 2.95)
      else if (kit.random() < 0.4) part.rubble(kit, f)
      if (near(cell, trail, 3) && kit.random() < 0.6) part.candles(kit, f.x + (out === 'x' ? 0.12 : 0), f.z + (out === 'z' ? 0.12 : 0), 3, 0, out === 'x' ? 0.2 : 0.2)
    }
  }
  return kit
}
