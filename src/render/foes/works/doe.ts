import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, foot, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, cone, crook, cushion, type Frame, iron, leg, moss, stick } from './kit'

/** The only slender thing in the Works: long legs, a long neck, and a crown of branches hung with glass bells. */
const FRAME: Frame = {
  hind: { thigh: 0.56, shin: 0.66, out: 0.16, at: -0.5, knee: v(0, 0.2, 1) },
  fore: { thigh: 0.52, shin: 0.62, out: 0.17, at: 0.3, knee: v(0, 0.1, -1), drop: -0.08 },
  neck: [0.14, 0.4, 0.78],
}
const REST = key(ZERO, { hipY: 1.16, lean: -0.06, nod: 0.25, el: 1.12, ...hands(0.17, 0.05, 0.34), ...feet(0.17, 0.05, -0.62, -0.62) })
// `el` is how high it holds its neck.
const REAR = key(REST, { hipY: 1.5, hipZ: -0.1, lean: -0.85, nod: 0.5, el: 1.35, ...hands(0.2, 1.7, 0.75), ry: 1.9, rz: 0.6, ...feet(0.2, 0.05, -0.55, -0.42), heat: 3 })
const STAMP = key(REST, { hipY: 0.98, hipZ: 0.12, lean: 0.24, nod: 0.9, el: 0.35, ...hands(0.24, 0.05, 0.62), ...feet(0.22, 0.05, -0.72, -0.62), heat: 5 })
/** One antler, from the head out, up and in again, with a tine at each bend. */
const BEAM: [number, number, number][] = [[0.05, 0.1, -0.02], [0.3, 0.42, -0.16], [0.62, 0.72, -0.1], [0.72, 1.12, 0.06], [0.56, 1.42, 0.16]]
const TINES: [number, [number, number, number]][] = [[1, [0.34, 0.6, 0.26]], [2, [0.98, 0.86, -0.02]], [2, [0.5, 1.06, -0.24]], [3, [1, 1.38, 0.1]]]
const BELLS = [[0.96, 0.72, -0.02], [0.98, 1.24, 0.1], [0.34, 0.44, 0.25], [0.57, 1.26, 0.16]] as const

export const doe: Design = {
  size: 1.08, head: 3, loose: 0.9, stride: 2.6, painted: true, grows: 'roots',
  rest: REST,
  windup: [
    [0, REST],
    // Dips its head until the bells hang, and goes up on its hind legs with all of them ringing.
    [0.26, key(REST, { hipY: 1.04, lean: 0.14, nod: 0.9, el: 0.5, ...feet(0.2, 0.05, -0.5, -0.5), heat: 1.6 })],
    [0.6, REAR, slowOut],
    [0.74, key(REAR, { cock: 0.28, hipY: 1.54, ry: 1.7, rz: 0.8, ly: 1.95, lz: 0.6, heat: 3.8 })],
    [0.88, key(REAR, { cock: -0.28, hipY: 1.56, ry: 1.95, rz: 0.6, ly: 1.75, lz: 0.8, heat: 4.6 })],
    [1, STAMP, slowIn],
  ],
  after: [
    [0, STAMP],
    [0.12, key(STAMP, { hipY: 1.12, lean: 0.12, cock: 0.2, heat: 3.4 }), slowOut],
    [0.36, key(REST, { hipY: 1.02, lean: 0.12, nod: 1, el: 0.2, cock: -0.12, heat: 0.4 })],
    // It stays with its head down until the last bell has stopped.
    [0.9, key(REST, { hipY: 1.04, lean: 0.1, nod: 0.95, el: 0.24, cock: 0.08, heat: 0.4 })],
    [1.24, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -1.6, el: 1.5, nod: 0, ...hands(0.17, -1.8, 0.3), ...feet(0.17, -2.2, -0.6, -0.6) })],
    // Branches come up out of the moss, and then there is a face under them.
    [0.46, key(REST, { hipY: -0.6, el: 1.5, nod: 0.1, ...hands(0.17, -0.9, 0.3), ...feet(0.17, -1.4, -0.6, -0.6), heat: 2 }), slowOut],
    [0.72, key(REST, { hipY: 0.5, lean: -0.5, el: 1.3, ...hands(0.3, 0.05, 0.6), ...feet(0.2, -0.5, -0.5, -0.5), heat: 1.6 })],
    [1, REST],
  ],
  daze: key(REST, { hipY: 0.74, lean: 0.3, nod: 1.1, el: -0.1, cock: 0.3, ...hands(0.5, 0.05, 0.55), ...feet(0.42, 0.05, -0.8, -0.6), heat: 0.2 }),
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // It picks its feet up higher than it needs to, and sets them down as if something were asleep.
    foot(p, 'r', b.cycle, 0.55, 0.4 * amount, 0.34 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.04, 0.55, 0.36 * amount, 0.3 * amount, ahead, side)
    foot(p, 'l', b.cycle + 0.5, 0.55, 0.4 * amount, 0.34 * amount, ahead, side)
    foot(p, 'fr', b.cycle + 0.54, 0.55, 0.36 * amount, 0.3 * amount, ahead, side)
    p.hipY += Math.abs(Math.sin(c)) * 0.09 * amount + Math.sin(time * 1.5 + b.seed) * 0.014
    p.lean += Math.sin(c * 2) * 0.04 * amount
    p.el += Math.sin(c * 2 + 1) * 0.09 * amount - 0.12 * amount + Math.sin(time * 0.8 + b.seed) * 0.08
    p.nod += Math.sin(c * 2 + 2) * 0.08 * amount
    p.az = Math.sin(time * 0.5 + b.seed) ** 3 * 0.5
    p.look = p.az * 1.4
    p.cock = Math.sin(time * 1.1 + b.seed) * 0.09
    // The bells light in turn with the ripple in the roots.
    p.heat = 1.1 + Math.max(0, Math.sin(time * 6)) ** 2 * 0.9
  },
  build() {
    const hoof = (g: THREE.Group, at: number) => part(g, cyl(0.06, 0.035, 0.14, 5).rotateX(-Math.PI / 2), iron, 0, 0, at - 0.03)
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.24, 0.9, 1, 1.5), bone_, 0, 0, -0.38)
        part(g, cone(0.07, 0.26), bone_, 0, 0.12, -0.72, [-2.2, 0, 0])
      }),
      piece(true, (g) => {
        part(g, ball(0.27, 0.88, 1.08, 1.5), bone_, 0, 0, 0.12)
        cushion(g, 0.24, 0, 0.22, -0.08, 0.5)
        // Moss hangs off its back in long rags.
        for (const [x, z, l] of [[0.23, 0.1, 0.36], [0.24, -0.12, 0.46], [-0.23, 0, 0.42], [-0.24, -0.22, 0.34]] as const) part(g, cone(0.07, l), moss, x, 0.12, z, [Math.PI, 0, x * 0.5])
      }),
      piece(true, (g) => { part(g, cyl(0.075, 0.15, 0.82, 6).rotateX(Math.PI / 2), bone_, 0, 0, 0.39); part(g, ball(0.1, 0.8, 0.6, 2), moss, 0, -0.1, 0.24) }),
      piece(true, (g) => {
        part(g, box(0.17, 0.18, 0.24), bone_, 0, 0.02, 0.06)
        part(g, box(0.1, 0.11, 0.26), iron, 0, -0.02, 0.27)
        for (const s of [-1, 1]) {
          part(g, box(0.04, 0.06, 0.07), amber, s * 0.09, 0.05, 0.12)
          part(g, cone(0.055, 0.26), bone_, s * 0.09, 0.07, -0.04, [-0.5, 0, -s * 1.25])
          const out = ([x, y, z]: [number, number, number]): [number, number, number] => [s * x, y, z]
          crook(g, BEAM.map(out), 0.055, 0.026, bone_)
          for (const [i, to] of TINES) stick(g, out(BEAM[i]), out(to), 0.04, 0.016, bone_)
          for (const [x, y, z] of BELLS) part(g, cyl(0.035, 0.085, 0.15, 6), amber, s * x, y, z)
        }
      }),
      leg(FRAME.hind, false, [0.11, 0.05, 0.035], bone_, hoof),
      leg(FRAME.fore, true, [0.08, 0.045, 0.035], bone_, hoof),
    ]
    return { pieces, solve: beast(FRAME) }
  },
}
