import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { aim } from '../rig'
import { A, arms, BACK, type Body, bone, type Design, key, type Limbs, piece, point, type Pose, slowIn, slowOut, v, ZERO } from './kit'

/** A robe with nothing under it. */
const ACOLYTE = key(ZERO, { hipY: 1.02, lean: 0.14, nod: 0.15, rx: -0.36, ry: 1.2, rz: 0.34, az: 0, el: 1.42, lx: 0.36, ly: 1.08, lz: 0.3 })
const ACOLYTE_CAST = key(ACOLYTE, { hipY: 1.02, hipZ: 0.14, lean: 0.5, twist: 0.35, nod: 0.1, rx: -0.12, ry: 1.24, rz: 0.66, el: 0.1, lx: 0.5, ly: 1.3, lz: -0.3, heat: 4, aura: 1.9 })

export const acolyte: Design = {
  size: 1.12,
  head: 1,
  stand: [[0, -0.32, 0.48, -0.02], [0, 0.32, 0.46, -0.04, 0.8]],
  hang: [[8, 0, -0.04, 0.3, 0.8]],
  stride: 3,
  windup: [
    [0, key(ACOLYTE, { hipY: 0.92, lean: 0.3 })],
    // Rises off the floor with the staff held high while the halo opens behind it.
    [0.45, key(ACOLYTE, { hipY: 1.28, lean: -0.16, nod: 0, rx: -0.26, ry: 1.92, rz: 0.2, el: 1.5, lx: 0.4, ly: 1.95, lz: 0.2, heat: 2.2, aura: 1.45 }), slowOut],
    [0.9, key(ACOLYTE, { hipY: 1.38, hipZ: -0.14, lean: -0.34, twist: -0.35, nod: 0.05, rx: -0.3, ry: 1.98, rz: -0.02, el: 1.95, lx: 0.4, ly: 1.75, lz: 0.42, heat: 3.4, aura: 1.75 })],
    [1, ACOLYTE_CAST, slowIn],
  ],
  after: [
    [0, ACOLYTE_CAST],
    [0.1, key(ACOLYTE_CAST, { hipY: 0.92, hipZ: 0.2, lean: 0.72, rx: -0.08, ry: 1.02, rz: 0.72, el: -0.12, heat: 2, aura: 1.3 }), slowOut],
    // Spent: it sags over the staff with its lights almost out.
    [0.36, key(ACOLYTE, { hipY: 0.82, lean: 0.62, nod: 0.7, rx: -0.3, ry: 0.95, rz: 0.46, el: 1.1, lx: 0.2, ly: 0.6, lz: 0.42, heat: 0.3, aura: 0.65 })],
    [0.55, key(ACOLYTE, { hipY: 0.84, lean: 0.55, nod: 0.6, rx: -0.3, ry: 0.98, rz: 0.46, el: 1.2, lx: 0.2, ly: 0.65, lz: 0.42, heat: 0.4, aura: 0.7 })],
    [0.9, ACOLYTE],
  ],
  rise: [
    [0, key(ACOLYTE, { hipY: -1.1, yaw: 5, ry: -0.9, ly: -0.9, heat: 2, aura: 0.3 })],
    [0.55, key(ACOLYTE, { hipY: 0.5, yaw: 1.6, ry: 0.75, ly: 0.7, heat: 2, aura: 0.5 })],
    [1, ACOLYTE, slowOut],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const bob = Math.sin(time * 2.2 + b.seed)
    p.hipY += bob * 0.06
    p.ry += bob * 0.05
    p.ly += Math.sin(time * 2.2 + b.seed - 0.7) * 0.08
    p.lean += ahead * amount * 0.3
    p.roll = -side * amount * 0.34 + Math.sin(time * 1.3 + b.seed) * 0.05
    p.twist = Math.sin(time * 0.9 + b.seed) * 0.16
    p.az = Math.sin(time * 1.1 + b.seed) * 0.4
    p.el -= Math.max(0, ahead) * amount * 0.12
    p.cock = Math.sin(time * 0.8 + b.seed * 2) * 0.2
  },
  rest: ACOLYTE,
  loose: 1,
  trails: true,
  daze: key(ACOLYTE, { hipY: 0.72, lean: 0.75, nod: 0.9, rx: -0.4, ry: 0.7, rz: 0.4, el: 0.9, lx: 0.3, ly: 0.45, lz: 0.35, heat: 0.2, aura: 0.5 }),
  build({ skin, pale, dark, hot }) {
    const pieces = [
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
      ]
    return { pieces, solve: robed }
  },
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
