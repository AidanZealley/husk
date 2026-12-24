import * as THREE from 'three'
import { type Level, LEVELS, TOP } from './gear/look'

export { type Level, LEVELS, TOP }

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
const polished = { ...made, polish: 1, bright: 1.22, glow: 1, stars: 1.2 }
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
  2: { name: 'Polished', look: 'Mirror bright, with a small glint now and then', ...polished },
  3: { name: 'Shimmering', look: 'Bands of light and colour slide over the metal', ...shimmering },
  4: { name: 'Glowing', look: 'Armour and weapon give off a light of their own', ...glowing },
  5: { name: 'Exalted', look: 'Sparks and faint smoke lift off armour and weapon', ...sparking },
}

/**
 * One hero's row of the table, for the shaders. That hero's view is the only writer. `uMark` is what their pixels write to alpha:
 * 2 for the hero whose light spills past their outline, 3 for one who stands beside them, and 4 for a boss, which is no hero but is painted with
 * the same material. `uGone` burns the body away.
 */
export const newLit = (mark = 2) => ({
  uPolish: { value: 0 }, uBright: { value: 1 }, uGlow: { value: 1 }, uShimmer: { value: 0 }, uBurn: { value: 0 }, uSpill: { value: 0 }, uPool: { value: 0 },
  /** The light the hero gives off, and the light in the seams. */
  uTint: { value: new THREE.Color() }, uSeam: { value: new THREE.Color() },
  uMark: { value: mark }, uGone: { value: 0 },
})
export type Lit = ReturnType<typeof newLit>
/** The player's own, which the pipeline reads too. */
export const lit = newLit()
/** Tempers a hero. It only sets uniforms, so it never compiles a shader. */
export function temper(level: Level, own: THREE.ColorRepresentation, aura: THREE.ColorRepresentation, to: Lit) {
  const row = TEMPER[level]
  to.uPolish.value = row.polish
  to.uBright.value = row.bright
  to.uGlow.value = row.glow
  to.uShimmer.value = row.shimmer
  to.uBurn.value = row.burn
  to.uSpill.value = row.spill
  to.uPool.value = row.pool
  // Armour that gives off no light of its own only catches the set's.
  to.uTint.value.set(row.spill ? aura : own)
  to.uSeam.value.set(own)
  return row
}
