import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { type Body, type Design, key, piece, type Pose, v, ZERO } from './kit'

/**
 * A sack of straw on a post, with a cross of wood for arms and a dented pot for a head. It has no fight in it, so all it has is a stand, a hop and the
 * way a blow throws it about, which is a husk's. Its colours are its own, because it is no enemy.
 */
const REST = key(ZERO, { hipY: 0.62 })
const paint = (c: string) => new THREE.MeshBasicMaterial({ color: c })
const [STRAW, ROPE, WOOD, TIN, SHADE] = ['#a8843f', '#5a3d22', '#4f3726', '#6f7480', '#1c1a22'].map(paint)

export const dummy: Design = {
  size: 1.1, head: 2, loose: 1.35, stride: 1.2, painted: true,
  rest: REST,
  // It never does any of these.
  windup: [[0, REST], [1, REST]],
  after: [[0, REST], [1, REST]],
  rise: [[0, REST], [1, REST]],
  daze: REST,
  walk(p, b, { amount }) {
    // Home in hops, leaning into each.
    const hop = Math.abs(Math.sin(b.cycle * Math.PI * 2))
    p.hipY += hop * 0.3 * amount
    p.lean += 0.12 * amount * hop
  },
  build() {
    const pieces = [
      piece(false, (g) => {
        part(g, cyl(0.09, 0.11, 0.7, 5), WOOD, 0, -0.28, 0)
        part(g, cyl(0.24, 0.34, 0.14, 6), WOOD, 0, -0.54, 0)
      }),
      piece(true, (g) => {
        part(g, cyl(0.36, 0.27, 0.86, 6), STRAW, 0, 0.42, 0)
        part(g, cyl(0.39, 0.37, 0.1, 6), ROPE, 0, 0.66, 0)
        part(g, cyl(0.325, 0.31, 0.1, 6), ROPE, 0, 0.24, 0)
        // Straw coming out below, and at the ends of its arms.
        for (let i = 0; i < 5; i++) part(g, box(0.1, 0.24, 0.05), STRAW, Math.sin(i * 1.26) * 0.2, -0.06, Math.cos(i * 1.26) * 0.2, [Math.cos(i * 1.26) * -0.4, 0, Math.sin(i * 1.26) * 0.4])
        part(g, box(1.42, 0.11, 0.11), WOOD, 0, 0.7, 0)
        for (const s of [-1, 1]) part(g, box(0.36, 0.25, 0.25), STRAW, s * 0.53, 0.7, 0)
      }),
      piece(true, (g) => {
        part(g, cyl(0.2, 0.24, 0.32, 6), TIN, 0, 0.2, 0)
        part(g, cyl(0.31, 0.31, 0.06, 6), TIN, 0, 0.07, 0)
        part(g, box(0.3, 0.07, 0.06), SHADE, 0, 0.2, 0.2)
      }),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, _b: Body, [post, sack, pot]: THREE.Object3D[]) {
  post.position.set(p.hipX * 0.3, p.hipY, p.hipZ * 0.3)
  // The foot holds and the rest goes over, so a blow tips it like something on a spring.
  post.rotation.set(p.lean * 0.3, p.yaw, p.roll * 0.3, 'YXZ')
  post.updateMatrix()
  sack.position.copy(v(0, 0.06, 0).applyMatrix4(post.matrix))
  sack.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  sack.updateMatrix()
  pot.position.copy(v(0, 0.86, 0).applyMatrix4(sack.matrix))
  pot.rotation.set(p.lean + p.nod, p.yaw + p.twist * 0.4 + p.look, p.roll * 1.3 + p.cock, 'YXZ')
}
