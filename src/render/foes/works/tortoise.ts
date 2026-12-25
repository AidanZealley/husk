import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, foot, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { ball, beast, bone_, cinder, crook, cushion, type Frame, glare, hull, iron, leg, plate, ring, tin } from './kit'

/** A riveted dome on four stubs, with a wheel on top that nobody can turn any more. Everything soft about it is in its head. */
const FRAME: Frame = {
  hind: { thigh: 0.24, shin: 0.26, out: 0.5, at: -0.5, knee: v(0.4, 0.4, -0.4) },
  fore: { thigh: 0.24, shin: 0.26, out: 0.52, at: 0.5, knee: v(0, 0.4, 0.6) },
  neck: [0.06, 0.66, 0.46],
}
// `swing` is how far its neck is out: 0 is all the way in, and 1 as long as it was built.
const REST = key(ZERO, { hipY: 0.44, nod: 0.05, el: 0.08, swing: 0.95, ...hands(0.66, 0.05, 0.66), ...feet(0.64, 0.05, -0.66, -0.66) })
/** Shut: down on its rim with nothing showing. */
const SHUT = key(REST, { hipY: 0.2, swing: -0.1, el: 0, ...hands(0.5, 0.05, 0.5), ...feet(0.48, 0.05, -0.5, -0.5), heat: 2 })
const BITE = key(REST, { hipY: 0.5, hipZ: 0.16, lean: 0.12, el: 0.02, nod: 0.1, swing: 3.1, ...hands(0.74, 0.05, 0.86), ...feet(0.66, 0.05, -0.86, -0.86), heat: 3.6 })
const OUT = key(REST, { hipY: 0.36, lean: 0.14, el: -0.26, nod: 0.4, swing: 2.1, ...hands(0.78, 0.05, 0.74), ...feet(0.7, 0.05, -0.7, -0.7), heat: 0.5 })

export const tortoise: Design = {
  size: 1.2, head: 3, loose: 0.4, stride: 1.3, tread: [0.5, 0.5], painted: true,
  rest: REST,
  windup: [
    [0, REST],
    [0.22, SHUT, slowOut],
    // It rattles in there as the pressure comes up, and lifts at the back.
    [0.4, key(SHUT, { roll: 0.09, heat: 2.8 })],
    [0.52, key(SHUT, { roll: -0.09, heat: 3.2 })],
    [0.64, key(SHUT, { roll: 0.07, hipY: 0.26, heat: 3.6 })],
    [0.9, key(SHUT, { hipY: 0.4, hipZ: -0.24, lean: 0.24, swing: 0.1, ...hands(0.66, 0.05, 0.44), ...feet(0.66, 0.05, -0.66, -0.66), heat: 4.4 }), slowOut],
    [1, BITE, slowIn],
  ],
  after: [
    [0, BITE],
    // Snaps to one side and then the other, as wide as it bites.
    [0.06, key(BITE, { az: 0.55, look: 0.7, swing: 2.9 }), slowOut],
    [0.16, key(BITE, { az: -0.55, look: -0.7, swing: 2.9, heat: 2.6 })],
    [0.4, key(OUT, { swing: 2.6, az: 0.1 })],
    // The neck lies there, and comes in link by link.
    [0.9, key(OUT, { az: 0.16, look: 0.3, cock: 0.2 })],
    [1.3, key(OUT, { az: -0.1, swing: 1.7, el: -0.16 })],
    [1.66, key(REST, { swing: 1, heat: 0.7 })],
    [1.86, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -1.3, swing: -0.1, ...hands(0.5, -1.4, 0.5), ...feet(0.5, -1.4, -0.5, -0.5) })],
    // The dome comes up like a lid, shakes off the ground, and only then finds its feet.
    [0.5, key(REST, { hipY: 0.1, swing: -0.1, roll: 0.14, ...hands(0.5, -0.3, 0.5), ...feet(0.5, -0.3, -0.5, -0.5), heat: 2 }), slowOut],
    [0.64, key(SHUT, { roll: -0.14 })],
    [0.76, SHUT],
    [1, REST],
  ],
  // Over on its back, with its feet in the air.
  daze: key(REST, { hipY: 0.92, roll: Math.PI, swing: 1.5, el: -0.35, nod: -0.4, cock: 2.7, ...hands(-0.7, 1.42, 0.72), ...feet(-0.68, 1.42, -0.72, -0.72), heat: 0.5 }),
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    foot(p, 'r', b.cycle, 0.6, 0.22 * amount, 0.16 * amount, ahead, side)
    foot(p, 'fl', b.cycle, 0.6, 0.2 * amount, 0.14 * amount, ahead, side)
    foot(p, 'l', b.cycle + 0.5, 0.6, 0.22 * amount, 0.16 * amount, ahead, side)
    foot(p, 'fr', b.cycle + 0.5, 0.6, 0.2 * amount, 0.14 * amount, ahead, side)
    // Too wide for its legs, so it wallows.
    p.roll = Math.sin(c) * 0.13 * amount
    p.lean = Math.sin(c * 2) * 0.05 * amount
    p.hipY += Math.abs(Math.cos(c)) * 0.07 * amount + Math.sin(time * 1.4 + b.seed) * 0.012
    p.swing += Math.sin(time * 0.9 + b.seed) * 0.12
    p.look = Math.sin(time * 0.6 + b.seed) * 0.4
    p.heat = 1 + Math.max(0, Math.sin(time * 2 + b.seed)) ** 4 * 0.8
  },
  build() {
    const stub = (g: THREE.Group, at: number) => part(g, cyl(0.17, 0.14, 0.14, 7).rotateX(-Math.PI / 2), iron, 0, 0, at - 0.02)
    const pieces = [
      piece(false, (g) => part(g, box(0.5, 0.12, 0.5), hull, 0, 0, 0)),
      piece(true, (g) => {
        part(g, new THREE.SphereGeometry(0.86, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.98, 1.06), plate, 0, 0.06, 0)
        part(g, cyl(0.94, 0.88, 0.16, 14).scale(1, 1, 1.06), iron, 0, 0.04, 0)
        // Seams, with their rivets.
        for (const a of [0, Math.PI / 3, -Math.PI / 3]) part(g, ring(0.87, 0.035, 14, Math.PI).scale(1, 0.98, 1), hull, 0, 0.06, 0, [0, a, 0])
        for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26; part(g, ball(0.055), tin, Math.sin(a) * 0.93, 0.06, Math.cos(a) * 0.98) }
        part(g, cyl(0.08, 0.12, 0.26, 6), iron, 0, 1, 0)
        part(g, ring(0.27, 0.045, 10).rotateX(Math.PI / 2), tin, 0, 1.12, 0)
        for (const a of [0, Math.PI / 2]) part(g, box(0.5, 0.05, 0.05), tin, 0, 1.12, 0, [0, a, 0])
        cushion(g, 0.36, -0.44, 0.76, -0.26)
        cushion(g, 0.24, 0.5, 0.68, 0.16)
        // Plates bolted over old holes.
        part(g, box(0.36, 0.04, 0.3), iron, 0.36, 0.72, 0.5, [0.6, 0, -0.42])
        part(g, box(0.3, 0.04, 0.34), iron, -0.62, 0.58, 0.36, [0.4, 0, 0.8])
        // A gauge, and the fire behind the vents.
        for (const s of [-1, 1]) part(g, box(0.07, 0.16, 0.05), cinder, s * 0.42, 0.34, 0.74, [-0.4, s * 0.5, 0])
      }),
      piece(true, (g) => { part(g, cyl(0.15, 0.17, 0.5, 7).rotateX(Math.PI / 2), hull, 0, 0, 0.22); for (const z of [0.1, 0.24, 0.38]) part(g, ring(0.17, 0.03, 8), iron, 0, 0, z) }),
      piece(true, (g) => {
        part(g, ball(0.25, 1.05, 0.8, 1.1), hull, 0, 0, 0.1)
        part(g, box(0.42, 0.07, 0.4), plate, 0, 0.19, 0.12, [0.12, 0, 0])
        // A beak like bolt cutters.
        crook(g, [[0, 0.06, 0.24], [0, 0.05, 0.5], [0, -0.14, 0.62]], 0.14, 0.02, bone_, 4)
        part(g, box(0.18, 0.06, 0.3), bone_, 0, -0.14, 0.34, [-0.15, 0, 0])
        glare(g, 0.18, 0.09, 0.28, 0.06, plate)
      }),
      leg(FRAME.hind, false, [0.18, 0.16, 0.15], hull, stub),
      leg(FRAME.fore, true, [0.19, 0.17, 0.16], hull, stub),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, [, chest, neck, head]) => {
      const from = neck.position.clone()
      const way = head.position.clone().sub(from)
      // In the shell it goes back into the dome as well as short.
      const back = Math.max(0, 1 - p.swing) * 0.62
      neck.position.sub(v(0, 0, back).applyQuaternion(chest.quaternion))
      head.position.copy(neck.position).addScaledVector(way, Math.max(0.05, p.swing))
      neck.scale.set(1, 1, Math.max(0.05, p.swing))
    }) }
  },
}
