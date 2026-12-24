import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, gem, horn, ico, LIMBS, plate, ring, shaft, SHIN, SIDES, spike, THIGH, UPPER, wedge } from './kit'

/** A flat shape facing forward, drawn as [out, up] points on the hero's left and mirrored to the right. */
const leaf = (side: number, outline: [number, number][], thick = 0.04) => plate(outline, thick).rotateY((side * Math.PI) / 2)

/** A moth knight: feathered antennae, a ruff of pale fur, and patterned wings for a cloak. */
export const vesper: GearSet = {
  name: 'Vesper',
  colors: { body: '#2a2028', trim: '#5f473c', edge: '#c2a684', cloth: '#dcc6a4', bone: '#f1e6cf', glow: '#ff6fa3' },

  helm({ head }, p) {
    part(head, ico(0.18, 0.95, 1.08, 1), p.trim, 0, 0.03, -0.01)
    part(head, wedge([0.05, 0.3], [0.03, 0.12], 0.12), p.edge, 0, 0.2, -0.02)
    part(head, wedge([0.05, 0.05], [0.13, 0.08], 0.16), p.edge, 0, -0.1, 0.13)
    for (const s of SIDES) {
      part(head, ico(0.088, 0.85, 1.15, 0.7), p.glow, s * 0.095, 0.03, 0.125)
      // Combs that arch out and droop at the tips, toothed along the underside. Upright ones look like a rabbit.
      const comb: [number, number][] = [[0.05, 0.14], [0.18, 0.4], [0.36, 0.52], [0.56, 0.5], [0.72, 0.36], [0.8, 0.14],
        [0.7, 0.28], [0.64, 0.14], [0.6, 0.38], [0.5, 0.2], [0.47, 0.43], [0.36, 0.24], [0.33, 0.42], [0.22, 0.22], [0.2, 0.32], [0.1, 0.13]]
      part(head, leaf(s, comb), p.bone, 0, 0.04, 0.06, [-0.5, s * 0.55, 0])
    }
  },

  chest(j, p) {
    part(j.hips, drum(0.17, 0.2, 0.2, 7), p.body, 0, 0.02, 0)
    part(j.hips, drum(0.2, 0.19, 0.06, 7), p.edge, 0, 0.11, 0)
    const [front, left, right, back] = j.skirt
    // Petals, and behind them the banded tail of the moth.
    part(front, wedge([0.05, 0.03], [0.2, 0.05], 0.5), p.cloth, 0, -0.24, 0)
    part(front, gem(0.06, 0.8, 1.6, 0.6), p.glow, 0, -0.18, 0.02)
    for (const f of [left, right]) {
      part(f, wedge([0.05, 0.03], [0.26, 0.05], 0.44), p.trim, 0, -0.2, 0)
      part(f, wedge([0.05, 0.03], [0.2, 0.05], 0.28), p.cloth, 0, -0.12, 0.03)
    }
    for (const [i, r] of [0.17, 0.15, 0.12, 0.08].entries()) part(back, drum(r, r * 0.86, 0.13, 7), i % 2 ? p.bone : p.trim, 0, -0.06 - i * 0.12, -0.02 - i * 0.03, [0.2, 0, 0])

    part(j.chest, wedge([0.24, 0.19], [0.42, 0.28], 0.46), p.trim, 0, 0.27, 0)
    part(j.chest, wedge([0.05, 0.1], [0.3, 0.18], 0.3), p.edge, 0, 0.32, 0.08)
    part(j.chest, gem(0.075, 1, 1.5, 0.7), p.glow, 0, 0.32, 0.18)
    // The ruff: two rings of tufts, the upper one shorter.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      part(j.chest, spike(0.1, 0.34, 5).translate(0, 0.17, 0).rotateX(1.75).rotateY(a), p.bone, Math.sin(a) * 0.08, 0.53, Math.cos(a) * 0.05)
      part(j.chest, spike(0.08, 0.24, 5).translate(0, 0.12, 0).rotateX(1.2).rotateY(a + 0.35), p.bone, Math.sin(a) * 0.07, 0.6, Math.cos(a) * 0.05)
    }
    for (const s of SIDES) {
      part(j.chest, ico(0.14, 1.1, 0.9, 1.05), p.trim, s * 0.35, 0.46, 0)
      part(j.chest, wedge([0.16, 0.2], [0.05, 0.08], 0.2), p.edge, s * 0.43, 0.48, 0, [0, 0, -s * 1.1])
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.065, 0.095, THIGH), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.05, 0.065, SHIN), p.trim, 0, 0, SHIN / 2)
      part(shin, plate([[-0.1, 0.1], [0.02, 0.13], [0.36, 0.07], [0.02, 0.03]], 0.09), p.edge)
      part(foot, wedge([0.11, 0.34], [0.09, 0.18], 0.12, [0, -0.06]), p.trim, 0, 0.06, 0.06)
      // Fur at the ankles and wrists, so the thin limbs end in something bright.
      part(foot, drum(0.12, 0.08, 0.1, 7), p.bone, 0, 0.15, 0)
      part(upper, barrel(0.05, 0.065, UPPER), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.06, 0.055, 0.28), p.trim, 0, 0, 0.14)
      part(fore, barrel(0.08, 0.11, 0.1, 7), p.bone, 0, 0, 0.24)
      part(fore, box(0.085, 0.085, 0.1), p.body, 0, 0, FORE)
    }
  },

  /** Two pairs of wings, half open: a broad pair above, a rounder one below, and an eye on each. */
  cloak: {
    width: 0.32, flare: 0.8, length: 1.2, stiff: 0.9, lean: 0.34, sweep: 0.5,
    weave(u, v) {
      const x = Math.abs(u)
      // The upper wing runs out to a point at the side, and the lower one hangs round beneath it.
      const upper = Math.min(0.62 - (1 - x) * 0.1 - v, v - x * 0.2)
      const lower = 0.27 - Math.hypot((x - 0.38) * 0.72, v - 0.71)
      const inside = Math.max(upper, lower)
      if (inside < 0 || (x < 0.08 && v > 0.4)) return null
      const eye = (cx: number, cy: number) => Math.hypot((x - cx) * 0.8, v - cy)
      const near = Math.min(eye(0.64, 0.4) / 0.15, eye(0.42, 0.78) / 0.12)
      if (near < 0.42) return 'body'
      if (near < 1) return 'glow'
      return inside < 0.06 ? 'trim' : 'bone'
    },
  },

  weapon: {
    blade(hand, p, rank) {
      part(hand, shaft(-0.3, 0.2, 0.038), p.body)
      part(hand, ico(0.075), p.bone, 0, 0, -0.34)
      part(hand, drum(0.11, 0.07, 0.1, 7).rotateX(Math.PI / 2), p.bone, 0, 0, 0.18)
      for (const s of SIDES) part(hand, horn([[0, s * 0.04, 0.2], [0, s * 0.24, 0.24], [0, s * (0.32 + rank * 0.05), 0.42 + rank * 0.04]], 0.035, 0.012), p.edge)
      // A single wing, held by its root. The eye sits where it is widest.
      part(hand, plate([[0.24, -0.05], [0.8, -0.13], [1.3, -0.17], [1.9, 0.12], [1.5, 0.2], [0.9, 0.15], [0.24, 0.06]], 0.05), rank > 1 ? p.edge : p.bone)
      part(hand, plate([[0.3, -0.08], [0.8, -0.17], [1.32, -0.23], [1.93, 0.12], [1.3, -0.09], [0.8, -0.06]], 0.055 + rank * 0.012), p.glow)
      part(hand, plate([[0.26, -0.02], [0.8, -0.02], [1.6, 0.1], [0.8, 0.03], [0.26, 0.02]], 0.075), p.trim)
      part(hand, barrel(0.075 + rank * 0.015, 0.075 + rank * 0.015, 0.08, 8).rotateY(Math.PI / 2), p.glow, 0, 0.02, 1.2)
      if (rank) part(hand, plate([[0.34, 0.08], [0.6, 0.3], [0.98, 0.36 + rank * 0.03], [0.8, 0.14]], 0.045), p.edge)
      if (rank > 1) part(hand, plate([[0.34, -0.1], [0.5, -0.34], [0.86, -0.42], [0.76, -0.18]], 0.045), p.edge)
    },
    hammer(hand, p, rank) {
      part(hand, shaft(-0.45, 1.0, 0.042), p.trim)
      part(hand, ico(0.08), p.bone, 0, 0, -0.48)
      // A cocoon bound in silk, lit from inside.
      part(hand, ico(0.27, 0.95, 1.72, 0.95), p.bone, 0, 0, 1.25)
      for (const s of SIDES) {
        part(hand, drum(0.268, 0.268, 0.055, 8), p.glow, 0, s * 0.12, 1.25)
        part(hand, drum(0.15, 0.2, 0.1, 7), p.trim, 0, s * 0.4, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
        if (rank) part(hand, plate([[1.18, s * 0.12], [0.94, s * 0.34], [0.7, s * (0.42 + rank * 0.08)], [0.8, s * 0.16], [1.0, s * 0.05]], 0.05), p.edge)
        if (rank > 1) part(hand, spike(0.11, 0.24, 5), p.edge, 0, s * 0.54, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
      }
      part(hand, drum(0.275, 0.275, 0.07, 8), p.edge, 0, 0, 1.25)
    },
    polearm(hand, p, rank) {
      part(hand, shaft(-1.08, 1.1, 0.036), p.trim)
      part(hand, ico(0.075, 0.9, 0.9, 1.3), p.bone, 0, 0, -1.1)
      part(hand, drum(0.12, 0.07, 0.12, 7).rotateX(Math.PI / 2), p.bone, 0, 0, 1.0)
      // A moth at rest on the shaft: the needle is its body and the edges are its wings.
      part(hand, plate([[1.05, -0.05], [1.4, -0.07], [1.9, 0], [1.4, 0.07], [1.05, 0.05]], 0.08), p.glow)
      for (const s of SIDES) {
        part(hand, plate([[1.1, s * 0.04], [1.32, s * (0.36 + rank * 0.04)], [1.14, s * (0.5 + rank * 0.05)], [0.94, s * 0.4], [1.0, s * 0.06]], 0.05), rank > 1 ? p.edge : p.bone)
        part(hand, barrel(0.06, 0.06, 0.07, 7).rotateY(Math.PI / 2), p.glow, 0, s * 0.31, 1.14)
        if (rank) part(hand, plate([[0.94, s * 0.06], [0.9, s * 0.32], [0.7, s * 0.36], [0.72, s * 0.14]], 0.045), p.edge)
        if (rank > 1) part(hand, horn([[0, s * 0.05, 1.4], [0, s * 0.2, 1.52], [0, s * 0.26, 1.74]], 0.03, 0.01), p.edge)
      }
    },
  },

  gun: {
    sidearm(gun, p, rank) {
      part(gun, box(0.07, 0.2, 0.09), p.trim, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, ico(0.11, 0.7, 0.8, 1.5), p.bone, 0, 0.06, 0.06)
      part(gun, barrel(0.03, 0.055, 0.36), p.edge, 0, 0.06, 0.34)
      part(gun, gem(0.05, 0.8, 0.8, 1.4), p.glow, 0, 0.06, 0.52)
      for (const s of SIDES) part(gun, plate([[0.16, 0.06], [0.0, 0.24 + rank * 0.12], [-0.18 - rank * 0.1, 0.2 + rank * 0.1], [-0.04, 0.06]], 0.035), rank ? p.glow : p.edge, s * 0.05, 0.02, 0, [0, 0, -s * 0.5])
    },
    rifle(gun, p, rank) {
      part(gun, plate([[-0.4, -0.1], [-0.4, 0.06], [-0.05, 0.08], [-0.05, 0]], 0.07), p.trim)
      part(gun, box(0.06, 0.18, 0.07), p.body, 0, -0.08, 0, [0.3, 0, 0])
      part(gun, ico(0.12, 0.65, 0.75, 2), p.bone, 0, 0.06, 0.12)
      // The tongue of a moth: a long needle that leaves the body in a coil.
      part(gun, barrel(0.02, 0.045, 0.8), p.edge, 0, 0.05, 0.65)
      part(gun, ring(0.1 + rank * 0.015, 0.026, 12).rotateY(Math.PI / 2), p.glow, 0, 0.15, 0.4)
      part(gun, gem(0.045, 0.8, 0.8, 1.8), p.glow, 0, 0.05, 1.02)
      if (rank) for (const s of SIDES) part(gun, plate([[0.34, 0.06], [0.16, 0.44 + rank * 0.05], [-0.16 - rank * 0.05, 0.38 + rank * 0.05], [0.04, 0.06]], 0.035), rank > 1 ? p.edge : p.glow, s * 0.04, 0.02, 0, [0, 0, -s * 0.6])
      if (rank > 1) part(gun, ring(0.07, 0.022, 10).rotateY(Math.PI / 2), p.glow, 0, 0.12, 0.66)
    },
    launcher(gun, p, rank) {
      part(gun, box(0.07, 0.18, 0.08), p.body, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, ico(0.21, 0.85, 0.85, 1.55), p.bone, 0, 0.05, -0.08)
      part(gun, barrel(0.17, 0.17, 0.05, 8), p.glow, 0, 0.05, 0.1)
      part(gun, barrel(0.13, 0.15, 0.4, 8), p.trim, 0, 0.05, 0.34)
      part(gun, barrel(0.13, 0.13, 0.04, 8), p.glow, 0, 0.05, 0.62)
      // A flower opens at the mouth, wider when rarer.
      const petals = 5 + rank
      for (let i = 0; i < petals; i++) part(gun, wedge([0.16, 0.035], [0.06, 0.02], 0.36).translate(0, 0.12, 0).rotateX(0.95 - rank * 0.12).translate(0, 0.12, 0).rotateZ((i / petals) * Math.PI * 2), p.edge, 0, 0.05, 0.55)
      if (rank) for (const s of SIDES) part(gun, plate([[0.14, 0.16], [-0.04, 0.5 + rank * 0.03], [-0.42, 0.46 + rank * 0.03], [-0.2, 0.14]], 0.04), rank > 1 ? p.edge : p.glow, s * 0.04, 0.02, 0, [0, 0, -s * 0.6])
    },
  },
}
