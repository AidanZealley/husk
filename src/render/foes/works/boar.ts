import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { ball, beast, bone_, cinder, cone, crook, cushion, type Frame, glare, hull, iron, leg, plate, ring, rod, soot, still, tin } from './kit'

/** A wedge of old plate behind two great tusks of pipe, with a row of smokestacks for bristles. */
const FRAME: Frame = {
  hind: { thigh: 0.34, shin: 0.36, out: 0.27, at: -0.68, knee: v(0, 0.3, 1), drop: -0.08 },
  fore: { thigh: 0.34, shin: 0.36, out: 0.34, at: 0.34, knee: v(0, 0.2, -1), drop: -0.18 },
  neck: [0.02, 0.6, 0.16],
}
const REST = key(ZERO, { hipY: 0.8, lean: 0.06, nod: 0.2, el: -0.4, ...hands(0.35, 0.06, 0.4), ...feet(0.29, 0.06, -0.72, -0.72) })
const STACKS = [[0.52, 0.42, 0.74, 0.12], [0.56, 0.06, 0.62, 0.11], [0.36, -0.32, 0.46, 0.1]] as const

export const boar: Design = {
  size: 1.12, head: 3, loose: 0.7, stride: 2, tread: [0.35, 0.4], ...still(REST),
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
