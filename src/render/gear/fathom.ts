import type * as THREE from 'three'
import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, gem, horn, ico, LIMBS, plate, ring, shaft, SHIN, SIDES, spike, THIGH, UPPER, wedge } from './kit'

/** A round window in a heavy frame, facing along +Z before it is turned. */
const port = (parent: THREE.Object3D, frame: THREE.Material, glow: THREE.Material, r: number, x: number, y: number, z: number, turn = 0) => {
  part(parent, barrel(r * 1.35, r * 1.35, 0.06, 8), frame, x, y, z, [0, turn, 0])
  part(parent, barrel(r, r, 0.09, 8), glow, x, y, z, [0, turn, 0])
}

/** A deep-sea diver in green copper: a great round helm with a lure hung before it, tanks on the back and lead in the boots. */
export const fathom: GearSet = {
  name: 'Fathom',
  colors: { body: '#1f2429', trim: '#17786a', edge: '#c0713f', cloth: '#3a4a45', bone: '#d9c79e', glow: '#ffd873' },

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

  weapon: {
    blade(hand, p, rank) {
      part(hand, shaft(-0.32, 0.16, 0.048), p.bone)
      part(hand, ring(0.09, 0.028, 10).rotateY(Math.PI / 2), p.edge, 0, 0, -0.4)
      part(hand, barrel(0.13, 0.09, 0.12, 8), p.edge, 0, 0, 0.2)
      // The bill of a sawfish, set in copper.
      part(hand, plate([[0.22, -0.1], [1.6, -0.075], [1.9, 0], [1.6, 0.075], [0.22, 0.1]], 0.08), p.trim)
      part(hand, box(0.1, 0.045 + rank * 0.012, 1.25), p.glow, 0, 0, 0.95)
      for (const s of SIDES) for (let i = 0; i < 5; i++) {
        const [z, out] = [0.42 + i * 0.27, 0.24 + rank * 0.05 - i * 0.014]
        part(hand, plate([[z - 0.07, s * 0.06], [z + 0.03, s * out], [z + 0.09, s * 0.06]], 0.055), rank > 1 ? p.edge : p.bone)
      }
      if (rank) for (const s of SIDES) part(hand, horn([[0, s * 0.06, 0.22], [0, s * 0.3, 0.2], [0, s * 0.36, 0.0]], 0.045, 0.016), p.edge)
      if (rank > 1) part(hand, ico(0.085), p.glow, 0, 0, 0.24)
    },
    hammer(hand, p, rank) {
      // An anchor. The ring is at the butt, the flukes do the hitting.
      part(hand, shaft(-0.45, 1.3, 0.05), p.trim)
      part(hand, ring(0.12, 0.032, 12).rotateY(Math.PI / 2), p.edge, 0, 0, -0.55)
      part(hand, box(0.24, 0.26, 0.24), p.trim, 0, 0, 1.34)
      port(hand, p.edge, p.glow, 0.1, 0.12, 0, 1.34, Math.PI / 2)
      port(hand, p.edge, p.glow, 0.1, -0.12, 0, 1.34, Math.PI / 2)
      // The stock crosses the shank the other way from the arms, which is what makes it an anchor from any side.
      part(hand, box(0.66, 0.075, 0.075), p.edge, 0, 0, 1.0)
      for (const s of SIDES) {
        part(hand, ico(0.065), p.edge, s * 0.34, 0, 1.0)
        part(hand, horn([[0, 0, 1.44], [0, s * 0.3, 1.4], [0, s * 0.52, 1.22], [0, s * 0.62, 0.92]], 0.085, 0.05, 5), p.trim)
        // Flukes: broad spades lying across the tips of the arms.
        part(hand, wedge([0.34, 0.07], [0.04, 0.04], 0.4).rotateX(-Math.PI / 2), p.edge, 0, s * 0.63, 0.88, [-s * 0.3, 0, 0])
        if (rank) part(hand, spike(0.08, 0.2 + rank * 0.05).rotateX(s * Math.PI / 2 - Math.PI / 2), p.edge, 0, s * 0.42, 1.42, [s * 0.7, 0, 0])
        if (rank) part(hand, box(0.13, 0.12, 0.12), p.glow, 0, s * 0.42, 1.27)
      }
      // Rope while it is common, chain once it is not.
      for (const z of [0.68, 0.77, 0.86]) part(hand, barrel(0.085, 0.085, 0.07, 7), rank ? p.edge : p.bone, 0, 0, z)
      if (rank > 1) part(hand, gem(0.12, 0.8, 0.8, 1.5), p.edge, 0, 0, 1.5)
    },
    polearm(hand, p, rank) {
      part(hand, shaft(-1.05, 1.1, 0.042), p.trim)
      part(hand, ring(0.08, 0.026, 10).rotateY(Math.PI / 2), p.edge, 0, 0, -1.14)
      for (const z of [0.8, 0.88, 0.96]) part(hand, barrel(0.07, 0.07, 0.05, 7), p.bone, 0, 0, z)
      // A trident with a lamp in its throat.
      part(hand, box(0.09, 0.66 + rank * 0.08, 0.09), p.edge, 0, 0, 1.12)
      part(hand, ico(0.1 + rank * 0.012), p.glow, 0, 0, 1.14)
      part(hand, plate([[1.15, -0.03], [1.55, -0.035], [1.52, -0.12], [1.9, 0], [1.52, 0.12], [1.55, 0.035], [1.15, 0.03]], 0.06), p.edge)
      for (const s of SIDES) {
        const y = s * (0.3 + rank * 0.04)
        part(hand, plate([[1.1, y - s * 0.035], [1.42, y - s * 0.035], [1.4, y - s * 0.12], [1.7, y], [1.1, y + s * 0.035]], 0.06), p.edge)
        if (rank) part(hand, horn([[0, y, 1.1], [0, y + s * 0.12, 1.02], [0, y + s * 0.14, 0.82]], 0.04, 0.012), p.edge)
        if (rank > 1) part(hand, box(0.075, 0.03, 0.3), p.glow, 0, y, 1.3)
      }
    },
  },

  gun: {
    sidearm(gun, p, rank) {
      // A flare pistol: short, fat and mostly mouth.
      part(gun, box(0.08, 0.2, 0.09), p.bone, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.11, 0.13, 0.2), p.trim, 0, 0.06, 0.04)
      part(gun, barrel(0.1, 0.08, 0.3, 8), p.trim, 0, 0.08, 0.26)
      part(gun, barrel(0.125 + rank * 0.045, 0.11, 0.1 + rank * 0.02, 8), p.edge, 0, 0.08, 0.43)
      part(gun, barrel(0.085 + rank * 0.035, 0.085 + rank * 0.035, 0.05, 8), p.glow, 0, 0.08, 0.48 + rank * 0.01)
      if (rank) part(gun, ico(0.095), p.glow, 0, 0.26, 0.12)
      if (rank > 1) part(gun, plate([[-0.1, 0.12], [-0.12, 0.3], [0.1, 0.24], [0.26, 0.15]], 0.05), p.edge)
    },
    rifle(gun, p, rank) {
      // A harpoon gun, always loaded.
      part(gun, plate([[-0.4, -0.12], [-0.4, 0.06], [-0.05, 0.08], [-0.05, -0.01]], 0.08), p.bone)
      part(gun, box(0.06, 0.18, 0.08), p.body, 0, -0.08, 0, [0.3, 0, 0])
      part(gun, barrel(0.06, 0.07, 0.72, 7), p.trim, 0, 0.05, 0.26)
      part(gun, drum(0.105, 0.105, 0.11, 8).rotateZ(Math.PI / 2), p.bone, 0, 0.05, 0.12)
      part(gun, box(0.14, 0.05, 0.16), p.glow, 0, 0.1, 0.12)
      for (const z of [0.3, 0.58]) part(gun, barrel(0.085, 0.085, 0.05, 8), p.edge, 0, 0.05, z)
      part(gun, shaft(0.6, 0.86, 0.026), p.edge, 0, 0.05, 0)
      part(gun, plate([[0.86, -0.02], [0.78 - rank * 0.04, -0.1 - rank * 0.05], [1.08 + rank * 0.03, 0.05], [0.78 - rank * 0.04, 0.2 + rank * 0.05], [0.86, 0.12]], 0.05), p.edge)
      if (rank) for (const s of SIDES) part(gun, plate([[0.72, 0.03], [0.5, 0.26 + rank * 0.03], [0.62, 0.28 + rank * 0.03], [0.88, 0.03]], 0.05).rotateZ(s * 1.2), p.edge, 0, 0.05, 0)
      if (rank) part(gun, ico(0.1 + rank * 0.01), p.glow, 0, 0.24, 0.2)
    },
    launcher(gun, p, rank) {
      // A deck cannon with a window in its side, to see whether anything in there is still moving.
      part(gun, box(0.07, 0.18, 0.09), p.bone, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, ico(0.2, 1, 1, 1.15), p.trim, 0, 0.05, -0.18)
      part(gun, barrel(0.17, 0.19, 0.72, 8), p.trim, 0, 0.05, 0.2)
      for (const z of [-0.02, 0.44]) part(gun, barrel(0.21, 0.21, 0.06, 8), p.edge, 0, 0.05, z)
      part(gun, barrel(0.25 + rank * 0.05, 0.18, 0.2, 8), p.edge, 0, 0.05, 0.66)
      part(gun, barrel(0.18 + rank * 0.05, 0.18 + rank * 0.05, 0.05, 8), p.glow, 0, 0.05, 0.76)
      for (const s of SIDES) port(gun, p.edge, p.glow, 0.09, s * 0.17, 0.07, 0.2, Math.PI / 2)
      if (rank) part(gun, drum(0.07, 0.09, 0.14, 7), p.edge, 0, 0.28, -0.14)
      if (rank) part(gun, ico(0.11), p.glow, 0, 0.32, 0.22)
      if (rank > 1) for (const s of SIDES) part(gun, horn([[s * 0.16, 0.12, 0.62], [s * 0.36, 0.26, 0.56], [s * 0.4, 0.34, 0.8]], 0.05, 0.014), p.edge)
    },
  },
}
