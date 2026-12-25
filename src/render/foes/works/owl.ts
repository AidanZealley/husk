import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, key, piece, type Pose, ZERO } from '../kit'
import { amber, ball, bone_, cinder, cone, cushion, hinge, hull, iron, plate, still, tin } from './kit'

/** A lantern that learned to fly: two great glass eyes over a caged fire, on wings of torn tin. */
const REST = key(ZERO, { hipY: 1.5, lean: -0.12, nod: 0.15, swing: 0.12, tip: 0.1 })

/** A fan of feathers from the shoulder along +X, each longer than the one before. */
const fan = (g: THREE.Group, n: number, from: number, to: number, long: number, s: number) => {
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / (n - 1)
    const l = long * (0.72 + 0.28 * Math.sin((i / (n - 1)) * 2.2 + 0.5))
    part(g, box(l, 0.025, 0.15).translate(l / 2, 0, 0), i % 2 ? tin : bone_, 0, i * 0.012, 0, [0, s > 0 ? a : Math.PI - a, 0])
  }
}
export const owl: Design = {
  size: 1.05, head: 1, loose: 1.1, stride: 2, ...still(REST),
  build() {
    const wing = (s: number) => [
      piece(true, (g) => { part(g, box(0.56, 0.06, 0.12), plate, s * 0.28, 0.02, 0.06); fan(g, 4, 0.35, 1.25, 0.62, s) }),
      piece(true, (g) => { part(g, box(0.5, 0.05, 0.08), plate, s * 0.25, 0.02, 0.05); fan(g, 5, -0.05, 1.2, 0.8, s) }),
    ]
    const pieces = [
      piece(false, (g) => {
        // The cage, and the fire in it.
        part(g, cyl(0.2, 0.15, 0.46, 6), cinder, 0, -0.05, 0)
        part(g, cyl(0.3, 0.26, 0.1, 6), iron, 0, 0.22, 0)
        part(g, cyl(0.26, 0.16, 0.12, 6), iron, 0, -0.34, 0)
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; part(g, box(0.05, 0.54, 0.05), plate, Math.sin(a) * 0.26, -0.06, Math.cos(a) * 0.26) }
        for (const x of [-0.2, 0, 0.2]) part(g, box(0.14, 0.025, 0.5).translate(0, 0, -0.25), x ? tin : bone_, x * 0.4, -0.26, -0.12, [0.5, -x * 1.3, 0])
        for (const s of [-1, 1]) for (const t of [-0.05, 0.05]) part(g, cone(0.03, 0.2), bone_, s * 0.13 + t, -0.4, 0.1, [Math.PI - 0.5, 0, 0])
      }),
      piece(true, (g) => {
        part(g, ball(0.36, 1.2, 0.86, 0.9), plate, 0, 0.06, 0)
        // Brows that never lift.
        for (const s of [-1, 1]) part(g, box(0.44, 0.09, 0.2), hull, s * 0.2, 0.27, 0.28, [0.2, 0, s * 0.32])
        cushion(g, 0.16, 0, 0.36, -0.12)
        for (const s of [-1, 1]) {
          part(g, cyl(0.2, 0.2, 0.1, 10).rotateX(Math.PI / 2), iron, s * 0.19, 0.08, 0.28)
          part(g, cyl(0.155, 0.155, 0.12, 10).rotateX(Math.PI / 2), amber, s * 0.19, 0.08, 0.29)
          part(g, cyl(0.06, 0.06, 0.14, 7).rotateX(Math.PI / 2), iron, s * 0.17, 0.08, 0.29)
          part(g, cone(0.1, 0.46), plate, s * 0.32, 0.24, 0, [-0.15, 0, -s * 0.6])
        }
        part(g, cone(0.06, 0.2), bone_, 0, 0.02, 0.34, [2.7, 0, 0])
      }),
      ...wing(-1),
      ...wing(1),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, _b: unknown, [body, head, inR, outR, inL, outL]: THREE.Object3D[]) {
  body.position.set(p.hipX, p.hipY, p.hipZ)
  body.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  hinge(head, body, 0, 0.42, 0.03, 0)
  head.rotation.set(p.nod, p.yaw + p.look, p.cock, 'YXZ')
  // `swing` lifts the wings and `tip` bends them.
  for (const [inner, outer, s] of [[inR, outR, -1], [inL, outL, 1]] as const) {
    hinge(inner, body, s * 0.2, 0.16, -0.02, 0, 0, s * p.swing)
    hinge(outer, inner, s * 0.54, 0.02, 0, 0, s * 0.18, s * p.tip)
  }
}
