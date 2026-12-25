import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { type Design, feet, hands, key, piece, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, brass, burnt, cone, cushion, type Frame, iron, leg, ring, rust, still, tin } from './kit'

/** A squat copper pot with a mouth as wide as itself, and a garden of pale mushrooms on its back. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.4, out: 0.42, at: -0.36, knee: v(0.3, 0.8, 1), drop: -0.1 },
  fore: { thigh: 0.26, shin: 0.28, out: 0.42, at: 0.3, knee: v(0, 0.2, -1), drop: -0.12 },
  neck: [0.1, 0.36, 0.06],
}
const REST = key(ZERO, { hipY: 0.52, lean: -0.22, nod: -0.05, ...hands(0.5, 0.05, 0.5), ...feet(0.66, 0.05, -0.18, -0.18) })
const CAPS = [[0.02, 0.4, -0.12, 0.44, 0.33], [-0.34, 0.3, -0.02, 0.26, 0.22], [0.36, 0.3, -0.2, 0.3, 0.24], [-0.16, 0.26, -0.46, 0.22, 0.2], [0.2, 0.36, 0.14, 0.18, 0.14]] as const

export const toad: Design = {
  size: 1.12, head: 3, loose: 1, stride: 1.8, core: 12, ...still(REST),
  build() {
    const pad = (g: THREE.Group, at: number) => { for (const x of [-0.1, 0, 0.1]) part(g, box(0.06, 0.26, 0.05), iron, x, 0.1, at, [0, 0, -x * 3]) }
    const pieces = [
      piece(false, (g) => part(g, ball(0.42, 1.1, 0.75, 1), burnt, 0, -0.02, -0.2)),
      piece(true, (g) => {
        part(g, ball(0.55, 1.08, 0.72, 1), burnt, 0, 0.03, 0)
        part(g, ring(0.56, 0.05, 14).rotateX(Math.PI / 2).scale(1.06, 1, 1), brass, 0, 0.02, 0)
        cushion(g, 0.3, 0, 0.42, -0.14)
        for (const [x, y, z, h, r] of CAPS) {
          part(g, cyl(0.05, 0.07, h, 5).translate(0, h / 2, 0), tin, x, y, z, [-0.1, 0, -x * 0.6])
          part(g, new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(0, h - 0.04, 0), bone_, x, y, z, [-0.1, 0, -x * 0.6])
          part(g, cyl(r * 0.92, r * 0.3, 0.06, 8).translate(0, h - 0.06, 0), amber, x, y, z, [-0.1, 0, -x * 0.6])
        }
      }),
      piece(true, (g) => part(g, box(0.4, 0.2, 0.1), burnt)),
      piece(true, (g) => {
        part(g, ball(0.42, 1.1, 0.5, 0.85), burnt, 0, 0.04, 0.12)
        part(g, ring(0.42, 0.05, 10, Math.PI).rotateX(Math.PI / 2).scale(1.05, 1, 0.95), brass, 0, -0.03, 0.14)
        for (const s of [-1, 1]) {
          part(g, ball(0.18), rust, s * 0.3, 0.26, 0.12)
          part(g, ball(0.13), amber, s * 0.32, 0.29, 0.2)
          part(g, box(0.05, 0.16, 0.05), iron, s * 0.325, 0.29, 0.32)
          part(g, box(0.32, 0.07, 0.2), rust, s * 0.31, 0.42, 0.18, [0.3, 0, s * 0.3])
        }
      }),
      leg(FRAME.hind, false, [0.17, 0.1, 0.07], burnt, pad),
      leg(FRAME.fore, true, [0.12, 0.08, 0.07], burnt, pad),
      // Its throat, which fills.
      piece(true, (g) => { part(g, ball(0.3, 1.15, 0.8, 0.8), tin); part(g, cone(0.01, 0.01), amber) }),
    ]
    return { pieces, solve: beast(FRAME, (p, _b, bones) => {
      const head = bones[3]
      head.updateMatrix()
      bones[12].position.set(0, -0.14, 0.2).applyMatrix4(head.matrix)
      bones[12].quaternion.copy(head.quaternion)
      bones[12].scale.setScalar(p.aura)
    }) }
  },
}
