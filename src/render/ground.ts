import { type Area, CELL, middle } from '../sim/area.ts'
import { HIGH } from '../sim/levels.ts'

/** One box per raised cell or tread, shared by both sets of masonry and the solver. */
export function groundBlocks(area: Area, block: (x: number, z: number, w: number, d: number, h: number, stair: boolean) => void) {
  const plan = area.shape
  if (plan.kind !== 'plan') return
  plan.level?.forEach((level, cell) => {
    const { x, z } = middle(plan, cell)
    if (level === 1) block(x, z, CELL, CELL, HIGH, false)
    if (level !== 0.5) return
    const { tread, height } = area.terrain!
    // Whichever way the treads run, a strip for each.
    const across = height({ x: x - 0.5, z }) !== height({ x: x + 0.5, z })
    for (let at = -CELL / 2 + tread / 2; at < CELL / 2; at += tread) {
      const p = across ? { x: x + at, z } : { x, z: z + at }
      block(p.x, p.z, across ? tread : CELL, across ? CELL : tread, height(p), true)
    }
  })
}
