import * as THREE from 'three'
import { box, part } from '../parts'
import { barrel, facet, FORE, type GearSet, gem, LIMBS, plate, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

/** Part of a cone hung from the neck: `from` and `to` are angles from straight ahead, toward the hero's left. */
const shell = (top: number, hem: number, height: number, from: number, to: number) =>
  facet(new THREE.CylinderGeometry(top, hem, height, 5, 1, true, from, to - from))

/** Smooth black ceramic with light in the seams. Nothing sticks out but the half cape, so the outline is one clean triangle. */
export const nul: GearSet = {
  colors: { body: '#0e0d13', trim: '#1b1926', edge: '#3a3750', cloth: '#1b1926', bone: '#3a3750', glow: '#8b3dff', aura: '#38e0d0' },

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
}
