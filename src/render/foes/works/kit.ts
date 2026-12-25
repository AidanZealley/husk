import * as THREE from 'three'
import { cyl, part } from '../../parts'
import { reach } from '../../rig'
import { A, B, type Body, bone, type Design, piece, point, type Part, type Pose, v } from '../kit'

/** What the creatures of the Overgrown Works are made of, and how the ones on four legs stand. */

const paint = (color: string, glow = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow) })
/** Rust and iron carry the shape, tin and bone its edges. Moss only lies on top, because the floor is moss too. */
export const rust = paint('#b4602c')
export const burnt = paint('#6b3219')
export const iron = paint('#39464d')
export const tin = paint('#b9c4b8')
export const bone_ = paint('#e6d9b0')
export const moss = paint('#86b03a')
export const fern = paint('#4f7d2c')
export const amber = paint('#ffae34', 2.6)
export const cinder = paint('#ff7a1e', 2.2)

export const cone = (r: number, h: number, n = 4) => new THREE.ConeGeometry(r, h, n).translate(0, h / 2, 0)
export const ball = (r: number, x = 1, y = 1, z = 1, detail = 1) => new THREE.IcosahedronGeometry(r, detail).scale(x, y, z)
export const ring = (r: number, tube: number, n = 12, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 5, n, arc)
/** A cushion of moss, lying on whatever faces up. */
export const cushion = (g: THREE.Object3D, r: number, x: number, y: number, z: number, flat = 0.42) => {
  part(g, ball(r, 1.15, flat, 1), moss, x, y, z)
  part(g, ball(r * 0.62, 1, flat * 1.2, 1.1), fern, x + r * 0.7, y - 0.02, z - r * 0.55)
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
    const a = p.yaw - p.twist * 0.8
    const turn = (x: number, y: number, z: number) => B.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a))
    const { hind, fore } = l
    reach(thighR, shinR, A.set(-hind.out, hind.drop ?? 0, hind.at).applyMatrix4(rump.matrix), turn(p.frx, p.fry, p.frz), hind.thigh, hind.shin, hind.knee)
    reach(thighL, shinL, A.set(hind.out, hind.drop ?? 0, hind.at).applyMatrix4(rump.matrix), turn(p.flx, p.fly, p.flz), hind.thigh, hind.shin, hind.knee)
    reach(armR, foreR, A.set(-fore.out, fore.drop ?? 0, fore.at).applyMatrix4(chest.matrix), B.set(p.rx, p.ry, p.rz), fore.thigh, fore.shin, fore.knee)
    reach(armL, foreL, A.set(fore.out, fore.drop ?? 0, fore.at).applyMatrix4(chest.matrix), B.set(p.lx, p.ly, p.lz), fore.thigh, fore.shin, fore.knee)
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
export const still = (rest: Pose): Pick<Design, 'rest' | 'windup' | 'after' | 'rise' | 'daze' | 'walk'> => ({ rest, windup: [[0, rest], [1, rest]], after: [[0, rest], [1, rest]], rise: [[0, rest], [1, rest]], daze: rest, walk() {} })
export const rod = (r: number, h: number, n = 6) => cyl(r, r, h, n)
