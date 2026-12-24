import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, gem, LIMBS, plate, ring, shaft, SHIN, SIDES, spike, THIGH, UPPER, wedge } from './kit'

/** A cathedral warden: tall and narrow, all spires, with a halo and cold light in the windows. */
export const reliquary: GearSet = {
  name: 'Reliquary',
  colors: { body: '#141724', trim: '#3c425a', edge: '#949cb8', cloth: '#174a57', bone: '#a9b1c8', glow: '#19cdfa' },

  helm({ head }, p) {
    part(head, drum(0.1, 0.155, 0.34, 6), p.trim, 0, 0.03, 0)
    part(head, spike(0.11, 0.46, 6), p.edge, 0, 0.42, -0.01)
    part(head, wedge([0.05, 0.05], [0.03, 0.03], 0.3), p.edge, 0, 0.02, 0.15)
    for (const s of SIDES) {
      part(head, box(0.05, 0.2, 0.05), p.glow, s * 0.058, -0.01, 0.135)
      part(head, wedge([0.03, 0.18], [0.02, 0.05], 0.36), p.edge, s * 0.15, -0.02, -0.01, [0, 0, s * 0.12])
    }
    // The halo stands behind the head, tipped back so the high camera sees it as a ring.
    const tip = -0.5
    part(head, ring(0.33, 0.026, 18), p.glow, 0, 0.16, -0.2, [tip, 0, 0])
    for (const a of [0, 1, 2, 3, 4]) {
      const t = (a - 2) * 0.72
      const g = gem(0.05, 0.6, 2, 0.6).translate(0, 0.38, 0).rotateZ(t).rotateX(tip)
      part(head, g, a === 2 ? p.edge : p.glow, 0, 0.16, -0.2)
    }
  },

  chest(j, p) {
    part(j.hips, drum(0.17, 0.21, 0.2, 6), p.body, 0, 0.02, 0)
    part(j.hips, wedge([0.3, 0.26], [0.34, 0.28], 0.07), p.edge, 0, 0.11, 0)
    part(j.hips, gem(0.09, 1, 1.7, 0.6), p.edge, 0, 0.06, 0.16)
    const [front, left, right, back] = j.skirt
    // A long panel front and back with a line of light down it, and leaves of plate at the sides.
    for (const f of [front, back]) {
      part(f, box(0.2, 0.72, 0.03), p.cloth, 0, -0.36, 0)
      part(f, box(0.045, 0.74, 0.05), p.glow, 0, -0.37, 0)
      part(f, gem(0.07, 0.9, 1.4, 0.5), p.glow, 0, -0.4, 0)
    }
    for (const f of [left, right]) {
      part(f, wedge([0.05, 0.03], [0.27, 0.06], 0.5), p.trim, 0, -0.24, 0.01)
      part(f, wedge([0.04, 0.03], [0.2, 0.05], 0.3), p.edge, 0, -0.13, 0.04)
    }
    part(j.chest, wedge([0.26, 0.2], [0.46, 0.3], 0.48), p.trim, 0, 0.27, 0)
    part(j.chest, wedge([0.06, 0.1], [0.36, 0.2], 0.3), p.edge, 0, 0.36, 0.08)
    part(j.chest, gem(0.085, 1, 2.1, 0.7), p.glow, 0, 0.34, 0.185)
    part(j.chest, drum(0.1, 0.16, 0.16, 6), p.edge, 0, 0.56, 0)
    part(j.chest, drum(0.06, 0.06, 0.26, 6), p.glow, 0, 0.34, -0.17)
    for (const y of [0.2, 0.48]) part(j.chest, drum(0.08, 0.08, 0.05, 6), p.edge, 0, y, -0.17)
    // A shrine on the left shoulder, a stack of blades on the right.
    part(j.chest, wedge([0.3, 0.3], [0.24, 0.24], 0.3), p.trim, 0.42, 0.56, 0)
    part(j.chest, box(0.34, 0.05, 0.34), p.edge, 0.42, 0.42, 0)
    for (const x of SIDES) part(j.chest, box(0.06, 0.18, 0.27), p.glow, 0.42 + x * 0.06, 0.56, 0)
    part(j.chest, box(0.29, 0.18, 0.06), p.glow, 0.42, 0.56, 0)
    part(j.chest, spike(0.16, 0.42), p.edge, 0.42, 0.9, 0, [0, Math.PI / 4, 0])
    for (const x of SIDES) for (const z of SIDES) part(j.chest, spike(0.05, 0.26), p.edge, 0.42 + x * 0.14, 0.8, z * 0.14)
    for (const [i, r] of [0.3, 0.24, 0.18].entries()) part(j.chest, spike(0.13 - i * 0.02, r * 1.5, 4).scale(1, 1, 1.5), i % 2 ? p.edge : p.trim, -0.38 - i * 0.05, 0.42 + i * 0.09, 0, [0, 0, 1.25 - i * 0.25])

    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.07, 0.095, THIGH), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.05, 0.075, SHIN), p.trim, 0, 0, SHIN / 2)
      part(shin, gem(0.09, 0.7, 0.7, 2.1), p.edge, 0, 0.065, 0.02)
      part(foot, wedge([0.11, 0.4], [0.09, 0.2], 0.12, [0, -0.08]), p.edge, 0, 0.06, 0.08)
      part(upper, barrel(0.055, 0.065, UPPER), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.055, 0.075, FORE), p.trim, 0, 0, FORE / 2)
      part(fore, spike(0.06, 0.3).rotateX(-Math.PI / 2 + 0.35), p.edge, 0, 0.08, 0.0)
      part(fore, box(0.085, 0.085, 0.1), p.body, 0, 0, FORE)
    }
  },

  /** A stole to the floor, bearing a sign in light, between two dark tails. */
  cloak: {
    width: 0.25, flare: 0.2, length: 1.42, stiff: 0, lean: 0,
    weave(u, v) {
      const x = Math.abs(u)
      if (x > 0.52) return v > 0.7 + (1 - x) * 0.25 ? null : 'body'
      if (x > 0.42) return v > 0.8 ? null : 'edge'
      if (v > 0.99 - x * 0.35) return null
      const fork = v > 0.42 && v < 0.6 && Math.abs(x - 0.27) < 0.06
      const arch = Math.abs(v - (0.36 + x * x * 1.1)) < 0.026 && x < 0.33
      return x < 0.07 || fork || arch ? 'glow' : 'cloth'
    },
  },

  weapon: {
    blade(hand, p, rank) {
      part(hand, shaft(-0.32, 0.18, 0.04), p.cloth)
      part(hand, gem(0.07, 0.8, 0.8, 1.6), p.edge, 0, 0, -0.38)
      const span = 0.27 + rank * 0.09
      part(hand, plate([[0.16, -span], [0.3, -span * 0.4], [0.32, 0], [0.3, span * 0.4], [0.16, span], [0.2, 0]], 0.09), p.edge)
      part(hand, plate([[0.28, -0.085], [1.45, -0.06], [1.9, 0], [1.45, 0.06], [0.28, 0.085]], 0.06), rank > 1 ? p.glow : p.edge)
      part(hand, plate([[0.3, -0.11], [0.75, -0.09], [0.9, 0], [0.75, 0.09], [0.3, 0.11]], 0.09), p.trim)
      part(hand, box(0.1, 0.04 + rank * 0.03, 0.72 + rank * 0.34), p.glow, 0, 0, 0.68 + rank * 0.17)
      if (rank) part(hand, ring(0.25, 0.032, 14).rotateY(Math.PI / 2), p.glow, 0, 0, 0.34)
      if (rank > 1) for (const s of SIDES) part(hand, plate([[0.42, s * 0.12], [0.5, s * 0.3], [0.95, s * 0.14], [0.6, s * 0.1]], 0.05), p.edge)
    },
    hammer(hand, p, rank) {
      part(hand, shaft(-0.45, 0.98, 0.042), p.trim)
      part(hand, gem(0.08, 0.8, 0.8, 1.6), p.edge, 0, 0, -0.5)
      for (const z of [-0.15, 0.4]) part(hand, shaft(z, z + 0.05, 0.065), p.edge)
      // A bell tower on its side: a lit nave with a spire on each striking face.
      part(hand, box(0.24, 0.42, 0.3), p.glow, 0, 0, 1.25)
      for (const z of [1.07, 1.43]) part(hand, box(0.32, 0.5, 0.08), p.trim, 0, 0, z)
      for (const x of SIDES) part(hand, box(0.06, 0.46, 0.06), p.trim, x * 0.13, 0, 1.25)
      for (const s of SIDES) {
        part(hand, box(0.38, 0.1, 0.5), p.edge, 0, s * 0.26, 1.25)
        part(hand, wedge([0.32, 0.42], [0.16, 0.2], 0.16), p.trim, 0, s * 0.38, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
        if (rank) part(hand, spike(0.1, 0.24 + rank * 0.05), p.edge, 0, s * 0.54, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
        if (rank > 1) for (const z of [1.06, 1.44]) part(hand, spike(0.06, 0.3), p.edge, 0, s * 0.44, z, [s > 0 ? 0 : Math.PI, 0, 0])
      }
      if (rank) part(hand, ring(0.34 + rank * 0.03, 0.024, 16).rotateY(Math.PI / 2), p.glow, 0, 0, 1.25)
    },
    polearm(hand, p, rank) {
      part(hand, shaft(-1.08, 1.05, 0.036), p.trim)
      part(hand, gem(0.07, 0.8, 0.8, 1.8), p.edge, 0, 0, -1.13)
      for (const z of [-0.6, 0.3]) part(hand, shaft(z, z + 0.05, 0.058), p.edge)
      part(hand, plate([[1.1, -0.06], [1.35, -0.12], [1.9, 0], [1.35, 0.12], [1.1, 0.06]], 0.06), rank > 1 ? p.glow : p.edge)
      part(hand, box(0.09, 0.04, 0.5), p.glow, 0, 0, 1.4)
      // The blade rises out of a halo.
      part(hand, ring(0.24 + rank * 0.03, 0.028, 16).rotateY(Math.PI / 2), p.glow, 0, 0, 1.12)
      for (const s of SIDES) {
        part(hand, plate([[1.0, s * 0.04], [1.1, s * (0.34 + rank * 0.05)], [1.42, s * (0.42 + rank * 0.05)], [1.18, s * 0.24], [1.12, s * 0.04]], 0.06), p.edge)
      }
    },
  },

  gun: {
    sidearm(gun, p, rank) {
      part(gun, box(0.07, 0.2, 0.09), p.cloth, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.1, 0.13, 0.42), p.trim, 0, 0.06, 0.16)
      part(gun, shaft(0.1, 0.52, 0.035), p.glow, 0, 0.12, 0)
      part(gun, box(0.12, 0.15, 0.05), p.edge, 0, 0.07, 0.4)
      for (const z of [0.0, 0.12, 0.24].slice(0, 1 + rank)) part(gun, spike(0.045, 0.16 + rank * 0.07), p.edge, 0, 0.22 + rank * 0.03, z, [-0.5, 0, 0])
      if (rank) part(gun, ring(0.19 + rank * 0.03, 0.03, 12), p.glow, 0, 0.08, 0.34)
    },
    rifle(gun, p, rank) {
      part(gun, plate([[-0.4, -0.12], [-0.4, 0.06], [-0.05, 0.08], [-0.05, 0]], 0.07), p.trim)
      part(gun, box(0.06, 0.18, 0.07), p.cloth, 0, -0.08, 0, [0.3, 0, 0])
      part(gun, box(0.1, 0.13, 0.42), p.trim, 0, 0.05, 0.14)
      part(gun, box(0.07, 0.07, 0.3), p.body, 0, 0, 0.45)
      // Organ pipes for a barrel.
      part(gun, shaft(0.3, 1.05, 0.032), p.edge, 0, 0.03, 0)
      part(gun, shaft(0.3, 0.92, 0.03), p.glow, 0, 0.1, 0)
      part(gun, shaft(0.3, 0.78, 0.026), p.edge, 0, 0.16, 0)
      part(gun, box(0.1, 0.18, 0.04), p.edge, 0, 0.09, 0.72)
      if (rank) for (const z of [0.1, 0.34]) part(gun, spike(0.055, 0.36), p.edge, 0, 0.3, z, [-0.5, 0, 0])
      if (rank) part(gun, ring(0.19, 0.03, 12), p.glow, 0, 0.08, 0.88)
      if (rank > 1) part(gun, ring(0.25, 0.03, 14), p.glow, 0, 0.08, 0.62)
    },
    launcher(gun, p, rank) {
      part(gun, box(0.07, 0.18, 0.08), p.cloth, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, barrel(0.13, 0.13, 1.1, 6), p.trim, 0, 0.05, 0.13)
      part(gun, barrel(0.16, 0.16, 0.3, 6), p.glow, 0, 0.05, 0.12)
      for (const z of [-0.06, 0.12, 0.3]) part(gun, barrel(0.185, 0.185, 0.05, 6), p.edge, 0, 0.05, z)
      part(gun, barrel(0.24, 0.13, 0.22, 6), p.edge, 0, 0.05, 0.69)
      part(gun, barrel(0.18, 0.18, 0.04, 6), p.glow, 0, 0.05, 0.79)
      for (const a of rank ? [-1, 0, 1] : [0]) part(gun, spike(0.05 + rank * 0.01, 0.34 + rank * 0.06).translate(0, 0.3, 0).rotateZ(a * 0.8), p.edge, 0, 0.05, -0.2, [-0.5, 0, 0])
      if (rank) part(gun, ring(0.32 + rank * 0.03, 0.032, 14), p.glow, 0, 0.05, 0.5)
    },
  },
}
