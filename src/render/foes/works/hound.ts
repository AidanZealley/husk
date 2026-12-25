import { box, part } from '../../parts'
import { type Design, feet, foot, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { ball, beast, bone_, cinder, cone, cushion, type Frame, glare, hinge, hull, iron, leg, ring, soot } from './kit'

/** A lean soot wolf, all rib and jaw. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.52, out: 0.17, at: -0.6, knee: v(0, 0.2, 1) },
  fore: { thigh: 0.4, shin: 0.44, out: 0.2, at: 0.36, knee: v(0, 0.1, -1), drop: -0.1 },
  neck: [0.14, 0.5, 0.3],
}
// Its hands are its front paws. `tip` opens its jaw, `swing` points its tail, and `el` lifts its neck.
const REST = key(ZERO, { hipY: 0.88, lean: -0.05, nod: 0.18, el: 0.35, tip: 0.15, ...hands(0.2, 0.05, 0.42), ...feet(0.19, 0.05, -0.75, -0.75) })
const LEAP = key(REST, { hipY: 1, hipZ: 0.3, lean: -0.24, nod: 0.02, el: 0.1, tip: 0.85, ...hands(0.17, 0.78, 1.3), ...feet(0.17, 0.35, -1.5, -1.4), heat: 3.4 })
const LAND = key(REST, { hipY: 0.6, hipZ: 0.05, lean: 0.34, nod: 0.4, el: -0.1, tip: 0.1, swing: 0.7, ...hands(0.36, 0.05, 0.78), ...feet(0.36, 0.05, -0.34, -0.2), heat: 1.4 })

export const hound: Design = {
  size: 1.02, head: 3, loose: 1, stride: 2.2, painted: true,
  rest: REST,
  windup: [
    [0, REST],
    // Sinks, front first, with its ribs lighting up.
    [0.38, key(REST, { hipY: 0.56, hipZ: -0.18, lean: 0.3, nod: 0.02, el: -0.1, tip: 0.35, swing: -0.4, ...hands(0.34, 0.05, 0.56), heat: 2.2 }), slowOut],
    // Shifts from one hind foot to the other, and holds still.
    [0.56, key(REST, { hipY: 0.52, hipZ: -0.26, lean: 0.32, nod: 0, el: -0.12, tip: 0.45, twist: 0.18, swing: 0.4, ...hands(0.34, 0.05, 0.56), heat: 2.8 })],
    [0.72, key(REST, { hipY: 0.52, hipZ: -0.3, lean: 0.32, nod: 0, el: -0.12, tip: 0.5, twist: -0.18, swing: -0.2, ...hands(0.34, 0.05, 0.56), heat: 3.2 })],
    [0.9, key(REST, { hipY: 0.48, hipZ: -0.4, lean: 0.36, nod: -0.06, el: -0.16, tip: 0.6, ...hands(0.34, 0.05, 0.52), heat: 3.6 })],
    [1, LEAP, slowIn],
  ],
  after: [
    [0, LEAP],
    [0.18, key(LEAP, { hipY: 1.16, lean: 0.06, nod: 0.2, tip: 0.95, ...hands(0.18, 0.6, 1.2), ...feet(0.17, 0.8, -1.1, -1) })],
    // The jaw shuts as it comes down.
    [0.36, LAND, slowIn],
    // Skids round to look for whoever it missed.
    [0.6, key(LAND, { hipY: 0.56, twist: 0.7, roll: -0.16, look: 0.5, swing: -0.9, heat: 0.6 }), slowOut],
    [1.05, key(LAND, { hipY: 0.7, twist: 0.4, look: 0.3, swing: -0.4, heat: 0.6 })],
    [1.41, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -1.2, lean: -0.6, el: 0.9, ...hands(0.26, -1.3, 0.4), ...feet(0.22, -1.7, -0.5, -0.5) })],
    // Digs itself out with its front feet.
    [0.36, key(REST, { hipY: -0.3, lean: -0.7, el: 0.8, tip: 0.7, ...hands(0.34, 0.05, 0.66), ...feet(0.22, -1.2, -0.5, -0.5), heat: 2 }), slowOut],
    [0.6, key(REST, { hipY: 0.5, lean: -0.4, el: 0.6, tip: 0.5, ...hands(0.3, 0.05, 0.6), ...feet(0.3, -0.3, -0.6, -0.6), heat: 1.6 })],
    // And shakes.
    [0.74, key(REST, { hipY: 0.82, roll: 0.36, cock: -0.5, swing: 0.9 })],
    [0.86, key(REST, { hipY: 0.82, roll: -0.3, cock: 0.45, swing: -0.9 })],
    [1, REST],
  ],
  daze: key(LAND, { roll: 0.25, nod: 0.75, tip: 0.5, swing: 0, heat: 0.5 }),
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // It goes round its prey broadside on, and only its head stays on them.
    const round = Math.max(-1, Math.min(1, side)) * amount
    p.yaw = round * 1.15
    p.az = -round * 0.55
    p.look = -round
    const along = Math.min(1, Math.abs(ahead) + Math.abs(side)) * (ahead < -0.3 ? -1 : 1)
    foot(p, 'r', b.cycle, 0.52, 0.4 * amount, 0.24 * amount, along, 0)
    foot(p, 'fl', b.cycle + 0.08, 0.52, 0.42 * amount, 0.2 * amount, along, 0)
    foot(p, 'l', b.cycle + 0.5, 0.52, 0.4 * amount, 0.24 * amount, along, 0)
    foot(p, 'fr', b.cycle + 0.58, 0.52, 0.42 * amount, 0.2 * amount, along, 0)
    p.hipY += Math.sin(c * 2) * 0.04 * amount - 0.06 * amount + Math.sin(time * 2.2 + b.seed) * 0.015
    p.lean += 0.08 * amount
    p.el -= 0.35 * amount
    p.roll = Math.sin(c) * 0.09 * amount
    p.twist = Math.cos(c) * 0.12 * amount
    p.tip += Math.max(0, Math.sin(time * 5 + b.seed)) * 0.14
    p.swing = Math.sin(time * 1.7 + b.seed) * 0.5
  },
  build() {
    const claw = (g: Parameters<Parameters<typeof piece>[1]>[0], at: number) => { part(g, box(0.13, 0.2, 0.08), soot, 0, 0.05, at); part(g, cone(0.03, 0.12), bone_, 0, 0.12, at + 0.02, [0.3, 0, 0]) }
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.2, 0.85, 1, 1.35), iron, 0, 0.02, -0.56)
        // Nothing but a spine between its hips and its ribs.
        part(g, box(0.09, 0.1, 0.5), soot, 0, 0.06, -0.24)
        for (const z of [-0.12, -0.28, -0.44]) part(g, cone(0.05, 0.17), hull, 0, 0.1, z, [-0.5, 0, 0])
      }),
      piece(true, (g) => {
        part(g, box(0.1, 0.1, 0.6), soot, 0, 0.13, 0.2)
        part(g, ball(0.14, 0.8, 1.1, 1.5), cinder, 0, -0.09, 0.2)
        for (const [i, z] of [-0.04, 0.12, 0.28].entries()) part(g, ring(0.25 + i * 0.02, 0.032, 10).scale(0.72, 1.12, 1), bone_, 0, -0.08, z)
        part(g, ball(0.2, 1.05, 1.2, 0.8), iron, 0, -0.02, 0.44)
        // Hackles.
        for (const [i, z] of [0.5, 0.36, 0.22, 0.08].entries()) part(g, cone(0.06, 0.34 - i * 0.05), i % 2 ? soot : soot, 0, 0.16, z, [-0.75, 0, 0])
        cushion(g, 0.13, 0.1, 0.2, 0.42)
      }),
      piece(true, (g) => { part(g, box(0.17, 0.22, 0.34), iron, 0, 0, 0.13); part(g, cone(0.06, 0.24), hull, 0, 0.08, 0.1, [-0.9, 0, 0]) }),
      piece(true, (g) => {
        part(g, box(0.25, 0.2, 0.26), iron, 0, 0.04, 0.06)
        part(g, box(0.14, 0.12, 0.42), soot, 0, 0.02, 0.36)
        part(g, box(0.16, 0.05, 0.34), iron, 0, 0.09, 0.32, [0.12, 0, 0])
        glare(g, 0.1, 0.1, 0.19, 0.055, hull)
        for (const s of [-1, 1]) {
          part(g, cone(0.07, 0.36), iron, s * 0.1, 0.1, -0.02, [-0.45, 0, -s * 0.22])
          for (const z of [0.3, 0.42, 0.53]) part(g, cone(0.022, 0.11), bone_, s * 0.055, -0.02, z, [Math.PI, 0, 0])
        }
      }),
      ...[leg(FRAME.hind, false, [0.12, 0.06, 0.04], iron, claw), leg(FRAME.fore, true, [0.09, 0.055, 0.04], iron, claw)].map((l) => l),
      piece(true, (g) => {
        part(g, box(0.12, 0.05, 0.36), soot, 0, -0.02, 0.18)
        for (const s of [-1, 1]) for (const z of [0.2, 0.33]) part(g, cone(0.02, 0.09), bone_, s * 0.05, 0, z)
      }),
      piece(false, (g) => { for (let i = 0; i < 5; i++) part(g, cone(0.06 - i * 0.008, 0.26), i % 2 ? soot : hull, 0, i * 0.03, -i * 0.15, [-1.45 + i * 0.12, 0, 0]) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, [rump, , , head, , , , , , , , , jaw, tail]) => {
      hinge(jaw, head, 0, -0.05, 0.12, p.tip)
      hinge(tail, rump, 0, 0.1, -0.78, p.swing * 0.3 - 0.1, p.swing)
    }) }
  },
}
