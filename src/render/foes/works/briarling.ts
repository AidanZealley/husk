import * as THREE from 'three'
import { box, part } from '../../parts'
import { type Body, type Design, key, piece, point, type Pose, slowIn, slowOut, v, ZERO } from '../kit'
import { amber, ball, bone_, cone, cushion, fern, hull, iron, plate, ring, teeth } from './kit'

/**
 * A gear with a knot of thorn grown into it. It rolls, and its whip is carried over it like a scorpion's tail. To strike it falls flat, so that
 * its teeth hold the floor. `tip` is the whip: -1 drawn back, 0 carried, and 1 laid out straight ahead. `aura` is how far it is stretched.
 */
const REST = key(ZERO, { hipY: 0.52, el: 0.5 })
const DRAWN = key(REST, { hipY: 0.34, hipZ: -0.16, roll: 1.12, tip: -1, aura: 1.25, look: -0.5, heat: 3 })
const LAID = key(REST, { hipY: 0.24, hipZ: 0.12, roll: 1.36, twist: 1.1, tip: 1, aura: 1.98, heat: 3.4 })
const LINKS = 6
const LINK = 0.27

export const briarling: Design = {
  size: 1.05, head: 1, loose: 1.1, stride: 3.1, painted: true,
  rest: REST,
  windup: [
    [0, REST],
    // Rocks one way, then drops onto the other face and digs in.
    [0.18, key(REST, { hipY: 0.56, roll: -0.34, tip: -0.3, heat: 1.6 }), slowOut],
    [0.42, key(REST, { hipY: 0.24, roll: 1.42, tip: -0.7, aura: 1.1, heat: 2 }), slowIn],
    [0.5, key(REST, { hipY: 0.36, roll: 1.2, tip: -0.8, aura: 1.1, heat: 2.2 }), slowOut],
    [0.88, DRAWN, slowOut],
    [1, LAID, slowIn],
  ],
  after: [
    [0, LAID],
    [0.14, key(LAID, { twist: 1.5, aura: 2.02, heat: 2 })],
    // The whip lies where it fell, then comes home along the floor before the gear can stand again.
    [0.34, key(LAID, { twist: 1.6, hipZ: 0.05, aura: 1.8, heat: 0.8 })],
    [0.62, key(REST, { hipY: 0.3, roll: 1.1, twist: 0.7, tip: 0.45, aura: 1.1, heat: 0.8 }), slowIn],
    [0.76, key(REST, { hipY: 0.62, roll: -0.2, tip: -0.2 }), slowOut],
    [0.89, REST],
  ],
  rise: [
    [0, key(REST, { hipY: -0.9, twist: 2.4, tip: -0.9, aura: 0.5 })],
    // Works its way up like a saw, then drops.
    [0.5, key(REST, { hipY: 0.1, twist: 0.9, tip: -0.9, aura: 0.6, heat: 2 }), slowOut],
    [0.72, key(REST, { hipY: 0.98, twist: 0.1, tip: -0.5, heat: 1.8 }), slowOut],
    [0.86, key(REST, { hipY: 0.46, roll: 0.24 }), slowIn],
    [1, REST],
  ],
  // Fallen over like a coin, with its whip out of it.
  daze: key(REST, { hipY: 0.26, roll: 1.35, el: -1, tip: 0.35, cock: -0.5, heat: 0.5 }),
  walk(p, b, { time, amount, side }) {
    // Leans into a turn, hops over what its teeth catch on, and rocks when it stands.
    p.roll = -side * 0.35 * amount + Math.sin(time * 2.3 + b.seed) * 0.09 * (1 - amount)
    p.hipY += Math.abs(Math.sin(b.cycle * Math.PI * 9)) * 0.045 * amount
    p.nod = Math.sin(b.cycle * Math.PI * 2) * 0.25 * amount
    p.look = Math.sin(time * 1.1 + b.seed) * 0.3 * (1 - amount)
    p.tip = -0.35 * amount + Math.sin(time * 2.9 + b.seed) * 0.08
    p.az = Math.sin(time * 1.9 + b.seed) * 0.2
  },
  build() {
    const pieces = [
      piece(false, (g) => {
        part(g, ring(0.41, 0.065, 14).rotateY(Math.PI / 2).scale(1.7, 1, 1), iron)
        teeth(g, 0.5, 9, [0.2, 0.13, 0.12], plate)
        for (const a of [0.3, 2.4, 4.5]) part(g, box(0.07, 0.42, 0.08).translate(0, 0.21, 0), hull, 0, 0, 0, [a, 0, 0])
        cushion(g, 0.13, 0, 0.43, 0.12)
      }),
      piece(true, (g) => {
        part(g, ball(0.27, 1.4, 1, 1, 0), hull)
        for (const [x, y] of [[0.5, 0.4], [-0.6, 0.9], [0.1, 1.9]] as const) part(g, ring(0.31, 0.05, 7), fern, 0, 0, 0, [x, y, 0])
        // Thorns out of either side, where the gear leaves room for them.
        for (let i = 0; i < 14; i++) {
          const s = i % 2 ? 1 : -1
          const a = i * 2.4
          part(g, cone(0.055, 0.4 + (i % 3) * 0.12), i % 3 ? bone_ : fern, s * 0.17, Math.sin(a) * 0.13, Math.cos(a) * 0.13, [Math.cos(a) * 0.2, 0, -s * (0.75 + (i % 4) * 0.28)])
        }
        for (const s of [-1, 1]) {
          part(g, box(0.15, 0.08, 0.1), amber, s * 0.2, 0.06, 0.26, [0, s * 0.5, s * 0.35])
          part(g, box(0.22, 0.07, 0.14), fern, s * 0.2, 0.14, 0.26, [0, s * 0.5, s * 0.4])
        }
      }),
      ...Array.from({ length: LINKS }, (_, i) => piece(true, (g) => {
        const r = 0.055 - i * 0.006
        part(g, new THREE.CylinderGeometry(r * 0.85, r, LINK * 1.08, 5).rotateX(Math.PI / 2), i % 2 ? fern : hull, 0, 0, LINK / 2)
        for (const s of [-1, 1]) part(g, cone(0.03, 0.15), bone_, 0, 0, LINK * (0.5 + s * 0.2), [s * 0.5, 0, s * 1.1])
        if (i === LINKS - 1) part(g, cone(0.07, 0.36).rotateX(Math.PI / 2), bone_, 0, 0, LINK * 0.9)
      })),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, b: Body, [gear, knot, ...links]: THREE.Object3D[]) {
  gear.position.set(p.hipX, p.hipY, p.hipZ)
  gear.rotation.set(p.lean + b.cycle * Math.PI * 2, p.yaw + p.twist, p.roll, 'YZX')
  // The knot hangs in the gear like a compass, so it looks ahead whatever the gear does.
  knot.position.copy(gear.position)
  knot.rotation.set(p.nod, p.yaw + p.look, p.roll * 0.45 + p.cock, 'YXZ')
  knot.updateMatrix()
  const at = v(0, 0.12, -0.2 + Math.max(0, p.tip) * 0.2).applyMatrix4(knot.matrix)
  const long = LINK * p.aura
  links.forEach((l, i) => {
    const carried = 2.5 - i * 0.62 + (p.el - 0.5) * (i + 1) * 0.3
    const back = 2.35 - i * 0.16
    // The crack runs from the root to the point.
    const out = Math.min(1, Math.max(0, p.tip * 1.5 - (1 - p.tip) * i * 0.14))
    let up = p.tip < 0 ? carried + (back - carried) * -p.tip : carried * (1 - out) + (i ? 0.02 : -0.1) * out
    // It lies on the floor and never goes through it.
    const least = Math.max(-1, Math.min(1, (0.07 - at.y) / long))
    if (Math.sin(up) < least) up = Math.cos(up) < 0 ? Math.PI - Math.asin(least) : Math.asin(least)
    const way = point(l, at, p.yaw + p.az * (1 - out) + (i % 2 ? 0.1 : -0.1) * (1 - out), up).clone()
    l.scale.set(1, 1, p.aura)
    at.addScaledVector(way, long)
  })
}
