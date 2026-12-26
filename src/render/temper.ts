import * as THREE from 'three'
import { type Level, LEVELS, TOP } from './gear/look'

export { type Level, LEVELS, TOP }

type Finery = {
  name: string
  look: string
  /** From 0, dull and even, to 1, a mirror with white highlights. Crystal clears and glass wakes with it. */
  polish: number
  /** How much leather, hide and cloth catch the light where they face it, in their own colour. Metal has its reflections for that. */
  sheen: number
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
  /** Specks of light that hang in the air round the hero, each second. They drift, and never flicker or climb like sparks. */
  motes: number
  /** What the hero leaves behind when they move, and only then. Puffs of dim haze for each metre, and how strongly thin threads of light show. */
  haze: number
  threads: number
}
const made = { polish: 0, sheen: 0, bright: 0.8, glow: 0.72, stars: 0, shimmer: 0, burn: 0, spill: 0, pool: 0, lamp: 1.8, motes: 0, haze: 0, threads: 0 }
const polished = { ...made, polish: 1, sheen: 1, bright: 1.22, glow: 1, stars: 1.2 }
// The bands of light take the place of the sheen from here on.
const shimmering = { ...polished, sheen: 0, bright: 0.8, shimmer: 1, stars: 1 }
const glowing = { ...shimmering, bright: 0.88, glow: 1.12, shimmer: 0.6, burn: 0.55, spill: 0.4, pool: 0.07, lamp: 2.2 }
/** The light of the level before and a little more. What is new is in the air round the hero. */
const alive = { ...glowing, bright: 0.94, glow: 1.25, burn: 0.8, spill: 0.58, pool: 0.1, lamp: 2.4 }
/**
 * On trial until Aidan picks: two ways the last level can look. A hangs many motes in the air and leaves a dim haze. B has a few motes, and
 * two threads of light that follow a moving hero. Then only one row is left, and `ExaltedWay` and `exalted` go.
 */
export type ExaltedWay = 'a' | 'b'
const EXALTED: Record<ExaltedWay, Finery> = {
  a: { name: 'Exalted', look: 'Motes of light drift round you, and a haze stays where you ran', ...alive, motes: 22, haze: 3 },
  b: { name: 'Exalted', look: 'Threads of light follow you when you move, among a few motes', ...alive, motes: 7, threads: 1 },
}
/** The one place that says which is being tried. The page sets it from its settings. */
export const exalted: { way: ExaltedWay } = { way: 'b' }
/**
 * Everything a level changes. Each keeps what came before and adds one thing. The shaders and `shine.ts` only read their row, and
 * none of them asks which level it is.
 */
export const TEMPER: Record<Level, Finery> = {
  1: { name: 'As made', look: 'Dull and plain, straight from the forge', ...made },
  2: { name: 'Polished', look: 'Clean and bright, with a small glint now and then', ...polished },
  3: { name: 'Shimmering', look: 'Bands of light and colour slide over the metal', ...shimmering },
  4: { name: 'Glowing', look: 'Armour and weapon give off a light of their own', ...glowing },
  get 5() { return EXALTED[exalted.way] },
}

/** Seconds the light gathers before it comes, in the show for reaching the last level, and until it has settled again. */
export const [GATHER, SETTLED] = [0.5, 2]

export const LYING = 3.25
/**
 * One hero's row of the table, for the shaders. That hero's view is the only writer. `uMark` is what their pixels write to alpha:
 * 2 for the hero whose light spills past their outline, 3 for one who stands beside them, and 4 for a boss, which is no hero but is painted with
 * the same material. `LYING` is for what lies about to be picked up, which has a pale rim all round. `uGone` burns the body away.
 */
export const newLit = (mark = 2) => ({
  uPolish: { value: 0 }, uSheen: { value: 0 }, uBright: { value: 1 }, uGlow: { value: 1 }, uShimmer: { value: 0 }, uBurn: { value: 0 }, uSpill: { value: 0 }, uPool: { value: 0 },
  /** The light the hero gives off, and the light in the seams. */
  uTint: { value: new THREE.Color() }, uSeam: { value: new THREE.Color() },
  uMark: { value: mark }, uGone: { value: 0 },
  /** A line of light that runs up them as they pick something up: how much of the way is left, and how bright it is. */
  uGlint: { value: new THREE.Vector2() },
})
export type Lit = ReturnType<typeof newLit>
/** The player's own, which the pipeline reads too. */
export const lit = newLit()
/** Tempers a hero. It only sets uniforms, so it never compiles a shader. */
export function temper(level: Level, own: THREE.ColorRepresentation, aura: THREE.ColorRepresentation, to: Lit) {
  const row = TEMPER[level]
  to.uPolish.value = row.polish
  to.uSheen.value = row.sheen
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
