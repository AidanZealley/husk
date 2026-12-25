import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, foot, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { ball, beast, bone_, cinder, cone, crook, cushion, fern, type Frame, glare, hinge, hull, iron, leg, plate, ring, soot } from './kit'

/** A boiler that something enormous has moved into. The fire door is in its chest, so it shows when it rears. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.42, out: 0.36, at: -0.72, knee: v(0, 0.2, 1), drop: -0.12 },
  fore: { thigh: 0.52, shin: 0.52, out: 0.5, at: 0.42, knee: v(0, 0.1, -1), drop: -0.12 },
  neck: [0.06, 0.72, 0.18],
}
const REST = key(ZERO, { hipY: 0.98, lean: -0.04, nod: 0.3, el: -0.35, tip: 0.1, ...hands(0.52, 0.1, 0.56), ...feet(0.4, 0.08, -0.74, -0.74) })

// `el` lifts its neck and `tip` opens its jaw.
/** Up on its hind legs, with the fire door open to whoever is in front of it. */
const REAR = key(REST, { hipY: 1.42, hipZ: -0.3, lean: -1.08, nod: -0.25, el: 0.75, tip: 0.5, ...hands(0.72, 2.3, 0.62), ...feet(0.5, 0.08, -0.62, -0.42), heat: 3 })
const SLAM = key(REST, { hipY: 0.76, hipZ: 0.2, lean: 0.36, nod: 0.3, el: -0.5, tip: 0.9, ...hands(0.62, 0.1, 1.2), ...feet(0.52, 0.08, -0.66, -0.5), heat: 4 })
const HEAVE = key(SLAM, { hipY: 0.7, hipZ: 0.08, lean: 0.3, nod: 0.6, el: -0.7, tip: 0.3, heat: 0.6 })

export const bear: Design = {
  size: 1.32, head: 3, loose: 0.45, stride: 2.3, tread: [0.5, 0.5], painted: true, grows: 'roots',
  rest: REST,
  windup: [
    [0, REST],
    // Gathers itself back over its haunches before any of that weight can go up.
    [0.24, key(REST, { hipY: 0.8, hipZ: -0.3, lean: 0.14, nod: 0.5, el: -0.6, ...hands(0.5, 0.1, 0.44), ...feet(0.5, 0.08, -0.7, -0.5), heat: 1.4 })],
    [0.6, REAR, slowOut],
    // Holds there and roars, with its claws spread.
    [0.74, key(REAR, { hipY: 1.46, lean: -1.16, nod: -0.55, el: 1, tip: 1, cock: 0.14, ...hands(0.98, 2.35, 0.4), heat: 3.6 })],
    [0.89, key(REAR, { hipY: 1.48, lean: -1.2, nod: -0.4, el: 0.9, tip: 1, cock: -0.1, ...hands(0.8, 2.6, 0.5), heat: 4.4 })],
    [1, SLAM, slowIn],
  ],
  after: [
    [0, SLAM],
    [0.1, key(SLAM, { hipY: 0.9, lean: 0.22, heat: 3 }), slowOut],
    [0.26, key(SLAM, { hipY: 0.64, lean: 0.4, nod: 0.5, tip: 0.3, heat: 1.6 })],
    // Its claws are in the ground, and it drags them through it as the roots go out.
    [0.62, key(HEAVE, { twist: 0.2, roll: 0.08, rz: 0.94, heat: 0.9 })],
    [0.95, key(HEAVE, { twist: -0.2, roll: -0.08, lz: 0.94, hipY: 0.76, heat: 0.6 })],
    [1.2, HEAVE],
    [1.52, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -2, lean: -0.9, el: 0.8, ...hands(0.52, -2, 0.5), ...feet(0.4, -2.6, -0.7, -0.7) })],
    // One paw, then the other, then the hill it carries.
    [0.3, key(REST, { hipY: -1.2, lean: -0.9, el: 0.9, roll: 0.25, rx: -0.6, ry: 0.5, rz: 0.9, lx: 0.52, ly: -1, lz: 0.5, ...feet(0.4, -2.4, -0.7, -0.7), heat: 2 }), slowOut],
    [0.5, key(REST, { hipY: -0.5, lean: -0.8, el: 0.7, tip: 0.8, ...hands(0.62, 0.1, 0.95), ...feet(0.4, -1.8, -0.7, -0.7), heat: 2 }), slowIn],
    [0.76, key(REST, { hipY: 0.55, lean: -0.3, el: 0.1, ...hands(0.6, 0.1, 0.8), ...feet(0.46, -0.3, -0.6, -0.6) })],
    [0.88, key(REST, { hipY: 0.9, roll: 0.16, cock: -0.3 })],
    [1, REST],
  ],
  daze: key(HEAVE, { hipY: 0.66, hipZ: -0.2, lean: -0.3, nod: 0.6, el: 0.1, tip: 0.7, ...hands(0.7, 0.1, 0.62), ...feet(0.62, 0.08, -0.4, -0.2), heat: 0.4 }),
  throes: {
    time: 0.5,
    track: [
      [0, REST],
      // Goes up once more, and there is nothing left to come down with.
      [0.4, key(REAR, { tip: 1, roll: 0.2, heat: 3.4 }), slowOut],
      [1, key(REAR, { hipY: 1.1, hipZ: -0.5, lean: -1.3, roll: 0.4, nod: -0.7, el: 1.1, tip: 0.8, ...hands(1, 1.7, 0.5), heat: 5 })],
    ],
  },
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // Both legs of one side go together, so it rolls from side to side as it comes.
    foot(p, 'r', b.cycle, 0.62, 0.36 * amount, 0.24 * amount, ahead, side)
    foot(p, 'fr', b.cycle + 0.86, 0.62, 0.36 * amount, 0.2 * amount, ahead, side)
    foot(p, 'l', b.cycle + 0.5, 0.62, 0.36 * amount, 0.24 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.36, 0.62, 0.36 * amount, 0.2 * amount, ahead, side)
    const breath = Math.sin(time * 1.6 + b.seed)
    p.hipY += Math.sin(c * 2) * 0.06 * amount + breath * 0.025
    p.hipX = Math.cos(c) * 0.1 * amount
    p.roll = Math.cos(c) * 0.13 * amount
    p.twist = Math.sin(c) * 0.16 * amount
    p.nod += Math.sin(c * 2 + 0.8) * 0.12 * amount
    p.az = Math.sin(c + 0.6) * 0.16 * amount + Math.sin(time * 0.7 + b.seed) * 0.25 * (1 - amount)
    p.look = p.az
    p.heat += breath * 0.3
  },
  build() {
    const paw = (g: THREE.Group, at: number) => {
      part(g, box(0.34, 0.36, 0.2), hull, 0, 0.06, at - 0.04)
      for (const x of [-0.12, 0, 0.12]) part(g, cone(0.05, 0.3), bone_, x, 0.2, at - 0.02, [0.25, 0, 0])
    }
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.52, 1, 0.95, 1.05), soot, 0, 0.02, -0.55)
        part(g, ring(0.5, 0.05, 12), plate, 0, 0.04, -0.4)
        cushion(g, 0.3, -0.1, 0.42, -0.6)
        part(g, ball(0.12), iron, 0, 0.12, -1.08)
      }),
      piece(true, (g) => {
        part(g, cyl(0.6, 0.56, 0.95, 10).rotateX(Math.PI / 2), iron, 0, 0.08, 0.18)
        for (const z of [-0.2, 0.22, 0.6]) part(g, ring(0.6, 0.045, 14), plate, 0, 0.08, z)
        // The fire door.
        part(g, cyl(0.36, 0.36, 0.08, 10).rotateX(Math.PI / 2), plate, 0, -0.1, 0.68)
        for (const x of [-0.16, 0, 0.16]) part(g, box(0.07, 0.36, 0.06), cinder, x, -0.12, 0.72)
        // Its hump is a bank of earth, with moss on it and what is left of two trees.
        part(g, ball(0.5, 1.08, 0.7, 0.95), hull, 0, 0.55, 0.26)
        cushion(g, 0.34, 0, 0.84, 0.24)
        crook(g, [[0.2, 0.7, 0.1], [0.34, 1.2, -0.02], [0.24, 1.5, -0.16], [0.4, 1.8, -0.2]], 0.075, 0.025, soot)
        crook(g, [[0.33, 1.15, 0], [0.6, 1.38, 0.08]], 0.045, 0.02, soot)
        crook(g, [[-0.24, 0.7, 0], [-0.42, 1.12, -0.14], [-0.34, 1.42, -0.1]], 0.065, 0.02, soot)
        crook(g, [[-0.4, 1.08, -0.13], [-0.66, 1.22, -0.2]], 0.035, 0.015, soot)
        // Roots, all the way down its sides.
        for (const s of [-1, 1]) for (const z of [-0.14, 0.14, 0.4]) crook(g, [[s * 0.3, 0.72, z], [s * 0.6, 0.4, z + 0.05], [s * 0.64, 0, z - 0.04], [s * 0.5, -0.36, z + 0.06]], 0.06, 0.02, z === 0.14 ? fern : soot, 4)
        for (const s of [-1, 1]) part(g, ball(0.27, 0.8, 1.05, 1), iron, s * 0.52, 0, 0.42)
      }),
      piece(true, (g) => part(g, cyl(0.34, 0.46, 0.4, 8).rotateX(Math.PI / 2), soot, 0, 0, 0.08)),
      piece(true, (g) => {
        part(g, ball(0.32, 1.05, 0.85, 1), soot, 0, 0.04, 0.1)
        part(g, box(0.52, 0.12, 0.42), iron, 0, 0.24, 0.16, [0.22, 0, 0])
        part(g, cyl(0.13, 0.22, 0.46, 6).rotateX(Math.PI / 2), iron, 0, 0, 0.5)
        part(g, box(0.17, 0.1, 0.1), soot, 0, 0.09, 0.7)
        glare(g, 0.16, 0.14, 0.36, 0.08, soot)
        for (const s of [-1, 1]) {
          part(g, cyl(0.09, 0.11, 0.08, 6).rotateX(Math.PI / 2), soot, s * 0.27, 0.29, -0.04)
          for (const [z, l] of [[0.64, 0.2], [0.48, 0.12]] as const) part(g, cone(0.035, l), bone_, s * 0.1, -0.08, z, [Math.PI, 0, 0])
        }
      }),
      leg(FRAME.hind, false, [0.24, 0.17, 0.15], soot, paw),
      leg(FRAME.fore, true, [0.25, 0.19, 0.18], soot, paw),
      piece(true, (g) => { part(g, box(0.22, 0.08, 0.3), plate, 0, -0.03, 0.15); for (const s of [-1, 1]) part(g, cone(0.03, 0.13), bone_, s * 0.07, 0, 0.26) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, bones) => hinge(bones[12], bones[3], 0, -0.08, 0.3, 0.1 + p.tip)) }
  },
}
