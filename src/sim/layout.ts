import { beastAt, beastFires, isBeasts, type Beast, type Area, CELL, cellAt, middle, type Part, type Plan } from './area.ts'
import { dist, random, type Vec } from './math.ts'
import type { RegionId } from './regions.ts'
import { type Piece, PIECES, read, type Size, turned } from './pieces.ts'
import { sees } from './space.ts'
import { OPEN_CHARTS, STONES } from './wilds.ts'

/**
 * Draws zones and rooms from a seed. A chart says which places there are, what follows what and who camps where. Each place takes a piece from
 * `pieces.ts`, passages are cut between them, and out comes a drawing like the ones made by hand. The model is in `docs/layouts.md`.
 */

// ------------------------------------------------------------------ charts

const SIDES = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] } as const
type Side = keyof typeof SIDES
type Span = readonly [number, number]
type Place = {
  size: Size
  /** Its camps, by their letters in the marks. */
  camps?: string
  /** Which place it is set down beside, on which side of it, how many cells off, and how far to the right or down of its middle, from -1 to 1. */
  by?: readonly [string, Side, Span?, Span?]
  /** Health lying about. */
  orbs?: number
  /** Longer the way it was approached than across. */
  long?: true
}
export type Chart = {
  name: string
  /** Open country: its outline is worn ragged, stones stand about on it, and mire lies between them. */
  open?: true
  /** In the order they are set down. Later ones find room around earlier ones. */
  places: Record<string, Place>
  /** Which places a passage joins. One with a `?` closes a loop, and is left out where nothing fits. */
  links: string
  /** How many cells wide passages are. */
  wide: Span
}

/**
 * Up is the way on here, but a drawing may be turned or mirrored whole. In every chart, `A` holds the start, `K` the way out, `N` a find
 * in plain sight and `V` the way down into the dungeon. Only one passage may lead to `K`, so that nobody comes across the boss on the way
 * to somewhere else.
 */
export const CHARTS: Chart[] = [
  {
    // An open ground that two ways lead on from, one easier than the other. They meet again before the hall.
    name: 'The parted way',
    places: {
      A: { size: 'mouth', camps: 'a' },
      B: { size: 'medium', camps: 'bc', by: ['A', 'up'], orbs: 1 },
      N: { size: 'nook', by: ['B', 'right', [2, 3], [-0.3, 0.3]], orbs: 2 },
      C: { size: 'field', camps: 'defgh', by: ['B', 'up'], orbs: 1 },
      T: { size: 'medium', camps: 'ij', by: ['C', 'up', [2, 5], [0.7, 1.1]], orbs: 1 },
      Q: { size: 'medium', camps: 'qr', by: ['C', 'up', [2, 5], [-1.1, -0.7]], orbs: 1 },
      V: { size: 'alcove', by: ['C', 'left', [2, 3]] },
      U: { size: 'medium', camps: 'kl', by: ['T', 'up'], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'up'], orbs: 2 },
      K: { size: 'hall', by: ['U', 'up', [2, 5], [-1, 0.1]], orbs: 1 },
      H: { size: 'medium', camps: 'mn', by: ['T', 'right'], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'up'], orbs: 1 },
    },
    links: 'AB BN BC CT CQ CV TU QR UK RU TH HI', wide: [3, 5],
  },
  {
    // Great halls one behind the other, with chapels on both sides.
    name: 'The long nave',
    places: {
      A: { size: 'mouth', camps: 'a', long: true },
      B: { size: 'medium', camps: 'bc', by: ['A', 'up', [2, 3], [-0.2, 0.2]], orbs: 1 },
      C: { size: 'large', camps: 'def', by: ['B', 'up', [2, 4], [-0.2, 0.2]], long: true, orbs: 1 },
      T: { size: 'large', camps: 'ijkl', by: ['C', 'up', [2, 3], [-0.2, 0.2]], long: true, orbs: 2 },
      K: { size: 'hall', by: ['T', 'up', [2, 4], [-0.2, 0.2]], orbs: 1 },
      N: { size: 'nook', by: ['B', 'left', [2, 3], [-0.3, 0.3]], orbs: 2 },
      D: { size: 'medium', camps: 'gh', by: ['C', 'right', [2, 5], [0, 0.6]] },
      V: { size: 'alcove', by: ['C', 'left', [2, 3], [0.4, 1]] },
      Q: { size: 'medium', camps: 'qr', by: ['C', 'left', [2, 5], [-1.1, -0.4]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'up'], orbs: 2 },
      H: { size: 'medium', camps: 'mn', by: ['T', 'right', [2, 5], [-0.5, 0.4]], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'up'], orbs: 1 },
    },
    links: 'AB BC CT TK BN CD CV CQ QR RT? TH HI', wide: [5, 6],
  },
  {
    // One narrow way that winds round the hall before it finds the way in.
    name: 'The coil',
    places: {
      K: { size: 'hall', orbs: 1 },
      D: { size: 'medium', camps: 'de', by: ['K', 'left', [4, 6], [-0.4, 0.4]], long: true, orbs: 1 },
      E: { size: 'large', camps: 'fgh', by: ['K', 'up', [3, 5], [-0.5, 0.3]] },
      F: { size: 'medium', camps: 'ij', by: ['K', 'right', [3, 5], [-0.6, 0.6]], orbs: 1 },
      L: { size: 'medium', camps: 'kl', by: ['K', 'down', [3, 5], [0, 0.8]], orbs: 1 },
      B: { size: 'medium', camps: 'bc', by: ['D', 'down', [3, 5], [-1, 0]], orbs: 1 },
      A: { size: 'mouth', camps: 'a', by: ['B', 'down', [3, 5], [-0.6, 0.8]] },
      N: { size: 'nook', by: ['B', 'left', [2, 3], [-0.3, 0.3]], orbs: 2 },
      V: { size: 'alcove', by: ['D', 'left', [2, 3]] },
      Q: { size: 'medium', camps: 'qr', by: ['E', 'up', [3, 5], [-0.8, 0.2]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'right'], orbs: 2 },
      H: { size: 'medium', camps: 'mn', by: ['F', 'right'], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'down'], orbs: 1 },
    },
    links: 'AB BD DE EF FL LK BN DV EQ QR RE? FH HI', wide: [3, 4],
  },
  {
    // Nearly everything lies about one great open ground.
    name: 'The open ground',
    places: {
      C: { size: 'vast', camps: 'defghijkl', orbs: 4 },
      B: { size: 'medium', camps: 'bc', by: ['C', 'down', [2, 4], [-0.6, 0.6]], orbs: 1 },
      A: { size: 'mouth', camps: 'a', by: ['B', 'down', [2, 5]] },
      N: { size: 'nook', by: ['B', 'right', [2, 3], [-0.3, 0.3]], orbs: 2 },
      K: { size: 'hall', by: ['C', 'up', [3, 5], [-0.6, 0.6]], orbs: 1 },
      V: { size: 'alcove', by: ['C', 'left', [2, 3], [0.4, 0.8]] },
      Q: { size: 'medium', camps: 'qr', by: ['C', 'left', [2, 5], [-0.6, 0]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'up', [2, 5], [0, 0.8]], orbs: 1 },
      H: { size: 'medium', camps: 'mn', by: ['C', 'right', [2, 5], [-0.4, 0.4]], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'up', [2, 5], [-0.8, 0.2]], orbs: 1 },
    },
    links: 'AB BC BN CK CV CQ QR RC? CH HI IC?', wide: [5, 6],
  },
  {
    // A ring of places, with the hardest of them in the middle of it and the hall outside.
    name: 'The ring',
    places: {
      H: { size: 'large', camps: 'mnop', orbs: 2 },
      C: { size: 'medium', camps: 'de', by: ['H', 'down', [2, 5], [-0.4, 0.4]], orbs: 1 },
      D: { size: 'large', camps: 'fgh', by: ['C', 'left', [2, 5], [-0.8, 0.2]] },
      T: { size: 'medium', camps: 'ij', by: ['D', 'up', [2, 5], [-0.8, 0]], orbs: 1 },
      U: { size: 'medium', camps: 'kl', by: ['H', 'up', [2, 5], [-1, 0]], orbs: 1 },
      K: { size: 'hall', by: ['U', 'up', [2, 5], [-0.4, 0.6]], orbs: 1 },
      Q: { size: 'medium', camps: 'qr', by: ['C', 'right', [2, 5], [-1, 0]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'up', [3, 9], [0, 0.8]], orbs: 2 },
      B: { size: 'medium', camps: 'bc', by: ['C', 'down', [3, 5], [-0.5, 0.5]], orbs: 1 },
      A: { size: 'mouth', camps: 'a', by: ['B', 'down', [3, 5]] },
      N: { size: 'nook', by: ['B', 'right', [2, 3], [-0.3, 0.3]], orbs: 2 },
      V: { size: 'alcove', by: ['D', 'down', [2, 3]] },
    },
    links: 'AB BN BC CD DV DT TU UK CQ QR RU TH HR', wide: [3, 5],
  },
  {
    // Four arms from a crossing in the middle.
    name: 'The crossing',
    places: {
      T: { size: 'large', camps: 'ijkl', orbs: 2 },
      C: { size: 'medium', camps: 'de', by: ['T', 'down', [3, 7], [-0.3, 0.3]], orbs: 1 },
      K: { size: 'hall', by: ['T', 'up', [3, 7], [-0.3, 0.3]], orbs: 1 },
      H: { size: 'medium', camps: 'mn', by: ['T', 'right', [3, 7], [-0.3, 0.3]], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'right', [3, 5]], orbs: 1 },
      D: { size: 'large', camps: 'fgh', by: ['C', 'left', [3, 7], [-0.5, 0.5]] },
      B: { size: 'medium', camps: 'bc', by: ['C', 'down', [3, 7], [-1, 1]], orbs: 1 },
      A: { size: 'mouth', camps: 'a', by: ['B', 'right', [2, 5]] },
      Q: { size: 'medium', camps: 'qr', by: ['T', 'left', [3, 7], [-0.3, 0.3]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'left', [3, 5]], orbs: 2 },
      N: { size: 'nook', by: ['B', 'down', [2, 3], [-0.3, 0.3]], orbs: 2 },
      V: { size: 'alcove', by: ['C', 'right', [2, 3]] },
    },
    links: 'AB BN BC CT CD CV DQ QT QR TH HI TK', wide: [4, 6],
  },
  {
    // Up one side and back down the other, to a hall beside where it all began.
    name: 'The hairpin',
    places: {
      C: { size: 'large', camps: 'def', long: true, orbs: 1 },
      B: { size: 'medium', camps: 'bc', by: ['C', 'down', [3, 5], [-0.6, 0.2]], orbs: 1 },
      A: { size: 'mouth', camps: 'a', by: ['B', 'left', [2, 5]] },
      N: { size: 'nook', by: ['B', 'down', [2, 3], [-0.3, 0.3]], orbs: 2 },
      D: { size: 'medium', camps: 'gh', by: ['C', 'up', [3, 5], [-0.4, 0.2]] },
      V: { size: 'alcove', by: ['C', 'left', [2, 3], [-0.5, 1]] },
      T: { size: 'medium', camps: 'ij', by: ['D', 'right', [10, 16], [-0.5, 0.5]], orbs: 1 },
      U: { size: 'medium', camps: 'kl', by: ['T', 'down', [2, 5], [0.3, 1]], long: true, orbs: 1 },
      K: { size: 'hall', by: ['U', 'down', [2, 5], [-0.4, 0.6]], orbs: 1 },
      Q: { size: 'medium', camps: 'qr', by: ['C', 'right', [3, 5], [-0.6, 0.1]], orbs: 1 },
      R: { size: 'small', camps: 's', by: ['Q', 'down', [3, 5], [0, 0.6]], orbs: 2 },
      H: { size: 'medium', camps: 'mn', by: ['T', 'right', [2, 5], [-0.5, 0.2]], orbs: 1 },
      I: { size: 'medium', camps: 'op', by: ['H', 'down', [2, 5], [0, 0.8]], orbs: 1 },
    },
    links: 'AB BN BC CD CV DT TU UK CQ QR RU TH HI', wide: [3, 5],
  },
]

/** Camps of one part of the dive, which may change places with each other. The last stays last, because it is the hardest. */
const PARTS = ['bc', 'defgh', 'ijkl', 'mnop', 'qrs']

// ------------------------------------------------------------------ the ground

/** Every bit of wall that something large could not pass between and this one, and the floor there. A brute needs two cells. */
function gaps(c: number, cols: number, solid: (cell: number) => boolean) {
  const out: [number, number][] = []
  for (const [a, b] of [[1, cols], [1, -cols], [cols, 1], [cols, -1]]) {
    if (solid(c + a)) continue
    // Straight across, half a step aside, and corner to corner.
    if (solid(c + 2 * a)) out.push([c + 2 * a, c + a])
    if (solid(c + a + b)) continue
    if (solid(c + 2 * a + b)) out.push([c + 2 * a + b, c + a])
    if (!solid(c + b) && !solid(c + 2 * a + b) && !solid(c + a + 2 * b) && solid(c + 2 * a + 2 * b)) out.push([c + 2 * a + 2 * b, c + a + b])
  }
  return out
}
/** Every cell of floor that is less than two cells wide, where a brute could get stuck. */
export function narrow({ cols, rows, solid }: Plan) {
  const wall = (c: number) => c < 0 || c >= cols * rows || solid[c]
  // Only floor inside the drawing counts, so the edge itself is never asked about.
  return solid.flatMap((s, c) => (s && c % cols && c % cols < cols - 1 ? gaps(c, cols, wall).map(([, floor]) => floor) : []))
}

export type Rng = { rng: number }
const roll = (s: Rng, [from, to]: Span) => from + Math.floor(random(s) * (to - from + 1))
const within = (s: Rng, [from, to]: Span) => from + random(s) * (to - from)
export const pick = <T>(s: Rng, all: readonly T[]) => all[Math.floor(random(s) * all.length)]
export function shuffled<T>(s: Rng, all: readonly T[]) {
  const out = [...all]
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [out[i], out[j]] = [out[j], out[i]] }
  return out
}

/** How many cells of open ground there are for each stone that stands on it, and how many cells of mire lie together. */
const [BARE, POOL] = [80, [16, 36] as const]
const ROCKS = STONES.map((drawing) => { const p = read(drawing.replaceAll('.', ' ').replaceAll('#', '.')); return { ...p, spots: [] } })

/** More than any chart needs, with the first place in the middle. */
const W = 220
/** The cells between 3.5 and 6 away from one. */
const ring = Array.from({ length: 121 }, (_, i) => [(i % 11) - 5, Math.floor(i / 11) - 5]).filter(([x, z]) => Math.hypot(x, z) > 3.5 && Math.hypot(x, z) < 6).map(([x, z]) => x + z * W)
const NEXT = [1, W, -1, -W]
/** The least rock between two places, so that scenery has a wall to build in. */
const THICK = 2

/** A direction after turning and mirroring the whole chart. */
function facing([x, z]: readonly [number, number], way: number): [number, number] {
  if (way >= 4) x = -x
  for (let n = way % 4; n > 0; n--) [x, z] = [-z, x]
  return [x, z]
}

/** What stones keep away from, and how many cells. */
type Clear = (readonly [cell: number, cells: number])[]
type Placed = Piece & { name: string; x: number; z: number; id: number }

/** Rock with floor cut into it. `own` says whose each cell is: 0 for rock, then one number for each place and passage. */
class Ground {
  own = new Uint8Array(W * W)
  places: Placed[] = []
  /** For each number, the places it touches. */
  private touches: string[] = ['']

  cells = (p: Placed) => p.floor.map(({ x, z }) => (p.z + z) * W + p.x + x)

  private fits(p: Placed) {
    for (const c of this.cells(p)) for (let b = -THICK; b <= THICK; b++) for (let a = -THICK; a <= THICK; a++) if (this.own[c + b * W + a]) return false
    return true
  }

  /** Sets a piece down beside another, with the whole chart turned a quarter as often as `way` says, and mirrored from 4 on. The more often it fails, the further off it tries. */
  set(s: Rng, name: string, { size, camps = '', by, long }: Place, way = 0) {
    const used = this.places.map((p) => p.floor.length * 1000 + p.spots.length)
    const fresh = PIECES[size].filter((p) => p.spots.length >= camps.length && !used.includes(p.floor.length * 1000 + p.spots.length))
    const options = fresh.length ? fresh : PIECES[size].filter((p) => p.spots.length >= camps.length)
    const [dx, dz] = facing(SIDES[by?.[1] ?? 'up'], way)
    const upright = dx === 0
    for (let t = 0; t < 30; t++) {
      const piece = turned(pick(s, options), roll(s, [0, 7]))
      if (long && piece.cols !== piece.rows && piece.rows > piece.cols !== upright) continue
      // Where a zone begins, its first camp lies toward the rest of it, so that nobody walks past the first fight.
      const { start, spots: [first] } = piece
      if (start && ((first.x - start.x) * dx + (first.z - start.z) * dz) * (by ? -1 : 1) < 5) continue
      const p: Placed = { ...piece, name, id: this.touches.length, x: (W - piece.cols) >> 1, z: (W - piece.rows) >> 1 }
      if (by) {
        const [to, side, gap = [2, 5], slide = [-0.6, 0.6]] = by
        const o = this.places.find((q) => q.name === to)!
        const off = roll(s, gap) + (t >> 1)
        // To the right of an upward chart, or down it, may be any way at all in the drawing.
        const [ax, az] = facing(side === 'up' || side === 'down' ? SIDES.right : SIDES.down, way)
        const aside = within(s, slide) * (ax + az) * 0.35
        const [mx, mz] = [(o.cols - p.cols) / 2, (o.rows - p.rows) / 2]
        p.x = dx ? (dx > 0 ? o.x + o.cols + off : o.x - off - p.cols) : Math.round(o.x + mx + aside * (o.cols + p.cols))
        p.z = dz ? (dz > 0 ? o.z + o.rows + off : o.z - off - p.rows) : Math.round(o.z + mz + aside * (o.rows + p.rows))
        if (p.x < 4 || p.z < 4 || p.x + p.cols > W - 4 || p.z + p.rows > W - 4) return false
      }
      if (!this.fits(p)) continue
      for (const c of this.cells(p)) this.own[c] = p.id
      this.touches.push(name)
      this.places.push(p)
      return true
    }
    return false
  }

  /**
   * Cuts a passage between two places along the cheapest way through the rock, which dislikes turning. It keeps clear of every other place and
   * of passages that lead elsewhere, or to the hall.
   */
  cut(s: Rng, from: string, to: string, wide: number, most: number) {
    const { own } = this
    const [a, b] = [from, to].map((n) => this.places.find((p) => p.name === n)!)
    const [lo, hi] = [(wide - 1) >> 1, wide >> 1]
    const pad = 9
    const left = Math.max(1, Math.min(a.x, b.x) - pad), top = Math.max(1, Math.min(a.z, b.z) - pad)
    const cols = Math.min(W - 1, Math.max(a.x + a.cols, b.x + b.cols) + pad) - left
    const rows = Math.min(W - 1, Math.max(a.z + a.rows, b.z + b.rows) + pad) - top
    // How much of others' floor lies above and to the left of each cell, so that asking about any square takes four sums.
    // The way to the hall is nobody else's, or a loop could lead past its mouth.
    const foreign = this.touches.map((t) => t !== '' && (![...t].some((n) => n === from || n === to) || (t.includes('K') && to !== 'K')))
    const sum = new Uint16Array((cols + 1) * (rows + 1))
    for (let j = 0; j < rows; j++) for (let i = 0, line = 0; i < cols; i++) {
      if (foreign[own[(top + j) * W + left + i]]) line++
      sum[(j + 1) * (cols + 1) + i + 1] = sum[j * (cols + 1) + i + 1] + line
    }
    /** Where the middle of a passage can be. Never at the edge, so a step from here is always inside. */
    const clear = new Uint8Array(cols * rows)
    const [before, after] = [lo + THICK, hi + THICK + 1]
    for (let j = before; j + after <= rows; j++) for (let i = before; i + after <= cols; i++) {
      const [above, below] = [(j - before) * (cols + 1) + i, (j + after) * (cols + 1) + i]
      if (sum[below + after] - sum[above + after] - sum[below - before] + sum[above - before] === 0) clear[j * cols + i] = 1
    }
    // Where on each place it would like its door. Costs are small whole numbers, so cells wait in one list for each.
    // The door out of the first place is by its camp, and so are those to the find in plain sight and to the way down, so that both are noticed.
    const [doorA, doorB] = [a, b].map((p) => {
      if (!p.start && (!'NV'.includes(to) || p !== a)) return pick(s, this.cells(p))
      return p.spots.map(({ x, z }) => (p.z + z) * W + p.x + x).reduce((c, d) => (far(d, middleOf(b)) < far(c, middleOf(b)) ? d : c))
    })
    const liking = (c: number, door: number) => Math.min(18, (Math.abs((c % W) - (door % W)) + Math.abs(Math.floor(c / W) - Math.floor(door / W))))
    const best = new Uint16Array(cols * rows * 4).fill(65535)
    const back = new Int32Array(cols * rows * 4).fill(-1)
    const waiting: number[][] = []
    const add = (cost: number, state: number, by: number) => { if (cost >= best[state]) return; best[state] = cost; back[state] = by; (waiting[cost] ??= []).push(state) }
    for (const c of this.cells(a)) {
      const at = (Math.floor(c / W) - top) * cols + (c % W) - left
      if (clear[at] && NEXT.some((n) => !own[c + n])) for (let d = 0; d < 4; d++) add(liking(c, doorA), at * 4 + d, -1)
    }
    // One step to the side in here, in the order of `NEXT`.
    const beside = [1, cols, -1, -cols]
    let end = -1
    for (let cost = 0; cost < waiting.length && end < 0; cost++) for (const state of waiting[cost] ?? []) {
      if (best[state] !== cost) continue
      const at = state >> 2
      const here = (top + Math.floor(at / cols)) * W + left + (at % cols)
      if (own[here] === b.id) { end = state; break }
      for (let n = 0; n < 4; n++) {
        const to = at + beside[n]
        if (!clear[to]) continue
        const whose = own[here + NEXT[n]]
        if (whose === a.id) continue
        const by = cost + 3 + (n === (state & 3) ? 0 : 6) + (whose === b.id ? liking(here + NEXT[n], doorB) : 0)
        if (by < best[to * 4 + n]) add(by, to * 4 + n, state)
      }
    }
    if (end < 0) return false
    const way: [number, number][] = []
    for (let state = end; state >= 0; state = back[state]) way.push([(top + Math.floor((state >> 2) / cols)) * W + left + ((state >> 2) % cols), state & 3])
    if (way.length - 2 > most) return false
    const id = this.touches.length
    this.touches.push(from + to)
    const stamp = (c: number) => { for (let q = -lo; q <= hi; q++) for (let p = -lo; p <= hi; p++) own[c + q * W + p] ||= id }
    for (const [c] of way) stamp(c)
    // On into the place at each end until the whole mouth of the passage meets floor.
    for (const [c, step] of [[way[0][0], NEXT[way[0][1]]], [way.at(-1)![0], -NEXT[way.at(-2)![1]]]]) {
      const across = Math.abs(step) === 1 ? W : 1
      for (let n = 1; n < 5; n++) {
        const row = Array.from({ length: wide }, (_, k) => c + step * (n + (step > 0 ? hi : lo)) + (k - lo) * across)
        if (row.every((q) => own[q])) break
        if (row.some((q) => foreign[own[q]] || foreign[own[q + step]] || foreign[own[q + 2 * step]])) break
        for (const q of row) own[q] ||= id
      }
    }
    return true
  }

  /** Opens walls one cell thick, floor that only touches at a corner, and gaps too narrow for a brute. They come from passages that arrive at a slant. */
  tidy() {
    const { own } = this
    const [left, top, right, bottom] = this.edges()
    for (let round = 0, again = true; again && round < 12; round++) {
      again = false
      const dig = (c: number) => { own[c] = NEXT.map((n) => own[c + n]).find((o) => o) || own[c]; again = true }
      for (let j = top - 1; j <= bottom + 1; j++) for (let i = left - 1; i <= right + 1; i++) {
        const c = j * W + i
        if (!own[c] && ((own[c - 1] && own[c + 1]) || (own[c - W] && own[c + W]))) dig(c)
        if (own[c] && own[c + 1 + W] && !own[c + 1] && !own[c + W]) dig(c + 1)
        if (own[c + 1] && own[c + W] && !own[c] && !own[c + 1 + W]) dig(c)
        // Only wall with floor to its right or below it can be one side of a gap.
        if (!own[c] && (own[c + 1] || own[c + W])) for (const [to] of gaps(c, W, (q) => !own[q])) { dig(NEXT.filter((n) => own[c + n]).length > NEXT.filter((n) => own[to + n]).length ? c : to); break }
      }
    }
  }

  /** Wears the edge of open ground ragged, except around places that need a straight wall behind them or a way of their own. */
  wear(s: Rng, spare: string) {
    const { own } = this
    const [left, top, right, bottom] = this.edges()
    const kept = this.touches.map((t) => [...t].some((n) => spare.includes(n)))
    for (const chance of [0.35, 0.2]) {
      const gone: [number, number][] = []
      for (let j = top - 1; j <= bottom + 1; j++) for (let i = left - 1; i <= right + 1; i++) {
        const c = j * W + i
        if (own[c]) continue
        const about = [...NEXT, 1 + W, 1 - W, W - 1, -W - 1].map((n) => own[c + n]).filter((o) => o)
        if (about.length >= 3 && !about.some((o) => kept[o]) && (about.length > 4 || random(s) < chance)) gone.push([c, about[0]])
      }
      for (const [c, o] of gone) own[c] = o
    }
  }

  /** Stands stones about on open ground, with room for anyone to go round each, and so far, in cells, from these. */
  strew(s: Rng, clear: Clear) {
    const { own } = this
    const cells = own.reduce<number[]>((all, o, c) => { if (o) all.push(c); return all }, [])
    let left = Math.round(cells.length / BARE)
    for (let t = 0; t < 900 && left; t++) {
      const at = pick(s, cells)
      const stone = turned(pick(s, ROCKS), roll(s, [0, 7]))
      const on = stone.floor.map(({ x, z }) => at + x + z * W)
      // Three cells, so that two can go round it side by side.
      if (!on.every((c) => { for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (!own[c + a + b * W]) return false; return clear.every(([p, r]) => far(p, c) >= r) })) continue
      for (const c of on) own[c] = 0
      left--
    }
  }

  /** Stands one more stone wherever the way on would otherwise go dark. Gives up when there is no room for one. */
  light(froms: number[], exit: number, pit: number, clear: Clear, mire: Set<number>, beast: (plan: Plan) => Beast) {
    const { own } = this
    const plan: Plan = { kind: 'plan', cols: W, rows: W, solid: Array.from(own, (o) => !o) }
    const holds = bearers(plan, middle(plan, pit), beast(plan))
    for (let n = 0; n < 24; n++) {
      const back = this.steps(exit)
      const wide = [...this.places.flatMap((p) => this.cells(p))].filter((c) => own[c] && [-3, 0, 3].every((a) => [-3, 0, 3].every((b) => own[c + a + b * W])))
      const dark = unlit(plan, back, [...froms, ...wide].filter((c) => own[c]), middle(plan, exit), holds)
      if (dark === undefined) return true
      // A few steps on, beside the way and not in it.
      const ahead = [dark]
      while (ahead.length < 13 && back[ahead.at(-1)!] > 0) ahead.push(NEXT.map((n) => ahead.at(-1)! + n).find((c) => back[c] === back[ahead.at(-1)!] - 1)!)
      const spot = ahead.slice(2).flatMap((c) => [-3, 2, -4, 3].flatMap((a) => [-3, 2, -4, 3].map((b) => c + a + b * W))).find((at) => {
        const on = [at, at + 1, at + W, at + W + 1]
        return on.every((c) => { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!own[c + a + b * W]) return false; return !mire.has(c) && clear.every(([p, r]) => far(p, c) >= r) })
      })
      if (spot === undefined) return false
      for (const c of [spot, spot + 1, spot + W, spot + W + 1]) { own[c] = 0; plan.solid[c] = true; holds.push(middle(plan, c)) }
    }
    return false
  }

  /** Lays mire beside most of these camps, and a pool anywhere for so many cells of floor, never close to what must stay dry or between two such places. */
  flood(s: Rng, camps: number[], dry: number[], [most, every]: readonly [number, number]) {
    const mire = new Set<number>()
    /** 2 where a pool can begin and 1 where it can only reach, by how near what stays dry is. */
    const wet = Uint8Array.from(this.own, (o) => (o ? 2 : 0))
    for (const d of dry) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const [c, r] = [d + a + b * W, Math.hypot(a, b)]; wet[c] = r <= 2.2 ? 0 : r <= 3.5 ? Math.min(1, wet[c]) : wet[c] }
    const cells = this.own.reduce<number[]>((all, o, c) => { if (o) all.push(c); return all }, [])
    const been = new Uint8Array(W * W)
    const lay = (from: number[]) => {
      const fits = from.filter((c) => wet[c] === 2)
      if (!fits.length) return
      const mid = pick(s, fits)
      const [size, long, turn] = [roll(s, POOL), within(s, [0.55, 1]), random(s) * Math.PI]
      /** How far it is from the middle, as an oval counts it. */
      const off = (c: number) => {
        const [x, z] = [(c % W) - (mid % W), Math.floor(c / W) - Math.floor(mid / W)]
        return Math.hypot(x * Math.cos(turn) + z * Math.sin(turn), (z * Math.cos(turn) - x * Math.sin(turn)) / long)
      }
      const pool = new Set([mid])
      for (const c of pool) for (const n of NEXT) if (wet[c + n] && !pool.has(c + n) && off(c + n) < Math.sqrt(size / long / Math.PI)) pool.add(c + n)
      // Everything stays within reach of dry feet.
      const queue = [dry[0]]
      been.fill(0)
      for (const c of [...mire, ...pool, dry[0]]) been[c] = 1
      for (const c of queue) for (const n of NEXT) if (this.own[c + n] && !been[c + n]) { been[c + n] = 1; queue.push(c + n) }
      if (dry.every((d) => been[d])) for (const c of pool) mire.add(c)
    }
    for (const camp of camps) if (random(s) < most) lay(ring.map((by) => camp + by))
    for (let n = Math.round(cells.length / every); n > 0; n--) lay(cells)
    return mire
  }

  /** Whether a place is a dead end: it meets only its own passage, and that only the place it leads from. Tidying can open the rock beside either. */
  ends(name: string) {
    const { own, touches } = this
    const way = touches.find((t) => t.length === 2 && t.endsWith(name))!
    const meets = touches.map((t) => (t === name ? [name, way, ''] : t === way ? touches.filter((o) => !o || [...way].some((n) => o.includes(n))) : null)?.map((o) => touches.indexOf(o)))
    return own.every((o, c) => !meets[o] || NEXT.every((n) => meets[o]!.includes(own[c + n])))
  }

  /** The first and last column and row with floor in them. */
  edges() {
    let [left, top, right, bottom] = [W, W, 0, 0]
    for (let j = 0, c = 0; j < W; j++) for (let i = 0; i < W; i++, c++) {
      if (!this.own[c]) continue
      if (i < left) left = i
      if (i > right) right = i
      if (j < top) top = j
      bottom = j
    }
    return [left, top, right, bottom]
  }

  text(marks: Map<number, string>) {
    const [left, top, right, bottom] = this.edges()
    return Array.from({ length: bottom - top + 1 + 2 * EDGE }, (_, j) => Array.from({ length: right - left + 1 + 2 * EDGE }, (_, i) => {
      const c = (top - EDGE + j) * W + left - EDGE + i
      return marks.get(c) ?? (this.own[c] ? '.' : '#')
    }).join('')).join('\n')
  }

  /** How many steps every cell is from one of them, or -1. */
  steps(from: number) {
    const steps = new Int32Array(W * W).fill(-1)
    const queue = [from]
    steps[from] = 0
    for (let q = 0; q < queue.length; q++) for (const n of NEXT) if (this.own[queue[q] + n] && steps[queue[q] + n] < 0) { steps[queue[q] + n] = steps[queue[q]] + 1; queue.push(queue[q] + n) }
    return steps
  }
}

// ------------------------------------------------------------------ drawing

/** The camps of the two side ways, which a floor of several does without. */
const ASIDE = /[m-s]/
/** The same charts without what lies aside of the way on. One whose other places hang on that has no such form. */
export const shorter = (charts: Chart[]): Chart[] => charts.flatMap((chart) => {
  const gone = new Set(Object.entries(chart.places).flatMap(([name, { camps = '' }]) => (ASIDE.test(camps) ? [name] : [])))
  const places = Object.fromEntries(Object.entries(chart.places).filter(([name]) => !gone.has(name)))
  if (Object.values(places).some(({ by }) => by && gone.has(by[0]))) return []
  return [{ ...chart, places, links: chart.links.split(' ').filter((l) => !gone.has(l[0]) && !gone.has(l[1])).join(' ') }]
})

/** The low wall round the back of a way down, which carries its lanterns. It opens toward the camera. */
const PARAPET = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [1, -1]].map(([x, z]) => z * W + x)
/** Rock around the drawing, for scenery to stand in. */
const EDGE = 3

/**
 * Draws one zone, or gives nothing when something would not fit. The marks are those of every zone in `places.ts`. One that is not the `last` floor has a second
 * gate in its hall, `Y`, beside the way on, and no boss.
 */
export function drawZone(s: Rng, chart: Chart, last = true, water?: readonly [number, number]): { name: string; drawing: string } | null {
  const way = roll(s, [0, 7])
  const g = new Ground()
  for (const [name, place] of Object.entries(chart.places)) if (!g.set(s, name, place, way)) return null
  // On open ground only what lies apart has a way of its own that can be told from the ground.
  const wide = (to: string) => roll(s, chart.open && 'KNV'.includes(to) ? [4, 5] : chart.wide)
  for (const [from, to, spare] of chart.links.split(' ')) if (!g.cut(s, from, to, wide(to), 32) && !spare) return null
  if (chart.open) g.wear(s, 'KNV')
  g.tidy()
  if (!g.ends('K')) return null
  const { own } = g
  const place = (name: string) => g.places.find((p) => p.name === name)!
  const cells = (name: string) => g.cells(place(name))
  const marks = new Map<number, string>()
  const wall = (c: number) => own[c] === 0
  /** Whether this many cells either way are floor. */
  const roomy = (c: number, r: number) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (wall(c + a + b * W)) return false; return true }
  const put = (mark: string, all: number[]) => { const at = all.find((c) => !marks.has(c)); if (at !== undefined) marks.set(at, mark); return at }

  // The way down first, because its wall changes the ground.
  // On open ground nothing hides it, so it lies as near the camps as it can without waking one, or nobody would see it.
  const about = g.places.flatMap((p) => p.spots.map(({ x, z }) => (p.z + z) * W + p.x + x))
  const off = (c: number) => Math.abs(Math.min(...about.map((spot) => far(spot, c))) - (NOTICED + STRAYS) / CELL - 0.3)
  const holes = shuffled(s, cells('V')).filter((c) => roomy(c, 3))
  const pit = chart.open ? holes.sort((a, b) => off(a) - off(b))[0] : holes[0]
  if (pit === undefined) return null
  for (const by of PARAPET) own[pit + by] = 0
  marks.set(pit, 'V')

  const mouth = place('A')
  const start = (mouth.z + mouth.start!.z) * W + mouth.x + mouth.start!.x
  marks.set(start, 'S')
  const hall = place('K')
  const heart = (hall.z + hall.spots[0].z) * W + hall.x + hall.spots[0].x
  // The region's great beast lies in a hill at one side of the hall, which nobody can walk.
  const lair = chart.open ? shuffled(s, dens(cells('K'), heart, wall))[0] : undefined
  if (chart.open && !lair) return null
  if (lair) { for (const c of lair.ground) own[c] = 0; marks.set(lair.at, lair.out === 'x' ? '>' : 'v') }
  // Before anything is counted in steps, because everyone has to go round them.
  if (lair) g.strew(s, [[pit, 5], [start, 3], [heart, 7], [lair.at, 6], ...g.places.filter((p) => p !== hall).flatMap((p) => p.spots.map(({ x, z }) => [(p.z + z) * W + p.x + x, 3] as const))])
  const steps = g.steps(start)
  const near = (a: number, b: number) => steps[a] - steps[b]

  // Camps change places within their part of the dive, and in each place the first one come to is the first in the list.
  const called = new Map(PARTS.flatMap((part) => { const some = shuffled(s, [...part].slice(0, -1)); return [...part].map((c, i) => [c, some[i] ?? c] as const) }))
  const camps: number[] = []
  for (const p of g.places) {
    const { camps: here = '' } = chart.places[p.name]
    const spots = shuffled(s, p.spots.map(({ x, z }) => (p.z + z) * W + p.x + x)).slice(0, here.length).sort(near)
    spots.forEach((c, i) => { marks.set(c, called.get(here[i]) ?? here[i]); camps.push(c) })
  }

  // The hall: its crowd in the middle, the way out in a wall that faces the camera, as far in as can be, and its keeper before that.
  marks.set(heart, 't')
  const gate = gates(cells('K'), W, wall, 2).filter(({ behind }) => !behind.some((c) => lair?.ground.has(c))).sort((a, b) => steps[b.at] - Math.abs(b.off(heart)) * 2 - steps[a.at] + Math.abs(a.off(heart)) * 2)[0]
  if (!gate) return null
  marks.set(gate.at, 'X')
  const keeper = gate.at + gate.out * 3
  /** Who waits by the way out: the keeper, or the teacher. */
  let whoever = keeper
  if (last) {
    if (!roomy(keeper, 1)) return null
    marks.set(keeper, 'J')
  } else {
    // The teacher is beside the way down, where nobody can miss them, and out of the way of whoever goes straight on.
    const aside = cells('K').filter((c) => { const d = far(c, gate.at); return d >= 3 && d <= 5 && far(c, keeper) >= 2 && far(c, heart) >= 2 && roomy(c, 1) }).sort((a, b) => far(a, gate.at) - far(b, gate.at) || a - b)[0]
    if (aside === undefined) return null
    marks.set((whoever = aside), 'Y')
  }
  const mire = water ? g.flood(s, camps.slice(1), [start, pit, gate.at, whoever, heart, ...camps], water) : new Set<number>()

  // What a camp drops falls where its last one does, so these only have to lie somewhere sensible.
  const beside = (mark: string) => { const [at] = [...marks].find(([, m]) => m === mark)!; return shuffled(s, [1, 2, W, 2 * W, -1, -W, W + 1, W - 1].map((n) => at + n)).filter((c) => !wall(c) && !mire.has(c)) }
  for (const [find, camp] of ['Ea', 'Gd', 'Hp', 'Is', last ? 'DJ' : 'Dt']) if ((camp === 'J' || [...marks.values()].includes(camp)) && put(find, beside(camp)) === undefined) return null
  // The one in plain sight has a wall behind it, for its shrine.
  const trunk = [gate.at]
  while (steps[trunk.at(-1)!]) trunk.push(NEXT.map((n) => trunk.at(-1)! + n).find((c) => steps[c] === steps[trunk.at(-1)!] - 1)!)
  const seen = (a: number, b: number) => {
    const [n, x, z] = [Math.ceil(far(a, b) * 2), (b % W) - (a % W), Math.floor(b / W) - Math.floor(a / W)]
    // As wide as a body on either side, as `sees` asks for.
    for (const side of [-0.37, 0.37]) for (let k = 1; k < n; k++) if (wall(a + Math.round((x * k) / n + (z * side * 2) / n) + Math.round((z * k) / n - (x * side * 2) / n) * W)) return false
    return true
  }
  // From the way on, or from the first camps, which nobody passes by.
  const watched = [...trunk, ...[...marks].filter(([, m]) => 'abc'.includes(m)).map(([c]) => c)]
  const shrine = gates(cells('N'), W, wall, 1).flatMap(({ at, out }) => [1, 2, 3, 4].map((n) => at + n * out)).filter((c) => !wall(c) && !mire.has(c) && watched.some((w) => far(w, c) < 12 && seen(w, c)))
  if (put('F', shuffled(s, shrine)) === undefined) return null
  for (const p of g.places) {
    const corners = shuffled(s, g.cells(p)).filter((c) => !mire.has(c) && NEXT.some((n) => wall(c + n)) && steps[c] > 0 && [...marks.keys()].every((m) => apart(m, c) > (p.name === 'N' ? 1 : 2)))
    corners.sort((a, b) => NEXT.filter((n) => wall(b + n)).length - NEXT.filter((n) => wall(a + n)).length)
    for (let n = chart.places[p.name].orbs ?? 0; n > 0; n--) if (put('+', corners) === undefined) return null
  }
  for (const c of mire) marks.set(c, '~')
  if (lair && !g.light([start, pit, ...camps, ...cells('N')], gate.at, pit, [[pit, 5], [heart, 4.2], [lair.at, 6], ...[...marks.keys()].map((c) => [c, 2.6] as const)], mire, (plan) => beastAt(middle(plan, lair.at), lair.out))) return null
  return { name: chart.name, drawing: g.text(marks) }
}

// ------------------------------------------------------------------ checking

/** What a region's zones can be, and what may differ from one to the next: how many cells of floor there are, and how many steps from start to way out. */
type Land = { charts: Chart[]; room: Span; way: Span }
export const LANDS: Record<RegionId, Land> = {
  // One floor of three, without the side ways.
  crypt: { charts: shorter(CHARTS), room: [1150, 1550], way: [70, 150] },
  works: { charts: OPEN_CHARTS, room: [2300, 3700], way: [80, 190] },
}
/** How near an enemy notices the hero, and how far from the middle of its camp it may stand. */
const [NOTICED, STRAYS] = [9, 4.75]
/** Within this far of a camp there has to be this much floor, in cells, to dodge on. */
const [DODGE, LEAST] = [6.75, 42]

/** Everything that is wrong with a zone, one thing at a time, so the generator can stop at the first. What turns down most, and asks least work, comes early. The tests ask for all of it, of thousands of seeds. */
export function* flaws(area: Area, { room, way: length }: Land = LANDS.crypt): Generator<string> {
  const plan = area.shape as Plan
  const { cols, solid } = plan
  const floor = solid.flatMap((s, c) => (s ? [] : [c]))
  const at = (p: Vec) => cellAt(plan, p)
  const from = (p: Vec, shut = (c: number) => solid[c]) => {
    const steps = new Int32Array(solid.length).fill(-1)
    const queue = [at(p)]
    steps[queue[0]] = 0
    for (let q = 0; q < queue.length; q++) for (const n of [1, cols, -1, -cols]) { const c = queue[q] + n; if (!shut(c) && steps[c] < 0) { steps[c] = steps[queue[q]] + 1; queue.push(c) } }
    return steps
  }
  const steps = from(area.start)
  const { groups, exits: [exit], pit, finds } = area

  if (floor.length < room[0] || floor.length > room[1]) yield 'size'
  const far = steps[at(exit.at)]
  if (far < length[0] || far > length[1]) yield 'length'
  if (floor.some((c) => steps[c] < 0)) yield 'floor nobody can reach'

  // Every part begins, and on the whole lies, further in than the one before.
  const depth = (part: Part) => { const all = groups.filter((g) => g.part === part).map((g) => steps[at(g.at)]); return !all.length ? [Infinity, Infinity] : [Math.min(...all), all.reduce((a, b) => a + b, 0) / all.length] }
  for (const [a, b] of [['way in', 'first crowd'], ['first crowd', 'two ways'], ['first crowd', 'safer'], ['first crowd', 'harder']] as const) if (depth(a).some((d, i) => d >= depth(b)[i])) yield `${b} before ${a}`

  // The way on.
  const back = from(exit.at)
  const way = [at(area.start)]
  while (back[way.at(-1)!] > 0) way.push([1, cols, -1, -cols].map((n) => way.at(-1)! + n).find((c) => back[c] === back[way.at(-1)!] - 1)!)
  // Off the way, but whoever fights the camps along it sees it on the screen.
  const passed = [...way.map((c) => middle(plan, c)), ...groups.filter((g) => ['way in', 'first crowd', 'two ways'].includes(g.part!)).map((g) => g.at)]
  if (!floor.some((c) => { const p = middle(plan, c); return shows(p, pit!, -0.5) && passed.some((o) => dist(o, p) < STRAYS) })) yield 'way down never on the screen'

  // From wherever there is something, and from the middle of anywhere wide.
  const wide = floor.filter((c) => [-3, 0, 3].every((a) => [-3, 0, 3].every((b) => solid[c + a + b * cols] === false)))
  if (unlit(plan, back, [...[area.start, pit!, ...groups.map((g) => g.at), ...finds.map((f) => f.at)].map(at), ...wide], exit.at, bearers(plan, pit!, area.beast)) !== undefined) yield 'nowhere for a fire'

  const quiet = (p: Vec) => groups.every((g) => dist(g.at, p) >= NOTICED + (sees(area, g.at, p) ? STRAYS : 0))
  if (!quiet(area.start)) yield 'a camp at the start'
  if (!quiet(pit!)) yield 'a camp at the way down'

  // Whose sight the way passes through.
  const met = way.map((c) => groups.findIndex((g) => dist(g.at, middle(plan, c)) < NOTICED && sees(area, middle(plan, c), g.at))).filter((g) => g >= 0)
  const parts = [...new Set(met.map((g) => groups[g].part))]
  const order = parts.map((p) => ({ 'way in': 0, 'first crowd': 1, 'two ways': 2, safer: 2, harder: 9, doorkeeper: 3 })[p!])
  if (met[0] !== 0) yield 'past the first fight'
  if (order[0] !== 0 || order.at(-1) !== 3 || order.length < 3 || order.some((o, i) => i && o < order[i - 1]) || !order.includes(1) || !order.includes(2)) yield 'order'
  const aside = Math.min(...way.map((c) => dist(middle(plan, c), pit!)))
  if (aside < 9 || aside > 45) yield 'way down too near or far'

  for (const [i, g] of groups.entries()) {
    if (groups.some((o, j) => j < i && !(o.part === 'doorkeeper' && g.part === 'doorkeeper') && dist(o.at, g.at) < NOTICED && sees(area, o.at, g.at))) yield 'camps too close'
    if (floor.filter((c) => dist(middle(plan, c), g.at) <= DODGE).length < LEAST) yield 'no room to dodge'
  }
  const [lying] = finds.filter((f) => f.after === undefined)
  if (![...way.map((c) => middle(plan, c)), ...groups.filter((g) => g.part === 'way in').map((g) => g.at)].some((p) => dist(p, lying.at) < 18 && sees(area, p, lying.at))) yield 'find out of sight'
  if (narrow(plan).length) yield 'too narrow'
  // Mire is there to be used, never waded through because there is no other way.
  if (plan.mire) {
    const dry = from(area.start, (c) => solid[c] || plan.mire![c])
    if ([exit, ...groups, { at: pit! }, ...finds].some(({ at: p }) => dry[at(p)] < 0)) yield 'a way through mire alone'
    const pools = floor.filter((c) => plan.mire![c]).map((c) => middle(plan, c))
    if (groups.filter((g) => pools.some((p) => dist(p, g.at) < 12)).length <= groups.length / 2) yield 'hardly any mire'
  }
}

/** Whether a place on the floor is on the screen of somebody standing here, with this much to spare past its edge. Half a screen is 11.5 by 6.5 m, seen from above at a slant. */
function shows(from: Vec, to: Vec, past: number) {
  const [x, z] = [to.x - from.x, to.z - from.z]
  return Math.abs(x - z) * Math.SQRT1_2 < 11.5 + past && Math.abs(x + z) * Math.SQRT1_2 < (6.5 + past) / Math.sin((35 * Math.PI) / 180)
}
/** Every place where a fire could stand: in a cell of wall beside floor, and clear of a way down. A beast's ground has two of its own. */
function bearers(plan: Plan, pit: Vec, beast?: Beast) {
  const { cols, solid } = plan
  const walls = solid.flatMap((s, c) => (s && [1, cols, -1, -cols].some((n) => solid[c + n] === false) ? [middle(plan, c)] : [])).filter((f) => dist(f, pit) > 3)
  return beast ? [...walls.filter((p) => !isBeasts(beast, p)), ...beastFires(beast)] : walls
}
/**
 * Fires are how the player finds the way, and stand only on walls and on blocks of four cells or more. So all along every way there must
 * be one of those further on, close to it, and near enough to show. `src/render/kit/fires.ts` lights them. Gives the first cell where there is none.
 */
function unlit(plan: Plan, back: Int32Array, froms: number[], exit: Vec, holds: Vec[]): number | undefined {
  const beside = [1, -1, plan.cols, -plan.cols]
  const next = (c: number) => { for (const n of beside) if (back[c + n] === back[c] - 1) return c + n }
  const seen = new Set<number>()
  /** What showed the way a step before mostly still does. */
  let last: Vec | undefined
  for (let cell of froms) for (; back[cell] > 3 && !seen.has(cell); cell = next(cell)!) {
    seen.add(cell)
    const path = [middle(plan, cell)]
    for (let c = next(cell); c !== undefined && path.length < 26; c = next(c)) path.push(middle(plan, c))
    const [p] = path
    const near = (f: Vec) => {
      // Its light shows before it does.
      if (!shows(p, f, 1.4)) return false
      let least = Infinity
      for (const q of path) least = Math.min(least, dist(q, f))
      return least < 11 && dist(p, f) - least > 0.6
    }
    if (dist(p, exit) <= 13 || (last && near(last))) continue
    last = holds.find(near)
    if (!last) return cell
  }
}

/** Draws a room of a dungeon in one of these sizes, not in a shape already `used`: `S` where the hero comes in, `A` the door out and `1` its fight. */
export function drawRoom(s: Rng, sizes: Size[], used: string[], wet = false): string {
  for (;;) {
    const g = new Ground()
    const size = pick(s, sizes)
    g.set(s, 'K', { size })
    const [room] = g.places
    const shape = `${size} ${room.floor.length}`
    if (used.includes(shape)) continue
    const { own } = g
    const wall = (c: number) => own[c] === 0
    const cells = g.cells(room)
    const from = (c: number) => { let r = 0; while (r < 5 && cells.length && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => !wall(c + (a + b * W) * (r + 1))))) r++; return r }
    const middle = middleOf(room)
    // The fight is where there is most room, the door out in a wall that faces the camera, and the way in as far from both as it can be.
    const fight = cells.reduce((a, b) => (from(b) * 3 - far(b, middle) > from(a) * 3 - far(a, middle) ? b : a))
    const doors = gates(cells, W, wall, 2).filter(({ at }) => far(at, fight) > 4)
    if (!doors.length) continue
    const { at: door } = pick(s, doors)
    const steps = g.steps(door)
    const entries = cells.filter((c) => far(c, fight) > 6.5 && steps[c] > 11 && NEXT.every((n) => !wall(c + n)))
    if (!entries.length) continue
    used.push(shape)
    const start = shuffled(s, entries).slice(0, 4).reduce((a, b) => (steps[b] + far(b, fight) > steps[a] + far(a, fight) ? b : a))
    const pools = wet ? g.flood(s, [fight], [start, door, fight], [1, 120]) : []
    return g.text(new Map([...[...pools].map((c) => [c, '~'] as const), [start, 'S'], [door, 'A'], [fight, '1']]))
  }
}

const middleOf = (p: Placed) => (p.z + (p.rows >> 1)) * W + p.x + (p.cols >> 1)
const far = (a: number, b: number) => Math.hypot((a % W) - (b % W), Math.floor(a / W) - Math.floor(b / W))
const apart = (a: number, b: number) => Math.max(Math.abs((a % W) - (b % W)), Math.abs(Math.floor(a / W) - Math.floor(b / W)))

/** Every cell of floor with a straight wall behind it that faces the camera, this many cells to either side, and rock behind that. */
function gates(cells: number[], cols: number, wall: (c: number) => boolean, wide: number) {
  return cells.flatMap((at) => ([[1, cols], [cols, 1]] as const).flatMap(([out, along]) => {
    for (let n = -wide; n <= wide; n++) if (wall(at + n * along) || !wall(at + n * along - out) || !wall(at + n * along - 2 * out)) return []
    return [{ at, out, behind: [-1, 0, 1].map((n) => at + n * along - out), off: (to: number) => (along === 1 ? (at % cols) - (to % cols) : Math.floor(at / cols) - Math.floor(to / cols)) }]
  }))
}
/**
 * Where the great beast of an open region can lie: a hill that takes the left or the far side of the hall, with floor before it where its head comes out,
 * six cells wide and three deep. The hill is solid, and so is whatever it would hide from the camera. 10 m in the middle stay bare.
 */
function dens(cells: number[], heart: number, wall: (c: number) => boolean) {
  const floor = new Set(cells)
  return ([['x', 1, W], ['z', W, 1]] as const).flatMap(([out, on, along]) => {
    // A little down the screen from the middle of the fight, so that more of it is in view from there.
    const middle = heart + 2 * along
    const ground = new Set<number>()
    /** A cell and what is up the screen from it, as far as something four metres high can hide. */
    const fill = (n: number, u: number) => { for (let k = 0; k < 4; k++) { const c = middle + (n - k) * on + (u - k) * along; if (floor.has(c)) ground.add(c); else if (!wall(c)) return false } return true }
    for (let n = -11; n <= -7; n++) for (let u = -5; u <= 4; u++) if (!fill(n, u)) return []
    for (let n = -6; n <= -4; n++) for (let u = -3; u <= 2; u++) if (!floor.has(middle + n * on + u * along)) return []
    // The hall ends there in one line, or thin strips of floor would be left beside the hill.
    const row = (c: number) => (out === 'x' ? c % W : Math.floor(c / W))
    for (const c of cells) if (row(c) <= row(heart) - 7) ground.add(c)
    return [{ at: middle - 7 * on, out, ground }]
  })
}
