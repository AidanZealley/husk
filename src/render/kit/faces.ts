import type { DoorStyle } from '../doors.ts'
import type { Kit, Layer, Turn } from './kit.ts'

/** What the parts of every region are built with: where a face or a block is, and how to put something on it. No colours, and nothing with a look of its own. */

/** The side of a wall that faces the camera. `u` runs along it, `n` out of it, and both are 0 in the middle of its cell's edge. */
export type Face = { x: number; z: number; out: 'x' | 'z' }
export const spot = (f: Face, u: number, n: number) => (f.out === 'z' ? [f.x + u, f.z + n] : [f.x + n, f.z - u])
/** Which way a face looks, as a turn. */
export const yawOf = (f: Face) => (f.out === 'z' ? 0 : Math.PI / 2)
/** A box on a face: `w` along it, `d` out of it. */
export function on(kit: Kit, layer: Layer, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, turn?: Turn) {
  const [x, z] = spot(f, u, n)
  if (!turn && f.out === 'x') return kit.put(layer, x, y, z, d, h, w, color)
  return kit.put(layer, x, y, z, w, h, d, color, turn && [turn[0], turn[1] + yawOf(f), turn[2]])
}
export const lit = (kit: Kit, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, power: number, lean = 0) => {
  const [x, z] = spot(f, u, n)
  kit.glow(x, y, z, w, h, d, color, power, [0, yawOf(f), lean])
}
/** Hangs the leaves of a way out, a little way into the wall. They go into the floor or the frame, so what is behind them has to stay clear. */
export function hang(kit: Kit, f: Face, style: DoorStyle, w: number, h: number, light: string, exit: number) {
  const [x, z] = spot(f, 0, -1)
  kit.door({ x, y: 0, z, yaw: yawOf(f), w, h, style, light, exit })
}
/** A pointed arch lying flat on a face, `w` wide and `h` high. */
export function arch(kit: Kit, f: Face, w: number, h: number, thick: number, n: number, color: string, glow = 0) {
  const spring = h - w * 0.87
  const bit = (u: number, y: number, long: number, lean: number) => {
    if (glow) lit(kit, f, u, y, n, thick, long, thick, color, glow, lean)
    else on(kit, 'stone', f, u, y, n, thick, long, thick * 1.2, color, [0, 0, lean])
  }
  for (const s of [-1, 1]) {
    bit((s * w) / 2, spring / 2, spring, 0)
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 3)
      bit(s * (w * Math.cos(a) - w / 2), spring + w * Math.sin(a), (w * Math.PI) / 12 + 0.05, s * a)
    }
  }
}

/** The middles of the cells of a block that stands free in a room. */
export type Spots = { x: number; z: number }[]
/** The cell of a block nearest the camera, where something tall hides nothing, and the one furthest to the right on the screen. */
export const front = (cells: Spots) => cells.reduce((a, b) => (b.x + b.z > a.x + a.z ? b : a))
export const right = (cells: Spots) => cells.reduce((a, b) => (b.x - b.z > a.x - a.z ? b : a))

/** Posts stand on the corner of their block nearest the camera, where they hide nothing. */
export const POST = 0.36
/** How high on a post its lantern sits. */
export const LANTERN = 0.95
