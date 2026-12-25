import { box, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, burnt, cinder, cone, type Frame, hinge, iron, leg, moss, ring, rust, still } from './kit'

/** A lean iron wolf, all rib and jaw. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.52, out: 0.17, at: -0.6, knee: v(0, 0.2, 1) },
  fore: { thigh: 0.4, shin: 0.44, out: 0.2, at: 0.36, knee: v(0, 0.1, -1), drop: -0.1 },
  neck: [0.14, 0.5, 0.3],
}
const REST = key(ZERO, { hipY: 0.88, lean: -0.05, nod: 0.18, el: 0.35, tip: 0.3, ...hands(0.2, 0.05, 0.42), ...feet(0.19, 0.05, -0.75, -0.75) })

export const hound: Design = {
  size: 1.02, head: 3, loose: 1, stride: 2.2, ...still(REST),
  build() {
    const claw = (g: Parameters<Parameters<typeof piece>[1]>[0], at: number) => { part(g, box(0.13, 0.2, 0.08), iron, 0, 0.05, at); part(g, cone(0.03, 0.12), bone_, 0, 0.12, at + 0.02, [0.3, 0, 0]) }
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.2, 0.85, 1, 1.35), rust, 0, 0.02, -0.56)
        // Nothing but a spine between its hips and its ribs.
        part(g, box(0.09, 0.1, 0.5), iron, 0, 0.06, -0.24)
        for (const z of [-0.12, -0.28, -0.44]) part(g, cone(0.05, 0.17), burnt, 0, 0.1, z, [-0.5, 0, 0])
      }),
      piece(true, (g) => {
        part(g, box(0.1, 0.1, 0.6), iron, 0, 0.13, 0.2)
        part(g, ball(0.14, 0.8, 1.1, 1.5), cinder, 0, -0.09, 0.2)
        for (const [i, z] of [-0.04, 0.12, 0.28].entries()) part(g, ring(0.25 + i * 0.02, 0.032, 10).scale(0.72, 1.12, 1), rust, 0, -0.08, z)
        part(g, ball(0.2, 1.05, 1.2, 0.8), rust, 0, -0.02, 0.44)
        // Hackles.
        for (const [i, z] of [0.5, 0.36, 0.22, 0.08].entries()) part(g, cone(0.06, 0.34 - i * 0.05), i % 2 ? burnt : rust, 0, 0.16, z, [-0.75, 0, 0])
        part(g, ball(0.12, 1.2, 0.5, 1.4), moss, 0.1, 0.17, 0.4)
      }),
      piece(true, (g) => { part(g, box(0.17, 0.22, 0.34), rust, 0, 0, 0.13); part(g, cone(0.06, 0.24), burnt, 0, 0.08, 0.1, [-0.9, 0, 0]) }),
      piece(true, (g) => {
        part(g, box(0.25, 0.2, 0.26), rust, 0, 0.04, 0.06)
        part(g, box(0.14, 0.12, 0.42), iron, 0, 0.02, 0.36)
        part(g, box(0.16, 0.05, 0.34), rust, 0, 0.09, 0.32, [0.12, 0, 0])
        for (const s of [-1, 1]) {
          part(g, cone(0.07, 0.36), rust, s * 0.1, 0.1, -0.02, [-0.45, 0, -s * 0.22])
          part(g, box(0.05, 0.05, 0.1), amber, s * 0.12, 0.09, 0.17, [0, 0, s * 0.3])
          for (const z of [0.3, 0.42, 0.53]) part(g, cone(0.022, 0.11), bone_, s * 0.055, -0.02, z, [Math.PI, 0, 0])
        }
      }),
      ...[leg(FRAME.hind, false, [0.12, 0.06, 0.04], rust, claw), leg(FRAME.fore, true, [0.09, 0.055, 0.04], rust, claw)].map((l) => l),
      piece(true, (g) => {
        part(g, box(0.12, 0.05, 0.36), iron, 0, -0.02, 0.18)
        for (const s of [-1, 1]) for (const z of [0.2, 0.33]) part(g, cone(0.02, 0.09), bone_, s * 0.05, 0, z)
      }),
      piece(false, (g) => { for (let i = 0; i < 5; i++) part(g, cone(0.06 - i * 0.008, 0.26), i % 2 ? iron : burnt, 0, i * 0.03, -i * 0.15, [-1.45 + i * 0.12, 0, 0]) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, [rump, , , head, , , , , , , , , jaw, tail]) => {
      hinge(jaw, head, 0, -0.05, 0.12, 0.12 + p.tip)
      hinge(tail, rump, 0, 0.1, -0.78, p.swing * 0.3 - 0.1, p.swing)
    }) }
  },
}
