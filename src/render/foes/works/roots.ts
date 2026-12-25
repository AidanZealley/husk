import * as THREE from 'three'
import { BAND, inGap, waveOf } from '../../../sim/shocks'
import type { Shock } from '../../../sim/run'
import { hash, piece } from '../kit'
import { bone_, crook, fern, hull, soot } from './kit'

/** Roots that come up out of the floor. They are only what a shockwave looks like: the band under them is what hurts. */

/** One of them, a metre tall and bent toward +Z. */
export const root = () => piece(true, (g) => {
  crook(g, [[0, -0.2, -0.1], [0.04, 0.34, -0.06], [-0.03, 0.72, 0.1], [0.02, 1, 0.34]], 0.15, 0.03, hull, 4)
  crook(g, [[0.03, 0.3, -0.06], [0.24, 0.5, -0.02], [0.3, 0.72, 0.14]], 0.07, 0.015, soot, 4)
  crook(g, [[-0.08, -0.1, 0.02], [-0.16, 0.24, 0.08], [-0.1, 0.44, 0.2]], 0.08, 0.02, fern, 4)
  crook(g, [[0.02, 0.92, 0.27], [0.03, 1.06, 0.46]], 0.045, 0.008, bone_, 4)
})[0].geometry

/** How far apart they stand, outward and round, and how far behind the band the last of them are still going down. */
const [OUT, ROUND, BEHIND] = [0.62, 0.85, 0.45]
const UP = new THREE.Vector3(0, 1, 0)
const [at, size, turn, tip] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()]
const SIDE = new THREE.Vector3(1, 0, 0)
const m = new THREE.Matrix4()

/** Every root one shockwave has out of the floor just now. They stand where they stand, and it is their coming up one after another that rolls. */
export function rooted(s: Shock, put: (at: THREE.Matrix4) => void) {
  const { far } = waveOf(s)
  for (let k = Math.max(0, Math.ceil((s.r - BAND - BEHIND - s.from) / OUT)); s.from + k * OUT < Math.min(s.r, far); k++) {
    const r = s.from + k * OUT
    const n = Math.round((r * Math.PI * 2) / ROUND)
    for (let i = 0; i < n; i++) {
      const seed = hash(k * 31 + i + s.id)
      const a = ((i + (k % 2) / 2 + seed * 0.2) / n) * Math.PI * 2
      at.set(s.x + Math.sin(a) * r, 0, s.z + Math.cos(a) * r)
      if (inGap(s, at)) continue
      const out = Math.sin(Math.PI * Math.min(1, (s.r - r) / (BAND + BEHIND))) ** 0.6
      turn.setFromAxisAngle(UP, a + seed * 0.9).multiply(tip.setFromAxisAngle(SIDE, 0.25 + seed * 0.2))
      put(m.compose(at, turn, size.set(1, out * (1 + seed * 0.3), 1)))
    }
  }
}
