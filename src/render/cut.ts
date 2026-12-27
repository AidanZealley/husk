import * as THREE from 'three'
import { CELL } from '../sim/area'
import { HIGH } from '../sim/levels'
import type { Vec } from '../sim/math'
import { boneParts, STONE } from './kit/parts'
import { rng } from './view'

/** Cut once when a place is built. Standing, flying and rebuilding all draw the same pieces. */
function piece(home: THREE.Vector3, size: THREE.Vector3, color: string, rest = new THREE.Quaternion()) {
  return { home, size, color, rest, at: home.clone(), turn: rest.clone() }
}
export type Piece = ReturnType<typeof piece>

/** Break two courses at uneven intervals. Leave short caps on the upper course to key into the next length. */
export function masonry(id: number, at: Vec, out: Vec, color: string) {
  const roll = rng(id)
  const seam = 0.26 + roll() * 0.12
  const stones: Piece[] = []
  for (const upper of [false, true]) {
    const joints = upper ? [0, 0.12 + roll() * 0.08, 0.41 + roll() * 0.18, 0.8 + roll() * 0.08, 1] : [0, 0.23 + roll() * 0.19, 0.57 + roll() * 0.2, 1]
    for (let i = 1; i < joints.length; i++) {
      const [a, b] = [joints[i - 1], joints[i]]
      const u = (a + b - 1) * CELL / 2
      const w = (b - a) * CELL - 0.052
      const h = (upper ? 0.67 - seam + (roll() - 0.5) * 0.09 : seam) - 0.039
      const d = 0.25 + roll() * 0.09
      const home = new THREE.Vector3(at.x - out.x * 0.17 + out.z * u, HIGH + (upper ? seam : 0) + h / 2, at.z - out.z * 0.17 + out.x * u)
      stones.push(piece(home, new THREE.Vector3(out.x ? d : w, h, out.x ? w : d), color))
    }
  }
  return stones
}

/** A dark glaze, because plain clay is lost against a firelit floor. Revolve a potter's profile. Split the hollow shell along its facets and across the changes in slope. */
export function urn(id: number, at: Vec, floor: number) {
  const roll = rng(id)
  const pieces: Piece[] = []
  const scale = 0.85 + roll() * 0.35
  const profile = [[0.04, 0.19], [0.44, 0.34], [0.7, 0.16], [0.83, 0.19]]
  const sides = 6
  for (let i = 0; i < sides; i++) {
    const yaw = i * 2 * Math.PI / sides
    const seam = (roll() - 0.5) * 0.09
    for (let j = 1; j < profile.length; j++) {
      const [bottom, a] = profile[j - 1], [top, b] = profile[j]
      const h = (top - bottom + (j === 1 ? seam : j === 2 ? -seam : 0)) * scale
      const r = (a + b) * scale / 2
      const y = (bottom + top + (j <= 2 ? seam : 0)) * scale / 2
      const home = new THREE.Vector3(at.x + r * Math.sin(yaw), floor + y, at.z + r * Math.cos(yaw))
      const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2((b - a) * scale, h), yaw, 0, 'YXZ'))
      pieces.push(piece(home, new THREE.Vector3(r * 1.12, Math.hypot(h, (b - a) * scale), 0.065), ['#4a3f74', '#3a3160', '#f0d8a4'][j - 1], rest))
    }
  }
  return pieces
}

/** Split the oak post along its grain, with a different break across each strip. */
export function stand(id: number, at: Vec, floor: number) {
  const roll = rng(id)
  const box = (x: number, y: number, w: number, h: number, d: number, color: string) =>
    piece(new THREE.Vector3(at.x + x, floor + y, at.z), new THREE.Vector3(w, h, d), color)
  const pieces = [box(0, 0.08, 0.44, 0.16, 0.4, '#775239'), box(0, 1.02, 0.66, 0.1, 0.32, '#b98a48')]
  for (const side of [-1, 0, 1]) {
    const split = 0.4 + roll() * 0.38
    for (const [a, b] of [[0.16, split], [split, 0.97]]) pieces.push(box(side * 0.07, (a + b) / 2, 0.07, b - a, 0.16, '#945e39'))
    const h = side ? 0.24 : 0.4
    pieces.push(box(side * 0.22, 1.07 + h / 2, 0.13, h, 0.13, '#ffe2a1'))
  }
  return pieces
}

/** The same bones the Crypt leaves on its floor, crossed in a heap. */
function heap(id: number, at: Vec, floor: number) {
  const roll = rng(id)
  const bones: Piece[] = []
  for (let i = 0; i < 6; i++) {
    const yaw = roll() * Math.PI
    const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0))
    boneParts(at.x + (roll() - 0.5) * 0.38, at.z + (roll() - 0.5) * 0.35, yaw, (x, z, w, h, d) => {
      bones.push(piece(new THREE.Vector3(x, floor + 0.06 + i * 0.066, z), new THREE.Vector3(w, h, d), STONE.bone, rest))
    })
  }
  return bones
}

export const clutter = { clay: urn, wood: stand, bone: heap }
