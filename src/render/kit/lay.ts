import { type Area, CELL, cellAt, isBeasts } from '../../sim/area.ts'
import { groundBlocks } from '../ground.ts'
import type { Face } from './faces.ts'
import { light } from './fires.ts'
import { Kit } from './kit.ts'
import { type Chamber, survey } from './survey.ts'
import { kindsOf } from './theme.ts'
import { themeOf } from './themes.ts'

type Out = 'x' | 'z'

/** Every piece of scenery in an area, by rules alone, so any drawing comes out dressed. The same area always gives the same pieces. */
export function lay(area: Area): Kit {
  const theme = themeOf(area)
  const land = survey(area, theme.place)
  const { floor, middle, near, onWay, trodden, trail, piers, owner, chambers } = land
  const { cols, rows, solid } = land.plan
  const kit = new Kit(land, 7)
  const { parts: part, kinds: styles } = theme
  const kinds = kindsOf(chambers, theme, area.kind)
  const style = (cell: number) => styles[kinds.get(owner[cell] ?? chambers[0])!]!
  const face = (cell: number, out: Out): Face => { const { x, z } = middle(cell); return out === 'x' ? { x: x + CELL / 2, z, out } : { x, z: z + CELL / 2, out } }
  /** One step along a wall that faces this way, and one step out of it. */
  const along = (out: Out) => (out === 'x' ? cols : 1)
  const front = (out: Out) => (out === 'x' ? 1 : cols)
  const block = new Set(piers.flat())
  /** Cells whose wall belongs to something bigger. */
  const taken = new Set<number>()
  /** Whether `n` cells of wall from here all face open floor and nothing has them yet. */
  const clear = (from: number, n: number, out: Out) => Array.from({ length: n }, (_, k) => from + k * along(out)).every((c) => solid[c] && !block.has(c) && !taken.has(c) && solid[c + front(out)] === false && solid[c - front(out)] !== false)
  const borders = (cell: number) => [1, -1, cols, -cols].some((d) => solid[cell + d] === false)
  /** Takes `n` cells of wall and the rock behind them, and gives the middle of their face. */
  const take = (from: number, n: number, out: Out) => {
    for (let k = 0; k < n; k++) {
      const cell = from + k * along(out)
      taken.add(cell)
      // A thin wall has a room behind it, and that side still wants stone of its own.
      if (!borders(cell - front(out))) taken.add(cell - front(out))
    }
    const f = face(from, out)
    const by = ((n - 1) * CELL) / 2
    return out === 'z' ? { ...f, x: f.x + by } : { ...f, z: f.z + by }
  }
  /** The nearest far wall straight behind a cell with room for something three cells wide, taken. */
  const backdrop = (cell: number, reach: number) => {
    for (let r = 1; r < reach; r++) for (const out of ['z', 'x'] as const) {
      const from = cell - r * front(out) - along(out)
      if (clear(from, 3, out) && Array.from({ length: r }, (_, k) => cell - k * front(out)).every((c) => !solid[c])) return take(from, 3, out)
    }
  }

  // ---------------------------------------------------------------- landmarks
  if (area.pit) {
    const c = cellAt(land.plan, area.pit)
    part.pit(kit, area.pit.x, area.pit.z, piers.flat().filter((p) => near(p, new Set([c]), 1)).map(middle))
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) taken.add(c + a + b * cols)
  }
  if (area.beast && theme.beast) {
    solid.forEach((wall, cell) => { if (wall && isBeasts(area.beast!, middle(cell))) taken.add(cell) })
    theme.beast(kit, area.beast)
  }
  area.exits.forEach((exit, n) => {
    const cell = cellAt(land.plan, exit.at)
    const f = backdrop(cell, 6)
    if (f) (style(cell).gate ?? part.gate)(kit, f, n)
  })
  area.finds.forEach(({ at, after }, n) => {
    if (after !== undefined) return
    part.moonlight(kit, at.x, at.z, n)
    const f = backdrop(cellAt(land.plan, at), 5)
    if (f) part.shrine(kit, f)
  })
  /** The clearest stretch of wall in a chamber: near its middle, and in view of whoever comes through. */
  const stretch = (c: Chamber, n: number, broad = false) => {
    /** How much of the ground behind a stretch, and beside it, is rock that nothing else has taken. */
    const rock = (from: number, out: Out) => {
      let [solids, all] = [0, 0]
      for (let k = -2; k < n + 2; k++) for (let r = 0; r < 4; r++) { const cell = from + k * along(out) - r * front(out); all++; if (solid[cell] !== false && !taken.has(cell)) solids++ }
      return solids / all
    }
    const heart = middle(c.heart)
    const walked = c.cells.filter((cell) => trodden.has(cell)).map(middle)
    let best: { from: number; out: Out; worth: number } | undefined
    for (const cell of c.cells) for (const out of ['z', 'x'] as const) {
      const from = cell - front(out)
      if (!clear(from, n, out)) continue
      const f = middle(from + Math.floor(n / 2) * along(out))
      const worth = -Math.hypot(f.x - heart.x, f.z - heart.z) * 0.5 - Math.min(...walked.map((w) => Math.hypot(w.x - f.x, w.z - f.z))) + (broad ? rock(from, out) * 60 : 0)
      if (!best || worth > best.worth) best = { from, out, worth }
    }
    return best && take(best.from, n, best.out)
  }
  for (const [c, kind] of kinds) {
    const { landmark } = styles[kind]!
    const f = landmark && stretch(c, landmark.wide, landmark.broad)
    if (f) landmark!.build(kit, f)
  }

  const { hearths, lamps, beacons } = light(land, taken, kit.fires, { deep: !!area.deep, bright: (b) => !!style(b[0]).bright })

  // ---------------------------------------------------------------- everything else, cell by cell
  for (const p of piers) {
    if (taken.has(p[0])) continue
    const cells = p.map(middle)
    part.step(kit, cells)
    const fire = beacons.get(p)
    if (fire) part.brazier(kit, cells, fire)
    else style(p[0]).pier(kit, cells)
  }
  solid.forEach((wall, cell) => {
    const { x, z } = middle(cell)
    const [i, j] = [cell % cols, Math.floor(cell / cols)]
    if (!wall) {
      const { tones, kept, litter } = style(cell)
      const mire = land.plan.mire?.[cell]
      // Water slows whoever is in it, so nothing else may look wet.
      kit.wet[cell] = mire ? 255 : 0
      if (taken.has(cell) || land.plan.level?.[cell] === 0.5) return
      if (mire) return part.shore?.(kit, x, z, (a, b) => floor(i + a, j + b) && !land.plan.mire![cell + a + b * cols], tones)
      part.ground(kit, x, z, (near(cell, trail, 1) ? 1 : near(cell, trodden, 2) ? 0.85 : 0.6) * kept, tones)
      litter?.(kit, x, z)
      return
    }
    if (taken.has(cell) || block.has(cell)) return
    let edge = false
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) edge ||= floor(i + a, j + b)
    if (!edge) {
      const by = theme.beyond?.cells ?? 0
      for (let b = -by; b <= by && !edge; b++) for (let a = -by; a <= by && !edge; a++) edge = floor(i + a, j + b)
      if (edge) theme.beyond!.build(kit, x, z)
      return
    }

    const outs = (['x', 'z'] as const).filter((o) => (o === 'x' ? floor(i + 1, j) : floor(i, j + 1)))
    if (!outs.length) {
      if (lamps.has(cell)) part.lamp(kit, x, z)
      else if (floor(i - 1, j) || floor(i, j - 1) || floor(i - 1, j - 1)) {
        part.ledge(kit, x, z)
        if (near(cell, trail, 2) && kit.random() < 0.55) part.candles(kit, x - 0.35, z - 0.35, 3, 0.4, 0.4)
      } else part.mass(kit, x, z, 2.2 + kit.random() * 1.6)
      return
    }
    // The wall rises and falls in long waves, higher where there is rock to lean on, and higher still underground.
    const height = 3.3 + Math.sin(i * 0.9 + j * 0.7) * 0.55 + kit.random() * 0.4 + (area.deep ? 0.6 : 0)
    if (hearths.has(cell) && outs.length > 1) return part.cornerHearth(kit, x, z, height, (i + j) % 2 > 0)
    for (const out of outs) {
      const f = face(cell, out)
      const n = out === 'x' ? j : i
      const odd = n % 2 > 0
      if (hearths.has(cell)) { part.hearth(kit, f, height, odd); continue }
      const lively = near(cell, onWay, 4)
      const own = style(cell + front(out))
      const beside = [-1, 1].map((s) => cell + s * along(out))
      const whole = outs.length === 1 && beside.every((c) => solid[c] && !taken.has(c) && !hearths.has(c) && solid[c + front(out)] === false)
      const bay = n % 4 === 2 && whole
      if (bay) own.bay(kit, f, height, odd, lively)
      else part.wall(kit, f, height, odd)
      // Its amber beside something with a light of its own would only muddy both.
      if (![-2, -1, 1, 2].some((s) => taken.has(cell + s * along(out))) && !(bay && own.bay !== styles.hall.bay)) part.vein(kit, f, lively)
      if (n % 4 === 0) part.buttress(kit, f, height + 0.3)
      else if (!bay && kit.random() < 0.4) part.rubble(kit, f)
      if (near(cell, trail, 3) && kit.random() < 0.6) part.candles(kit, f.x + (out === 'x' ? 0.12 : 0), f.z + (out === 'z' ? 0.12 : 0), 3, 0, 0.2)
    }
  })
  // A drawing may stop at its last wall. The rock goes on.
  for (let j = -2; j < rows + 2; j++) for (let i = -2; i < cols + 2; i++) {
    if (i >= 0 && j >= 0 && i < cols && j < rows) continue
    part.mass(kit, (i + 0.5 - cols / 2) * CELL, (j + 0.5 - rows / 2) * CELL, 2.2 + kit.random() * 1.6)
  }
  if (area.terrain) {
    const { height } = area.terrain
    const base = solid.map((wall, c) => wall
      ? Math.max(...[1, -1, cols, -cols].map(d => height(middle(c + d))))
      : height(middle(c)))
    const lift = (x: number, z: number) => base[cellAt(land.plan, { x, z })] ?? 0
    for (const { at } of kit.pieces) at.elements[13] += lift(at.elements[12], at.elements[14])
    for (const light of [...kit.fires, ...kit.beams]) light.y += lift(light.x, light.z)
    // Courses under the paving and the walls beside it. Treads replace paving.
    kit.part = 'foundations'
    const support = (x: number, z: number, w: number, d: number, h: number, stair: boolean) => {
      const rows = stair ? 1 : 3
      const tones = style(cellAt(land.plan, { x, z })).tones
      for (let i = 0; i < rows; i++) {
        const n = i % 2 + 1
        for (let j = 0; j < n; j++) {
          const y = (i + 0.5) * h / rows
          kit.put('slab', x + ((j + 0.5) / n - 0.5) * w, y - h, z, w / n - 0.014, h / rows - 0.012, d - 0.014, tones[i % 2])
          kit.pieces.at(-1)!.at.elements[13] += h
        }
      }
    }
    groundBlocks(area, support)
    solid.forEach((wall, c) => {
      if (!wall || !base[c]) return
      const { x, z } = middle(c)
      support(x, z, CELL, CELL, base[c], false)
    })
  }
  return kit
}
