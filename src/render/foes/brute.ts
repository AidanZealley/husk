import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { arms, bone, type Design, feet, foot, hands, key, legs, type Limbs, piece, slowIn, slowOut, torso, type Track, v, ZERO } from './kit'

/** A walking furnace. */
const LIMBS: Limbs = { thigh: 0.5, shin: 0.52, upper: 0.62, fore: 0.66, hip: 0.32, shoulder: [0.82, 0.78, 0], neck: [0, 0.98, 0.42], knee: v(0, 0.2, 1), elbow: v(1, -0.1, -0.7) }
const BRUTE = key(ZERO, { hipY: 0.94, lean: 0.34, nod: 0.12, ...hands(1.12, 0.72, 0.36), ...feet(0.42, 0.1, -0.08, 0.1) })
const BRUTE_CRASH = key(BRUTE, { hipY: 0.66, hipZ: 0.16, lean: 0.95, nod: 0.35, ...hands(0.44, 0.34, 1.32), ...feet(0.52, 0.1, -0.3, -0.22), heat: 3.6 })

/** A dying brute is thrown open, fights to stay up, and sinks to its knees as the furnace runs away. */
const THROES: Track = [
  [0, BRUTE],
  [0.3, key(BRUTE, { hipY: 0.86, hipZ: -0.2, lean: -0.45, nod: -0.5, ...hands(1.5, 1.7, -0.1), ...feet(0.55, 0.1, -0.3, 0.2), heat: 3 }), slowOut],
  [1, key(BRUTE, { hipY: 0.52, hipZ: -0.1, lean: -0.62, nod: -0.75, ...hands(1.45, 1.9, -0.35), ...feet(0.5, 0.1, -0.5, -0.4), heat: 5 })],
]

export const brute: Design = {
  size: 1,
  head: 2,
  stand: [[1, 0.56, 1.02, 0.12, 1.3], [1, -0.6, 0.98, 0, 1.1]],
  hang: [[1, -0.02, 0.12, 0.62, 1.2]],
  stride: 2.5,
  windup: [
    [0, BRUTE],
    // Sinks first, so the lift reads as effort.
    [0.26, key(BRUTE, { hipY: 0.7, lean: 0.72, nod: 0.05, ...hands(1.02, 0.42, 0.1), ...feet(0.52, 0.1, -0.12, 0.05), heat: 1.3 })],
    [0.7, key(BRUTE, { hipY: 1.02, hipZ: -0.12, lean: -0.3, nod: 0, ...hands(0.5, 2.75, -0.1), ...feet(0.64, 0.1, -0.2, 0.14), heat: 2.2 }), slowOut],
    [0.89, key(BRUTE, { hipY: 1.06, hipZ: -0.2, lean: -0.46, nod: -0.05, ...hands(0.44, 2.78, -0.42), ...feet(0.64, 0.12, -0.2, 0.14), heat: 3.4 })],
    [1, BRUTE_CRASH, slowIn],
  ],
  after: [
    [0, BRUTE_CRASH],
    [0.09, key(BRUTE_CRASH, { hipY: 0.84, lean: 0.86, ...hands(0.5, 0.5, 1.26), heat: 2.6 }), slowOut],
    [0.24, key(BRUTE_CRASH, { hipY: 0.58, hipZ: 0.1, lean: 1.04, nod: 0.75, ...hands(0.56, 0.3, 1.2), heat: 0.7 })],
    // Fists stay in the floor while it heaves for breath. This is the player's opening.
    [0.5, key(BRUTE_CRASH, { hipY: 0.7, hipZ: 0.06, lean: 0.92, nod: 0.6, ...hands(0.58, 0.3, 1.16), heat: 0.45 })],
    [0.78, key(BRUTE_CRASH, { hipY: 0.6, hipZ: 0.06, lean: 1, nod: 0.7, ...hands(0.6, 0.3, 1.12), heat: 0.6 })],
    [1.32, BRUTE],
  ],
  rise: [
    [0, key(BRUTE, { hipY: -2.7, lean: 0, ...hands(0.6, -1.4, 0.4), ...feet(0.42, -2.6, 0, 0) })],
    // One fist breaks the floor, then both push it up.
    [0.28, key(BRUTE, { hipY: -1.9, lean: 0, roll: 0.3, rx: -0.6, ry: 0.85, rz: 0.4, lx: 0.7, ly: -0.9, lz: 0.4, ...feet(0.42, -2.6, 0, 0), heat: 2 }), slowOut],
    [0.5, key(BRUTE, { hipY: -1.1, lean: 0.4, ...hands(1.05, 0.3, 0.7), ...feet(0.42, -2, 0, 0), heat: 1.5 }), slowIn],
    [0.82, key(BRUTE, { hipY: 0.5, lean: 0.95, nod: 0.5, ...hands(1.05, 0.3, 0.8), ...feet(0.46, 0.1, -0.1, 0.1) })],
    [1, BRUTE],
  ],
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // Every step drops the whole mass onto the planted leg, then slowly lifts it off again.
    const since = (b.cycle * 2) % 1
    const drop = Math.exp(-since * 6) * (1 - Math.exp(-since * 40))
    const right = Math.cos(c)
    const breath = Math.sin(time * 1.9 + b.seed)
    p.hipY += (0.05 - drop * 0.24) * amount + breath * 0.025
    p.hipX = -right * 0.15 * amount
    p.roll = right * 0.13 * amount
    p.lean += (0.1 + drop * 0.16) * amount + breath * 0.03
    p.twist = -Math.sin(c + 0.5) * 0.28 * amount
    foot(p, 'fr', b.cycle, 0.6, 0.5 * amount, 0.36 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.5, 0.6, 0.5 * amount, 0.36 * amount, ahead, side)
    const swing = Math.sin(c + 0.9) * 0.42 * amount
    p.rz -= swing
    p.lz += swing
    p.ry += (0.06 - drop * 0.2) * amount + breath * 0.03
    p.ly += (0.06 - drop * 0.2) * amount + breath * 0.03
    p.nod += drop * 0.2 * amount
    p.heat += breath * 0.2
  },
  rest: BRUTE,
  loose: 0.6,
  tread: [0.42, 0.4],
  throes: { time: 0.5, track: THROES },
  daze: key(BRUTE_CRASH, { hipY: 0.6, lean: 0.9, nod: 0.8, heat: 0.4 }),
  build({ skin, pale, dark, hot }) {
    const pieces = [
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
      piece(false, (g) => bone(g, LIMBS.thigh, 0.24, 0.19, dark), true),
      piece(false, (g) => {
        part(g, cyl(0.27, 0.17, LIMBS.shin, 6).rotateX(Math.PI / 2), skin, 0, 0, LIMBS.shin / 2)
        part(g, box(0.4, 0.52, 0.18), dark, 0, 0.09, LIMBS.shin)
      }, true),
      piece(true, (g) => {
        bone(g, LIMBS.upper, 0.2, 0.17, dark)
        part(g, new THREE.IcosahedronGeometry(0.4, 0).scale(1, 0.85, 1), skin, 0, 0.1, 0.02)
        part(g, box(0.16, 0.2, 0.5), pale, 0, 0.4, 0.05)
      }, true),
      piece(true, (g) => {
        part(g, cyl(0.31, 0.17, 0.5, 6).rotateX(Math.PI / 2), skin, 0, 0, 0.3)
        part(g, box(0.58, 0.54, 0.5), pale, 0, 0, LIMBS.fore)
        part(g, box(0.62, 0.58, 0.12), hot, 0, 0, LIMBS.fore - 0.24)
      }, true),
      ]
    return { pieces, solve(p, _b, o) {
      torso(p, LIMBS, o[0], o[1], o[2])
      legs(p, LIMBS, o[0], o[3], o[4], o[5], o[6])
      arms(p, LIMBS, o[1], o[7], o[8], o[9], o[10])
    } }
  },
}
