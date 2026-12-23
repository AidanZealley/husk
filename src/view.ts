import * as THREE from 'three'

// The locked camera. Everything screen-facing (leaves, flames, input) derives from this basis.
const PITCH = THREE.MathUtils.degToRad(35)
export const F = new THREE.Vector3(-Math.cos(PITCH) * Math.SQRT1_2, -Math.sin(PITCH), -Math.cos(PITCH) * Math.SQRT1_2)
export const R = new THREE.Vector3(1, 0, -1).normalize()
export const U = new THREE.Vector3().crossVectors(R, F)

/** Ground position from screen-relative axes: r = right, d = away from the camera. */
export const S = (r: number, d: number): [number, number] => [(r - d) * Math.SQRT1_2, (-r - d) * Math.SQRT1_2]

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
