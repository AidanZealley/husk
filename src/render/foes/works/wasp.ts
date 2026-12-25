import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Body, type Design, key, piece, type Pose, slowIn, slowOut, ZERO } from '../kit'
import { amber, ball, bone_, cinder, cone, hinge, hull, iron, plate, ring, soot, tin } from './kit'

/** A cog with a sting. Four blades of tin hold it up, and its tail hangs curled under it. */
// `swing` is how high its wings are held, `aura` how fast they beat, and `tip` how far its tail is curled under it.
const REST = key(ZERO, { hipY: 1.2, lean: -0.15, nod: 0.25, swing: 0.3, tip: 0.35, aura: 6 })
/** Tail first, with the sting out ahead of it. */
const DIVE = key(REST, { hipY: 1.35, hipZ: 0.1, lean: 0.75, nod: -0.3, swing: 0.9, tip: 1.15, heat: 3.4 })

export const wasp: Design = {
  size: 0.82, head: 1, loose: 1.3, stride: 1, painted: true, brittle: true,
  rest: REST,
  windup: [
    [0, REST],
    // Backs up and climbs, and folds its sting under.
    [0.5, key(REST, { hipY: 1.95, hipZ: -0.35, lean: -0.6, nod: 0.5, tip: 0.7, aura: 9, heat: 2 }), slowOut],
    [0.86, key(REST, { hipY: 2.1, hipZ: -0.45, lean: -0.5, nod: 0.5, tip: 1.05, aura: 11, heat: 3 })],
    [1, DIVE, slowIn],
  ],
  after: [
    [0, DIVE],
    // The bottom of the curve is where the hero is.
    [0.13, key(DIVE, { hipY: 0.72, lean: 0.3, tip: 1.3 }), slowOut],
    [0.24, key(DIVE, { hipY: 0.8, lean: -0.35, tip: 1 })],
    [0.38, key(REST, { hipY: 1.7, lean: -0.9, tip: 0.3, heat: 1.6 })],
    [0.62, key(REST, { hipY: 1.8, lean: -0.2, roll: 0.7, twist: 0.6, aura: 8 }), slowOut],
    [0.98, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -0.7, yaw: 5, swing: 1.4, aura: 1 })],
    [0.4, key(REST, { hipY: 0.2, yaw: 2.6, swing: 1.2, aura: 6, heat: 2 }), slowOut],
    [0.75, key(REST, { hipY: 1.6, yaw: 0.5, lean: -0.5, aura: 9, heat: 1.6 }), slowOut],
    [1, REST],
  ],
  daze: key(REST, { hipY: 0.3, lean: 0.4, roll: 1.1, swing: -0.4, tip: 1.2, aura: 1, heat: 0.4 }),
  walk(p, b, { time, amount, ahead, side }) {
    // Never still: it hangs from its wings and is blown about under them.
    const s = b.seed
    p.hipY += Math.sin(time * 3.7 + s) * 0.15 + Math.sin(time * 5.9 + s * 2) * 0.07
    p.hipX = Math.sin(time * 2.9 + s * 3) * 0.16
    p.lean += ahead * amount * 0.4
    p.roll = -side * amount * 0.5 + Math.sin(time * 2.9 + s * 3 + 1.2) * 0.2
    p.yaw = Math.sin(time * 1.7 + s) * 0.24
    p.tip += Math.sin(time * 2.3 + s) * 0.2
    p.heat = 1 + Math.sin(time * 8 + s) * 0.3
  },
  build() {
    const blade = (s: number, back: number) => piece(true, (g) => { part(g, box(0.72, 0.02, 0.17).translate(s * 0.38, 0, 0), tin, 0, 0, 0, [0, s * back, 0]); part(g, box(0.7, 0.03, 0.035).translate(s * 0.36, 0, 0.08), iron, 0, 0, 0, [0, s * back, 0]) })
    const pieces = [
      piece(true, (g) => {
        part(g, ball(0.2, 1, 1, 1.15), tin)
        part(g, ring(0.23, 0.05, 10).rotateY(Math.PI / 2), hull)
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; part(g, box(0.1, 0.09, 0.09), plate, 0, Math.sin(a) * 0.3, Math.cos(a) * 0.3, [-a, 0, 0]) }
        for (const s of [-1, 1]) for (const z of [-0.08, 0.06, 0.18]) part(g, cone(0.02, 0.34), iron, s * 0.1, -0.14, z, [Math.PI - z * 2, 0, s * 0.35])
      }),
      piece(true, (g) => {
        part(g, ball(0.17, 1.15, 0.95, 0.9), soot)
        for (const s of [-1, 1]) { part(g, ball(0.075, 0.8, 1.3, 1), amber, s * 0.13, 0.04, 0.08); part(g, cone(0.02, 0.32), iron, s * 0.06, 0.12, 0.06, [0.8, 0, -s * 0.5]); part(g, cone(0.03, 0.13), bone_, s * 0.06, -0.1, 0.12, [2.4, 0, s * 0.4]) }
      }),
      ...[0, 1, 2].map((i) => piece(false, (g) => {
        const r = [0.2, 0.17, 0.11][i]
        part(g, cyl(r * 0.9, r, 0.26, 7).rotateX(-Math.PI / 2), i % 2 ? soot : tin, 0, 0, -0.12)
        part(g, cyl(r * 1.05, r * 1.05, 0.05, 7).rotateX(Math.PI / 2), i === 1 ? cinder : soot, 0, 0, -0.2)
        if (i === 2) part(g, cone(0.06, 0.5).rotateX(-Math.PI / 2), bone_, 0, 0, -0.22)
      })),
      blade(-1, 0.35), blade(1, 0.35), blade(-1, -0.25), blade(1, -0.25),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, b: Body, [body, head, one, two, three, ...wings]: THREE.Object3D[]) {
  body.position.set(p.hipX, p.hipY, p.hipZ)
  body.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  hinge(head, body, 0, 0.02, 0.3, p.nod, p.look, p.cock)
  // `tip` curls the tail under.
  hinge(one, body, 0, -0.02, -0.2, -p.tip)
  hinge(two, one, 0, 0, -0.24, -p.tip)
  hinge(three, two, 0, 0, -0.24, -p.tip)
  wings.forEach((w, i) => { const s = i % 2 ? 1 : -1; hinge(w, body, s * 0.1, 0.17, i > 1 ? -0.06 : 0.04, 0, 0, s * (p.swing + Math.sin(b.spin + (i > 1 ? 1.6 : 0)) * 0.5)) })
}
