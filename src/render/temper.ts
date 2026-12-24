import * as THREE from 'three'

export const LEVELS = [1, 2, 3, 4, 5] as const
/** How far gear has been tempered. One number for the whole hero, and every level has a look of its own. */
export type Level = (typeof LEVELS)[number]
export const TOP = LEVELS[LEVELS.length - 1]
/** Where each step of the 0 to 9 scale used before now stands. */
const SCALE_OF_TEN: Level[] = [1, 1, 1, 2, 2, 3, 3, 4, 4, 5]
export const fromScaleOfTen = (step: number) => SCALE_OF_TEN[Math.min(9, Math.max(0, Math.round(step) || 0))]

type Finery = {
  name: string
  look: string
  /** From 0, dull and even, to 1, a mirror with white highlights. Crystal clears and glass wakes with it. */
  polish: number
  /** How bright every surface is, and the lights that are part of the set. */
  bright: number
  glow: number
  /** Stars that flash off the plates, each second. */
  stars: number
  /** Bands of colour, and a line of light, that slide over every surface. */
  shimmer: number
  /** Seams alight, and the foot of every plate with them. */
  burn: number
  /** Light that spills past the outline. */
  spill: number
  /** Light on the floor. Much more than this hides attack warnings under the hero. */
  pool: number
  lamp: number
  /** Sparks that lift off armour and weapon, and puffs of dim smoke round the shoulders, cloak and blade, each second. */
  sparks: number
  smoke: number
}
const made = { polish: 0, bright: 0.8, glow: 0.72, stars: 0, shimmer: 0, burn: 0, spill: 0, pool: 0, lamp: 1.8, sparks: 0, smoke: 0 }
const polished = { ...made, polish: 1, bright: 1.22, glow: 1, stars: 5 }
const shimmering = { ...polished, bright: 0.8, shimmer: 1, stars: 1 }
// Half the light of the last level, so that one is a clear step up.
const glowing = { ...shimmering, bright: 0.88, glow: 1.12, shimmer: 0.6, burn: 0.55, spill: 0.4, pool: 0.07, lamp: 2.2 }
const sparking = { ...glowing, bright: 0.95, glow: 1.4, shimmer: 0.55, burn: 1.2, spill: 0.95, pool: 0.17, lamp: 2.7, sparks: 150, smoke: 14 }
/**
 * Everything a level changes. Each keeps what came before and adds one thing. The shaders and `shine.ts` only read their row, and
 * none of them asks which level it is.
 */
export const TEMPER: Record<Level, Finery> = {
  1: { name: 'As made', look: 'Dull and plain, straight from the forge', ...made },
  2: { name: 'Polished', look: 'Mirror bright, with light flashing off every plate', ...polished },
  3: { name: 'Shimmering', look: 'Bands of light and colour slide over the metal', ...shimmering },
  4: { name: 'Glowing', look: 'Armour and weapon give off a light of their own', ...glowing },
  5: { name: 'Exalted', look: 'Sparks and faint smoke lift off armour and weapon', ...sparking },
}

/** The hero's row of the table, for the shaders. One set of values, and the hero is the only writer. */
export const lit = {
  uPolish: { value: 0 }, uBright: { value: 1 }, uGlow: { value: 1 }, uShimmer: { value: 0 }, uBurn: { value: 0 }, uSpill: { value: 0 }, uPool: { value: 0 },
  /** The light the hero gives off, and the light in the seams. */
  uTint: { value: new THREE.Color() }, uSeam: { value: new THREE.Color() },
}
/** Tempers the hero. It only sets uniforms, so it never compiles a shader. */
export function temper(level: Level, own: THREE.ColorRepresentation, aura: THREE.ColorRepresentation) {
  const row = TEMPER[level]
  lit.uPolish.value = row.polish
  lit.uBright.value = row.bright
  lit.uGlow.value = row.glow
  lit.uShimmer.value = row.shimmer
  lit.uBurn.value = row.burn
  lit.uSpill.value = row.spill
  lit.uPool.value = row.pool
  // Armour that gives off no light of its own only catches the set's.
  lit.uTint.value.set(row.spill ? aura : own)
  lit.uSeam.value.set(own)
  return row
}
