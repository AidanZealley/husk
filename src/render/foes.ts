import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { FoeKind } from '../sim/run'
import type { Body, Pose } from './moves'
import { box, cyl, part } from './parts'
import { aim, reach } from './rig'

type V = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UP = v(0, 1, 0)
const BACK = v(0, 0, -1)

/** One joint of an enemy. Left and right limbs share a mesh but are separate parts. */
export type Part = {
  mesh: THREE.InstancedMesh
  state: THREE.InstancedBufferAttribute
  /** Goes with the top half when a cut kills. */
  upper: boolean
  centre: V
  /** Height of the centre when lying flat. */
  low: number
}
export type Model = {
  parts: Part[]
  /** Turns a pose into where each part is, in the enemy's own space. */
  solve(p: Pose, b: Body, bones: THREE.Object3D[]): void
}
type Make = (g: THREE.BufferGeometry) => { mesh: THREE.InstancedMesh; state: THREE.InstancedBufferAttribute }

/** Joins a hand-built shape into one geometry that carries its own colours. */
function mould(build: (g: THREE.Group) => void) {
  const group = new THREE.Group()
  build(group)
  return mergeGeometries(group.children.map((o) => {
    const { geometry, material, matrix } = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
    o.updateMatrix()
    const g = (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(matrix)
    const { r, g: green, b } = material.color
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [r, green, b]).flat(), 3))
    return g
  }))
}

export function buildModels(look: { color: string; glow: string }, make: Make): Record<FoeKind, Model> {
  // These only carry colour into `mould`. They are never drawn.
  const paint = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c })
  // Bodies are dark so that lamplight cannot wash them into the floor. Only weapons, heads and armour edges are pale.
  const skin = paint(new THREE.Color(look.color).multiplyScalar(0.6))
  const pale = paint(new THREE.Color(look.color).lerp(new THREE.Color('#ffffff'), 0.3))
  const dark = paint(new THREE.Color(look.color).multiplyScalar(0.28))
  const hot = paint(new THREE.Color(look.glow).multiplyScalar(2.4))

  const piece = (upper: boolean, build: (g: THREE.Group) => void, twice = false): Part[] => {
    const g = mould(build)
    g.computeBoundingBox()
    const size = g.boundingBox!.getSize(v())
    const p = { ...make(g), upper, centre: g.boundingBox!.getCenter(v()), low: Math.min(size.x, size.y, size.z) / 2 }
    return twice ? [p, { ...p }] : [p]
  }
  /** A limb segment from the joint along +Z. */
  const bone = (g: THREE.Group, length: number, a: number, b: number, m = dark) => part(g, cyl(b, a, length, 5).rotateX(Math.PI / 2), m, 0, 0, length / 2)

  // ---------------------------------------------------------------- husk: a hollow, broken thing with one huge claw
  const HUSK: Limbs = { thigh: 0.4, shin: 0.42, upper: 0.4, fore: 0.42, hip: 0.15, shoulder: [0.33, 0.44, 0.02], neck: [0, 0.6, 0.12], knee: v(0, 0.3, 1), elbow: v(0.9, 0.75, -0.5) }
  const husk = [
    piece(false, (g) => {
      part(g, box(0.32, 0.2, 0.22), dark)
      part(g, new THREE.ConeGeometry(0.09, 0.34, 4), dark, 0, 0.02, -0.2, [-1.9, 0, 0])
    }),
    piece(true, (g) => {
      part(g, cyl(0.31, 0.14, 0.56, 6).scale(1, 1, 0.72), skin, 0, 0.28, 0)
      part(g, box(0.24, 0.2, 0.08), hot, 0, 0.3, 0.2)
      part(g, box(0.4, 0.07, 0.1), dark, 0, 0.3, 0.215)
      part(g, new THREE.IcosahedronGeometry(0.19, 0), pale, -0.32, 0.5, 0)
      // Snapped machinery along the spine gives a jagged outline from behind.
      for (const [y, l, lean] of [[0.18, 0.32, -1.7], [0.44, 0.52, -1.25]] as const) part(g, new THREE.ConeGeometry(0.1, l, 4), pale, 0.04, y, -0.26, [lean, 0, 0])
    }),
    piece(true, (g) => {
      part(g, new THREE.IcosahedronGeometry(0.2, 0).scale(0.85, 0.9, 1.15), pale, 0, 0.04, 0.04)
      part(g, box(0.27, 0.075, 0.08), hot, 0, 0.05, 0.22)
      part(g, box(0.16, 0.08, 0.2), dark, 0, -0.13, 0.13, [0.35, 0, 0.12])
      part(g, new THREE.ConeGeometry(0.05, 0.36, 4), dark, 0.12, 0.22, -0.1, [-0.8, 0, -0.35])
    }),
    piece(false, (g) => bone(g, HUSK.thigh, 0.11, 0.08), true),
    piece(false, (g) => {
      bone(g, HUSK.shin, 0.085, 0.06, skin)
      part(g, box(0.14, 0.3, 0.09), pale, 0, 0.1, HUSK.shin - 0.02)
    }, true),
    piece(true, (g) => bone(g, HUSK.upper, 0.1, 0.075), true),
    piece(true, (g) => {
      bone(g, HUSK.fore, 0.08, 0.12, skin)
      part(g, box(0.17, 0.17, 0.12), hot, 0, 0, HUSK.fore - 0.04)
    }),
    piece(true, (g) => {
      bone(g, HUSK.fore, 0.075, 0.06)
      for (const x of [-0.08, 0.08]) part(g, new THREE.ConeGeometry(0.05, 0.28, 4).rotateX(Math.PI / 2), pale, x, 0, HUSK.fore + 0.1)
    }),
    // The claw's edge faces down (-Y), so it leads the cut.
    piece(true, (g) => {
      part(g, box(0.09, 0.2, 0.36), dark, 0, 0, 0.14)
      part(g, new THREE.ConeGeometry(0.25, 0.66, 4).rotateX(Math.PI / 2).scale(0.5, 1, 1), pale, 0, 0.03, 0.56, [0.12, 0, 0])
      part(g, new THREE.ConeGeometry(0.14, 0.48, 4).rotateX(Math.PI / 2).scale(0.5, 1, 1), pale, 0, -0.1, 0.94, [0.42, 0, 0])
      part(g, box(0.05, 0.05, 0.5), hot, 0, -0.13, 0.42, [0.1, 0, 0])
    }),
  ].flat()

  // ---------------------------------------------------------------- acolyte: a robe with nothing under it
  const acolyte = [
    piece(true, (g) => {
      part(g, cyl(0.17, 0.27, 0.5, 7), skin, 0, 0.25, 0)
      part(g, cyl(0.12, 0.42, 0.24, 7).scale(1, 1, 0.75), dark, 0, 0.44, 0)
      part(g, box(0.09, 0.5, 0.05), hot, 0, 0.1, 0.27, [-0.16, 0, 0])
    }),
    piece(true, (g) => {
      part(g, new THREE.ConeGeometry(0.29, 0.72, 6), pale, 0, 0.17, -0.06, [-0.3, 0, 0])
      part(g, box(0.25, 0.22, 0.12), dark, 0, 0, 0.12)
      part(g, box(0.22, 0.09, 0.06), hot, 0, 0.02, 0.19)
    }),
    // Robe tiers hang along +Z, each from the end of the one above.
    piece(false, (g) => part(g, cyl(0.25, 0.35, 0.42, 7).rotateX(-Math.PI / 2), skin, 0, 0, 0.17)),
    piece(false, (g) => part(g, cyl(0.33, 0.43, 0.4, 7).rotateX(-Math.PI / 2), dark, 0, 0, 0.16)),
    piece(false, (g) => {
      part(g, cyl(0.38, 0.46, 0.2, 7).rotateX(-Math.PI / 2), skin, 0, 0, 0.08)
      part(g, cyl(0.47, 0.48, 0.05, 7).rotateX(-Math.PI / 2), hot, 0, 0, 0.17)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2
        part(g, new THREE.ConeGeometry(0.15, i % 2 ? 0.5 : 0.34, 3).rotateX(Math.PI / 2), i % 2 ? pale : skin, Math.sin(a) * 0.35, Math.cos(a) * 0.35, i % 2 ? 0.38 : 0.3)
      }
    }),
    piece(true, (g) => bone(g, 0.36, 0.1, 0.1, skin), true),
    // Wide sleeves that hang open below the hand.
    piece(true, (g) => {
      part(g, cyl(0.2, 0.08, 0.38, 6).rotateX(Math.PI / 2), skin, 0, -0.05, 0.17)
      part(g, box(0.09, 0.09, 0.16), pale, 0, 0, 0.38)
    }, true),
    piece(true, (g) => {
      part(g, box(0.07, 0.07, 1.9), dark, 0, 0, 0.1)
      for (const s of [-1, 1]) part(g, new THREE.ConeGeometry(0.06, 0.44, 4).rotateX(Math.PI / 2), pale, 0, s * 0.17, 1.2, [s * -0.25, 0, 0])
    }),
    piece(true, (g) => part(g, new THREE.OctahedronGeometry(0.17), hot)),
    piece(true, (g) => {
      part(g, new THREE.TorusGeometry(0.4, 0.035, 4, 14), hot)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        part(g, new THREE.ConeGeometry(0.05, 0.22, 4), pale, Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0, [0, 0, -a])
      }
    }),
  ].flat()

  // ---------------------------------------------------------------- brute: a walking furnace
  const BRUTE: Limbs = { thigh: 0.5, shin: 0.52, upper: 0.62, fore: 0.66, hip: 0.32, shoulder: [0.82, 0.78, 0], neck: [0, 0.98, 0.42], knee: v(0, 0.2, 1), elbow: v(1, -0.1, -0.7) }
  const brute = [
    piece(false, (g) => {
      part(g, cyl(0.5, 0.42, 0.36, 7), dark)
      part(g, box(0.36, 0.5, 0.12), skin, 0, -0.2, 0.42)
    }),
    piece(true, (g) => {
      part(g, cyl(0.86, 0.48, 1.1, 7).scale(1, 1, 0.82), skin, 0, 0.5, 0)
      part(g, box(0.66, 0.5, 0.2), hot, 0, 0.5, 0.56)
      for (let i = -1; i < 2; i++) part(g, box(0.1, 0.62, 0.12), dark, i * 0.22, 0.5, 0.68)
      part(g, box(0.86, 0.13, 0.16), pale, 0, 0.82, 0.64)
      // A plated spine with vents, since the back is what a leaning brute shows.
      for (const y of [0.18, 0.5, 0.82]) part(g, box(0.34, 0.2, 0.16), pale, 0, y, -0.44 - y * 0.26, [0.3, 0, 0])
      for (const y of [0.34, 0.66]) part(g, box(0.6, 0.06, 0.12), hot, 0, y, -0.42 - y * 0.26, [0.3, 0, 0])
      for (const s of [-1, 1]) {
        part(g, cyl(0.12, 0.18, 0.85, 5), dark, s * 0.36, 1.3, -0.42, [-0.35, 0, -s * 0.12])
        part(g, cyl(0.1, 0.1, 0.06, 5), hot, s * 0.41, 1.7, -0.565, [-0.35, 0, -s * 0.12])
      }
    }),
    piece(true, (g) => {
      part(g, new THREE.IcosahedronGeometry(0.29, 0), pale, 0, 0.06, 0)
      part(g, box(0.36, 0.08, 0.1), hot, 0, 0.08, 0.24)
      part(g, box(0.44, 0.17, 0.3), dark, 0, -0.14, 0.12)
    }),
    piece(false, (g) => bone(g, BRUTE.thigh, 0.24, 0.19), true),
    piece(false, (g) => {
      part(g, cyl(0.27, 0.17, BRUTE.shin, 6).rotateX(Math.PI / 2), skin, 0, 0, BRUTE.shin / 2)
      part(g, box(0.4, 0.52, 0.18), dark, 0, 0.09, BRUTE.shin)
    }, true),
    piece(true, (g) => {
      bone(g, BRUTE.upper, 0.2, 0.17)
      part(g, new THREE.IcosahedronGeometry(0.4, 0).scale(1, 0.85, 1), skin, 0, 0.1, 0.02)
      part(g, box(0.16, 0.2, 0.5), pale, 0, 0.4, 0.05)
    }, true),
    piece(true, (g) => {
      part(g, cyl(0.31, 0.17, 0.5, 6).rotateX(Math.PI / 2), skin, 0, 0, 0.3)
      part(g, box(0.58, 0.54, 0.5), pale, 0, 0, BRUTE.fore)
      part(g, box(0.62, 0.58, 0.12), hot, 0, 0, BRUTE.fore - 0.24)
    }, true),
  ].flat()

  return {
    husk: {
      parts: husk,
      solve(p, _b, o) {
        torso(p, HUSK, o[0], o[1], o[2])
        legs(p, HUSK, o[0], o[3], o[4], o[5], o[6])
        const hand = arms(p, HUSK, o[1], o[7], o[8], o[9], o[10])
        point(o[11], hand, p.az, p.el)
      },
    },
    brute: {
      parts: brute,
      solve(p, _b, o) {
        torso(p, BRUTE, o[0], o[1], o[2])
        legs(p, BRUTE, o[0], o[3], o[4], o[5], o[6])
        arms(p, BRUTE, o[1], o[7], o[8], o[9], o[10])
      },
    },
    acolyte: { parts: acolyte, solve: robed },
  }
}

// -------------------------------------------------------------------- solving

type Limbs = {
  thigh: number; shin: number; upper: number; fore: number
  hip: number; shoulder: [number, number, number]; neck: [number, number, number]
  knee: V; elbow: V
}
const A = v()
const B = v()
const POLE = v()

function torso(p: Pose, l: Limbs, hips: THREE.Object3D, chest: THREE.Object3D, head: THREE.Object3D) {
  hips.position.set(p.hipX, p.hipY, p.hipZ)
  hips.rotation.set(p.lean * 0.35, p.yaw + p.twist * 0.35, p.roll * 0.6, 'YXZ')
  hips.updateMatrix()
  chest.position.set(0, l.hip * 0.35, 0).applyMatrix4(hips.matrix)
  chest.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  chest.updateMatrix()
  head.position.set(...l.neck).applyMatrix4(chest.matrix)
  // The head keeps its own angles, so it can stay on the target while the body winds up under it.
  head.rotation.set(p.nod, p.look, p.cock, 'YXZ')
}

function legs(p: Pose, l: Limbs, hips: THREE.Object3D, thighR: THREE.Object3D, thighL: THREE.Object3D, shinR: THREE.Object3D, shinL: THREE.Object3D) {
  reach(thighR, shinR, A.set(-l.hip, 0, 0).applyMatrix4(hips.matrix), B.set(p.frx, p.fry, p.frz), l.thigh, l.shin, l.knee)
  reach(thighL, shinL, A.set(l.hip, 0, 0).applyMatrix4(hips.matrix), B.set(p.flx, p.fly, p.flz), l.thigh, l.shin, l.knee)
}

/** Returns where the right hand ended up. */
function arms(p: Pose, l: Limbs, chest: THREE.Object3D, upperR: THREE.Object3D, upperL: THREE.Object3D, foreR: THREE.Object3D, foreL: THREE.Object3D) {
  const [x, y, z] = l.shoulder
  reach(upperL, foreL, A.set(x, y, z).applyMatrix4(chest.matrix), B.set(p.lx, p.ly, p.lz), l.upper, l.fore, l.elbow)
  return reach(upperR, foreR, A.set(-x, y, z).applyMatrix4(chest.matrix), B.set(p.rx, p.ry, p.rz), l.upper, l.fore, POLE.set(-l.elbow.x, l.elbow.y, l.elbow.z))
}

function point(o: THREE.Object3D, from: V, az: number, el: number) {
  B.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  aim(o, from, A.copy(from).add(B), Math.abs(B.y) > 0.92 ? BACK : UP)
  return B
}

const SLEEVES: Limbs = { thigh: 0, shin: 0, upper: 0.36, fore: 0.4, hip: 0, shoulder: [0.24, 0.4, 0], neck: [0, 0.58, 0.05], knee: v(), elbow: v(0.8, -0.7, -0.4) }
function robed(p: Pose, b: Body, o: THREE.Object3D[]) {
  const [chest, head, skirt1, skirt2, hem, upperR, upperL, foreR, foreL, staff, orb, halo] = o
  chest.position.set(p.hipX, p.hipY, p.hipZ)
  chest.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  chest.updateMatrix()
  head.position.set(...SLEEVES.neck).applyMatrix4(chest.matrix)
  head.rotation.set(p.nod, p.look, p.cock, 'YXZ')
  // Each tier hangs from the last. Where the tiers trail to is remembered by the body between frames.
  let from = A.set(0, 0.04, 0).applyMatrix4(chest.matrix).clone()
  const tiers = [skirt1, skirt2, hem]
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = b.robe[i]
    const to = v(x, y, z)
    aim(tiers[i], from, to, BACK)
    from = to
  }
  const hand = arms(p, SLEEVES, chest, upperR, upperL, foreR, foreL)
  const dir = point(staff, hand, p.az, p.el)
  orb.position.copy(hand).addScaledVector(dir, 1.28)
  orb.rotation.set(b.spin * 2, b.spin * 3, 0)
  orb.scale.setScalar(0.65 + p.heat * 0.28)
  halo.position.set(0, 0.66, -0.3).applyMatrix4(chest.matrix)
  halo.rotation.set(p.lean * 0.6 - 0.1, p.yaw + p.twist * 0.6, b.spin)
  halo.scale.setScalar(p.aura)
}
