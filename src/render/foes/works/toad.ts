import * as THREE from 'three'
import { box, cyl, part } from '../../parts'
import { mix, smooth } from '../../rig'
import { type Design, feet, hands, key, piece, slowIn, slowOut, v, ZERO } from '../kit'
import { amber, ball, beast, bone_, cone, cushion, type Frame, hull, iron, leg, plate, ring, tin } from './kit'

/** A squat copper pot with a mouth as wide as itself, and a garden of pale mushrooms on its back. */
const FRAME: Frame = {
  hind: { thigh: 0.42, shin: 0.4, out: 0.42, at: -0.36, knee: v(0.3, 0.8, 1), drop: -0.1 },
  fore: { thigh: 0.26, shin: 0.28, out: 0.42, at: 0.3, knee: v(0, 0.2, -1), drop: -0.12 },
  neck: [0.1, 0.36, 0.06],
}
const REST = key(ZERO, { hipY: 0.52, lean: -0.22, nod: -0.05, ...hands(0.5, 0.05, 0.5), ...feet(0.66, 0.05, -0.18, -0.18) })
// `aura` is how full its throat is.
const SQUAT = key(REST, { hipY: 0.4, lean: -0.06, nod: 0.1, ...feet(0.72, 0.05, -0.1, -0.1) })
const FULL = key(REST, { hipY: 0.66, lean: -0.5, nod: -0.5, aura: 2.5, heat: 4.6 })
const CAPS = [[0.02, 0.4, -0.12, 0.44, 0.33], [-0.34, 0.3, -0.02, 0.26, 0.22], [0.36, 0.3, -0.2, 0.3, 0.24], [-0.16, 0.26, -0.46, 0.22, 0.2], [0.2, 0.36, 0.14, 0.18, 0.14]] as const

export const toad: Design = {
  size: 1.12, head: 3, loose: 1, stride: 1.8, core: 12, painted: true, grows: 'spores',
  rest: REST,
  // Its throat fills in gulps, and the lamps under its caps come up with it. The fuse goes on from here.
  primed(p, heat, time) {
    const gulp = Math.max(0, Math.sin(time * (6 + heat * 14))) * heat
    p.aura += heat * 0.9 + gulp * 0.3
    p.heat += heat * 2 + gulp * 2.4
    p.lean -= heat * 0.2
    p.nod -= heat * 0.3
    p.hipX += Math.sin(time * 70) * 0.03 * heat * heat
  },
  // This is also its death.
  windup: [
    [0, REST],
    [0.16, key(SQUAT, { aura: 0.7, nod: 0.4, heat: 2 }), slowOut],
    [0.34, key(FULL, { hipY: 0.52, lean: -0.3, nod: -0.2, aura: 1.7, heat: 3 }), slowOut],
    [0.46, key(FULL, { hipY: 0.48, lean: -0.24, nod: -0.1, aura: 1.45, heat: 2.4 })],
    [0.66, key(FULL, { hipY: 0.58, lean: -0.4, aura: 2.15, heat: 3.6 }), slowOut],
    [0.76, key(FULL, { hipY: 0.54, lean: -0.36, aura: 1.95, heat: 3.2 })],
    // Up on its toes, with nowhere left for it to go.
    [1, key(FULL, { hipY: 0.84, lean: -0.7, nod: -0.8, aura: 3, ...hands(0.5, 0.2, 0.6), heat: 6 }), slowIn],
  ],
  // It never gets this far.
  after: [[0, REST], [1, REST]],
  rise: [
    [0, key(REST, { hipY: -1.1, ...hands(0.4, -1.2, 0.3), ...feet(0.5, -1.4, -0.2, -0.2), aura: 0.8 })],
    // Mushrooms first. Then it hops out from under them.
    [0.45, key(REST, { hipY: -0.42, lean: 0, ...hands(0.45, -0.7, 0.4), ...feet(0.6, -0.8, -0.2, -0.2), heat: 2 }), slowOut],
    [0.7, key(REST, { hipY: 1.05, lean: -0.4, ...hands(0.55, 0.6, 0.6), ...feet(0.5, 0.3, -0.6, -0.6), heat: 1.6 }), slowOut],
    [0.86, key(SQUAT, { hipY: 0.34, aura: 1.3 }), slowIn],
    [1, REST],
  ],
  daze: key(SQUAT, { hipY: 0.36, roll: 0.2, nod: 0.4, ...hands(0.7, 0.05, 0.5), aura: 0.7, heat: 0.4 }),
  walk(p, b, { time, amount, ahead, side }) {
    // One hop to a cycle. On the ground it is still, but for the ground going by under it, and then it goes all at once.
    const u = b.cycle % 1
    const [off, down] = [0.34, 0.92]
    const air = Math.min(1, Math.max(0, (u - off) / (down - off)))
    const up = Math.sin(Math.PI * air) * amount
    const push = smooth(Math.min(1, u / off))
    const at = (air > 0 ? mix(-0.42, 0.42, air) : mix(0.42, -0.42, u / off)) * amount
    for (const n of ['r', 'l', 'fr', 'fl'] as const) { p[`${n}z`] += at * ahead; p[`${n}x`] += at * side; p[`${n}y`] += up * 0.62 }
    // Hind legs trail out behind it and come in under it to land.
    const trail = Math.sin(Math.PI * Math.min(1, air * 1.6)) * amount
    p.frz -= trail * 0.42
    p.flz -= trail * 0.42
    p.rz += trail * 0.2
    p.lz += trail * 0.2
    p.hipY += up * 0.7 - (air > 0 ? 0 : (1 - Math.abs(push * 2 - 1)) * 0.16 * amount)
    p.lean += (air > 0 ? mix(-0.42, 0.34, air) : 0) * amount
    const breath = Math.max(0, Math.sin(time * 3.4 + b.seed))
    p.aura = 0.95 + breath * 0.35
    p.heat = 1 + breath * 0.6
  },
  build() {
    const pad = (g: THREE.Group, at: number) => { for (const x of [-0.1, 0, 0.1]) part(g, box(0.06, 0.26, 0.05), iron, x, 0.1, at, [0, 0, -x * 3]) }
    const pieces = [
      piece(false, (g) => part(g, ball(0.42, 1.1, 0.75, 1), hull, 0, -0.02, -0.2)),
      piece(true, (g) => {
        part(g, ball(0.55, 1.08, 0.72, 1), hull, 0, 0.03, 0)
        part(g, ring(0.56, 0.05, 14).rotateX(Math.PI / 2).scale(1.06, 1, 1), tin, 0, 0.02, 0)
        cushion(g, 0.3, 0, 0.42, -0.14)
        for (const [x, y, z, h, r] of CAPS) {
          part(g, cyl(0.05, 0.07, h, 5).translate(0, h / 2, 0), tin, x, y, z, [-0.1, 0, -x * 0.6])
          part(g, new THREE.SphereGeometry(r, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(0, h - 0.04, 0), bone_, x, y, z, [-0.1, 0, -x * 0.6])
          part(g, cyl(r * 0.92, r * 0.3, 0.06, 8).translate(0, h - 0.06, 0), amber, x, y, z, [-0.1, 0, -x * 0.6])
        }
      }),
      piece(true, (g) => part(g, box(0.4, 0.2, 0.1), hull)),
      piece(true, (g) => {
        part(g, ball(0.42, 1.1, 0.5, 0.85), hull, 0, 0.04, 0.12)
        part(g, ring(0.42, 0.05, 10, Math.PI).rotateX(Math.PI / 2).scale(1.05, 1, 0.95), tin, 0, -0.03, 0.14)
        for (const s of [-1, 1]) {
          part(g, ball(0.18), plate, s * 0.3, 0.26, 0.12)
          part(g, ball(0.13), amber, s * 0.32, 0.29, 0.2)
          part(g, box(0.05, 0.16, 0.05), iron, s * 0.325, 0.29, 0.32)
          part(g, box(0.32, 0.07, 0.2), plate, s * 0.31, 0.42, 0.18, [0.3, 0, s * 0.3])
        }
      }),
      leg(FRAME.hind, false, [0.17, 0.1, 0.07], hull, pad),
      leg(FRAME.fore, true, [0.12, 0.08, 0.07], hull, pad),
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
