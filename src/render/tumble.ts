import * as THREE from 'three'
import { AIR, HERO_UP, ROLLED, STIRS, UP } from '../sim/thrown'
import { mix, smooth, span } from './rig'

/** How a body that was thrown turns over. It goes over its own middle, and rests on whatever part of it is lowest, so it rolls along the floor and never through it. */

/** How far over someone lies who stands upright: on their front, a little short of it because nobody is that flat. */
export const FLAT = 1.4
const whole = Math.PI * 2
/** How far over an enemy is: head first through the air, over once more if it came fast, then as far over as it lies, then up the shorter way. */
export function foeOverBy(t: number, fast: boolean, bowled: boolean, lies: number) {
  const flat = lies + (fast ? whole : 0)
  const lands = bowled ? 0 : fast ? 2.4 : 1
  if (t < AIR) return lands * (t / AIR) ** 1.3
  if (t < STIRS) return mix(lands, flat, 1 - (1 - span(t, AIR, ROLLED)) ** 2)
  return mix(flat, Math.round(flat / whole + 0.1) * whole, smooth(span(t, STIRS, UP)))
}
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
