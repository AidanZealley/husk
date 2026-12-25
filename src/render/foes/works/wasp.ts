import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, key, piece, type Pose, ZERO } from '../kit'
import { amber, ball, bone_, brass, burnt, cone, hinge, iron, ring, rust, soot, still, tin } from './kit'

/** A cog with a sting. Four blades of tin hold it up, and its tail hangs curled under it. */
const REST = key(ZERO, { hipY: 1.15, lean: -0.15, nod: 0.25, swing: 0.45, tip: 0.35 })

export const wasp: Design = {
  size: 0.82, head: 1, loose: 1.3, stride: 1, ...still(REST),
  build() {
    const blade = (s: number, back: number) => piece(true, (g) => { part(g, box(0.72, 0.02, 0.17).translate(s * 0.38, 0, 0), tin, 0, 0, 0, [0, s * back, 0]); part(g, box(0.7, 0.03, 0.035).translate(s * 0.36, 0, 0.08), iron, 0, 0, 0, [0, s * back, 0]) })
    const pieces = [
      piece(true, (g) => {
        part(g, ball(0.2, 1, 1, 1.15), brass)
        part(g, ring(0.23, 0.05, 10).rotateY(Math.PI / 2), burnt)
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(g, box(0.1, 0.09, 0.09), rust, 0, Math.sin(a) * 0.3, Math.cos(a) * 0.3, [-a, 0, 0]) }
        for (const s of [-1, 1]) for (const z of [-0.08, 0.06, 0.18]) part(g, cone(0.02, 0.34), iron, s * 0.1, -0.14, z, [Math.PI - z * 2, 0, s * 0.35])
      }),
      piece(true, (g) => {
        part(g, ball(0.17, 1.15, 0.95, 0.9), soot)
        for (const s of [-1, 1]) { part(g, ball(0.075, 0.8, 1.3, 1), amber, s * 0.13, 0.04, 0.08); part(g, cone(0.02, 0.32), iron, s * 0.06, 0.12, 0.06, [0.8, 0, -s * 0.5]); part(g, cone(0.03, 0.13), bone_, s * 0.06, -0.1, 0.12, [2.4, 0, s * 0.4]) }
      }),
      ...[0, 1, 2].map((i) => piece(false, (g) => {
        const r = [0.2, 0.17, 0.11][i]
        part(g, cyl(r * 0.9, r, 0.26, 7).rotateX(-Math.PI / 2), i % 2 ? soot : brass, 0, 0, -0.12)
        part(g, cyl(r * 1.05, r * 1.05, 0.05, 7).rotateX(Math.PI / 2), i % 2 ? brass : soot, 0, 0, -0.2)
        if (i === 2) part(g, cone(0.06, 0.5).rotateX(-Math.PI / 2), bone_, 0, 0, -0.22)
      })),
      blade(-1, 0.35), blade(1, 0.35), blade(-1, -0.25), blade(1, -0.25),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, _b: unknown, [body, head, one, two, three, ...wings]: THREE.Object3D[]) {
  body.position.set(p.hipX, p.hipY, p.hipZ)
  body.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  hinge(head, body, 0, 0.02, 0.3, p.nod, p.look, p.cock)
  // `tip` curls the tail under.
  hinge(one, body, 0, -0.02, -0.2, -p.tip)
  hinge(two, one, 0, 0, -0.24, -p.tip)
  hinge(three, two, 0, 0, -0.24, -p.tip)
  wings.forEach((w, i) => { const s = i % 2 ? 1 : -1; hinge(w, body, s * 0.1, 0.17, i > 1 ? -0.06 : 0.04, 0, 0, s * p.swing) })
}
