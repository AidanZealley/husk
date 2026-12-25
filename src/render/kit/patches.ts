import { type Layer, LAYERS, type Piece } from './kit.ts'

/** Pieces are kept in square patches of this many metres, and whole patches come and go. */
const PATCH = 6
/** How far from the middle of the view pieces are drawn: away from the camera, and toward it, where tall things reach up into view. */
const [BACK, FRONT] = [14, 17]
/** And to either side, on the widest screen. */
export const WIDEST = 19
/** Most pieces of each layer near the view at once. `test/kit.test.ts` walks every area to check. */
export const MOST: Record<Layer, number> = { wall: 1250, stone: 420, slab: 2100, glow: 240, round: 420, leaf: 420, blade: 900 }

export type Patch = { x: number; z: number; at: Record<Layer, Float32Array>; color: Record<Layer, Float32Array> }

/** Sorts pieces into patches, ready to be copied. */
export function patches(pieces: readonly Piece[]): Patch[] {
  const sorted = new Map<string, Piece[]>()
  for (const p of pieces) {
    const key = [p.at.elements[12], p.at.elements[14]].map((v) => Math.floor(v / PATCH)).join()
    if (!sorted.has(key)) sorted.set(key, [])
    sorted.get(key)!.push(p)
  }
  return [...sorted].map(([key, all]) => {
    const [x, z] = key.split(',').map((v) => (Number(v) + 0.5) * PATCH)
    const each = (f: (own: Piece[]) => number[]) => Object.fromEntries(LAYERS.map((l) => [l, new Float32Array(f(all.filter((p) => p.layer === l)))])) as Record<Layer, Float32Array>
    return { x, z, at: each((own) => own.flatMap((p) => p.at.elements)), color: each((own) => own.flatMap((p) => p.color.toArray())) }
  })
}

export function isNear(p: { x: number; z: number }, focus: { x: number; z: number }, side = WIDEST) {
  const [x, z] = [p.x - focus.x, p.z - focus.z]
  const [r, d] = [(x - z) * Math.SQRT1_2, -(x + z) * Math.SQRT1_2]
  return Math.abs(r) < side + PATCH / 2 && d < BACK + PATCH / 2 && d > -FRONT - PATCH / 2
}
