import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, key, piece, type Pose, slowIn, slowOut, ZERO } from '../kit'
import { amber, ball, bone_, cinder, cone, cushion, hinge, hull, iron, plate, tin } from './kit'

/** A lantern that learned to fly: two great glass eyes over a caged fire, on wings of torn tin. */
const REST = key(ZERO, { hipY: 1.5, lean: -0.12, nod: 0.15, swing: 0.12, tip: 0.1 })

/** Wings thrown forward and down, and everything in the cage goes with them. */
const FLING = key(REST, { hipY: 1.95, hipZ: 0.2, lean: 0.5, nod: -0.2, swing: -0.9, tip: -0.7, heat: 5 })

/** A fan of feathers from the shoulder along +X, each longer than the one before. */
const fan = (g: THREE.Group, n: number, from: number, to: number, long: number, s: number) => {
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * i) / (n - 1)
    const l = long * (0.72 + 0.28 * Math.sin((i / (n - 1)) * 2.2 + 0.5))
    part(g, box(l, 0.025, 0.15).translate(l / 2, 0, 0), i % 2 ? tin : bone_, 0, i * 0.012, 0, [0, s > 0 ? a : Math.PI - a, 0])
  }
}
export const owl: Design = {
  size: 1.05, head: 1, loose: 1.1, stride: 2, painted: true, grows: 'thorns',
  rest: REST,
  windup: [
    [0, REST],
    // Climbs on two hard beats, with the fire in it building.
    [0.2, key(REST, { hipY: 1.5, swing: 1, tip: 0.5, lean: -0.3, heat: 1.6 }), slowOut],
    [0.36, key(REST, { hipY: 1.95, swing: -0.5, tip: -0.5, lean: -0.3, heat: 2 }), slowIn],
    [0.54, key(REST, { hipY: 1.9, swing: 1.05, tip: 0.5, lean: -0.42, nod: 0.3, heat: 2.8 }), slowOut],
    [0.7, key(REST, { hipY: 2.3, swing: -0.45, tip: -0.4, lean: -0.5, nod: 0.4, heat: 3.4 }), slowIn],
    [0.9, key(REST, { hipY: 2.3, hipZ: -0.24, swing: 1.15, tip: 0.7, lean: -0.7, nod: 0.4, heat: 4.4 }), slowOut],
    [1, FLING, slowIn],
  ],
  after: [
    [0, FLING],
    [0.12, key(FLING, { hipY: 1.7, hipZ: 0.3, swing: -0.8, tip: -0.9, heat: 1 }), slowOut],
    // The lantern has gone out, and it sinks until it catches again.
    [0.36, key(REST, { hipY: 1.1, lean: 0.24, nod: 0.6, swing: 0.7, tip: 0.6, heat: 0.12 })],
    [0.52, key(REST, { hipY: 1.16, lean: 0.1, nod: 0.5, swing: -0.3, tip: -0.3, heat: 0.12 }), slowIn],
    [0.7, key(REST, { hipY: 1.26, swing: 0.7, tip: 0.5, heat: 0.4 })],
    [0.9, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -0.9, swing: 1.4, tip: 1.2, heat: 2 })],
    // Out of the ground like something thrown, wings shut, and then it opens.
    [0.5, key(REST, { hipY: 1.7, swing: 1.4, tip: 1.2, yaw: 2.4, heat: 2 }), slowOut],
    [0.66, key(REST, { hipY: 1.8, swing: -0.6, tip: -0.4, yaw: 0.6, lean: -0.4, heat: 1.6 }), slowIn],
    [0.84, key(REST, { hipY: 1.55, swing: 0.9, tip: 0.4 })],
    [1, REST],
  ],
  // Down, with its wings spread on the floor.
  daze: key(REST, { hipY: 0.46, lean: 0.3, nod: 0.5, swing: -0.34, tip: -0.24, heat: 0.25 }),
  walk(p, b, { time, amount, ahead, side }) {
    // One slow deep beat, and the body hangs from the wings.
    const beat = time * 6.4 + b.seed
    const down = Math.sin(beat)
    p.swing += down * 0.62
    p.tip += Math.sin(beat - 0.9) * 0.55
    p.hipY += -Math.sin(beat + 0.5) * 0.11 + Math.sin(time * 1.1 + b.seed) * 0.08
    p.lean += ahead * amount * 0.3
    p.roll = -side * amount * 0.4 + Math.sin(time * 0.9 + b.seed) * 0.05
    // The head stays put and turns further than it should.
    p.cock = Math.sin(time * 0.6 + b.seed) ** 3 * 0.7
    p.look = Math.sin(time * 0.43 + b.seed) ** 3 * 0.6
    p.heat = 1.1 + Math.sin(time * 7 + b.seed) * 0.15 + Math.sin(time * 11.3) * 0.1
  },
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
