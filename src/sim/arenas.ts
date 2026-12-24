import type { Arena } from './run.ts'

/** Screen-relative placement: r = right, d = away from the camera. */
const at = (r: number, d: number, size: number) => ({ x: (r - d) * Math.SQRT1_2, z: (-r - d) * Math.SQRT1_2, r: size })

export type ArenaId = 'crypt' | 'reliquary' | 'wilds'
export const ARENAS: Record<ArenaId, Arena> = {
  crypt: {
    radius: 10.5, front: 7.2,
    roster: { husk: 1, acolyte: 2, brute: 3, bulwark: 4, bloat: 6, choir: 8 },
    blockers: [at(0, 0, 3.1), at(-5.4, 4.6, 0.95), at(5.4, 4.6, 0.95), at(-7, -1.6, 0.95), at(7, -1.6, 0.95), at(-3.6, -7, 0.9), at(4.8, -6.4, 0.9)],
  },
  reliquary: {
    radius: 9.6, front: 7.2,
    roster: { husk: 1, mite: 2, acolyte: 3, ram: 4, choir: 5, bulwark: 7 },
    blockers: [at(0, 4.4, 2), at(-6.6, 2.6, 0.9), at(6.6, 2.6, 0.9), at(-7.2, -2.6, 0.7), at(7.2, -2.6, 0.7)],
  },
  wilds: {
    radius: 10.5, front: 7.2,
    roster: { husk: 1, mite: 2, brute: 3, bloat: 4, ram: 6, acolyte: 7 },
    blockers: [at(5.2, 3.6, 3.1), at(-5.8, 4.4, 2.5), at(-8.4, -1.6, 0.8), at(-2.8, -6.6, 0.8), at(1, 8, 1.4), at(7.8, -3, 1.1)],
  },
}
