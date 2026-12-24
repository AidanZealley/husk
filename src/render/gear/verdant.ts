import type * as THREE from 'three'
import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, horn, ico, LIMBS, ring, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

/** A round lamp set in a ring of iron, facing along +Z before it is turned. */
export const lamp = (parent: THREE.Object3D, ringInk: THREE.Material, glow: THREE.Material, r: number, x: number, y: number, z: number, turn: [number, number, number] = [0, 0, 0]) => {
  part(parent, ring(r, r * 0.3, 10), ringInk, x, y, z, turn)
  part(parent, barrel(r * 0.8, r * 0.8, 0.05, 8), glow, x, y, z, turn)
}

/** A guardian that the forest has grown through: broad, stooped with moss, and crowned with antlers. */
export const verdant: GearSet = {
  colors: { body: '#1c1b1a', trim: '#3a3735', edge: '#8f887d', cloth: '#2f3d1b', bone: '#dcc49a', glow: '#a8f51c', aura: '#5ee8d8' },

  helm({ head }, p) {
    part(head, ico(0.185, 0.95, 1.05, 1.05), p.trim, 0, 0.03, -0.01)
    part(head, wedge([0.2, 0.18], [0.3, 0.3], 0.16), p.edge, 0, -0.1, 0.03)
    part(head, box(0.22, 0.055, 0.05), p.glow, 0, 0.03, 0.155)
    part(head, box(0.055, 0.19, 0.05), p.glow, 0, -0.05, 0.165)
    part(head, wedge([0.07, 0.34], [0.04, 0.2], 0.09), p.edge, 0, 0.2, -0.02)
    for (const s of SIDES) {
      part(head, horn([[s * 0.1, 0.12, 0], [s * 0.34, 0.2, 0], [s * 0.46, 0.46, 0.02], [s * 0.38, 0.74, 0.05]], 0.05, 0.012), p.bone)
      part(head, horn([[s * 0.36, 0.22, 0], [s * 0.52, 0.24, 0.07], [s * 0.62, 0.4, 0.13]], 0.035, 0.01), p.bone)
      part(head, horn([[s * 0.44, 0.44, 0.02], [s * 0.58, 0.55, 0], [s * 0.62, 0.72, -0.02]], 0.032, 0.01), p.bone)
      part(head, horn([[s * 0.42, 0.42, 0.02], [s * 0.3, 0.5, 0.08], [s * 0.24, 0.62, 0.1]], 0.028, 0.01), p.bone)
    }
  },

  chest(j, p) {
    part(j.hips, drum(0.22, 0.25, 0.22, 7), p.body, 0, 0.02, 0)
    part(j.hips, drum(0.25, 0.24, 0.09, 7).scale(1, 1, 0.85), p.edge, 0, 0.11, 0)
    const [front, left, right, back] = j.skirt
    part(front, wedge([0.08, 0.03], [0.26, 0.06], 0.52), p.trim, 0, -0.26, 0)
    for (const f of [left, right]) {
      part(f, wedge([0.3, 0.05], [0.26, 0.07], 0.24), p.trim, 0, -0.12, 0.02)
      part(f, wedge([0.05, 0.03], [0.26, 0.06], 0.34), p.cloth, -0.04, -0.36, 0.03)
    }
    part(back, wedge([0.1, 0.03], [0.34, 0.06], 0.6), p.cloth, 0, -0.28, 0)

    part(j.chest, wedge([0.38, 0.28], [0.66, 0.42], 0.34), p.trim, 0, 0.34, 0)
    part(j.chest, drum(0.24, 0.2, 0.18, 7), p.body, 0, 0.09, 0)
    part(j.chest, wedge([0.5, 0.36], [0.28, 0.26], 0.1), p.edge, 0, 0.53, 0)
    lamp(j.chest, p.edge, p.glow, 0.13, 0, 0.32, 0.22)
    lamp(j.chest, p.edge, p.glow, 0.13, 0, 0.36, -0.21)
    for (const s of SIDES) {
      // Boulders with a lamp in each, moss over the top and roots breaking out.
      part(j.chest, ico(0.27, 1.05, 0.85, 1.1), p.trim, s * 0.48, 0.5, 0, [0, 0, -s * 0.3])
      part(j.chest, ico(0.2, 1.1, 0.42, 1.0), p.cloth, s * 0.44, 0.7, -0.06, [0, 0, -s * 0.35])
      part(j.chest, wedge([0.05, 0.05], [0.13, 0.2], 0.3), p.cloth, s * 0.68, 0.36, -0.08)
      part(j.chest, wedge([0.04, 0.05], [0.12, 0.14], 0.24), p.cloth, s * 0.56, 0.32, -0.2)
      lamp(j.chest, p.edge, p.glow, 0.075, s * 0.52, 0.5, 0.27, [-0.15, s * 0.3, 0])
      part(j.chest, horn([[s * 0.5, 0.66, -0.08], [s * 0.66, 0.82, -0.1], [s * 0.86, 0.84, -0.02]], 0.055, 0.012), p.bone)
      part(j.chest, horn([[s * 0.42, 0.68, -0.14], [s * 0.5, 0.86, -0.22], [s * 0.66, 0.98, -0.22]], 0.045, 0.01), p.bone)
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.1, 0.14, THIGH), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.12, 0.1, SHIN - 0.06), p.trim, 0, 0, SHIN / 2)
      part(shin, ico(0.12, 1, 0.9, 1.1), p.edge, 0, 0.05, 0.02)
      part(shin, wedge([0.06, 0.05], [0.16, 0.12], 0.2).rotateX(-Math.PI / 2), p.cloth, 0, 0.06, 0.2)
      part(foot, wedge([0.2, 0.4], [0.15, 0.24], 0.14, [0, -0.06]), p.edge, 0, 0.07, 0.07)
      part(upper, barrel(0.08, 0.09, UPPER), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.11, 0.085, 0.3), p.trim, 0, 0, 0.17)
      part(fore, ico(0.09, 1.1, 0.8, 1.3), p.cloth, 0, 0.06, 0.1)
      part(fore, box(0.12, 0.12, 0.12), p.body, 0, 0, FORE)
    }
  },

  /** Broad, heavy and eaten away: the hem hangs in rags and there are holes in it. */
  cloak: {
    width: 0.36, flare: 0.34, length: 1.3, stiff: 0, lean: 0.12,
    weave(u, v) {
      const rag = Math.sin(u * 13 + 1) * 0.5 + Math.sin(u * 5.3) * 0.5
      if (v > 0.86 + rag * 0.14) return null
      for (const [x, y, r] of [[-0.55, 0.66, 0.13], [0.42, 0.74, 0.11], [0.74, 0.48, 0.09]]) if (Math.hypot((u - x) * 0.55, v - y) < r * 0.55) return null
      if (v < 0.16 + Math.sin(u * 9) * 0.05) return 'bone'
      return Math.abs(u) < 0.06 && v > 0.22 && v < 0.75 ? 'glow' : 'cloth'
    },
    mantle({ chest }, p) {
      part(chest, ico(0.2, 1.5, 0.45, 0.8), p.cloth, 0, 0.56, -0.14)
    },
  },
}
