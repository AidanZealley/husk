import * as THREE from 'three'
import { box, part } from '../../parts'
import { type Design, key, piece, point, v, ZERO } from '../kit'
import { amber, ball, bone_, cone, cushion, fern, hull, iron, plate, ring, still, teeth } from './kit'

/** A gear with a knot of thorn grown into it. It rolls, and its whip is carried over it like a scorpion's tail. */
const REST = key(ZERO, { hipY: 0.52, el: 0.5 })
const LINKS = 6
const LINK = 0.27

export const briarling: Design = {
  size: 1.05, head: 1, loose: 1.1, stride: 3.1, ...still(REST),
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
          part(g, cone(0.055, 0.4 + (i % 3) * 0.12), i % 3 ? bone_ : fern, s * 0.17, Math.sin(a) * 0.13, Math.cos(a) * 0.13, [Math.cos(a) * 0.2 + a * 0, 0, -s * (0.75 + (i % 4) * 0.28)])
        }
        for (const s of [-1, 1]) { part(g, box(0.15, 0.08, 0.1), amber, s * 0.2, 0.06, 0.26, [0, s * 0.5, s * 0.35]); part(g, box(0.22, 0.07, 0.14), fern, s * 0.2, 0.14, 0.26, [0, s * 0.5, s * 0.4]) }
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

function solve(p: typeof REST, b: { cycle: number }, [gear, knot, ...links]: THREE.Object3D[]) {
  gear.position.set(p.hipX, p.hipY, p.hipZ)
  gear.rotation.set(p.lean + b.cycle * Math.PI * 2, p.yaw + p.twist, p.roll, 'YZX')
  knot.position.copy(gear.position)
  knot.rotation.set(p.nod, p.yaw + p.look, p.roll + p.cock, 'YXZ')
  knot.updateMatrix()
  // Up from the back of it and over, more curled the nearer the tip.
  const at = v(0, 0.12, -0.2).applyMatrix4(knot.matrix)
  links.forEach((l, i) => {
    const up = 2.5 - i * 0.62 + (p.el - 0.5) * (i + 1) * 0.3
    const way = point(l, at, p.yaw + p.az + (i % 2 ? 0.1 : -0.1), up).clone()
    at.addScaledVector(way, LINK)
  })
}
