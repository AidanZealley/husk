import * as THREE from 'three'

const X = new THREE.Vector3()
const Y = new THREE.Vector3()
const Z = new THREE.Vector3()
const M = new THREE.Matrix4()

/** Points an object's +Z from one place to another, with its +Y as close to `up` as possible. */
export function aim(o: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, up: THREE.Vector3) {
  o.position.copy(from)
  Z.subVectors(to, from).normalize()
  X.crossVectors(up, Z)
  if (X.lengthSq() < 1e-6) X.set(1, 0, 0)
  X.normalize()
  Y.crossVectors(Z, X)
  o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z))
}

const D = new THREE.Vector3()
const P = new THREE.Vector3()
const J = new THREE.Vector3()

/** Two-bone limb: places both bones so the end reaches the target, bending toward `pole`. Returns the end point. */
export function reach(upper: THREE.Object3D, lower: THREE.Object3D, root: THREE.Vector3, target: THREE.Vector3, a: number, b: number, pole: THREE.Vector3, slack = 0.005) {
  D.subVectors(target, root)
  const d = Math.min(a + b - slack, Math.max(0.08, D.length()))
  D.normalize()
  const along = (a * a - b * b + d * d) / (2 * d)
  const out = Math.sqrt(Math.max(0, a * a - along * along))
  P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize()
  J.copy(root).addScaledVector(D, along).addScaledVector(P, out)
  const end = root.clone().addScaledVector(D, d)
  aim(upper, root, J, pole)
  aim(lower, J, end, pole)
  return end
}

export const mix = (a: number, b: number, k: number) => a + (b - a) * k
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (k: number) => k * k * (3 - 2 * k)
/** Progress of `t` through a span. */
export const span = (t: number, from: number, to: number) => clamp01((t - from) / (to - from))
