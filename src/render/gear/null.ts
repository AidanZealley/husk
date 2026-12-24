import * as THREE from 'three'
import { box, part } from '../parts'
import { barrel, facet, FORE, type GearSet, gem, LIMBS, plate, shaft, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

/** Part of a cone hung from the neck: `from` and `to` are angles from straight ahead, toward the hero's left. */
const shell = (top: number, hem: number, height: number, from: number, to: number) =>
  facet(new THREE.CylinderGeometry(top, hem, height, 5, 1, true, from, to - from))

/** Smooth black ceramic with light in the seams. Nothing sticks out but the half cape, so the outline is one clean triangle. */
export const nul: GearSet = {
  name: 'Null',
  colors: { body: '#0e0d13', trim: '#1b1926', edge: '#3a3750', cloth: '#1b1926', bone: '#3a3750', glow: '#8b3dff' },

  helm({ head }, p) {
    // A pointed almond, longer at the back, with a V of light for a face.
    part(head, gem(0.2, 0.86, 1.5, 0.98), p.trim, 0, 0.05, 0)
    part(head, facet(new THREE.IcosahedronGeometry(0.165, 1).scale(0.98, 1.1, 1.08)), p.trim, 0, 0, 0)
    part(head, wedge([0.05, 0.3], [0.02, 0.08], 0.24, [0, -0.06]), p.edge, 0, 0.21, -0.03)
    for (const s of SIDES) part(head, box(0.15, 0.045, 0.05), p.glow, s * 0.062, 0.035, 0.155, [0, s * 0.35, s * 0.5])
    part(head, box(0.035, 0.16, 0.05), p.glow, 0, -0.07, 0.165)
  },

  chest(j, p) {
    part(j.hips, barrel(0.17, 0.17, 0.1, 8).rotateX(Math.PI / 2).scale(1.05, 2.2, 0.85), p.body, 0, 0.02, 0)
    const [front, left, right, back] = j.skirt
    for (const f of [front, back]) {
      part(f, wedge([0.02, 0.03], [0.24, 0.05], 0.66), p.trim, 0, -0.3, 0)
      part(f, box(0.035, 0.56, 0.06), p.glow, 0, -0.26, 0)
    }
    for (const f of [left, right]) part(f, wedge([0.1, 0.03], [0.24, 0.06], 0.26), p.trim, 0, -0.1, -0.02)
    part(j.chest, wedge([0.27, 0.2], [0.46, 0.3], 0.46), p.trim, 0, 0.28, 0)
    part(j.chest, wedge([0.2, 0.16], [0.42, 0.24], 0.1), p.body, 0, 0.08, 0)
    part(j.chest, wedge([0.4, 0.28], [0.16, 0.18], 0.12), p.edge, 0, 0.55, 0)
    part(j.chest, box(0.04, 0.48, 0.04), p.glow, 0, 0.3, 0.14, [-0.1, 0, 0])
    part(j.chest, box(0.04, 0.44, 0.04), p.glow, 0, 0.32, -0.13, [0.1, 0, 0])
    for (const s of SIDES) {
      part(j.chest, box(0.17, 0.035, 0.04), p.glow, s * 0.08, 0.44, 0.15, [0, 0, s * 0.6])
      part(j.chest, facet(new THREE.IcosahedronGeometry(0.15, 1).scale(1.1, 0.95, 1.1)), p.trim, s * 0.34, 0.48, 0)
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.075, 0.12, THIGH, 7), p.trim, 0, 0, THIGH / 2)
      part(shin, barrel(0.06, 0.09, SHIN, 7), p.trim, 0, 0, SHIN / 2)
      part(shin, plate([[-0.08, 0.02], [0.02, 0.13], [0.34, 0.08], [0.4, 0.04]], 0.08), p.edge)
      part(shin, box(0.03, 0.03, 0.26), p.glow, 0, 0.085, 0.36, [0.08, 0, 0])
      part(foot, wedge([0.13, 0.36], [0.1, 0.16], 0.13, [0, -0.08]), p.trim, 0, 0.065, 0.06)
      part(upper, barrel(0.065, 0.085, UPPER, 7), p.trim, 0, 0, UPPER / 2)
      part(fore, barrel(0.085, 0.065, 0.32, 7), p.trim, 0, 0, 0.17)
      part(fore, box(0.03, 0.03, 0.22), p.glow, 0, 0.08, 0.16)
      part(fore, box(0.09, 0.09, 0.1), p.body, 0, 0, FORE)
    }
  },

  /** Two stiff shells over the arms, and a blade of plate down the back. */
  cloak: {
    width: 0.2, flare: 0.02, length: 1.05, stiff: 1, lean: 0.3,
    weave(u, v) {
      const x = Math.abs(u)
      const side = 1 - Math.max(0, v - 0.25) / 0.75
      if (x > side) return null
      return x > side - 0.17 || x < 0.06 ? 'glow' : 'trim'
    },
    mantle({ chest }, p) {
      for (const s of SIDES) {
        const [a, b] = s > 0 ? [0.42, 2.85] : [-2.85, -0.42]
        part(chest, shell(0.2, 0.58, 0.42, a, b), p.trim, 0, 0.44, 0)
        part(chest, shell(0.56, 0.595, 0.045, a, b), p.glow, 0, 0.235, 0)
        part(chest, shell(0.54, 0.19, 0.4, a, b).scale(-1, 1, 1).rotateZ(Math.PI), p.body, 0, 0.43, 0)
      }
      part(chest, facet(new THREE.CylinderGeometry(0.15, 0.22, 0.1, 8, 1, true)), p.edge, 0, 0.67, 0)
    },
  },

  weapon: {
    blade(hand, p, rank) {
      part(hand, box(0.065, 0.085, 0.5), p.body, 0, 0, -0.08)
      part(hand, box(0.075, 0.095, 0.05), p.glow, 0, 0, -0.32)
      // One long edge, faintly curved. The guard is a slash, not a bar.
      part(hand, plate([[0.12, -0.2], [0.2, -0.06], [0.5, 0.12], [0.36, 0.2], [0.14, 0.06]], 0.1), p.edge)
      part(hand, plate([[0.26, -0.07], [0.9, -0.1], [1.45, -0.04], [1.9, 0.16], [1.4, 0.1], [0.9, 0.06], [0.26, 0.09]], 0.065), p.trim)
      part(hand, plate([[0.3, -0.12 - rank * 0.02], [0.9, -0.155 - rank * 0.02], [1.48, -0.1 - rank * 0.02], [1.92, 0.16], [1.45, -0.03], [0.9, -0.08], [0.3, -0.05]], 0.045), p.glow)
      // Rarer blades are broken into shards that keep their formation.
      if (rank) part(hand, plate([[0.62, 0.14], [1.15, 0.17], [1.35, 0.22], [0.8, 0.22]], 0.05), p.edge)
      if (rank > 1) for (const [z, y] of [[0.45, 0.28], [0.95, 0.33], [1.4, 0.34]]) part(hand, plate([[z, y], [z + 0.34, y + 0.03], [z + 0.46, y + 0.09], [z + 0.1, y + 0.07]], 0.05), p.glow)
    },
    hammer(hand, p, rank) {
      part(hand, box(0.07, 0.08, 1.45), p.body, 0, 0, 0.25)
      part(hand, box(0.08, 0.09, 0.05), p.glow, 0, 0, -0.42)
      // A monolith with one seam of light all the way round.
      part(hand, wedge([0.44, 0.5], [0.34, 0.36], 0.4), p.trim, 0, 0.24, 1.25)
      part(hand, wedge([0.44, 0.5], [0.34, 0.36], 0.4), p.trim, 0, -0.24, 1.25, [Math.PI, 0, 0])
      part(hand, box(0.42, 0.07 + rank * 0.03, 0.48), p.glow, 0, 0, 1.25)
      for (const s of SIDES) {
        part(hand, box(0.4, 0.045, 0.42), p.edge, 0, s * 0.45, 1.25)
        if (rank) part(hand, wedge([0.36, 0.38], [0.1, 0.1], 0.2), p.edge, 0, s * 0.6, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
        if (rank) part(hand, box(0.34, 0.04, 0.36), p.glow, 0, s * 0.485, 1.25)
        if (rank > 1) part(hand, gem(0.09, 0.7, 1.6, 0.7), p.glow, 0, s * 0.82, 1.25)
      }
    },
    polearm(hand, p, rank) {
      part(hand, shaft(-1.08, 1.05, 0.038, 4), p.body)
      part(hand, gem(0.07, 0.8, 0.8, 1.5), p.glow, 0, 0, -1.12)
      // A crescent: two horns of one thin moon.
      part(hand, plate([[1.0, -0.06], [1.05, -0.42], [1.34, -0.52], [1.2, -0.3], [1.24, -0.12], [1.9, 0], [1.24, 0.12], [1.2, 0.3], [1.34, 0.52], [1.05, 0.42], [1.0, 0.06]], 0.06), p.trim)
      part(hand, plate([[1.2, -0.05], [1.9, 0], [1.2, 0.05]], 0.085), p.glow)
      for (const s of SIDES) {
        part(hand, plate([[1.1, s * 0.4], [1.42, s * (0.58 + rank * 0.03)], [1.22, s * 0.3], [1.16, s * 0.3]], 0.045), p.glow)
        if (rank) part(hand, plate([[0.98, s * 0.2], [0.9, s * 0.5], [0.7, s * 0.62], [0.84, s * 0.4]], 0.05), p.edge)
        if (rank > 1) part(hand, gem(0.06, 0.6, 0.9, 1.7), p.glow, 0, s * 0.3, 1.58)
      }
    },
  },

  gun: {
    sidearm(gun, p, rank) {
      part(gun, box(0.07, 0.2, 0.1), p.body, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, plate([[-0.08, 0.02], [-0.02, 0.14], [0.5, 0.14], [0.5, 0.0], [0.08, -0.03]], 0.11), p.trim)
      part(gun, box(0.125, 0.035 + rank * 0.012, 0.36), p.glow, 0, 0.055, 0.32)
      if (rank) part(gun, plate([[-0.2, 0.2], [0.02, 0.36 + rank * 0.03], [0.5, 0.26], [0.1, 0.2]], 0.06), p.glow)
      if (rank > 1) part(gun, plate([[-0.3, 0.38], [-0.12, 0.52], [0.26, 0.46], [-0.04, 0.4]], 0.06), p.edge)
    },
    rifle(gun, p, rank) {
      part(gun, plate([[-0.4, -0.1], [-0.38, 0.07], [0.0, 0.1], [0.0, 0.0]], 0.07), p.trim)
      part(gun, box(0.06, 0.18, 0.08), p.body, 0, -0.08, 0, [0.3, 0, 0])
      // A needle that never quite closes: light runs the length of it.
      part(gun, plate([[-0.05, 0.08], [0.05, 0.15], [1.05, 0.11], [1.05, 0.08]], 0.09), p.trim)
      part(gun, plate([[-0.02, -0.02], [1.05, 0.02], [1.05, 0.05], [-0.02, 0.05]], 0.09), p.edge)
      part(gun, box(0.105, 0.03, 0.95), p.glow, 0, 0.065, 0.55)
      if (rank) for (const z of [0.02, 0.44]) part(gun, plate([[z, 0.2], [z + 0.12, 0.38], [z + 0.44, 0.27], [z + 0.2, 0.2]], 0.06), p.glow)
      if (rank > 1) part(gun, plate([[-0.16, 0.4], [0.06, 0.56], [0.5, 0.48], [0.1, 0.42]], 0.06), p.edge)
    },
    launcher(gun, p, rank) {
      part(gun, box(0.07, 0.18, 0.09), p.body, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, barrel(0.17, 0.14, 0.7, 4).rotateZ(Math.PI / 4), p.trim, 0, 0.05, -0.08)
      part(gun, barrel(0.21, 0.2, 0.5, 4).rotateZ(Math.PI / 4), p.trim, 0, 0.05, 0.54)
      part(gun, barrel(0.185, 0.185, 0.06, 4).rotateZ(Math.PI / 4), p.glow, 0, 0.05, 0.27)
      part(gun, barrel(0.15, 0.15, 0.04, 4).rotateZ(Math.PI / 4), p.glow, 0, 0.05, 0.79)
      part(gun, plate([[-0.4, 0.14], [0.1, 0.24], [0.3, 0.2], [0.0, 0.14]], 0.06), p.edge)
      if (rank) for (const s of SIDES) part(gun, plate([[0.36, 0.22], [0.5, 0.42 + rank * 0.04], [1.0, 0.5 + rank * 0.05], [0.8, 0.26]], 0.06).rotateZ(s * 0.8), rank > 1 ? p.edge : p.glow, 0, 0.05, 0)
      if (rank > 1) part(gun, gem(0.09, 0.8, 0.8, 1.5), p.glow, 0, 0.05, 0.92)
    },
  },
}
