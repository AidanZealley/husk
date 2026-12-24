import * as THREE from 'three'
import { breath } from '../finish'
import { box, part } from '../parts'
import { barrel, drum, facet, FORE, type GearSet, gem, ico, lame, loose, plate, ring, SHIN, shell, SIDES, THIGH, UPPER, wedge } from './kit'

const { PI } = Math
/** A tall plate that stands up from its base, as a spire or a feather. Built along +Y, with its flat side facing ahead. */
const spire = (h: number, w: number, bend: number, thick = 0.05) =>
  plate([[-w * 0.35, 0], [w * 0.4, 0], [w * 0.55, h * 0.5], [w * 0.1 + bend, h], [-w * 0.45, h * 0.55]], thick).rotateY(PI / 2)

/**
 * One saint, told twice. The hero's right side is plate and gold, the left a body of light with nothing under it, and one gold
 * seam holds them together. Nothing may cross the seam except the belt.
 */
export const paradox: GearSet = {
  colors: { body: '#121629', trim: '#3d5288', edge: '#ffc54a', cloth: '#232c56', bone: '#efe7d6', glow: '#ffbe3a', aura: '#8ff4ff', alloy: '#eda92e', glass: '#3fc4b4', spark: '#7ff7e2' },
  finish: { glass: 'radiant', bone: 'metal' },
  body: { size: 1.2, broad: 1.16, bearing: { hipY: 0.05, lean: -0.05, nod: 0.02, spread: 0.02 } },

  helm({ head }, p) {
    // One face, half pale mask and half crystal, each with an eye. The mask is the only large pale thing on the set.
    lame(head, p.trim, p.edge, [0.17, 0.22, 0.32, -PI, -1.15], [0, 0.03, -0.01])
    part(head, shell(0.21, 0.15, 0.3, -1.2, -0.1), p.bone, 0, -0.03, 0.03)
    part(head, wedge([0.17, 0.06], [0.13, 0.06], 0.09), p.trim, -0.1, 0.13, 0.17, [-0.25, -0.45, 0])
    part(head, box(0.12, 0.06, 0.04), p.body, -0.095, 0.03, 0.2, [0, -0.45, -0.22])
    part(head, box(0.075, 0.03, 0.05), p.glow, -0.095, 0.03, 0.21, [0, -0.45, -0.22])
    part(head, shell(0.03, 0.18, 0.12, -PI, 0), p.trim, 0, 0.24, 0)
    part(head, shell(0.17, 0.2, 0.32, 0, PI), p.glass, 0, 0.02, 0)
    part(head, shell(0.03, 0.17, 0.12, 0, PI), p.glass, 0, 0.23, 0)
    part(head, box(0.13, 0.07, 0.04), p.body, 0.095, 0.03, 0.19, [0, 0.45, 0.22])
    part(head, box(0.08, 0.035, 0.05), p.spark, 0.095, 0.03, 0.2, [0, 0.45, 0.22])
    // Two dark blades and one of crystal, set back so they never cover the face.
    ;[[-0.13, -0.04, 0.34], [-0.12, -0.16, 0.48]].forEach(([x, z, h]) => {
      part(head, spire(h, 0.16, 0.02), p.trim, x, 0.17, z, [-0.3, -0.4, 0.2])
      part(head, spire(h * 0.96, 0.05, 0.02, 0.07), p.edge, x, 0.17, z, [-0.3, -0.4, 0.2])
    })
    part(head, spire(0.4, 0.17, 0.02, 0.05), p.glass, 0.13, 0.2, -0.12, [-0.3, 0.4, -0.22])
    // The seam, from the brow over the top.
    part(head, box(0.04, 0.05, 0.36), p.alloy, 0, 0.29, -0.02)
    part(head, box(0.04, 0.32, 0.05), p.alloy, 0, 0.02, 0.205)
  },

  chest(j, p) {
    part(j.hips, shell(0.24, 0.27, 0.2, -PI, 0), p.trim, 0, 0, 0)
    part(j.hips, shell(0.2, 0.24, 0.2, 0, PI), p.glass, 0, 0, 0)
    part(j.hips, drum(0.27, 0.27, 0.075, 10), p.alloy, 0, 0.12, 0)
    part(j.hips, gem(0.1, 1, 1, 0.5), p.alloy, 0, 0.11, 0.26)
    const [front, left, right, back] = j.skirt
    // Three tiers of tassets on one hip, three ribbons of light on the other.
    ;[0.24, 0.3, 0.36].forEach((w, i) => {
      part(right, wedge([w + 0.1, 0.05], [w + 0.02, 0.06], 0.26), p.trim, 0, -0.1 - i * 0.19, 0.07 - i * 0.03)
      part(right, box(w + 0.12, 0.05, 0.08), p.edge, 0, -0.23 - i * 0.19, 0.07 - i * 0.03)
    })
    part(left, wedge([0.05, 0.03], [0.24, 0.05], 0.72), p.glass, 0, -0.36, 0.02)
    for (const [f, s] of [[front, 1], [back, -1]] as const) {
      // The front flap faces ahead and the back one behind, so the hero's right is on opposite sides of them.
      part(f, wedge([0.22, 0.05], [0.15, 0.05], 0.74), p.cloth, -s * 0.12, -0.37, 0.02)
      part(f, box(0.24, 0.06, 0.07), p.edge, -s * 0.12, -0.72, 0.02)
      part(f, wedge([0.05, 0.04], [0.15, 0.05], 0.78), p.glass, s * 0.1, -0.39, 0.02)
      part(f, box(0.05, 0.74, 0.08), p.alloy, 0, -0.36, 0.03)
    }

    // Torso: one broad breastplate over two bands, against a bare shape cut in crystal.
    part(j.chest, shell(0.27, 0.24, 0.5, -PI, 0), p.body, 0, 0.28, 0)
    lame(j.chest, p.trim, p.edge, [0.25, 0.255, 0.16, -PI, 0], [0, 0.09, 0], [0, 0, 0], 0.035)
    lame(j.chest, p.trim, p.edge, [0.25, 0.33, 0.36, -PI, 0], [0, 0.39, 0], [0, 0, 0], 0.05)
    part(j.chest, shell(0.3, 0.17, 0.52, 0, PI), p.glass, 0, 0.29, 0)
    part(j.chest, shell(0.14, 0.27, 0.1, 0, PI), p.glass, 0, 0.59, 0)
    part(j.chest, shell(0.16, 0.28, 0.1, -PI, 0), p.trim, 0, 0.59, 0)
    // The seam that holds the two together, with one light at the heart of it.
    for (const s of SIDES) part(j.chest, wedge([0.07, 0.05], [0.11, 0.05], 0.54), p.alloy, 0, 0.3, s * 0.3, [s * 0.1, 0, 0])
    part(j.chest, gem(0.11, 0.9, 1.4, 0.6), p.glow, 0, 0.4, 0.33)

    // A mountain of a shoulder: five bands, a pale cap and a crest.
    ;[0, 1, 2, 3].forEach((i) => lame(j.chest, p.trim, p.edge, [0.19 + i * 0.035, 0.27 + i * 0.035, 0.17, -PI - 0.1, 0.1], [-0.42 - i * 0.045, 0.6 - i * 0.125, 0], [0, 0, 0.28], 0.045))
    part(j.chest, ico(0.21, 1, 0.55, 1), p.trim, -0.43, 0.69, 0, [0, 0, 0.28])
    part(j.chest, plate([[-0.3, -0.02], [0.24, 0], [0.18, 0.16], [-0.08, 0.3], [-0.36, 0.44], [-0.28, 0.2]], 0.07), p.trim, -0.52, 0.7, 0, [0, 0, 0.3])
    part(j.chest, plate([[0.24, 0.02], [0.22, 0.17], [-0.06, 0.33], [-0.38, 0.48], [-0.1, 0.25], [0.14, 0.12]], 0.09), p.edge, -0.525, 0.7, 0, [0, 0, 0.3])
    // Where the other should be, two great shards of one keep their places.
    part(j.chest, ico(0.17, 1, 0.8, 1), p.glass, 0.4, 0.5, 0)
    ;[[0.5, 0.66, 0.62, 0.5], [0.62, 0.42, 0.46, 0.75]].forEach(([x, y, h, lean], i) => {
      const lag = loose(60, 8, 0.12)
      const shard = j.move(j.chest, (g, m) => {
        const at = lag(m)
        g.position.set(x + at.x, y + 0.03 * Math.sin(m.t * 1.4 + i * 1.8), at.z)
        g.rotation.z = -lean - 0.05 * Math.sin(m.t * 1.1 + i)
      })
      part(shard, plate([[-0.24, -0.02], [-0.1, -h * 0.5], [0.16, -h * 0.42], [0.25, 0.02], [0.1, h * 0.4], [-0.14, h * 0.36]], 0.1), p.glass)
    })

    // Behind the head, half a gilded sun, and the other half broken into two arcs.
    const [cy, r] = [0.86, 0.45]
    part(j.chest, facet(new THREE.TorusGeometry(r, 0.045, 4, 12, PI)).rotateZ(PI / 2), p.alloy, 0, cy, -0.3)
    for (const a of [0.45, 1.25, 2.05]) part(j.chest, spire(0.26, 0.14, 0).translate(0, r, 0).rotateZ(a), p.alloy, 0, cy, -0.3)
    const sun = j.move(j.chest, (g, { t }) => { g.position.x = 0.03 + 0.07 * breath(t); g.rotation.z = 0.05 * Math.sin(t * 0.7) })
    sun.position.set(0, cy, -0.3)
    for (const a of [0.2, 1.5]) part(sun, facet(new THREE.TorusGeometry(r, 0.05, 4, 6, 1)).rotateZ(PI / 2 - a - 1), p.glass)

    // Banners of plate stand off one shoulder blade, and their reflections drift off the other. They stay near the spine, so
    // there is room outside them for wings.
    ;[[0.17, 0.8, 0.1], [0.34, 0.66, 0.3]].forEach(([x, h, lean], i) => {
      part(j.chest, spire(h, 0.26, 0.06, 0.06), p.trim, -x, 0.3, -0.36 + i * 0.03, [-0.16, PI, lean])
      part(j.chest, spire(h * 1.02, 0.07, 0.07, 0.08), p.edge, -x - 0.04, 0.3, -0.36 + i * 0.03, [-0.16, PI, lean])
      const lag = loose(38 - i * 8, 6, 0.34)
      const ghost = j.move(j.chest, (g, m) => {
        const at = lag(m)
        g.position.set(x + 0.07 + at.x, 0.36 + 0.05 * Math.sin(m.t * 1.5 + i * 1.3), -0.38 + i * 0.03 + at.z)
        g.rotation.set(-0.16, 0, -lean - 0.04 * Math.sin(m.t * 1.1 + i))
      })
      part(ghost, spire(h * 0.95, 0.25, 0.05, 0.06), p.glass)
    })

    // Right limbs in plate, left limbs in light.
    part(j.thighR, barrel(0.13, 0.17, THIGH, 7), p.body, 0, 0, THIGH / 2)
    part(j.thighR, barrel(0.17, 0.19, 0.26, 7), p.trim, 0, 0, 0.2)
    part(j.shinR, barrel(0.13, 0.15, SHIN, 7), p.trim, 0, 0, SHIN / 2)
    part(j.shinR, barrel(0.19, 0.13, 0.32, 6), p.trim, 0, 0, 0.32)
    part(j.shinR, barrel(0.2, 0.2, 0.05, 6), p.edge, 0, 0, 0.46)
    part(j.shinR, plate([[-0.12, 0.06], [0.02, 0.24], [0.2, 0.16], [0.36, 0.14], [0.1, 0.04]], 0.12), p.trim)
    part(j.footR, wedge([0.26, 0.46], [0.18, 0.26], 0.16, [0, -0.07]), p.trim, 0, 0.08, 0.08)
    part(j.footR, wedge([0.27, 0.12], [0.2, 0.08], 0.08), p.edge, 0, 0.045, 0.27)
    part(j.upperR, barrel(0.13, 0.13, UPPER, 7), p.body, 0, 0, UPPER / 2)
    part(j.foreR, barrel(0.18, 0.12, 0.3, 6), p.trim, 0, 0, 0.17)
    part(j.foreR, barrel(0.19, 0.19, 0.05, 6), p.edge, 0, 0, 0.3)
    part(j.foreR, plate([[0.24, 0.1], [0.08, 0.18], [-0.2, 0.32], [-0.02, 0.1]], 0.07), p.edge)
    part(j.foreR, box(0.16, 0.16, 0.15), p.trim, 0, 0, FORE)

    part(j.thighL, barrel(0.085, 0.13, THIGH, 7), p.glass, 0, 0, THIGH / 2)
    part(j.shinL, barrel(0.055, 0.1, SHIN, 7), p.glass, 0, 0, SHIN / 2)
    part(j.shinL, ring(0.13, 0.025, 10), p.alloy, 0, 0, 0.12)
    part(j.footL, wedge([0.13, 0.4], [0.08, 0.16], 0.13, [0, -0.1]), p.glass, 0, 0.065, 0.06)
    part(j.upperL, barrel(0.08, 0.11, UPPER, 7), p.glass, 0, 0, UPPER / 2)
    part(j.foreL, barrel(0.085, 0.075, 0.32, 7), p.glass, 0, 0, 0.17)
    for (const z of [0.08, 0.26]) part(j.foreL, ring(0.13, 0.025, 10), p.alloy, 0, 0, z)
    part(j.foreL, ico(0.085), p.glass, 0, 0, FORE)
  },

  /** Heavy cloth with a gold hem on the plated side. On the other it comes apart into streamers, then into nothing. */
  cloak: {
    width: 0.38, flare: 0.36, length: 1.36, stiff: 0, lean: 0.05,
    weave(u, v) {
      if (Math.abs(u) < 0.06) return v < 0.94 ? 'glow' : null
      if (u > 0) {
        const hem = 0.97 - 0.08 * Math.abs(Math.sin(u * 6))
        if (v > hem) return null
        if (u > 0.9 || v > hem - 0.055) return 'edge'
        return Math.abs(u - 0.48) < 0.07 && v > 0.12 && v < 0.82 ? 'bone' : 'cloth'
      }
      const lane = Math.floor(-u * 9)
      const fray = v * 1.12 - 0.3 - 0.07 * ((lane * 5) % 4)
      if (lane % 2 && v > 0.22) return null
      return fray > 0 && Math.abs(Math.sin(lane * 12.9 + Math.floor(v * 22) * 78.2)) < fray * 1.25 ? null : 'glass'
    },
  },

  arms: {
    /** Both edges: a greatsword that is only steel on one side. */
    blade(hand, p) {
      part(hand, box(0.075, 0.09, 0.52), p.body, 0, 0, -0.1)
      for (const z of [-0.26, -0.1, 0.06]) part(hand, box(0.085, 0.1, 0.045), p.edge, 0, 0, z)
      part(hand, gem(0.095, 0.8, 1, 1), p.glow, 0, 0, -0.4)
      // Steel under, light over, and the gap between them is the point.
      part(hand, plate([[0.24, -0.04], [0.3, -0.24], [0.6, -0.2], [1.3, -0.24], [1.62, -0.2], [1.96, 0.0], [1.5, -0.045]], 0.1), p.trim)
      part(hand, plate([[0.34, -0.26], [0.6, -0.225], [1.3, -0.27], [1.64, -0.22], [1.98, 0.0], [1.6, -0.16], [1.28, -0.2], [0.6, -0.165]], 0.065), p.bone)
      part(hand, plate([[0.3, 0.05], [1.5, 0.05], [1.84, 0.1], [1.46, 0.24], [1.0, 0.2], [0.5, 0.24], [0.34, 0.18]], 0.06), p.glass)
      part(hand, box(0.115, 0.06, 1.16), p.glow, 0, 0.0, 0.92)
      // One horn of the guard is gold, and the other is not there.
      part(hand, plate([[0.14, 0], [0.18, -0.18], [0.06, -0.42], [0.3, -0.36], [0.36, -0.14], [0.32, 0]], 0.12), p.alloy)
      part(hand, plate([[0.14, 0.02], [0.18, 0.16], [0.08, 0.36], [0.28, 0.3], [0.34, 0.14], [0.32, 0.02]], 0.08), p.glass)
      part(hand, gem(0.1, 1, 1, 1), p.glow, 0, 0, 0.23)
    },
    /** The counterpart: half a pistol, and the light it left. */
    sidearm(gun, p, move) {
      part(gun, box(0.08, 0.2, 0.11), p.body, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, plate([[-0.14, -0.02], [-0.1, 0.07], [0.56, 0.07], [0.6, 0.0], [0.42, -0.06], [0.08, -0.05]], 0.13), p.trim)
      part(gun, plate([[0.1, -0.075], [0.42, -0.085], [0.62, -0.01], [0.4, -0.045], [0.1, -0.04]], 0.15), p.edge)
      part(gun, plate([[-0.16, 0.12], [0.62, 0.12], [0.44, 0.23], [0.0, 0.26], [-0.28, 0.34]], 0.09), p.glass)
      part(gun, box(0.15, 0.035, 0.62), p.glow, 0, 0.095, 0.22)
      const sight = move(gun, (g, { t }) => { g.rotation.z = t * 2 })
      sight.position.set(0, 0.09, 0.5)
      part(sight, ring(0.17, 0.028, 10), p.alloy)
      for (const s of SIDES) part(sight, gem(0.05), p.glow, s * 0.17, 0, 0)
    },
  },
}
