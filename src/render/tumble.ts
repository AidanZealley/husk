import * as THREE from 'three'
import { AIR, HERO_UP, ROLLED, UP } from '../sim/thrown'
import { mix, smooth, span } from './rig'

/** How a body that was thrown turns over. It goes over its own middle, and rests on whatever part of it is lowest, so it rolls along the floor and never through it. */

const whole = Math.PI * 2
/** How far over an enemy is: head first through the air, further if it came fast, and then the rest of the way round on to its feet. */
export function foeOverBy(t: number, fast: boolean, bowled: boolean) {
  const lands = bowled ? 0 : fast ? 2.4 : 1
  return t < AIR ? lands * (t / AIR) ** 1.3 : mix(lands, whole, 1 - (1 - span(t, AIR, ROLLED)) ** 1.6)
}
/** When it begins to shake itself, and when it is done. */
const SHAKES = [1.12, 1.88] as const
/** How hard it shakes: nothing at first, while it finds its feet, and then less and less. */
export const shakes = (t: number) => { const k = span(t, ...SHAKES); return Math.min(1, k * 6) * (1 - k) ** 0.7 }
/** How low it still crouches from the landing. */
export const crouches = (t: number) => 1 - smooth(span(t, SHAKES[0], UP))
/** A hero tucks in and comes up out of the roll. */
export const heroOverBy = (t: number) => (t < AIR ? 0.5 * (t / AIR) ** 2 : mix(0.5, whole, smooth(span(t, AIR, HERO_UP))))

const [axis, turn, off] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
/** Which turn that is, and by how much it moves a body whose feet were at nought. `half` is how high its middle is, and `deep` how thick it is when it lies. */
export function tumble(way: number, over: number, half: number, deep: number) {
  turn.setFromAxisAngle(axis.set(Math.cos(way), 0, -Math.sin(way)), over)
  off.set(0, -half, 0).applyQuaternion(turn)
  off.y += Math.hypot(Math.cos(over) * half, Math.sin(over) * deep)
  return { turn, off }
}
