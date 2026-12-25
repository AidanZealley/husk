import * as THREE from 'three'
import { cyl, part } from '../../parts'
import { reach } from '../../rig'
import { A, B, type Body, bone, type Design, piece, point, type Part, type Pose, v } from '../kit'

/** What the creatures of the Overgrown Works are made of, and how the ones on four legs stand. */

const paint = (color: string, glow = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow) })
/**
 * Cold and mostly pale, because the hero who comes here wears brown: Leather, then Hound. Verdigris and dark iron carry the shape, tin and bone its
 * edges. Moss only lies on top, because the floor is moss too. The one warm thing on any of them is what burns in it.
 */
export const plate = paint('#4f9c8c')
export const hull = paint('#34474a')
export const iron = paint('#4c5f68')
export const soot = paint('#232b30')
export const tin = paint('#aebbb0')
export const bone_ = paint('#e6d9b0')
export const moss = paint('#6d9634')
export const fern = paint('#3f6627')
export const amber = paint('#ffae34', 2.6)
export const cinder = paint('#ff7a1e', 2.2)

export const cone = (r: number, h: number, n = 4) => new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0)
export const ball = (r: number, x = 1, y = 1, z = 1, detail = 1) => new THREE.IcosahedronGeometry(r, detail).scale(x, y, z)
export const ring = (r: number, tube: number, n = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 5, n, arc)
/** A clump of moss in flat broken pieces, lying on whatever faces up. */
export const cushion = (g: THREE.Object3D, r: number, x: number, y: number, z: number, flat = 0.34) => {
  for (const [i, [dx, dz, k]] of ([[0, 0, 1], [0.8, 0.35, 0.62], [-0.7, 0.5, 0.55], [0.25, -0.85, 0.6], [-0.6, -0.6, 0.45]] as const).entries())
    part(g, ball(r * k, 1.2, flat, 1, 0), i % 2 ? fern : moss, x + dx * r, y - (dx * dx + dz * dz) * r * 0.22, z + dz * r, [dz * 0.3, i * 1.3, -dx * 0.3])
}
/** A bar from one place to another, for whatever is bent: a branch, a tusk, a root. */
export const stick = (g: THREE.Object3D, a: Point, b: Point, r: number, to: number, m: THREE.Material, n = 5) => {
  const [from, end] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = end.clone().sub(from)
  const mesh = part(g, cyl(to, r, way.length() + r * 0.6, n), m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())
}
type Point = [number, number, number]
/** The same along several places, thinner towards the end. */
export const crook = (g: THREE.Object3D, at: Point[], r: number, to: number, m: THREE.Material, n = 5) => {
  for (let i = 1; i < at.length; i++) stick(g, at[i - 1], at[i], r + ((to - r) * (i - 1)) / (at.length - 1), r + ((to - r) * i) / (at.length - 1), m, n)
}
/** Two narrow eyes under a slant of plate, `out` from the middle. */
export const glare = (g: THREE.Object3D, out: number, y: number, z: number, size: number, brow: THREE.Material) => {
  for (const s of [-1, 1]) {
    part(g, new THREE.BoxGeometry(size * 1.5, size * 0.8, size), amber, s * out, y, z, [0, s * 0.35, s * 0.3])
    part(g, new THREE.BoxGeometry(size * 2.5, size * 0.7, size * 1.7), brow, s * out, y + size * 0.85, z, [0.2, s * 0.35, s * 0.42])
  }
}
/** The teeth of a gear, round an axle along X. */
export const teeth = (g: THREE.Object3D, r: number, n: number, size: [number, number, number], m: THREE.Material) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    part(g, new THREE.BoxGeometry(...size), m, 0, Math.sin(a) * r, Math.cos(a) * r, [-a, 0, 0])
  }
}

// -------------------------------------------------------------------- on four legs

type Leg = { thigh: number; shin: number; out: number; at: number; knee: THREE.Vector3; drop?: number }
export type Frame = {
  hind: Leg
  fore: Leg
  /** Where the neck leaves the chest, and how long it is. The head is at the end of it, `el` up and `az` round. */
  neck: [y: number, z: number, length: number]
}

/** The first joints of anything on four legs, in the order its pieces have to be in. */
export function beast(l: Frame, more?: (p: Pose, b: Body, bones: THREE.Object3D[]) => void) {
  return (p: Pose, b: Body, bones: THREE.Object3D[]) => {
    const [rump, chest, neck, head, thighR, thighL, shinR, shinL, armR, armL, foreR, foreL] = bones
    // It bends in the middle: the twist sends its front one way and its rump the other.
    chest.position.set(p.hipX, p.hipY, p.hipZ)
    chest.rotation.set(p.lean, p.yaw + p.twist * 0.35, p.roll, 'YXZ')
    chest.updateMatrix()
    rump.position.copy(chest.position)
    rump.rotation.set(p.lean * 0.7, p.yaw - p.twist * 0.8, p.roll * 0.5, 'YXZ')
    rump.updateMatrix()
    const [y, z, length] = l.neck
    const way = p.yaw + p.twist * 0.35
    const from = v(0, y, z).applyMatrix4(chest.matrix)
    point(neck, from, way + p.az, p.el)
    head.position.copy(from).addScaledVector(B, length)
    head.rotation.set(p.nod, way + p.look, p.cock, 'YXZ')
    const turn = (a: number, x: number, y: number, z: number) => B.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a))
    const { hind, fore } = l
    reach(thighR, shinR, A.set(-hind.out, hind.drop ?? 0, hind.at).applyMatrix4(rump.matrix), turn(p.yaw - p.twist * 0.8, p.frx, p.fry, p.frz), hind.thigh, hind.shin, hind.knee)
    reach(thighL, shinL, A.set(hind.out, hind.drop ?? 0, hind.at).applyMatrix4(rump.matrix), turn(p.yaw - p.twist * 0.8, p.flx, p.fly, p.flz), hind.thigh, hind.shin, hind.knee)
    reach(armR, foreR, A.set(-fore.out, fore.drop ?? 0, fore.at).applyMatrix4(chest.matrix), turn(p.yaw, p.rx, p.ry, p.rz), fore.thigh, fore.shin, fore.knee)
    reach(armL, foreL, A.set(fore.out, fore.drop ?? 0, fore.at).applyMatrix4(chest.matrix), turn(p.yaw, p.lx, p.ly, p.lz), fore.thigh, fore.shin, fore.knee)
    more?.(p, b, bones)
  }
}
/** The upper and lower half of a pair of legs, thicker at the top, with whatever it stands on. */
export const leg = (l: Leg, front: boolean, thick: [number, number, number], m: THREE.Material, foot: (g: THREE.Group, at: number) => void): Part[] => [
  ...piece(front, (g) => { bone(g, l.thigh, thick[0], thick[1], m); part(g, ball(thick[0] * 1.25), m, 0, 0, 0.02) }, true),
  ...piece(front, (g) => { bone(g, l.shin, thick[1], thick[2], m); foot(g, l.shin) }, true),
]
/** Hangs one part from another by a hinge. */
export const hinge = (o: THREE.Object3D, from: THREE.Object3D, x: number, y: number, z: number, rx: number, ry = 0, rz = 0) => {
  from.updateMatrix()
  o.position.set(x, y, z).applyMatrix4(from.matrix)
  o.rotation.set(rx, ry, rz)
  o.quaternion.premultiply(from.quaternion)
}

/** A creature that only stands there, until its moves are made. */
export const still = (rest: Pose): Pick<Design, 'painted' | 'rest' | 'windup' | 'after' | 'rise' | 'daze' | 'walk'> => ({ painted: true, rest, windup: [[0, rest], [1, rest]], after: [[0, rest], [1, rest]], rise: [[0, rest], [1, rest]], daze: rest, walk() {} })
export const rod = (r: number, h: number, n = 6) => cyl(r, r, h, n)
