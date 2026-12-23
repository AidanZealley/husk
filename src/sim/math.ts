export type Vec = { x: number; z: number }

export const wrap = (a: number) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI
export const turn = (from: number, to: number, k: number) => from + wrap(to - from) * Math.min(1, Math.max(0, k))
export const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.z - b.z)

/** One step of a mulberry32 stream whose state lives in the run, so a run replays from its seed. */
export function random(s: { rng: number }) {
  s.rng = (s.rng + 0x6d2b79f5) | 0
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
