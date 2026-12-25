import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { mix } from '../rig'
import { arms, bone, type Design, feet, foot, hands, key, legs, type Limbs, piece, slowIn, slowOut, torso, v, ZERO } from './kit'

/** A furnace with nowhere to vent. Almost a ball, on legs that were never meant for it. */
const LIMBS: Limbs = { thigh: 0.36, shin: 0.36, upper: 0.4, fore: 0.4, hip: 0.3, shoulder: [0.52, 0.72, 0.08], neck: [0, 0.98, 0.5], knee: v(0.2, 0.2, 1), elbow: v(1, 0.1, -0.5) }

const CORE = 11
/** How far around the belly each plate goes. The rest is seam. */
const PLATE = Math.PI / 2 - 0.17
const TURN = new THREE.Quaternion()
const UP = v(0, 1, 0)

// `aura` is how far its belly has swollen.
const BLOAT = key(ZERO, { hipY: 0.62, lean: 0.08, nod: 0.1, ...hands(1.02, 0.62, 0.42), ...feet(0.42, 0.08, -0.06, 0.1) })

export const bloat: Design = {
  size: 1.05,
  head: 2,
  stand: [[1, -0.14, 1.06, 0.06, 1.1]],
  hang: [[2, 0, -0.2, 0.14, 0.6]],
  loose: 1.1,
  stride: 1.25,
  rest: BLOAT,
  // Its belly swells against its hands in throbs that come faster and faster. The fuse goes on from here.
  primed(p, heat, time) {
    const throb = Math.max(0, Math.sin(time * (7 + heat * 16))) * heat
    p.aura += heat * 0.3 + throb * 0.16
    p.heat += heat * 2 + throb * 2.6
    p.hipY -= heat * 0.08
    p.lean -= heat * 0.22
    p.nod += heat * 0.55
    p.rx = mix(p.rx, -0.66, heat); p.lx = mix(p.lx, 0.66, heat)
    p.ry = mix(p.ry, 0.86, heat); p.ly = mix(p.ly, 0.86, heat)
    p.rz = mix(p.rz, 0.66, heat); p.lz = mix(p.lz, 0.66, heat)
    p.hipX += Math.sin(time * 70) * 0.035 * heat * heat
  },
  // This is also its death.
  windup: [
    [0, BLOAT],
    // Something gives way inside, and it knows.
    [0.14, key(BLOAT, { hipY: 0.56, lean: -0.25, nod: 0.75, ...hands(0.95, 1.15, 0.1), ...feet(0.42, 0.08, -0.2, 0.14), aura: 1.12, heat: 2 }), slowOut],
    [0.34, key(BLOAT, { hipY: 0.64, lean: 0.12, nod: 0.5, ...hands(0.62, 0.95, 0.66), ...feet(0.44, 0.08, -0.1, 0.1), aura: 1.02, heat: 1.6 }), slowIn],
    [0.55, key(BLOAT, { hipY: 0.62, lean: -0.3, nod: -0.5, ...hands(1.1, 1.5, 0), ...feet(0.46, 0.08, -0.16, 0.12), aura: 1.24, heat: 3 }), slowOut],
    [0.7, key(BLOAT, { hipY: 0.64, lean: -0.22, nod: -0.3, ...hands(1.05, 1.3, 0.1), ...feet(0.46, 0.08, -0.16, 0.12), aura: 1.14, heat: 3 })],
    [1, key(BLOAT, { hipY: 0.74, lean: -0.42, nod: -0.9, ...hands(1.15, 1.75, -0.1), ...feet(0.46, 0.02, -0.16, 0.12), aura: 1.5, heat: 5 }), slowIn],
  ],
  // It never gets this far.
  after: [[0, BLOAT], [1, BLOAT]],
  rise: [
    [0, key(BLOAT, { hipY: -1.58, ...hands(0.8, -1.2, 0.3), ...feet(0.34, -1.8, 0, 0), aura: 0.8 })],
    // The belly squeezes out of the floor like a bubble, and pops free.
    [0.5, key(BLOAT, { hipY: -0.63, ...hands(0.95, 0.12, 0.4), ...feet(0.34, -1.2, 0, 0), aura: 0.92, heat: 2 }), slowOut],
    [0.72, key(BLOAT, { hipY: 0.84, ...hands(1, 1.3, 0.2), ...feet(0.34, 0.2, 0, 0), aura: 1.15, heat: 2 }), slowOut],
    [0.86, key(BLOAT, { hipY: 0.48, lean: 0.2, ...hands(1, 0.6, 0.3), aura: 1.06 }), slowIn],
    [1, BLOAT],
  ],
  daze: key(BLOAT, { hipY: 0.48, lean: -0.3, nod: 0.6, ...hands(0.85, 0.3, 0.2), ...feet(0.44, 0.08, 0.2, 0.24), heat: 0.4 }),
  walk(p, b, { time, amount, ahead, side }) {
    // Each leg has to throw the belly over the other one.
    const c = b.cycle * Math.PI * 2
    const breath = Math.sin(time * 2.6 + b.seed)
    foot(p, 'fr', b.cycle, 0.55, 0.26 * amount, 0.2 * amount, ahead, side)
    foot(p, 'fl', b.cycle + 0.5, 0.55, 0.26 * amount, 0.2 * amount, ahead, side)
    p.roll = Math.cos(c) * 0.3 * amount
    p.hipX = -Math.cos(c) * 0.12 * amount
    p.hipY += Math.abs(Math.sin(c)) * 0.09 * amount
    p.twist = -Math.sin(c) * 0.22 * amount
    p.ry += Math.cos(c) * 0.2 * amount
    p.ly -= Math.cos(c) * 0.2 * amount
    p.cock = -p.roll * 0.8
    p.aura = 1 + breath * 0.035
    p.heat = 1.1 + breath * 0.5
  },
  core: CORE,
  build({ skin, pale, dark, hot }) {
    // The belly is four plates hooped around a fire. Swelling drives them apart, and bursting throws them.
    const plate = piece(true, (g) => {
      const round = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 4, -PLATE / 2, PLATE)
      part(g, round([[0.3, -0.54], [0.54, -0.32], [0.62, 0], [0.55, 0.3], [0.34, 0.5], [0.3, 0.42], [0.48, 0.26], [0.54, 0], [0.47, -0.28], [0.3, -0.54]]), dark)
      for (const [y, r] of [[-0.3, 0.52], [0, 0.6], [0.29, 0.53]] as const) part(g, round([[r, y - 0.045], [r + 0.08, y - 0.045], [r + 0.08, y + 0.045], [r, y + 0.045]]), pale)
    })
    const pieces = [
      piece(false, (g) => part(g, cyl(0.34, 0.28, 0.24, 7), dark, 0, -0.02, 0)),
      piece(true, (g) => {
        part(g, cyl(0.3, 0.44, 0.2, 7), skin, 0, 0.98, 0)
        // Bolts and a snapped pipe on the back.
        part(g, cyl(0.08, 0.1, 0.46, 5), skin, 0.2, 1.16, -0.28, [-0.45, 0, -0.3])
        part(g, cyl(0.07, 0.07, 0.06, 5), hot, 0.27, 1.38, -0.385, [-0.45, 0, -0.3])
      }),
      piece(true, (g) => {
        // Hung off the front like a lamp on a boiler, so there is a face from every side but the back.
        part(g, box(0.34, 0.36, 0.26), pale, 0, 0.06, 0.02, [0.1, 0, 0])
        part(g, box(0.24, 0.07, 0.06), hot, 0, 0.12, 0.15)
        part(g, box(0.3, 0.12, 0.24), dark, 0, -0.16, 0.05)
        part(g, box(0.4, 0.07, 0.3), dark, 0, 0.27, 0)
      }),
      piece(false, (g) => bone(g, LIMBS.thigh, 0.15, 0.12, dark), true),
      piece(false, (g) => {
        bone(g, LIMBS.shin, 0.12, 0.1, skin)
        part(g, box(0.22, 0.32, 0.1), pale, 0, 0.07, LIMBS.shin)
      }, true),
      piece(true, (g) => bone(g, LIMBS.upper, 0.12, 0.09, dark), true),
      piece(true, (g) => {
        bone(g, LIMBS.fore, 0.09, 0.11, skin)
        for (const x of [-0.07, 0.07]) part(g, new THREE.ConeGeometry(0.045, 0.22, 4).rotateX(Math.PI / 2), pale, x, 0, LIMBS.fore + 0.08)
      }, true),
      piece(true, (g) => part(g, new THREE.IcosahedronGeometry(0.5, 1), hot)),
      plate, plate, plate, plate,
    ]
    return {
      pieces,
      solve(p, _b, o) {
        torso(p, LIMBS, o[0], o[1], o[2])
        legs(p, LIMBS, o[0], o[3], o[4], o[5], o[6])
        arms(p, LIMBS, o[1], o[7], o[8], o[9], o[10])
        o[CORE].position.set(0, 0.5, 0).applyMatrix4(o[1].matrix)
        o[CORE].scale.setScalar(p.aura)
        for (let i = 0; i < 4; i++) {
          const around = (i * Math.PI) / 2
          const out = (p.aura - 1) * 0.8
          o[CORE + 1 + i].position.set(Math.sin(around) * out, 0.5, Math.cos(around) * out).applyMatrix4(o[1].matrix)
          o[CORE + 1 + i].quaternion.copy(o[1].quaternion).multiply(TURN.setFromAxisAngle(UP, around))
        }
      },
    }
  },
}
