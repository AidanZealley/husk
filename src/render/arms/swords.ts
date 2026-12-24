import { gem, plate, shaft, SIDES } from '../gear/kit'
import { part } from '../parts'
import type { Model } from './index'
import { blade, slab } from './shapes'

/** Oversized, flat and told apart by outline. Each has one thing on it that glows, except the first. */
export const swords = {
  /** Straight and wide, with the point snapped off. */
  worn: {
    colors: { body: '#15120d', trim: '#7c7b74', edge: '#b4b2a6', alloy: '#8d7a50', cloth: '#2b2015', bone: '#060505', glow: '#ffd79a' },
    build(at, p) {
      part(at, shaft(-0.27, 0.12, 0.034), p.cloth)
      part(at, slab([[-0.36, 0.035, -0.035, 0.03], [-0.32, 0.06, -0.06, 0.045], [-0.26, 0.035, -0.035, 0.03]], 0.6), p.alloy)
      part(at, slab([[0.1, 0.16, -0.16, 0.03], [0.14, 0.22, -0.22, 0.045], [0.2, 0.2, -0.2, 0.03]], 0.6, 0.8), p.alloy)
      blade(at, p.trim, p.edge, [[0.18, 0.072, -0.072, 0.03], [1.2, 0.068, -0.068, 0.026], [1.66, 0.062, -0.062, 0.022], [1.888, 0.056, 0.036, 0.014]], [0.014, 0.014])
    },
  },
  /** A slab with a slanted end, and a row of fangs down its back. The slot along it burns. */
  houndstooth: {
    colors: { body: '#15120d', trim: '#3a4247', edge: '#b9bdb4', alloy: '#1c2124', cloth: '#231d15', bone: '#d8cfb6', glow: '#ffb45a' },
    build(at, p) {
      part(at, shaft(-0.42, 0.14, 0.038), p.cloth)
      part(at, slab([[-0.54, 0.02, -0.02, 0.02], [-0.48, 0.07, -0.07, 0.05], [-0.4, 0.045, -0.045, 0.035]], 0.6), p.trim)
      // The guard is a pair of ears laid back over the hands.
      for (const s of SIDES) part(at, plate([[0.3, s * 0.05], [0.26, s * 0.2], [0.02, s * 0.33], [0.1, s * 0.16], [0.1, s * 0.05]], 0.1), p.alloy)
      part(at, slab([[0.18, 0.1, -0.1, 0.05], [0.36, 0.15, -0.15, 0.06], [1.72, 0.15, -0.15, 0.048], [2.13, -0.1, -0.14, 0.02]], 0.25, 0.6), p.trim)
      part(at, slab([[0.4, -0.12, -0.185, 0.022], [1.72, -0.12, -0.19, 0.02], [2.15, -0.12, -0.17, 0.012]]), p.edge)
      for (const [z, h] of [[0.5, 0.13], [0.8, 0.16], [1.1, 0.16], [1.4, 0.13]]) part(at, plate([[z, 0.12], [z + 0.24, 0.12], [z + 0.25, 0.15 + h]], 0.055), p.bone)
      part(at, slab([[0.46, 0.028, -0.028, 0.066], [1.4, 0.022, -0.022, 0.062]], 0.8, 0.8), p.glow)
    },
  },
  /** A single curved tooth in a crimson gum, with a barb behind. The eye in the guard is awake. */
  hookfang: {
    colors: { body: '#140a0c', trim: '#7c1420', edge: '#f0e0b8', alloy: '#2c080d', cloth: '#2e0a12', bone: '#cdb78f', glow: '#ffd48a' },
    build(at, p) {
      part(at, shaft(-0.27, 0.14, 0.034), p.cloth)
      part(at, plate([[-0.24, 0.04], [-0.24, -0.04], [-0.36, -0.04], [-0.46, 0.07]], 0.07), p.trim)
      blade(at, p.bone, p.edge, [[0.3, 0.06, -0.075, 0.034], [0.7, 0.05, -0.14, 0.034], [1.1, 0.045, -0.155, 0.03], [1.45, 0.1, -0.1, 0.026], [1.7, 0.2, 0.04, 0.02], [1.888, 0.35, 0.33, 0.008]], [0, 0.022])
      part(at, plate([[0.1, -0.05], [0.34, -0.12], [0.78, -0.12], [0.56, -0.02], [0.84, 0.07], [0.3, 0.1], [0.1, 0.06]], 0.095), p.trim)
      part(at, plate([[0.42, 0.06], [0.74, 0.05], [0.44, 0.24]], 0.06), p.trim)
      for (const s of SIDES) part(at, plate([[0.1, 0], [0.24, s * 0.08], [0.32, s * 0.24], [0.16, s * 0.2], [0.08, s * 0.09]], 0.075), p.bone)
      part(at, gem(0.07, 1, 0.8, 1), p.glow, 0, 0, 0.24)
    },
  },
  /** Two wings folded forward round a leaf of steel, with a vein of light. */
  oathbreaker: {
    colors: { body: '#10131c', trim: '#203e52', edge: '#ffdb82', alloy: '#b6853e', cloth: '#102330', bone: '#070b11', glass: '#4a7690', glow: '#ffc75e' },
    finish: { glass: 'metal' },
    build(at, p) {
      part(at, shaft(-0.28, 0.12, 0.034), p.cloth)
      part(at, slab([[-0.44, 0, 0, 0], [-0.34, 0.075, -0.075, 0.05], [-0.26, 0.03, -0.03, 0.03]], 0.4), p.alloy)
      blade(at, p.glass, p.edge, [[0.2, 0.07, -0.07, 0.04], [0.5, 0.125, -0.125, 0.042], [0.78, 0.085, -0.085, 0.034], [1.4, 0.075, -0.075, 0.028], [1.88, 0, 0, 0]], [0.024, 0.024])
      for (const s of SIDES) {
        part(at, plate([[0.06, 0], [0.08, s * 0.16], [0.24, s * 0.3], [0.66, s * 0.4], [0.46, s * 0.27], [0.5, s * 0.17], [0.32, s * 0.14], [0.26, 0]], 0.085), p.trim)
        part(at, plate([[0.05, s * 0.05], [0.06, s * 0.19], [0.22, s * 0.34], [0.72, s * 0.44], [0.26, s * 0.29], [0.1, s * 0.15]], 0.06), p.alloy)
      }
      part(at, slab([[0.12, 0, 0, 0.05], [0.42, 0.045, -0.045, 0.062], [1.25, 0, 0, 0.036]]), p.glow)
    },
  },
  /** Only for filming the staff's moves until there are spells. */
  rod: {
    colors: { body: '#2a2320', trim: '#5d6470', edge: '#c9ccd2', alloy: '#8d7a50', cloth: '#2b2015', bone: '#060505', glow: '#8fd8ff' },
    build(at, p) {
      part(at, shaft(-1.05, 1.3, 0.036), p.body)
      part(at, shaft(-0.2, 0.25, 0.044), p.cloth)
      part(at, slab([[-1.14, 0, 0, 0], [-1.06, 0.06, -0.06, 0.05], [-0.98, 0.04, -0.04, 0.04]], 0.5), p.trim)
      for (const s of SIDES) part(at, plate([[1.2, 0], [1.34, s * 0.17], [1.62, s * 0.2], [1.9, s * 0.03], [1.64, s * 0.1], [1.42, s * 0.08]], 0.07), p.trim)
      part(at, gem(0.075, 1, 1, 1.7), p.glow, 0, 0, 1.56)
    },
  },
} satisfies Record<string, Model>
