import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { reach } from '../rig'
import { A, B, bone, type Design, feet, foot, hands, key, piece, type Pose, slowIn, slowOut, v, ZERO } from './kit'

/** A battering ram that grew legs. Long and level where everything else is upright, and mostly head. */
const HIND = { thigh: 0.48, shin: 0.5, out: 0.3, at: -0.62, knee: v(0, 0.3, 1) }
const FORE = { thigh: 0.46, shin: 0.48, out: 0.42, at: 0.42, knee: v(0, 0.2, -1) }

// Its hands are its front hooves.
const RAM = key(ZERO, { hipY: 0.98, lean: 0.06, nod: 0.25, ...hands(0.42, 0.08, 0.52), ...feet(0.32, 0.08, -0.66, -0.66) })
const LAUNCH = key(RAM, { hipY: 0.86, hipZ: 0.18, lean: 0.12, nod: 0.62, ...hands(0.44, 0.35, 0.95), ...feet(0.34, 0.08, -1.05, -1), heat: 3.4 })
const SKID = key(RAM, { hipY: 0.72, hipZ: -0.12, lean: 0.22, twist: 0.7, roll: -0.18, nod: 0.5, ...hands(0.5, 0.08, 0.82), ...feet(0.5, 0.08, -0.3, -0.5), heat: 1 })

export const ram: Design = {
  size: 1.08,
  head: 2,
  stand: [[1, 0, 0.56, 0.4, 1.1], [0, 0.18, 0.4, -0.55, 0.9]],
  hang: [[2, 0, -0.4, 0.55, 0.7]],
  loose: 0.7,
  stride: 2.3,
  rest: RAM,
  tread: [0.4, 0.5],
  windup: [
    [0, RAM],
    // Paws the floor twice, head sinking lower each time.
    [0.16, key(RAM, { hipY: 1, lean: 0.12, nod: 0.5, rx: -0.42, ry: 0.4, rz: 0.72, heat: 1.6 }), slowOut],
    [0.3, key(RAM, { hipY: 0.95, lean: 0.2, nod: 0.6, rx: -0.42, ry: 0.08, rz: 0.12, heat: 1.6 }), slowIn],
    [0.44, key(RAM, { hipY: 0.98, lean: 0.2, nod: 0.62, rx: -0.42, ry: 0.42, rz: 0.74, heat: 2.2 }), slowOut],
    [0.56, key(RAM, { hipY: 0.92, lean: 0.28, nod: 0.7, rx: -0.42, ry: 0.08, rz: 0.1, heat: 2.2 }), slowIn],
    // Then the whole body slides back onto its haunches like a drawn bow.
    [0.88, key(RAM, { hipY: 0.7, hipZ: -0.42, lean: 0.24, nod: 0.55, ...hands(0.44, 0.08, 0.5), ...feet(0.38, 0.08, -0.6, -0.55), heat: 3.6 }), slowOut],
    [1, LAUNCH, slowIn],
  ],
  after: [
    [0, LAUNCH],
    [0.12, key(RAM, { hipY: 0.92, lean: 0.1, nod: 0.66, heat: 3.4 })],
    [0.66, key(RAM, { hipY: 0.92, lean: 0.1, nod: 0.66, heat: 3 })],
    // Everything locks and its back end comes round.
    [0.8, SKID, slowOut],
    [1.12, key(SKID, { hipY: 0.66, twist: 0.85, nod: 0.75, heat: 0.4 })],
    [1.5, key(SKID, { hipY: 0.76, twist: 0.5, nod: 0.6, heat: 0.5 })],
    [1.87, RAM],
  ],
  rise: [
    [0, key(RAM, { hipY: -1.5, lean: -0.7, ...hands(0.42, -1.6, 0.5), ...feet(0.32, -2, -0.6, -0.6) })],
    // The head comes up first, like a post being driven the wrong way.
    [0.42, key(RAM, { hipY: -0.35, lean: -0.95, nod: -0.7, ...hands(0.55, -0.5, 0.7), ...feet(0.32, -1.6, -0.6, -0.6), heat: 2 }), slowOut],
    [0.62, key(RAM, { hipY: 0.2, lean: -0.5, nod: -0.2, ...hands(0.55, 0.08, 0.8), ...feet(0.32, -0.8, -0.5, -0.5), heat: 1.6 }), slowIn],
    [0.84, key(RAM, { hipY: 0.72, lean: 0.25, nod: 0.6, ...feet(0.4, 0.08, -0.5, -0.4) })],
    [1, RAM],
  ],
  lies: 2.9,
  daze: key(RAM, { hipY: 0.66, hipZ: -0.3, lean: -0.3, nod: 0.5, cock: 0.3, ...hands(0.6, 0.08, 0.7), ...feet(0.55, 0.08, -0.35, -0.2), heat: 0.5 }),
  walk(p, b, { time, amount, ahead, side }) {
    const c = b.cycle * Math.PI * 2
    // Opposite corners step together, and the shoulders roll over each planted hoof.
    foot(p, 'r', b.cycle, 0.6, 0.38 * amount, 0.26 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.06, 0.6, 0.38 * amount, 0.22 * amount, ahead, side)
    foot(p, 'l', b.cycle + 0.5, 0.6, 0.38 * amount, 0.26 * amount, ahead, side)
    foot(p, 'fr', b.cycle + 0.56, 0.6, 0.38 * amount, 0.22 * amount, ahead, side)
    p.hipY += Math.sin(c * 2) * 0.05 * amount + Math.sin(time * 1.8 + b.seed) * 0.02
    p.roll = Math.sin(c + 0.5) * 0.12 * amount
    p.twist = Math.cos(c) * 0.16 * amount
    p.nod += Math.sin(c * 2 + 1) * 0.12 * amount
    p.look = Math.sin(time * 0.9 + b.seed) * 0.25 * (1 - amount)
  },
  charge(p, b) {
    // A gallop: both hind hooves drive, then both front ones catch.
    const c = b.cycle * Math.PI * 2
    foot(p, 'fr', b.cycle, 0.4, 0.6, 0.35, 1, 0)
    foot(p, 'fl', b.cycle + 0.08, 0.4, 0.6, 0.35, 1, 0)
    foot(p, 'r', b.cycle + 0.45, 0.4, 0.6, 0.4, 1, 0)
    foot(p, 'l', b.cycle + 0.53, 0.4, 0.6, 0.4, 1, 0)
    p.lean += Math.sin(c + 0.6) * 0.16
    p.hipY += Math.cos(c) * 0.09
  },
  build({ skin, pale, dark, hot }) {
    const limb = (l: typeof HIND, thick: number) => [
      piece(l === FORE, (g) => {
        bone(g, l.thigh, thick * 1.4, thick, dark)
        part(g, box(thick * 1.8, thick * 2.4, 0.3), skin, 0, 0, 0.1)
      }, true),
      piece(l === FORE, (g) => {
        bone(g, l.shin, thick, thick * 0.8, dark)
        part(g, cyl(thick * 1.7, thick * 1.1, 0.2, 5).rotateX(-Math.PI / 2), pale, 0, 0, l.shin - 0.04)
      }, true),
    ]
    const pieces = [
      piece(false, (g) => {
        part(g, cyl(0.34, 0.4, 0.7, 7).rotateX(Math.PI / 2), dark, 0, 0, -0.42)
        part(g, box(0.62, 0.2, 0.44), skin, 0, 0.3, -0.5, [-0.18, 0, 0])
        part(g, box(0.09, 0.09, 0.6), hot, 0, 0.42, -0.42, [-0.1, 0, 0])
        for (const s of [-1, 1]) part(g, new THREE.ConeGeometry(0.06, 0.75, 4).rotateX(-Math.PI / 2), dark, s * 0.1, 0.1, -1.05, [0.35, s * 0.2, 0])
      }),
      piece(true, (g) => {
        part(g, cyl(0.52, 0.38, 0.86, 7).rotateX(Math.PI / 2), skin, 0, 0.06, 0.3)
        part(g, box(0.8, 0.3, 0.5), dark, 0, 0.42, 0.42, [0.2, 0, 0])
        for (const s of [-1, 1]) {
          part(g, box(0.09, 0.09, 0.62), hot, s * 0.3, 0.5, 0.26, [0.1, 0, 0])
          // Stakes left in it by whoever tried last.
          part(g, new THREE.ConeGeometry(0.07, 0.72, 4), pale, s * 0.26, 0.78, 0.12, [-0.6, 0, -s * 0.35])
        }
      }),
      piece(true, (g) => {
        // The head is an iron block with a hot seam, wider than its shoulders.
        part(g, cyl(0.24, 0.3, 0.4, 6).rotateX(Math.PI / 2), dark, 0, 0, 0.14)
        part(g, box(0.78, 0.6, 0.42), skin, 0, 0, 0.44)
        part(g, box(0.92, 0.34, 0.2), pale, 0, 0.04, 0.7)
        part(g, box(0.6, 0.08, 0.08), hot, 0, 0.23, 0.68)
        part(g, box(0.5, 0.2, 0.26), dark, 0, -0.32, 0.5, [0.3, 0, 0])
        for (const s of [-1, 1]) part(g, new THREE.TorusGeometry(0.27, 0.095, 5, 9, 4.4), pale, s * 0.52, 0.12, 0.3, [0, Math.PI / 2, s > 0 ? 0.4 : 0.4])
      }),
      ...limb(HIND, 0.11),
      ...limb(FORE, 0.13),
    ]
    return { pieces, solve }
  },
}

function solve(p: Pose, _b: unknown, [rump, chest, head, thighR, thighL, shinR, shinL, armR, armL, cannonR, cannonL]: THREE.Object3D[]) {
  // It bends in the middle: the twist sends its front one way and its rump the other.
  chest.position.set(p.hipX, p.hipY, p.hipZ)
  chest.rotation.set(p.lean, p.yaw + p.twist * 0.35, p.roll, 'YXZ')
  chest.updateMatrix()
  rump.position.copy(chest.position)
  rump.rotation.set(p.lean * 0.7, p.yaw - p.twist * 0.8, p.roll * 0.5, 'YXZ')
  rump.updateMatrix()
  head.position.set(0, 0.08, 0.72).applyMatrix4(chest.matrix)
  head.rotation.set(p.nod, p.yaw + p.look + p.twist * 0.35, p.cock, 'YXZ')
  const turn = (x: number, z: number) => { const a = p.yaw - p.twist * 0.8; return B.set(x * Math.cos(a) + z * Math.sin(a), 0, z * Math.cos(a) - x * Math.sin(a)) }
  reach(thighR, shinR, A.set(-HIND.out, -0.05, HIND.at).applyMatrix4(rump.matrix), turn(p.frx, p.frz).setY(p.fry), HIND.thigh, HIND.shin, HIND.knee)
  reach(thighL, shinL, A.set(HIND.out, -0.05, HIND.at).applyMatrix4(rump.matrix), turn(p.flx, p.flz).setY(p.fly), HIND.thigh, HIND.shin, HIND.knee)
  reach(armR, cannonR, A.set(-FORE.out, -0.05, FORE.at).applyMatrix4(chest.matrix), B.set(p.rx, p.ry, p.rz), FORE.thigh, FORE.shin, FORE.knee)
  reach(armL, cannonL, A.set(FORE.out, -0.05, FORE.at).applyMatrix4(chest.matrix), B.set(p.lx, p.ly, p.lz), FORE.thigh, FORE.shin, FORE.knee)
}
