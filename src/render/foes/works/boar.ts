import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, foot, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { ball, beast, bone_, cinder, cone, crook, cushion, type Frame, glare, hull, iron, leg, plate, ring, rod, soot, tin } from './kit'

/** A wedge of old plate behind two great tusks of pipe, with a row of smokestacks for bristles. */
const FRAME: Frame = {
  hind: { thigh: 0.34, shin: 0.36, out: 0.27, at: -0.68, knee: v(0, 0.3, 1), drop: -0.08 },
  fore: { thigh: 0.34, shin: 0.36, out: 0.34, at: 0.34, knee: v(0, 0.2, -1), drop: -0.18 },
  neck: [0.02, 0.6, 0.16],
}
const REST = key(ZERO, { hipY: 0.8, lean: 0.06, nod: 0.2, el: -0.4, ...hands(0.35, 0.06, 0.4), ...feet(0.29, 0.06, -0.72, -0.72) })
// `el` lowers its snout to the ground and lifts its tusks.
const RUN = key(REST, { hipY: 0.74, hipZ: 0.16, lean: 0.14, nod: 0.5, el: -0.62, ...hands(0.36, 0.3, 0.82), ...feet(0.3, 0.06, -1.1, -1.05), heat: 3.4 })
/** Its tusks thrown up at the end of a run, whether there is anybody on them or not. */
const HOOK = key(REST, { hipY: 0.84, hipZ: 0.2, lean: -0.2, nod: -0.5, el: 0.35, cock: 0.3, ...hands(0.42, 0.16, 0.72), ...feet(0.4, 0.06, -0.5, -0.36), heat: 2.6 })
const SPENT = key(REST, { hipY: 0.62, lean: 0.16, nod: 0.45, el: -0.6, ...hands(0.46, 0.06, 0.56), ...feet(0.4, 0.06, -0.6, -0.5), heat: 0.4 })
/** All four feet dug in, to come round on. */
const BRACE = key(REST, { hipY: 0.54, hipZ: -0.16, lean: 0.2, nod: 0.1, el: -0.3, roll: 0.2, ...hands(0.6, 0.06, 0.7), ...feet(0.56, 0.06, -0.5, -0.3), heat: 1.6 })
const STACKS = [[0.52, 0.42, 0.74, 0.12], [0.56, 0.06, 0.62, 0.11], [0.36, -0.32, 0.46, 0.1]] as const

export const boar: Design = {
  size: 1.12, head: 3, loose: 0.7, stride: 2, tread: [0.35, 0.4], painted: true,
  rest: REST,
  windup: [
    [0, REST],
    // Rakes the ground with one tusk, then the other, and its stacks catch.
    [0.2, key(REST, { hipY: 0.76, lean: 0.2, nod: 0.6, el: -0.7, cock: 0.5, twist: 0.25, look: 0.3, heat: 1.6 }), slowOut],
    [0.42, key(REST, { hipY: 0.76, lean: 0.2, nod: 0.6, el: -0.7, cock: -0.5, twist: -0.25, look: -0.3, rx: -0.35, ry: 0.32, rz: 0.62, heat: 2.2 })],
    [0.54, key(REST, { hipY: 0.72, lean: 0.24, nod: 0.5, el: -0.6, ...hands(0.38, 0.06, 0.3), heat: 2.6 }), slowIn],
    [0.88, key(REST, { hipY: 0.56, hipZ: -0.4, lean: 0.2, nod: 0.42, el: -0.52, ...hands(0.4, 0.06, 0.4), ...feet(0.38, 0.06, -0.62, -0.56), heat: 3.8 }), slowOut],
    [1, RUN, slowIn],
  ],
  again: [
    [0, HOOK],
    [0.2, BRACE, slowOut],
    // Its back end swings out past its feet, and they catch up.
    [0.38, key(BRACE, { roll: -0.24, twist: 0.6, hipY: 0.58, fly: 0.3, heat: 2.4 })],
    [0.56, key(BRACE, { roll: 0.08, twist: -0.3, fry: 0.26, nod: 0.4, el: -0.5, heat: 3 })],
    [0.88, key(REST, { hipY: 0.52, hipZ: -0.44, lean: 0.22, nod: 0.44, el: -0.54, ...hands(0.42, 0.06, 0.36), ...feet(0.4, 0.06, -0.62, -0.56), heat: 4 }), slowOut],
    [1, RUN, slowIn],
  ],
  after: [
    [0, RUN],
    [0.1, key(REST, { hipY: 0.76, lean: 0.1, nod: 0.5, el: -0.6, heat: 3.4 })],
    [0.6, key(REST, { hipY: 0.76, lean: 0.1, nod: 0.5, el: -0.6, heat: 3 })],
    [0.72, HOOK, slowOut],
    [0.96, key(BRACE, { twist: 0.5, nod: 0.5, el: -0.5, heat: 1 })],
    // Blown out: it stands there and heaves.
    [1.25, SPENT],
    [1.5, key(SPENT, { hipY: 0.7, nod: 0.3, el: -0.45, heat: 0.7 })],
    [1.75, key(SPENT, { hipY: 0.64, heat: 0.5 })],
    [2.12, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -1.6, lean: -0.8, el: 0.6, ...hands(0.35, -1.7, 0.4), ...feet(0.29, -2, -0.6, -0.6) })],
    // Its tusks break the ground first and it ploughs up behind them.
    [0.4, key(REST, { hipY: -0.5, lean: -0.7, nod: -0.7, el: 0.7, ...hands(0.45, -0.6, 0.6), ...feet(0.29, -1.6, -0.6, -0.6), heat: 2 }), slowOut],
    [0.64, key(REST, { hipY: 0.3, lean: -0.35, nod: 0.3, el: -0.1, ...hands(0.45, 0.06, 0.7), ...feet(0.32, -0.6, -0.5, -0.5), heat: 1.8 }), slowIn],
    [0.78, key(REST, { hipY: 0.72, roll: 0.26, cock: -0.4, nod: 0.4 })],
    [0.9, key(REST, { hipY: 0.74, roll: -0.2, cock: 0.3, nod: 0.3 })],
    [1, REST],
  ],
  daze: key(SPENT, { hipY: 0.54, hipZ: -0.24, lean: -0.24, nod: 0.5, el: 0.05, cock: 0.3, ...hands(0.56, 0.06, 0.66), ...feet(0.5, 0.06, -0.3, -0.16) }),
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // A trot on short legs, with all its weight in its shoulders and its snout to the ground.
    foot(p, 'r', b.cycle, 0.56, 0.32 * amount, 0.2 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.05, 0.56, 0.34 * amount, 0.2 * amount, ahead, side)
    foot(p, 'l', b.cycle + 0.5, 0.56, 0.32 * amount, 0.2 * amount, ahead, side)
    foot(p, 'fr', b.cycle + 0.55, 0.56, 0.34 * amount, 0.2 * amount, ahead, side)
    p.hipY += Math.abs(Math.sin(c)) * 0.07 * amount + Math.sin(time * 1.7 + b.seed) * 0.018
    p.roll = Math.sin(c) * 0.14 * amount
    p.twist = Math.cos(c) * 0.14 * amount
    p.nod += Math.sin(c * 2 + 0.6) * 0.1 * amount
    p.el += Math.sin(time * 1.3 + b.seed) * 0.14 * (1 - amount)
    p.look = Math.sin(time * 0.8 + b.seed) * 0.3 * (1 - amount)
    // It puffs.
    p.heat = 1 + Math.max(0, Math.sin(time * 3.1 + b.seed)) ** 3 * 0.9
  },
  charge(p, b) {
    const c = b.cycle * Math.PI * 2
    foot(p, 'fr', b.cycle, 0.4, 0.5, 0.28, 1, 0)
    foot(p, 'fl', b.cycle + 0.09, 0.4, 0.5, 0.28, 1, 0)
    foot(p, 'r', b.cycle + 0.45, 0.4, 0.5, 0.3, 1, 0)
    foot(p, 'l', b.cycle + 0.54, 0.4, 0.5, 0.3, 1, 0)
    p.lean += Math.sin(c + 0.6) * 0.17
    p.hipY += Math.cos(c) * 0.08
  },
  build() {
    const hoof = (g: THREE.Group, at: number) => part(g, cyl(0.12, 0.08, 0.16, 5).rotateX(-Math.PI / 2), iron, 0, 0, at - 0.03)
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.42, 0.85, 0.95, 1.15), soot, 0, 0.04, -0.52)
        part(g, box(0.5, 0.1, 0.5), plate, 0, 0.38, -0.5, [-0.25, 0, 0])
        for (const s of [-1, 1]) part(g, box(0.08, 0.36, 0.42), plate, s * 0.36, 0.1, -0.52, [0, 0, s * 0.16])
        part(g, cone(0.03, 0.4), iron, 0, 0.2, -0.95, [-1, 0, 0.5])
      }),
      piece(true, (g) => {
        part(g, ball(0.56, 0.9, 1.08, 1.05), soot, 0, 0.12, 0.2)
        for (const s of [-1, 1]) part(g, box(0.09, 0.56, 0.6), plate, s * 0.46, 0.1, 0.26, [0, s * 0.12, s * 0.18])
        part(g, ring(0.54, 0.05, 12).scale(0.92, 1.05, 1), iron, 0, 0.12, 0.06)
        for (const s of [-1, 1]) for (const y of [-0.05, 0.2]) part(g, ball(0.05), tin, s * 0.52, y, 0.44 - y * 0.6)
        for (const [y, z, h, r] of STACKS) {
          part(g, cyl(r, r * 0.92, h, 7).translate(0, h / 2, 0), iron, 0, y, z, [-0.28, 0, 0])
          part(g, cyl(r * 1.35, r * 1.2, 0.09, 7).translate(0, h, 0), plate, 0, y, z, [-0.28, 0, 0])
          part(g, cyl(r * 0.85, r * 0.85, 0.05, 7).translate(0, h + 0.04, 0), cinder, 0, y, z, [-0.28, 0, 0])
        }
        cushion(g, 0.2, 0.3, 0.52, 0.18)
      }),
      piece(true, (g) => part(g, cyl(0.3, 0.42, 0.34, 7).rotateX(Math.PI / 2), soot, 0, 0, 0.1)),
      piece(true, (g) => {
        part(g, cyl(0.17, 0.33, 0.56, 7).rotateX(Math.PI / 2), plate, 0, 0, 0.26)
        glare(g, 0.19, 0.17, 0.3, 0.075, soot)
        part(g, cyl(0.2, 0.2, 0.1, 8).rotateX(Math.PI / 2), tin, 0, -0.02, 0.57)
        for (const s of [-1, 1]) {
          part(g, ball(0.035), hull, s * 0.07, -0.02, 0.63)
          // Out, forward and up: bent pipe with a cut end.
          crook(g, [[s * 0.2, -0.08, 0.36], [s * 0.46, -0.1, 0.52], [s * 0.58, 0.14, 0.72], [s * 0.52, 0.48, 0.8]], 0.09, 0.05, bone_, 6)
          part(g, rod(0.115, 0.1), iron, s * 0.47, -0.09, 0.54, [1.2, 0, s * -0.7])
          part(g, cone(0.1, 0.26), hull, s * 0.22, 0.2, 0.04, [-0.5, 0, -s * 0.8])
        }
      }),
      leg(FRAME.hind, false, [0.15, 0.09, 0.07], soot, hoof),
      leg(FRAME.fore, true, [0.17, 0.1, 0.08], soot, hoof),
    ]
    return { pieces, solve: beast(FRAME) }
  },
}
