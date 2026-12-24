import { dist, type Vec } from './math.ts'
import { type Arena, STEP } from './run.ts'

export const HERO_SIZE = 0.4

export function toward(a: Vec, b: Vec): Vec | null {
  const d = dist(a, b)
  return d < 1e-4 ? null : { x: (b.x - a.x) / d, z: (b.z - a.z) / d }
}
export const unit = (v: Vec) => { const l = Math.hypot(v.x, v.z) || 1; return { x: v.x / l, z: v.z / l } }
export const clampUnit = (v: Vec) => (Math.hypot(v.x, v.z) > 1 ? unit(v) : v)

export function glide(o: { vx: number; vz: number }, want: Vec, speed: number, grip = 1) {
  const k = Math.min(1, STEP * 13 * grip)
  o.vx += (want.x * speed - o.vx) * k
  o.vz += (want.z * speed - o.vz) * k
}

/** Direction to a target that bends around the nearest obstacle in the way. */
export function steer(from: Vec, to: Vec, arena: Arena, size: number): Vec {
  const dir = toward(from, to)
  if (!dir) return { x: 0, z: 0 }
  const far = dist(from, to)
  let best = Infinity
  let out = dir
  for (const b of arena.blockers) {
    const [x, z] = [b.x - from.x, b.z - from.z]
    const along = x * dir.x + z * dir.z
    const off = x * dir.z - z * dir.x
    const clear = b.r + size + 0.15
    if (along <= 0 || along > far || Math.abs(off) >= clear || along - clear > 2.5 || along >= best) continue
    best = along
    // Follow the tangent on whichever side is already closer.
    const d = Math.max(clear, Math.hypot(x, z))
    const a = Math.asin(Math.min(1, clear / d)) * (off > 0 ? -1 : 1)
    const base = Math.atan2(x, z) + a
    out = { x: Math.sin(base), z: Math.cos(base) }
  }
  return out
}

/** Pushes something out of pillars and back inside the arena. */
export function contain(o: Vec, size: number, arena: Arena) {
  for (const b of arena.blockers) {
    const d = dist(o, b) || 1e-3
    if (d >= b.r + size) continue
    o.x = b.x + ((o.x - b.x) / d) * (b.r + size)
    o.z = b.z + ((o.z - b.z) / d) * (b.r + size)
  }
  const d = Math.hypot(o.x, o.z)
  const max = arena.radius - size
  if (d > max) { o.x *= max / d; o.z *= max / d }
  const over = (o.x + o.z) * Math.SQRT1_2 - arena.front
  if (over > 0) { o.x -= over * Math.SQRT1_2; o.z -= over * Math.SQRT1_2 }
}
