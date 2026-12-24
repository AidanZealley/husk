import * as THREE from 'three'
import { box, part } from '../parts'
import { mix } from '../rig'
import { type Body, type Design, key, piece, type Pose, slowIn, slowOut, ZERO } from './kit'

/** Six bent legs under a glowing sac. Low and round, so a pack reads as a spill of lights along the floor. */

// It has no hands or feet of its own to pose. `fly` is how far its legs are drawn in, and `flz` how far they swing.
const MITE = key(ZERO, { hipY: 0.3, lean: 0.05, fly: 0, flz: 0 })
const SPRING = key(MITE, { hipY: 0.52, hipZ: 0.1, lean: -0.35, nod: -0.4, fly: -0.5, heat: 3 })
const SPRAWL = key(MITE, { hipY: 0.2, lean: 0.25, nod: 0.3, fly: -0.55, heat: 0.5 })

/** Where each leg joins, and which way it points. */
const LEGS = [-1, 1].flatMap((side) => [0.17, 0, -0.17].map((z, i) => ({ side, z, yaw: (i - 1) * 0.62 })))

export const mite: Design = {
  size: 1.25,
  head: 0,
  stand: [[0, 0, 0.28, -0.3, 0.75]],
  loose: 1.3,
  stride: 1.1,
  rest: MITE,
  brittle: true,
  windup: [
    [0, MITE],
    // Squats with its sac in the air and shivers.
    [0.45, key(MITE, { hipY: 0.24, hipZ: -0.16, lean: 0.55, nod: -0.5, fly: 0.35, heat: 2 }), slowOut],
    [0.85, key(MITE, { hipY: 0.2, hipZ: -0.24, lean: 0.68, nod: -0.65, fly: 0.5, heat: 3.4 })],
    [1, SPRING, slowIn],
  ],
  after: [
    [0, SPRING],
    [0.08, key(SPRING, { hipY: 0.7, lean: 0.15, nod: 0.3, fly: 0.6 }), slowOut],
    [0.17, SPRAWL, slowIn],
    [0.34, key(SPRAWL, { hipY: 0.24, roll: 0.3 })],
    [0.6, MITE],
  ],
  rise: [
    [0, key(MITE, { hipY: -0.7, yaw: 4, fly: 0.8 })],
    [0.4, key(MITE, { hipY: -0.4, yaw: 3, fly: 0.8, heat: 2 })],
    [0.72, key(MITE, { hipY: 0.75, yaw: 0.6, lean: -0.4, fly: 0.3, heat: 2 }), slowOut],
    [0.86, SPRAWL, slowIn],
    [1, MITE],
  ],
  daze: key(SPRAWL, { roll: 0.5 }),
  walk(p, b, { time, amount }) {
    // It scuttles in bursts, so the sac bobs far more than so small a thing should.
    const c = b.cycle * Math.PI * 2
    p.hipY += Math.abs(Math.sin(c)) * 0.09 * amount + Math.sin(time * 6 + b.seed) * 0.015
    p.lean += Math.sin(c * 2) * 0.12 * amount
    p.twist = Math.sin(c) * 0.28 * amount
    p.roll = Math.cos(c) * 0.16 * amount
    p.flz = amount
    p.heat = 1.1 + Math.sin(time * 9 + b.seed) * 0.4
  },
  build({ skin, pale, dark, hot }) {
    const pieces = [
      piece(true, (g) => {
        part(g, new THREE.IcosahedronGeometry(0.27, 1).scale(0.95, 0.8, 1.15), dark, 0, 0.1, -0.26)
        part(g, new THREE.IcosahedronGeometry(0.2, 0).scale(0.75, 0.5, 1.3), hot, 0, 0.25, -0.26)
        for (const z of [-0.08, -0.28, -0.46]) part(g, box(0.4, 0.06, 0.07), skin, 0, 0.31 - Math.abs(z + 0.26) * 0.35, z)
        part(g, new THREE.ConeGeometry(0.05, 0.3, 4), pale, 0, 0.2, -0.62, [-2, 0, 0])
      }),
      piece(true, (g) => {
        part(g, new THREE.IcosahedronGeometry(0.19, 0).scale(1.2, 0.8, 1.1), pale, 0, 0, 0.08)
        part(g, box(0.2, 0.06, 0.05), hot, 0, 0.05, 0.22)
        for (const s of [-1, 1]) part(g, new THREE.ConeGeometry(0.06, 0.36, 4).rotateX(Math.PI / 2), pale, s * 0.13, -0.06, 0.34, [0, -s * 0.35, 0])
      }),
      // Built along +X: up to a high knee, then down to a point.
      ...LEGS.map(() => piece(false, (g) => {
        part(g, box(0.4, 0.1, 0.1), skin, 0.16, 0.1, 0, [0, 0, 0.75])
        part(g, new THREE.ConeGeometry(0.085, 0.62, 4), pale, 0.42, -0.06, 0, [0, 0, -2.8])
      })),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, b: Body, [sac, head, ...legs]: THREE.Object3D[]) {
  sac.position.set(p.hipX, p.hipY, p.hipZ)
  sac.rotation.set(p.lean, p.yaw + p.twist * 0.6, p.roll, 'YXZ')
  sac.updateMatrix()
  head.position.set(0, 0, 0.16).applyMatrix4(sac.matrix)
  head.rotation.set(p.lean * 0.4 + p.nod, p.yaw + p.look - p.twist * 0.4, p.cock, 'YXZ')
  LEGS.forEach(({ side, z, yaw }, i) => {
    // Three legs always carry it while the other three swing.
    const u = (b.cycle + ((i % 3) + (side > 0 ? 1 : 0)) * 0.5) * Math.PI * 2
    const leg = legs[i]
    leg.position.set(side * 0.13, 0.02, z).applyMatrix4(sac.matrix)
    leg.rotation.set(0, p.yaw + (side > 0 ? 0 : Math.PI) + side * yaw * mix(1, 0.4, p.fly) + Math.sin(u) * 0.5 * p.flz * side, Math.max(0, Math.cos(u)) * 0.55 * p.flz + p.fly * 0.75 - p.hipY * 0.4 + 0.14, 'YXZ')
  })
}
