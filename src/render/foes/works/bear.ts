import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { ball, beast, bone_, burnt, cinder, cone, crook, cushion, fern, type Frame, glare, hinge, iron, leg, ring, rust, soot, still } from './kit'

/** A boiler that something enormous has moved into. The fire door is in its chest, so it shows when it rears. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.42, out: 0.36, at: -0.72, knee: v(0, 0.2, 1), drop: -0.12 },
  fore: { thigh: 0.52, shin: 0.52, out: 0.5, at: 0.42, knee: v(0, 0.1, -1), drop: -0.12 },
  neck: [0.06, 0.72, 0.18],
}
const REST = key(ZERO, { hipY: 0.98, lean: -0.04, nod: 0.3, el: -0.35, tip: 0.1, ...hands(0.52, 0.1, 0.56), ...feet(0.4, 0.08, -0.74, -0.74) })

export const bear: Design = {
  size: 1.32, head: 3, loose: 0.45, stride: 2.3, tread: [0.5, 0.5], ...still(REST),
  build() {
    const paw = (g: THREE.Group, at: number) => {
      part(g, box(0.34, 0.36, 0.2), iron, 0, 0.06, at - 0.04)
      for (const x of [-0.12, 0, 0.12]) part(g, cone(0.05, 0.3), bone_, x, 0.2, at - 0.02, [0.25, 0, 0])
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
        // Its hump is a bank of earth, with moss on it and what is left of two trees.
        part(g, ball(0.5, 1.08, 0.7, 0.95), burnt, 0, 0.55, 0.26)
        cushion(g, 0.34, 0, 0.84, 0.24)
        crook(g, [[0.2, 0.7, 0.1], [0.34, 1.2, -0.02], [0.24, 1.5, -0.16], [0.4, 1.8, -0.2]], 0.075, 0.025, soot)
        crook(g, [[0.33, 1.15, 0], [0.6, 1.38, 0.08]], 0.045, 0.02, soot)
        crook(g, [[-0.24, 0.7, 0], [-0.42, 1.12, -0.14], [-0.34, 1.42, -0.1]], 0.065, 0.02, soot)
        crook(g, [[-0.4, 1.08, -0.13], [-0.66, 1.22, -0.2]], 0.035, 0.015, soot)
        // Roots, all the way down its sides.
        for (const s of [-1, 1]) for (const z of [-0.14, 0.14, 0.4]) crook(g, [[s * 0.3, 0.72, z], [s * 0.6, 0.4, z + 0.05], [s * 0.64, 0, z - 0.04], [s * 0.5, -0.36, z + 0.06]], 0.06, 0.02, z === 0.14 ? fern : burnt, 4)
        for (const s of [-1, 1]) part(g, ball(0.27, 0.8, 1.05, 1), rust, s * 0.52, 0, 0.42)
      }),
      piece(true, (g) => part(g, cyl(0.34, 0.46, 0.4, 8).rotateX(Math.PI / 2), burnt, 0, 0, 0.08)),
      piece(true, (g) => {
        part(g, ball(0.32, 1.05, 0.85, 1), burnt, 0, 0.04, 0.1)
        part(g, box(0.52, 0.12, 0.42), rust, 0, 0.24, 0.16, [0.22, 0, 0])
        part(g, cyl(0.13, 0.22, 0.46, 6).rotateX(Math.PI / 2), rust, 0, 0, 0.5)
        part(g, box(0.17, 0.1, 0.1), soot, 0, 0.09, 0.7)
        glare(g, 0.16, 0.14, 0.36, 0.08, soot)
        for (const s of [-1, 1]) {
          part(g, cyl(0.09, 0.11, 0.08, 6).rotateX(Math.PI / 2), burnt, s * 0.27, 0.29, -0.04)
          for (const [z, l] of [[0.64, 0.2], [0.48, 0.12]] as const) part(g, cone(0.035, l), bone_, s * 0.1, -0.08, z, [Math.PI, 0, 0])
        }
      }),
      leg(FRAME.hind, false, [0.24, 0.17, 0.15], burnt, paw),
      leg(FRAME.fore, true, [0.25, 0.19, 0.18], burnt, paw),
      piece(true, (g) => { part(g, box(0.22, 0.08, 0.3), iron, 0, -0.03, 0.15); for (const s of [-1, 1]) part(g, cone(0.03, 0.13), bone_, s * 0.07, 0, 0.26) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, bones) => hinge(bones[12], bones[3], 0, -0.08, 0.3, 0.1 + p.tip)) }
  },
}
