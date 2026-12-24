import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { mix } from '../rig'
import { arms, bone, type Design, feet, foot, hash, key, legs, type Limbs, piece, point, slowIn, slowOut, torso, v, ZERO } from './kit'

/** A hollow, broken thing with one huge claw. */
const LIMBS: Limbs = { thigh: 0.4, shin: 0.42, upper: 0.4, fore: 0.42, hip: 0.15, shoulder: [0.33, 0.44, 0.02], neck: [0, 0.6, 0.12], knee: v(0, 0.3, 1), elbow: v(0.9, 0.75, -0.5) }
const HUSK = key(ZERO, {
  hipY: 0.6, lean: 0.7, nod: 0.12, ...feet(0.2, 0.1, -0.16, 0.1),
  rx: -0.44, ry: 0.42, rz: 0.5, az: 0.15, el: -0.45, lx: 0.36, ly: 0.3, lz: 0.5,
})
const HUSK_SPENT = key(HUSK, { hipY: 0.48, hipZ: 0.12, lean: 1.1, twist: 0.75, nod: 0.75, cock: 0.3, rx: 0.3, ry: 0.2, rz: 0.72, az: 0.7, el: -0.5, lx: 0.45, ly: 0.12, lz: 0.4, ...feet(0.24, 0.1, -0.5, 0.3), heat: 0.45 })


export const husk: Design = {
  size: 1.22,
  head: 2,
  stand: [[1, 0.24, 0.52, -0.06]],
  hang: [[1, -0.05, 0.1, 0.2, 0.8]],
  stride: 2.1,
  windup: [
    [0, key(HUSK, { hipY: 0.44, lean: 1.05 })],
    // Rears up and coils around the claw, eyes still on the target.
    [0.5, key(HUSK, { hipY: 0.62, hipZ: -0.22, lean: -0.1, twist: -0.85, roll: 0.12, nod: 0.05, cock: -0.25, rx: -0.6, ry: 1.35, rz: -0.35, az: -2.5, el: 0.95, lx: 0.3, ly: 0.95, lz: 0.55, ...feet(0.26, 0.1, -0.42, 0.24), heat: 1.6 }), slowOut],
    [0.87, key(HUSK, { hipY: 0.56, hipZ: -0.34, lean: -0.3, twist: -1.1, roll: 0.16, nod: 0, cock: -0.35, rx: -0.58, ry: 1.45, rz: -0.52, az: -2.8, el: 0.75, lx: 0.32, ly: 1, lz: 0.6, ...feet(0.28, 0.1, -0.46, 0.26), heat: 2.6 })],
    [1, key(HUSK, { hipY: 0.6, hipZ: 0.05, lean: 0.5, twist: -0.25, rx: -0.42, ry: 1.25, rz: 0.55, az: -0.5, el: 0.5, lx: 0.5, ly: 0.65, lz: -0.05, ...feet(0.24, 0.1, -0.46, 0.4), heat: 2.6 }), slowIn],
  ],
  after: [
    [0, key(HUSK, { hipY: 0.6, hipZ: 0.05, lean: 0.5, twist: -0.25, rx: -0.42, ry: 1.25, rz: 0.55, az: -0.5, el: 0.5, lx: 0.5, ly: 0.65, lz: -0.05, ...feet(0.24, 0.1, -0.46, 0.4), heat: 2.6 })],
    [0.045, key(HUSK, { hipY: 0.5, hipZ: 0.22, lean: 1, twist: 0.45, rx: 0, ry: 0.62, rz: 0.98, az: 0.35, el: -0.25, lx: 0.6, ly: 0.6, lz: -0.35, ...feet(0.24, 0.1, -0.6, 0.46), heat: 2.6 }), (k) => k],
    [0.14, key(HUSK, { hipY: 0.42, hipZ: 0.24, lean: 1.2, twist: 1, roll: -0.2, nod: 0.3, rx: 0.42, ry: 0.36, rz: 0.72, az: 1.35, el: -0.2, lx: 0.62, ly: 0.5, lz: -0.4, ...feet(0.24, 0.1, -0.62, 0.44) }), slowOut],
    // Overbalanced: it catches itself on the short arm, hangs there, then hauls itself back.
    [0.28, HUSK_SPENT],
    [0.48, key(HUSK_SPENT, { hipY: 0.42, lean: 1.22, cock: 0.45 })],
    [0.74, HUSK],
  ],
  rise: [
    [0, key(HUSK, { hipY: -1.3, lean: 0.2, rx: -0.3, ry: -0.7, rz: 0.3, el: 1.4, lx: 0.3, ly: -1, lz: 0.2, ...feet(0.2, -1.5, 0, 0) })],
    // The claw comes first and drags the rest out after it.
    [0.3, key(HUSK, { hipY: -0.85, lean: 0, rx: -0.35, ry: 0.45, rz: 0.35, el: 1.35, lx: 0.3, ly: -0.6, lz: 0.3, ...feet(0.2, -1.5, 0, 0), nod: -0.5 }), slowOut],
    [0.5, key(HUSK, { hipY: -0.6, lean: 0.5, rx: -0.4, ry: 0.2, rz: 0.7, el: -0.5, lx: 0.4, ly: 0.12, lz: 0.55, ...feet(0.2, -1.2, 0, 0), nod: -0.2 }), slowIn],
    [0.8, key(HUSK, { hipY: 0.3, lean: 1.2, roll: 0.3, rx: -0.4, ry: 0.2, rz: 0.75, lx: 0.4, ly: 0.12, lz: 0.6, frx: -0.2, fry: 0.1, frz: 0.1, flx: 0.2, fly: -0.3, flz: -0.3 })],
    [1, HUSK],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    const idle = 1 - amount
    // One leg is bad, so each cycle has a long push and a short, falling catch.
    const limp = Math.max(0, Math.sin(c + 0.6)) ** 2
    p.hipY += (-0.02 + 0.07 * Math.sin(c * 2) - 0.12 * limp) * amount + Math.sin(time * 3 + b.seed) * 0.02 * idle
    p.lean += (0.16 + 0.16 * Math.sin(c * 2 + 0.8)) * amount
    p.roll = (0.24 * Math.sin(c) + 0.08) * amount + Math.sin(time * 1.7 + b.seed) * 0.07 * idle
    p.twist = 0.42 * Math.sin(c + 0.4) * amount
    foot(p, 'fr', b.cycle, 0.5, 0.42 * amount, 0.24 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.4, 0.42, 0.34 * amount, 0.14 * amount, ahead, side)
    // It runs on its hands as well: the short arm plants, the claw reaches out and drags.
    foot(p, 'l', b.cycle + 0.56, 0.45, 0.34 * amount, 0.34 * amount, ahead, side)
    p.ly = mix(p.ly, p.ly - 0.18, amount)
    foot(p, 'r', b.cycle + 0.08, 0.55, 0.4 * amount, 0.42 * amount, ahead, side)
    p.el += Math.sin(c + 1.2) * 0.4 * amount + Math.max(0, Math.sin(time * 5 + b.seed)) ** 6 * 0.35 * idle
    // The head jerks from one angle to another instead of turning.
    const jerk = Math.floor(time * 2.6 + b.seed * 3)
    p.cock = hash(jerk + b.seed) * 0.55
    p.look = hash(jerk * 1.7 + b.seed) * 0.35
  },
  rest: HUSK,
  loose: 1,
  daze: key(HUSK_SPENT, { hipY: 0.44, cock: 0.5, heat: 0.25 }),
  build({ skin, pale, dark, hot }) {
    const pieces = [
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
      piece(false, (g) => bone(g, LIMBS.thigh, 0.11, 0.08, dark), true),
      piece(false, (g) => {
        bone(g, LIMBS.shin, 0.085, 0.06, skin)
        part(g, box(0.14, 0.3, 0.09), pale, 0, 0.1, LIMBS.shin - 0.02)
      }, true),
      piece(true, (g) => bone(g, LIMBS.upper, 0.1, 0.075, dark), true),
      piece(true, (g) => {
        bone(g, LIMBS.fore, 0.08, 0.12, skin)
        part(g, box(0.17, 0.17, 0.12), hot, 0, 0, LIMBS.fore - 0.04)
      }),
      piece(true, (g) => {
        bone(g, LIMBS.fore, 0.075, 0.06, dark)
        for (const x of [-0.08, 0.08]) part(g, new THREE.ConeGeometry(0.05, 0.28, 4).rotateX(Math.PI / 2), pale, x, 0, LIMBS.fore + 0.1)
      }),
      // The claw's edge faces down (-Y), so it leads the cut.
      piece(true, (g) => {
        part(g, box(0.09, 0.2, 0.36), dark, 0, 0, 0.14)
        part(g, new THREE.ConeGeometry(0.25, 0.66, 4).rotateX(Math.PI / 2).scale(0.5, 1, 1), pale, 0, 0.03, 0.56, [0.12, 0, 0])
        part(g, new THREE.ConeGeometry(0.14, 0.48, 4).rotateX(Math.PI / 2).scale(0.5, 1, 1), pale, 0, -0.1, 0.94, [0.42, 0, 0])
        part(g, box(0.05, 0.05, 0.5), hot, 0, -0.13, 0.42, [0.1, 0, 0])
      }),
      ]
    return { pieces, solve(p, _b, o) {
      torso(p, LIMBS, o[0], o[1], o[2])
      legs(p, LIMBS, o[0], o[3], o[4], o[5], o[6])
      const hand = arms(p, LIMBS, o[1], o[7], o[8], o[9], o[10])
      point(o[11], hand, p.az, p.el)
    } }
  },
}
