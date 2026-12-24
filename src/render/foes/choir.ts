import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { aim } from '../rig'
import { A, arms, BACK, bone, type Design, hands, key, type Limbs, piece, slowIn, slowOut, v, ZERO } from './kit'

/** An organ that learned to float. A fan of pipes over three masks that sing in turn, and long arms that conduct everyone else. */
const LIMBS: Limbs = { thigh: 0, shin: 0, upper: 0.52, fore: 0.56, hip: 0, shoulder: [0.26, 0.42, 0.04], neck: [0, 0.34, 0.26], knee: v(), elbow: v(0.9, -0.5, -0.4) }

const CHOIR = key(ZERO, { hipY: 1.42, lean: 0.12, nod: 0.12, ...hands(0.82, 1.98, 0.42) })
const CHORD = key(CHOIR, { hipY: 1.12, lean: -0.3, nod: -0.7, ...hands(1.24, 1.7, 0), heat: 5, aura: 1.7 })
const MASKS = 3

export const choir: Design = {
  size: 1.1,
  head: 0,
  hang: [[0, -0.3, 0.46, 0.02], [0, 0.3, 0.46, 0.02]],
  loose: 1.2,
  stride: 3,
  trails: true,
  rest: CHOIR,
  windup: [
    [0, CHOIR],
    // It gathers the whole song in, arms crossed over its masks, sinking.
    [0.4, key(CHOIR, { hipY: 1.62, lean: 0.1, nod: 0.3, ...hands(0.3, 2.1, 0.5), heat: 2, aura: 0.85 }), slowOut],
    [0.86, key(CHOIR, { hipY: 1.74, lean: 0.5, nod: 0.8, rx: 0.12, ry: 1.75, rz: 0.52, lx: -0.12, ly: 1.75, lz: 0.52, heat: 3.4, aura: 0.6 })],
    [1, CHORD, slowIn],
  ],
  after: [
    [0, CHORD],
    [0.12, key(CHORD, { hipY: 1.04, lean: -0.42, ...hands(1.28, 1.45, -0.2), aura: 1.5 }), slowOut],
    // Out of breath: pipes dark, arms trailing.
    [0.5, key(CHOIR, { hipY: 0.98, lean: 0.62, nod: 0.8, ...hands(0.6, 0.7, 0.3), heat: 0.3, aura: 0.9 })],
    [0.85, key(CHOIR, { hipY: 1.04, lean: 0.5, nod: 0.6, ...hands(0.6, 0.85, 0.3), heat: 0.4, aura: 0.9 })],
    [1.2, CHOIR],
  ],
  rise: [
    // The pipes come up first, one great hand of them.
    [0, key(CHOIR, { hipY: -1.5, yaw: 2.4, ...hands(0.3, -1.6, 0.1), aura: 0.7, heat: 2 })],
    [0.5, key(CHOIR, { hipY: 0.3, yaw: 0.8, ...hands(0.3, 0.2, 0.2), aura: 0.8, heat: 2 }), slowOut],
    [0.8, key(CHOIR, { hipY: 1.6, lean: -0.2, nod: -0.4, ...hands(1.1, 1.5, 0), aura: 1.3, heat: 3 }), slowOut],
    [1, CHOIR],
  ],
  daze: key(CHOIR, { hipY: 0.9, lean: 0.7, nod: 0.9, ...hands(0.42, 0.5, 0.3), heat: 0.2, aura: 0.8 }),
  walk(p, b, { time, amount, ahead, side }) {
    // Conducting: each hand draws its own loop, and the body breathes with the beat.
    const beat = time * 3.1 + b.seed
    p.hipY += Math.sin(beat * 0.5) * 0.09
    p.rx += Math.sin(beat) * 0.24
    p.ry += Math.sin(beat * 2) * 0.16 - 0.05
    p.lx += Math.sin(beat - 0.9) * 0.24
    p.ly += Math.sin(beat * 2 - 1.8) * 0.16 - 0.05
    p.rz += Math.cos(beat) * 0.14
    p.lz += Math.cos(beat - 0.9) * 0.14
    p.lean += ahead * amount * 0.25
    p.roll = -side * amount * 0.3 + Math.sin(beat * 0.5 - 0.6) * 0.07
    p.twist = Math.sin(beat * 0.5) * 0.2
    p.aura = 1 + Math.sin(beat * 2) * 0.05
    p.heat = 1.2 + Math.sin(beat * 2) * 0.4
  },
  build({ skin, pale, dark, hot }) {
    const cables = (n: number, r: number, l: number, m: THREE.Material) => (g: THREE.Group) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r * 9
        part(g, box(0.06, 0.06, l * (i % 2 ? 1 : 0.82)), i % 3 ? m : pale, Math.sin(a) * r, Math.cos(a) * r, l * 0.42)
      }
    }
    // One mask with an open, lit mouth.
    const mask = piece(true, (g) => {
      part(g, box(0.24, 0.36, 0.1), pale, 0, 0, 0.04)
      part(g, new THREE.ConeGeometry(0.13, 0.16, 4).rotateY(Math.PI / 4).rotateX(Math.PI), pale, 0, -0.24, 0.03)
      part(g, box(0.12, 0.15, 0.06), hot, 0, -0.1, 0.08)
      for (const s of [-1, 1]) part(g, box(0.07, 0.04, 0.06), dark, s * 0.06, 0.07, 0.08)
    })
    const pieces = [
      piece(true, (g) => {
        part(g, cyl(0.26, 0.14, 0.62, 6), dark, 0, 0.18, 0)
        part(g, cyl(0.34, 0.28, 0.1, 6), skin, 0, 0.5, -0.02)
        // The tallest pipes stand in the middle, spread like the fingers of a raised hand.
        for (let i = -3; i <= 3; i++) {
          const l = 1.16 - Math.abs(i) * 0.17
          const tilt = i * -0.17
          // Cupped around the masks, so there is width to it from the side as well.
          const z = -0.22 + i * i * 0.055
          const [x, y] = [-Math.sin(tilt) * (0.32 + l / 2), 0.2 + Math.cos(tilt) * (0.32 + l / 2)]
          part(g, cyl(0.085, 0.065, l, 5), i % 2 ? skin : pale, x, y, z, [0, 0, tilt])
          part(g, cyl(0.06, 0.06, 0.05, 5), hot, -Math.sin(tilt) * (0.34 + l), 0.2 + Math.cos(tilt) * (0.34 + l), z, [0, 0, tilt])
          part(g, box(0.05, 0.13, 0.05), hot, -Math.sin(tilt) * 0.62, 0.2 + Math.cos(tilt) * 0.62, z + 0.08, [0, 0, tilt])
        }
      }),
      mask, mask, mask,
      // Cables hang where a body would be.
      piece(false, cables(5, 0.13, 0.46, dark)),
      piece(false, cables(5, 0.1, 0.44, skin)),
      piece(false, (g) => {
        cables(3, 0.06, 0.5, dark)(g)
        part(g, new THREE.OctahedronGeometry(0.1), hot, 0, 0, 0.5)
      }),
      piece(true, (g) => bone(g, LIMBS.upper, 0.075, 0.055, dark), true),
      piece(true, (g) => {
        bone(g, LIMBS.fore, 0.055, 0.05, skin)
        // Fingers as long as batons.
        for (const x of [-0.07, 0, 0.07]) part(g, new THREE.ConeGeometry(0.03, 0.36, 4).rotateX(Math.PI / 2), pale, x, 0, LIMBS.fore + 0.14, [0, x * 3, 0])
      }, true),
    ]
    return {
      pieces,
      solve(p, b, o) {
        const chest = o[0]
        chest.position.set(p.hipX, p.hipY, p.hipZ)
        chest.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
        chest.updateMatrix()
        for (let i = 0; i < MASKS; i++) {
          const across = i - 1
          // They take turns: each lifts and tips back as it sings. `aura` spreads them.
          const sings = Math.max(0, Math.sin(b.spin * 5 + i * 2.1))
          const [x, y, z] = LIMBS.neck
          o[1 + i].position.set(across * 0.33 * p.aura, y - Math.abs(across) * 0.14 + sings * 0.07, z - Math.abs(across) * 0.08 + x).applyMatrix4(chest.matrix)
          o[1 + i].rotation.set(p.nod - sings * 0.35, p.look + p.yaw + p.twist + across * 0.55, p.cock - across * 0.22, 'YXZ')
        }
        let from = A.set(0, -0.06, 0).applyMatrix4(chest.matrix).clone()
        for (let i = 0; i < 3; i++) {
          const to = v(b.robe[i][0], b.robe[i][1], b.robe[i][2])
          aim(o[4 + i], from, to, BACK)
          from = to
        }
        arms(p, LIMBS, chest, o[7], o[8], o[9], o[10])
      },
    }
  },
}
