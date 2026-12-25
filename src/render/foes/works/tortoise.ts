import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, burnt, cinder, cushion, type Frame, iron, leg, ring, rust, still, tin } from './kit'

/** A riveted dome on four stubs, with a wheel on top that nobody can turn any more. Everything soft about it is in its head. */
const FRAME: Frame = {
  hind: { thigh: 0.24, shin: 0.26, out: 0.5, at: -0.5, knee: v(0.4, 0.4, -0.4) },
  fore: { thigh: 0.24, shin: 0.26, out: 0.52, at: 0.5, knee: v(0, 0.4, 0.6) },
  neck: [0.06, 0.66, 0.46],
}
const REST = key(ZERO, { hipY: 0.44, nod: 0.05, el: 0.25, ...hands(0.66, 0.05, 0.66), ...feet(0.64, 0.05, -0.66, -0.66) })

export const tortoise: Design = {
  size: 1.2, head: 3, loose: 0.4, stride: 1.3, tread: [0.5, 0.5], ...still(REST),
  build() {
    const stub = (g: THREE.Group, at: number) => part(g, cyl(0.17, 0.14, 0.14, 7).rotateX(-Math.PI / 2), iron, 0, 0, at - 0.02)
    const pieces = [
      piece(false, (g) => part(g, box(0.5, 0.12, 0.5), burnt, 0, 0, 0)),
      piece(true, (g) => {
        part(g, new THREE.SphereGeometry(0.86, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.98, 1.06), rust, 0, 0.06, 0)
        part(g, cyl(0.94, 0.88, 0.16, 14).scale(1, 1, 1.06), iron, 0, 0.04, 0)
        // Seams, with their rivets.
        for (const a of [0, Math.PI / 3, -Math.PI / 3]) part(g, ring(0.87, 0.035, 14, Math.PI).scale(1, 0.98, 1), burnt, 0, 0.06, 0, [0, a, 0])
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; part(g, ball(0.055), tin, Math.sin(a) * 0.93, 0.06, Math.cos(a) * 0.98) }
        part(g, cyl(0.08, 0.12, 0.26, 6), iron, 0, 1, 0)
        part(g, ring(0.27, 0.045, 10).rotateX(Math.PI / 2), tin, 0, 1.12, 0)
        for (const a of [0, Math.PI / 2]) part(g, box(0.5, 0.05, 0.05), tin, 0, 1.12, 0, [0, a, 0])
        cushion(g, 0.34, -0.42, 0.72, -0.26, 0.4)
        cushion(g, 0.2, 0.52, 0.62, 0.2, 0.45)
        // A gauge, and the fire behind the vents.
        for (const s of [-1, 1]) part(g, box(0.07, 0.16, 0.05), cinder, s * 0.42, 0.34, 0.74, [-0.4, s * 0.5, 0])
      }),
      piece(true, (g) => { part(g, cyl(0.15, 0.17, 0.5, 7).rotateX(Math.PI / 2), burnt, 0, 0, 0.22); for (const z of [0.1, 0.24, 0.38]) part(g, ring(0.17, 0.03, 8), iron, 0, 0, z) }),
      piece(true, (g) => {
        part(g, ball(0.25, 1, 0.85, 1.05), rust, 0, 0, 0.12)
        part(g, cyl(0.02, 0.17, 0.3, 4).rotateX(Math.PI / 2), bone_, 0, -0.02, 0.4)
        for (const s of [-1, 1]) part(g, ball(0.07), amber, s * 0.17, 0.09, 0.22)
      }),
      leg(FRAME.hind, false, [0.18, 0.16, 0.15], burnt, stub),
      leg(FRAME.fore, true, [0.19, 0.17, 0.16], burnt, stub),
    ]
    return { pieces, solve: beast(FRAME) }
  },
}
