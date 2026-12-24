import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { arms, bone, type Design, feet, foot, key, legs, type Limbs, piece, point, slowIn, slowOut, torso, v, ZERO } from './kit'

/** A door that learned to walk. From the front there is only the shield, its one lit slit, and a spear over the top. */
const LIMBS: Limbs = { thigh: 0.46, shin: 0.48, upper: 0.44, fore: 0.44, hip: 0.18, shoulder: [0.36, 0.52, 0], neck: [0, 0.7, 0.12], knee: v(0, 0.2, 1), elbow: v(0.9, -0.3, -0.5) }

const BULWARK = key(ZERO, {
  hipY: 0.82, lean: 0.24, nod: 0.12, ...feet(0.26, 0.08, -0.28, 0.16),
  lx: 0.1, ly: 0.92, lz: 0.62, rx: -0.52, ry: 1.28, rz: 0.02, az: 0.06, el: 0.1,
})
const THRUST = key(BULWARK, {
  hipY: 0.74, hipZ: 0.24, lean: 0.52, twist: 0.6, nod: 0, ...feet(0.28, 0.08, -0.62, 0.42),
  rx: -0.16, ry: 1.02, rz: 0.98, az: 0.02, el: -0.1, lx: 0.72, ly: 0.8, lz: 0.02, swing: 1.15, heat: 3,
})
const SPENT = key(BULWARK, {
  hipY: 0.68, hipZ: 0.16, lean: 0.72, twist: 0.35, nod: 0.5, ...feet(0.3, 0.08, -0.5, 0.34),
  rx: -0.3, ry: 0.72, rz: 0.72, az: 0.1, el: -0.34, lx: 0.7, ly: 0.62, lz: 0.05, swing: 1.2, tip: 0.3, heat: 0.5,
})

export const bulwark: Design = {
  size: 1.12,
  head: 2,
  stand: [[11, 0.3, 0.88, 0.02, 0.9], [1, -0.32, 0.62, -0.08, 0.9]],
  hang: [[11, 0.36, 0.72, 0.17, 0.8]],
  loose: 0.7,
  stride: 1.7,
  rest: BULWARK,
  tread: [0.26, 0.2],
  windup: [
    [0, BULWARK],
    // Everything but the shield draws back, so the spear is the only thing that says what is coming.
    [0.5, key(BULWARK, { hipY: 0.7, hipZ: -0.16, lean: 0.12, twist: -0.75, nod: 0.05, look: 0.1, ...feet(0.3, 0.08, -0.48, 0.26), rx: -0.62, ry: 1.36, rz: -0.52, el: 0.08, heat: 2 }), slowOut],
    [0.87, key(BULWARK, { hipY: 0.66, hipZ: -0.24, lean: 0.06, twist: -0.95, nod: 0.05, look: 0.1, ...feet(0.32, 0.08, -0.5, 0.26), rx: -0.62, ry: 1.36, rz: -0.66, el: 0.06, heat: 3 })],
    [1, THRUST, slowIn],
  ],
  after: [
    [0, THRUST],
    [0.07, key(THRUST, { hipZ: 0.32, twist: 0.75, rz: 1.14, rx: -0.06 }), slowOut],
    [0.2, key(THRUST, { hipZ: 0.32, twist: 0.7, rz: 1.1, rx: -0.06, heat: 1.6 })],
    // The shield is out wide and too heavy to bring back quickly.
    [0.46, SPENT],
    [0.86, key(SPENT, { hipY: 0.72, lean: 0.62, lx: 0.56, ly: 0.7, lz: 0.3, swing: 0.8 })],
    [1.04, key(BULWARK, { hipY: 0.7, ly: 0.8 }), slowOut],
    [1.16, BULWARK],
  ],
  rise: [
    // The shield stands up out of the floor like a headstone, and then something gets up behind it.
    [0, key(BULWARK, { hipY: -1.6, ly: -1.3, lz: 0.62, ry: -1.2, el: 1.5, ...feet(0.26, -2, 0, 0) })],
    [0.42, key(BULWARK, { hipY: -0.5, lean: 0.5, ly: 0.74, lz: 0.62, ry: -0.4, el: 1.5, ...feet(0.26, -1.4, 0, 0), heat: 2 }), slowOut],
    [0.62, key(BULWARK, { hipY: 0.05, lean: 0.8, nod: 0.6, ly: 0.7, lz: 0.62, ry: 0.5, el: 1.2, ...feet(0.26, -0.5, -0.1, -0.1), heat: 2 })],
    [0.86, key(BULWARK, { hipY: 0.64, lean: 0.4, ry: 1.3, el: 0.5 }), slowOut],
    [1, BULWARK],
  ],
  // Guard broken: the shield hangs flat at its side and its chest is open.
  daze: key(BULWARK, { hipY: 0.7, hipZ: -0.2, lean: -0.3, twist: 0.5, nod: -0.3, cock: 0.4, ...feet(0.36, 0.08, -0.4, 0.3), lx: 0.86, ly: 0.52, lz: -0.2, swing: 1.6, tip: -0.35, rx: -0.6, ry: 0.55, rz: 0.2, az: -0.5, el: -0.5, heat: 0.4 }),
  walk(p, b, { time, amount, ahead, side }) {
    // A march: plant, drag the shield up to it, plant.
    const c = b.cycle * Math.PI * 2
    const since = (b.cycle * 2) % 1
    const drop = Math.exp(-since * 7) * (1 - Math.exp(-since * 40))
    foot(p, 'fr', b.cycle, 0.62, 0.34 * amount, 0.18 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.5, 0.62, 0.34 * amount, 0.18 * amount, ahead, side)
    p.hipY += (0.03 - drop * 0.13) * amount + Math.sin(time * 1.6 + b.seed) * 0.015
    p.roll = Math.cos(c) * 0.09 * amount
    p.twist = Math.sin(c) * 0.1 * amount
    p.ly += (0.05 - drop * 0.2) * amount
    p.tip = drop * 0.12 * amount
    p.el += Math.sin(time * 1.3 + b.seed) * 0.05 + drop * 0.1 * amount
    p.look = Math.sin(time * 0.7 + b.seed) * 0.15
  },
  build({ skin, pale, dark, hot }) {
    const pieces = [
      piece(false, (g) => {
        part(g, cyl(0.2, 0.25, 0.24, 6), dark)
        // Rags to the knee.
        for (const [x, z, l] of [[-0.14, 0.12, 0.5], [0.12, 0.14, 0.42], [0, -0.17, 0.62], [0.2, -0.06, 0.46], [-0.21, -0.05, 0.5]] as const) part(g, box(0.17, l, 0.05), skin, x, -l / 2, z, [z * -0.5, 0, x * 0.4])
      }),
      piece(true, (g) => {
        part(g, cyl(0.36, 0.22, 0.58, 6).scale(1, 1, 0.72), skin, 0, 0.3, 0)
        part(g, box(0.3, 0.12, 0.08), hot, 0, 0.36, 0.23)
        part(g, box(0.78, 0.16, 0.36), dark, 0, 0.56, -0.04)
        // What the back shows once you are round it: an open cage of ribs with the light inside.
        for (const y of [0.14, 0.3, 0.46]) part(g, box(0.44, 0.05, 0.06), pale, 0, y, -0.25)
        part(g, box(0.2, 0.4, 0.05), hot, 0, 0.3, -0.21)
      }),
      piece(true, (g) => {
        // A tall flat-topped helm.
        part(g, cyl(0.17, 0.2, 0.46, 6), pale, 0, 0.12, 0)
        part(g, box(0.26, 0.05, 0.06), hot, 0, 0.12, 0.17)
        part(g, box(0.07, 0.34, 0.07), dark, 0, 0.12, 0.185)
        part(g, cyl(0.21, 0.21, 0.06, 6), dark, 0, 0.35, 0)
      }),
      piece(false, (g) => bone(g, LIMBS.thigh, 0.13, 0.1, dark), true),
      piece(false, (g) => {
        bone(g, LIMBS.shin, 0.12, 0.09, skin)
        part(g, box(0.2, 0.34, 0.12), pale, 0, 0.08, LIMBS.shin)
      }, true),
      piece(true, (g) => {
        bone(g, LIMBS.upper, 0.11, 0.09, dark)
        part(g, new THREE.IcosahedronGeometry(0.2, 0).scale(1.1, 0.8, 1), pale, 0, 0.05, 0.02)
      }, true),
      piece(true, (g) => bone(g, LIMBS.fore, 0.1, 0.08, skin), true),
      // Three slabs hammered into a curve, taller than whoever carries it.
      piece(true, (g) => {
        part(g, box(0.52, 1.72, 0.1), dark, 0, 0, 0.12)
        for (const s of [-1, 1]) {
          part(g, box(0.34, 1.56, 0.09), skin, s * 0.38, -0.02, 0.05, [0, s * 0.42, 0])
          part(g, box(0.07, 1.62, 0.13), pale, s * 0.54, -0.02, -0.01, [0, s * 0.42, 0])
        }
        part(g, box(0.62, 0.1, 0.14), pale, 0, 0.84, 0.12)
        part(g, box(0.56, 0.12, 0.14), pale, 0, -0.82, 0.12)
        part(g, box(0.08, 1.0, 0.06), hot, 0, 0.06, 0.17)
        part(g, box(0.34, 0.08, 0.06), hot, 0, 0.32, 0.17)
        for (const y of [-0.52, 0.6]) for (const s of [-1, 1]) part(g, new THREE.ConeGeometry(0.05, 0.14, 4).rotateX(Math.PI / 2), pale, s * 0.18, y, 0.2)
      }),
      piece(true, (g) => {
        part(g, box(0.06, 0.06, 2.3), dark, 0, 0, 0.35)
        part(g, new THREE.ConeGeometry(0.13, 0.62, 4).rotateX(Math.PI / 2).scale(0.55, 1, 1), pale, 0, 0, 1.72)
        part(g, box(0.12, 0.12, 0.1), hot, 0, 0, 1.38)
        part(g, box(0.16, 0.42, 0.04), skin, 0, -0.2, 1.2)
      }),
    ]
    return {
      pieces,
      solve(p, _b, o) {
        torso(p, LIMBS, o[0], o[1], o[2])
        legs(p, LIMBS, o[0], o[3], o[4], o[5], o[6])
        const hand = arms(p, LIMBS, o[1], o[7], o[8], o[9], o[10])
        o[11].position.set(p.lx, p.ly, p.lz)
        o[11].rotation.set(p.tip, p.yaw + p.swing, p.roll * 0.4, 'YXZ')
        point(o[12], hand, p.az + p.yaw, p.el)
      },
    }
  },
}
