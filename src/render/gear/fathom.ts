import type * as THREE from 'three'
import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, horn, ico, LIMBS, ring, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

/** A round window in a heavy frame, facing along +Z before it is turned. */
const port = (parent: THREE.Object3D, frame: THREE.Material, glow: THREE.Material, r: number, x: number, y: number, z: number, turn = 0) => {
  part(parent, barrel(r * 1.35, r * 1.35, 0.06, 8), frame, x, y, z, [0, turn, 0])
  part(parent, barrel(r, r, 0.09, 8), glow, x, y, z, [0, turn, 0])
}

/** A deep-sea diver in green copper: a great round helm with a lure hung before it, tanks on the back and lead in the boots. */
export const fathom: GearSet = {
  colors: { body: '#1f2429', trim: '#17786a', edge: '#c0713f', cloth: '#3a4a45', bone: '#d9c79e', glow: '#ffd873', aura: '#c8f4ff' },

  helm({ head }, p) {
    part(head, ico(0.265, 1, 1, 1), p.trim, 0, 0.06, -0.01)
    part(head, drum(0.2, 0.28, 0.1, 8), p.edge, 0, -0.16, -0.01)
    part(head, wedge([0.06, 0.5], [0.05, 0.3], 0.08), p.edge, 0, 0.31, -0.03)
    port(head, p.edge, p.glow, 0.125, 0, 0.05, 0.235)
    for (const s of SIDES) port(head, p.edge, p.glow, 0.06, s * 0.23, 0.08, 0.08, s * 1.25)
    // The lure sways out over the brow, where the high camera always finds it.
    part(head, horn([[0, 0.3, -0.06], [0, 0.58, 0.02], [0, 0.66, 0.26], [0, 0.5, 0.42]], 0.035, 0.014), p.edge)
    part(head, ico(0.075), p.glow, 0, 0.43, 0.43)
  },

  chest(j, p) {
    part(j.hips, drum(0.22, 0.25, 0.22, 8), p.body, 0, 0.02, 0)
    part(j.hips, drum(0.25, 0.25, 0.07, 8), p.bone, 0, 0.11, 0)
    // A belt of lead weights.
    for (const a of [-0.9, 0, 0.9]) part(j.hips, box(0.12, 0.14, 0.07).translate(0, 0, 0.25).rotateY(a), p.edge, 0, 0.08, 0)
    const [front, left, right, back] = j.skirt
    part(front, wedge([0.22, 0.04], [0.28, 0.05], 0.36), p.cloth, 0, -0.18, 0)
    for (const f of [left, right, back]) part(f, wedge([0.3, 0.05], [0.26, 0.06], 0.3), p.cloth, 0, -0.14, 0)

    part(j.chest, drum(0.29, 0.23, 0.44, 8).scale(1.1, 1, 0.8), p.body, 0, 0.24, 0)
    part(j.chest, drum(0.24, 0.34, 0.2, 8).scale(1.1, 1, 0.85), p.trim, 0, 0.46, 0)
    part(j.chest, drum(0.2, 0.24, 0.08, 8), p.edge, 0, 0.58, 0)
    port(j.chest, p.edge, p.glow, 0.075, 0, 0.29, 0.23)
    for (const s of SIDES) {
      // Two tanks, with a gauge on each and a hose round to the front.
      part(j.chest, drum(0.105, 0.105, 0.5, 8), p.trim, s * 0.12, 0.3, -0.31)
      part(j.chest, ico(0.105, 1, 0.8, 1), p.edge, s * 0.12, 0.56, -0.31)
      part(j.chest, box(0.05, 0.22, 0.05), p.glow, s * 0.12, 0.32, -0.41)
      part(j.chest, horn([[s * 0.12, 0.6, -0.3], [s * 0.36, 0.7, -0.16], [s * 0.4, 0.5, 0.18], [s * 0.1, 0.3, 0.26]], 0.035, 0.035), p.bone)
      part(j.chest, ico(0.19, 1, 0.85, 1.05), p.trim, s * 0.4, 0.45, 0)
      part(j.chest, ring(0.17, 0.035, 10).rotateY(Math.PI / 2), p.edge, s * 0.47, 0.4, 0, [0, 0, -s * 0.5])
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.115, 0.13, THIGH, 7), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.12, 0.1, SHIN - 0.04, 7), p.body, 0, 0, SHIN / 2)
      part(shin, ico(0.12, 1, 0.9, 1), p.trim, 0, 0.03, 0.02)
      part(shin, barrel(0.135, 0.135, 0.06, 8), p.edge, 0, 0, SHIN - 0.12)
      part(foot, wedge([0.24, 0.44], [0.18, 0.28], 0.12, [0, -0.05]), p.trim, 0, 0.1, 0.07)
      part(foot, wedge([0.26, 0.46], [0.26, 0.46], 0.06), p.edge, 0, 0.03, 0.07)
      part(upper, barrel(0.09, 0.1, UPPER, 7), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.11, 0.09, 0.26, 7), p.body, 0, 0, 0.14)
      part(fore, barrel(0.125, 0.125, 0.06, 8), p.edge, 0, 0, 0.25)
      part(fore, box(0.13, 0.13, 0.14), p.trim, 0, 0, FORE)
    }
  },

  /** Tarred canvas laced with rope, hanging in three swags with a lit float on each. */
  cloak: {
    width: 0.36, flare: 0.26, length: 1.15, stiff: 0, lean: 0.1,
    weave(u, v) {
      const [x, y] = [Math.floor((u + 1) * 9), Math.floor(v * 22)]
      // Three swags: each ends in a float.
      const swag = Math.abs((x % 6) - 2.5)
      if (y > 20 - swag * 1.6) return null
      if (y > 16 && swag < 1) return 'glow'
      return y < 2 || y > 18.4 - swag * 1.6 || (swag > 2 && y % 2) ? 'bone' : 'cloth'
    },
  },
}
