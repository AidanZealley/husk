import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, burnt, cone, cushion, type Frame, iron, leg, moss, still, tin } from './kit'

/** The only slender thing in the Works: long legs, a long neck, and a crown of branches hung with glass bells. */
const FRAME: Frame = {
  hind: { thigh: 0.56, shin: 0.66, out: 0.16, at: -0.5, knee: v(0, 0.2, 1) },
  fore: { thigh: 0.52, shin: 0.62, out: 0.17, at: 0.3, knee: v(0, 0.1, -1), drop: -0.08 },
  neck: [0.14, 0.4, 0.66],
}
const REST = key(ZERO, { hipY: 1.16, lean: -0.06, nod: 0.25, el: 1.12, ...hands(0.17, 0.05, 0.34), ...feet(0.17, 0.05, -0.62, -0.62) })
/** Each branch of one antler: where it starts, how long, how far out and how far back it leans. */
const BRANCHES = [[0, 0, 0.62, 0.62, -0.3], [0.32, 0.42, 0.5, 0.15, 0.35], [0.36, 0.48, 0.5, 1.15, -0.1], [0.2, 0.26, 0.34, 1.35, 0.5]] as const

export const doe: Design = {
  size: 1.08, head: 3, loose: 0.9, stride: 2.6, ...still(REST),
  build() {
    const hoof = (g: THREE.Group, at: number) => part(g, cyl(0.06, 0.035, 0.14, 5).rotateX(-Math.PI / 2), iron, 0, 0, at - 0.03)
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.24, 0.9, 1, 1.5), tin, 0, 0, -0.38)
        part(g, cone(0.07, 0.26), bone_, 0, 0.12, -0.72, [-2.2, 0, 0])
      }),
      piece(true, (g) => {
        part(g, ball(0.27, 0.88, 1.08, 1.5), tin, 0, 0, 0.12)
        cushion(g, 0.24, 0, 0.22, -0.08, 0.5)
        // Moss hangs off its back in long rags.
        for (const [x, z, l] of [[0.23, 0.1, 0.36], [0.24, -0.12, 0.46], [-0.23, 0, 0.42], [-0.24, -0.22, 0.34]] as const) part(g, cone(0.07, l), moss, x, 0.12, z, [Math.PI, 0, x * 0.5])
      }),
      piece(true, (g) => { part(g, cyl(0.075, 0.15, 0.7, 6).rotateX(Math.PI / 2), tin, 0, 0, 0.33); part(g, ball(0.1, 0.8, 0.6, 2), moss, 0, -0.1, 0.24) }),
      piece(true, (g) => {
        part(g, box(0.17, 0.18, 0.24), tin, 0, 0.02, 0.06)
        part(g, box(0.1, 0.11, 0.26), bone_, 0, -0.02, 0.27)
        for (const s of [-1, 1]) {
          part(g, box(0.04, 0.06, 0.07), amber, s * 0.09, 0.05, 0.12)
          part(g, cone(0.055, 0.26), tin, s * 0.09, 0.07, -0.04, [-0.5, 0, -s * 1.25])
          for (const [x, y, l, out, back] of BRANCHES) part(g, cyl(0.022, 0.036, l, 5).translate(0, l / 2, 0), burnt, s * (0.05 + x), 0.1 + y, -0.04, [-back, 0, -s * out])
          for (const [x, y, z] of [[0.42, 0.5, 0.05], [0.82, 0.58, -0.02], [0.52, 0.22, 0.12]] as const) {
            part(g, box(0.012, 0.14, 0.012), iron, s * x, y + 0.1, z)
            part(g, cyl(0.035, 0.075, 0.13, 6), amber, s * x, y, z)
          }
        }
      }),
      leg(FRAME.hind, false, [0.11, 0.05, 0.035], tin, hoof),
      leg(FRAME.fore, true, [0.08, 0.045, 0.035], tin, hoof),
    ]
    return { pieces, solve: beast(FRAME) }
  },
}
