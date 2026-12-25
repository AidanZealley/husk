import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, burnt, cinder, cone, cushion, type Frame, hinge, iron, leg, moss, fern, ring, rust, still, tin } from './kit'

/** A boiler that something enormous has moved into. The fire door is in its chest, so it shows when it rears. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.42, out: 0.36, at: -0.72, knee: v(0, 0.2, 1), drop: -0.12 },
  fore: { thigh: 0.52, shin: 0.52, out: 0.5, at: 0.42, knee: v(0, 0.1, -1), drop: -0.12 },
  neck: [0.06, 0.72, 0.18],
}
const REST = key(ZERO, { hipY: 0.98, lean: -0.04, nod: 0.16, el: 0.1, tip: 0.1, ...hands(0.52, 0.1, 0.56), ...feet(0.4, 0.08, -0.74, -0.74) })

export const bear: Design = {
  size: 1.32, head: 3, loose: 0.45, stride: 2.3, tread: [0.5, 0.5], ...still(REST),
  build() {
    const paw = (g: THREE.Group, at: number) => {
      part(g, box(0.34, 0.36, 0.2), iron, 0, 0.06, at - 0.04)
      for (const x of [-0.11, 0, 0.11]) part(g, cone(0.045, 0.2), bone_, x, 0.2, at - 0.02, [0.25, 0, 0])
    }
    const pieces = [
      piece(false, (g) => {
        part(g, ball(0.52, 1, 0.95, 1.05), burnt, 0, 0.02, -0.55)
        part(g, ring(0.5, 0.05, 12), iron, 0, 0.04, -0.4)
        cushion(g, 0.3, -0.1, 0.42, -0.6)
        part(g, ball(0.12), rust, 0, 0.12, -1.08)
      }),
      piece(true, (g) => {
        part(g, cyl(0.6, 0.56, 0.95, 10).rotateX(Math.PI / 2), rust, 0, 0.08, 0.18)
        for (const z of [-0.2, 0.22, 0.6]) part(g, ring(0.6, 0.045, 14), iron, 0, 0.08, z)
        // The fire door.
        part(g, cyl(0.36, 0.36, 0.08, 10).rotateX(Math.PI / 2), iron, 0, -0.1, 0.68)
        for (const x of [-0.16, 0, 0.16]) part(g, box(0.07, 0.36, 0.06), cinder, x, -0.12, 0.72)
        // Its hump is a hillside, with things growing on it.
        part(g, ball(0.5, 1.05, 0.62, 0.95), moss, 0, 0.58, 0.22)
        part(g, ball(0.3, 1.2, 0.6, 1), fern, 0.28, 0.62, -0.12)
        for (const [x, z, h, r] of [[0.1, 0.2, 0.42, 0.3], [-0.22, 0.05, 0.36, -0.35], [0.26, 0, 0.3, -0.2]] as const) part(g, cone(0.045, h), burnt, x, 0.82, z, [-0.2, 0, r])
        for (const s of [-1, 1]) part(g, ball(0.27, 0.8, 1.05, 1), rust, s * 0.52, 0, 0.42)
      }),
      piece(true, (g) => part(g, cyl(0.34, 0.46, 0.4, 8).rotateX(Math.PI / 2), burnt, 0, 0, 0.08)),
      piece(true, (g) => {
        part(g, ball(0.34, 1.05, 0.95, 0.95), rust, 0, 0.04, 0.14)
        part(g, box(0.26, 0.17, 0.32), tin, 0, 0, 0.48)
        part(g, box(0.16, 0.09, 0.08), iron, 0, 0.07, 0.65)
        part(g, ball(0.2, 1.3, 0.45, 1), moss, 0, 0.34, 0.06)
        for (const s of [-1, 1]) {
          part(g, cyl(0.12, 0.12, 0.08, 8).rotateX(Math.PI / 2), burnt, s * 0.27, 0.32, 0.04)
          part(g, box(0.08, 0.06, 0.06), amber, s * 0.14, 0.12, 0.45)
          part(g, cone(0.035, 0.16), bone_, s * 0.09, -0.06, 0.58, [Math.PI, 0, 0])
        }
      }),
      leg(FRAME.hind, false, [0.24, 0.17, 0.15], burnt, paw),
      leg(FRAME.fore, true, [0.25, 0.19, 0.18], burnt, paw),
      piece(true, (g) => { part(g, box(0.22, 0.08, 0.3), iron, 0, -0.03, 0.15); for (const s of [-1, 1]) part(g, cone(0.03, 0.13), bone_, s * 0.07, 0, 0.26) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, bones) => hinge(bones[12], bones[3], 0, -0.08, 0.3, 0.1 + p.tip)) }
  },
}
