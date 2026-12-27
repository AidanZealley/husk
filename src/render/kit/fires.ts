import type { Fire } from './kit.ts'
import { front } from './faces.ts'
import type { Survey } from './survey.ts'

/**
 * Where the fires stand. They are how the player finds the way, so from anywhere along any way the next one toward the way out must show.
 * First they are spread along the way on, by eye. Then every way is walked, and one is added wherever none ahead can be seen.
 */

/** Half of what a 16:9 screen shows at play size, in metres. */
const [HALF_WIDE, HALF_HIGH] = [11.5, 6.5]
const [SIN, COS] = [Math.sin((35 * Math.PI) / 180), Math.cos((35 * Math.PI) / 180)]
/** Further along than this, a fire says nothing about which way to go. */
const LEADS = 26

type Point = { x: number; z: number }
type Spot = Point & { y: number; great: boolean }

export function light(land: Survey, taken: ReadonlySet<number>, already: readonly Fire[], options: { deep: boolean; bright: (block: number[]) => boolean }) {
  const { plan, piers, middle, trunk, sides, trail, ahead } = land
  const { cols, solid } = plan
  /** Wall cells with an alcove for one, low walls with a lamp on them, and blocks with a brazier. */
  const hearths = new Set<number>()
  const lamps = new Set<number>()
  const beacons = new Map<number[], 'great' | 'small'>()
  const lit: Spot[] = already.filter((f) => f.size || f.great).map(({ x, y, z, great }) => ({ x, y, z, great: !!great }))
  const leading: Spot[] = already.filter((f) => f.size).map(({ x, y, z, great }) => ({ x, y, z, great: !!great }))
  const [far, close] = options.deep ? [30, 12] : [13, 7]
  const dark = (p: Point, great: boolean) => lit.every((l) => Math.hypot(l.x - p.x, l.z - p.z) > (great && l.great ? far : close))

  const block = new Set(piers.flat())
  const usable = piers.filter((p) => p.length > 3 && !p.some((c) => taken.has(c)))
  /** Where `brazier` builds its fire. */
  const top = (p: number[]) => front(p.map(middle))
  const add = (at: Spot) => { lit.push(at); leading.push(at) }
  const beacon = (p: number[]) => { const at = top(p); const great = dark(at, true); beacons.set(p, great ? 'great' : 'small'); add({ ...at, y: 1.8, great }) }
  const hearth = (cell: number) => { hearths.add(cell); add({ ...middle(cell), y: 0.75, great: false }) }
  const lamp = (cell: number) => { lamps.add(cell); add({ ...middle(cell), y: 1, great: false }) }

  const beside = (cell: number) => { const at = middle(cell); return usable.filter((p) => !beacons.has(p) && Math.hypot(top(p).x - at.x, top(p).z - at.z) <= 5.5) }
  /** The nearest wall straight across in each of these directions, if something can be built there. */
  const across = (cell: number, steps: number[]) => steps.flatMap((s) => {
    for (let r = 1; r < 5; r++) { const c = cell + r * s; if (solid[c]) return taken.has(c) || block.has(c) || hearths.has(c) || lamps.has(c) ? [] : [c] }
    return []
  })
  const backs = (cell: number) => across(cell, [-1, -cols])
  /** Every wall that can hold an alcove, and every one low enough for a lamp, which has no floor behind it. */
  const [faces, ledges]: [number[], number[]] = [[], []]
  solid.forEach((s, c) => {
    if (!s || block.has(c) || taken.has(c)) return
    if (solid[c + 1] === false || solid[c + cols] === false) faces.push(c)
    else if (solid[c - 1] === false || solid[c - cols] === false) ledges.push(c)
  })

  for (const p of usable) if (options.bright(p) || plan.level) beacon(p)
  if (plan.level) {
    for (const w of faces) if (dark(middle(w), false)) hearth(w)
    for (const w of ledges) if (dark(middle(w), false)) lamp(w)
  }
  for (const c of trunk) {
    for (const p of beside(c)) if (dark(top(p), false)) beacon(p)
    for (const w of backs(c)) if (dark(middle(w), false)) hearth(w)
  }

  /** Whether a fire shows on the screen of somebody at `p`. */
  const shows = (p: Point, f: Spot, glow: number) => {
    const [x, z] = [f.x - p.x, f.z - p.z]
    return Math.abs(x - z) * Math.SQRT1_2 < HALF_WIDE + glow && Math.abs(-(x + z) * Math.SQRT1_2 * SIN + f.y * COS) < HALF_HIGH + glow * SIN
  }
  /** Whether somebody going along `path` still has it before them. */
  const before = (path: Point[], f: Point) => {
    const away = path.map((p) => Math.hypot(p.x - f.x, p.z - f.z))
    const near = Math.min(...away)
    return near < 11 && away[0] - near > 0.6
  }
  for (const way of [trunk, ...sides, trail]) for (const cell of way) {
    const cells = ahead(cell).slice(0, LEADS)
    if (cells.length < 3) continue
    const path = cells.map(middle)
    if (leading.some((f) => shows(path[0], f, f.great ? 6 : 3) && before(path, f))) continue
    // First somewhere the fire itself shows. Failing that, somewhere only its light does.
    for (const glow of [0, 2.5, 4]) {
      const good = (f: Spot) => shows(path[0], f, glow) && before(path, f)
      // As far on as it can be and still show, right beside the way if possible. A lamp on a low wall is the last resort.
      const last = <T>(look: (c: number) => T[]) => { for (let n = cells.length - 1; n > 1; n--) { const [first] = look(cells[n]); if (first !== undefined) return first } }
      const alcove = (w: number) => ![0, 1, -1, 2, -2, cols, -cols, 2 * cols, -2 * cols].some((d) => hearths.has(w + d)) && good({ ...middle(w), y: 0.75, great: false })
      const pier = last((c) => beside(c).filter((p) => good({ ...top(p), y: 1.8, great: false })))
      if (pier) { beacon(pier); break }
      const wall = last((c) => backs(c).filter(alcove)) ?? faces.find(alcove)
      if (wall !== undefined) { hearth(wall); break }
      const apart = usable.find((p) => !beacons.has(p) && good({ ...top(p), y: 1.8, great: false }))
      if (apart) { beacon(apart); break }
      const low = ledges.find((w) => !lamps.has(w) && good({ ...middle(w), y: 1, great: false }))
      if (low !== undefined) { lamp(low); break }
    }
  }
  return { hearths, lamps, beacons }
}

