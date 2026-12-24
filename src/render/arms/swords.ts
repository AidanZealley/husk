import { gem, shaft, SIDES } from '../gear/kit'
import { part } from '../parts'
import type { Model } from './index'
import { drawn, edged, grip, turned } from './shapes'

/** Long, tapered and told apart by outline. Steel has a ridge, guards are drawn out to a point, and one thing on each glows, except the first. */
export const swords = {
  /** A soldier's sword: a straight blade with a groove down it, a drooping cross and a plain wheel for a pommel. */
  worn: {
    colors: { body: '#17120d', trim: '#7f8083', edge: '#c3c3bd', alloy: '#6f6148', cloth: '#33251a', bone: '#3d3f42', glow: '#ffd79a' },
    build(at, p) {
      grip(at, p, -0.27, 0.12)
      part(at, turned([[-0.36, 0.024], [-0.345, 0.048], [-0.295, 0.05], [-0.265, 0.03]]), p.alloy)
      for (const s of SIDES) part(at, drawn([[0.125, 0, 0.03, 0.036], [0.135, s * 0.1, 0.021, 0.026], [0.175, s * 0.205, 0.023, 0.022], [0.19, s * 0.225, 0.008, 0.01]], { flat: 0.5 }), p.alloy)
      edged(at, p.trim, p.edge, [[0.13, 0, 0.056, 0.022], [0.9, 0, 0.049, 0.019], [1.55, 0, 0.038, 0.014], [1.76, 0, 0.026, 0.01], [1.88, 0, 0, 0]], { flat: 0.18 })
      part(at, drawn([[0.16, 0, 0.012, 0.0235], [1.05, 0, 0.007, 0.0195]], { flat: 0.6 }), p.bone)
    },
  },
  /** A great cleaving sword of dark iron. The back is notched into barbs near the guard, and embers show in a slit along it. */
  houndstooth: {
    colors: { body: '#15120f', trim: '#42454a', edge: '#c0c0ba', alloy: '#5b4a38', cloth: '#2b1e15', bone: '#a59c86', glow: '#ffb45a' },
    build(at, p) {
      grip(at, p, -0.44, 0.14, 0.032)
      part(at, drawn([[-0.42, 0, 0.03, 0.036], [-0.48, 0, 0.05, 0.042], [-0.54, 0.02, 0.028, 0.026], [-0.6, 0.055, 0, 0]], { flat: 0.4 }), p.alloy)
      // Ears laid back over the hands.
      for (const s of SIDES) part(at, drawn([[0.2, s * 0.03, 0.05, 0.05], [0.19, s * 0.14, 0.045, 0.036], [0.11, s * 0.25, 0.033, 0.024], [-0.05, s * 0.33, 0, 0]], { steps: 3, flat: 0.2 }), p.alloy)
      const blade: Parameters<typeof drawn>[0] = [[0.18, 0, 0.082, 0.036], [0.34, -0.005, 0.108, 0.036], [1.1, -0.01, 0.112, 0.031], [1.72, -0.02, 0.116, 0.024], [1.95, -0.05, 0.084, 0.018], [2.15, -0.125, 0, 0.004]]
      part(at, drawn(blade, { ridge: 0.15, flat: 0.45, back: 0.7 }), p.trim)
      part(at, drawn(blade.map(([z, y, w, t]) => [z, y - w * 0.5 - 0.008, w * 0.5 + 0.008, t * 0.72]), { ridge: 0.7, back: 0.8 }), p.edge)
      for (const [z, h] of [[0.4, 0.085], [0.58, 0.075], [0.76, 0.06]]) part(at, drawn([[z + 0.15, 0.085, 0.045, 0.024], [z + 0.03, 0.105 + h * 0.4, 0.03, 0.017], [z - 0.07, 0.1 + h, 0, 0]], { steps: 2 }), p.bone)
      part(at, drawn([[0.42, 0.03, 0.004, 0.036], [0.55, 0.03, 0.013, 0.0385], [1.35, 0.025, 0.01, 0.033], [1.55, 0.02, 0.001, 0.028]], { flat: 0.6, back: 1 }), p.glow)
    },
  },
  /** One long curved tooth, held in dark red scales. */
  hookfang: {
    colors: { body: '#140a0c', trim: '#6b1420', edge: '#f1e6c8', alloy: '#3a0c13', cloth: '#29090e', bone: '#bfa981', glow: '#ffd48a' },
    build(at, p) {
      grip(at, p, -0.26, 0.13)
      part(at, drawn([[-0.24, 0, 0.034, 0.034], [-0.32, -0.008, 0.036, 0.03], [-0.4, -0.05, 0.018, 0.018], [-0.43, -0.1, 0, 0]], { steps: 3, flat: 0.3 }), p.bone)
      edged(at, p.bone, p.edge, [[0.2, 0, 0.062, 0.03], [0.6, -0.045, 0.072, 0.03], [1.05, -0.05, 0.07, 0.026], [1.45, 0.03, 0.055, 0.02], [1.72, 0.16, 0.032, 0.013], [1.87, 0.29, 0, 0.003]], { steps: 5, ridge: 0.35, back: 0.35 }, 0.012)
      // Scales, each lying over the one in front of it.
      for (const [z, y, w, long] of [[0.42, -0.02, 0.066, 0.3], [0.28, -0.008, 0.078, 0.26], [0.15, 0, 0.082, 0.22]]) part(at, drawn([[z - 0.03, y, w * 0.8, 0.044], [z + long * 0.35, y, w, 0.046], [z + long, y - 0.016, 0, 0.03]], { flat: 0.15 }), z > 0.4 ? p.alloy : p.trim)
      // Two horns for a guard, one long and one short.
      part(at, drawn([[0.13, 0.02, 0.036, 0.036], [0.15, 0.12, 0.031, 0.027], [0.23, 0.22, 0.021, 0.018], [0.37, 0.28, 0, 0]], { steps: 3 }), p.bone)
      part(at, drawn([[0.13, -0.02, 0.036, 0.036], [0.12, -0.11, 0.028, 0.026], [0.06, -0.19, 0.018, 0.016], [-0.05, -0.23, 0, 0]], { steps: 3 }), p.bone)
      part(at, gem(0.024, 2.3, 1, 1.6), p.glow, 0, 0, 0.235)
    },
  },
  /** A leaf of blue steel edged in gold, rising between two folded wings. A vein of light runs up it. */
  oathbreaker: {
    colors: { body: '#10131c', trim: '#24465c', edge: '#e9c777', alloy: '#a67a3a', cloth: '#122734', bone: '#070b11', glass: '#4f7890', glow: '#ffc75e' },
    finish: { glass: 'metal' },
    build(at, p) {
      grip(at, p, -0.28, 0.12)
      part(at, drawn([[-0.26, 0, 0.026, 0.028], [-0.315, 0, 0.05, 0.036], [-0.4, 0, 0, 0]], { flat: 0.2 }), p.alloy)
      edged(at, p.glass, p.edge, [[0.16, 0, 0.056, 0.032], [0.42, 0, 0.083, 0.034], [0.72, 0, 0.064, 0.029], [1.45, 0, 0.056, 0.021], [1.7, 0, 0.034, 0.014], [1.885, 0, 0, 0]], { steps: 2 }, 0.014)
      for (const s of SIDES) {
        // Three feathers a side, the outer one longest.
        part(at, drawn([[0.13, s * 0.02, 0.045, 0.044], [0.16, s * 0.15, 0.042, 0.032], [0.29, s * 0.255, 0.03, 0.022], [0.56, s * 0.315, 0, 0]], { steps: 3 }), p.trim)
        part(at, drawn([[0.19, s * 0.04, 0.038, 0.04], [0.25, s * 0.13, 0.032, 0.029], [0.38, s * 0.19, 0.022, 0.02], [0.58, s * 0.215, 0, 0]], { steps: 3 }), p.glass)
        part(at, drawn([[0.085, s * 0.02, 0.014, 0.032], [0.095, s * 0.16, 0.014, 0.026], [0.235, s * 0.292, 0.012, 0.018], [0.62, s * 0.362, 0, 0]], { steps: 3 }), p.alloy)
      }
      part(at, drawn([[0.1, 0, 0, 0.03], [0.2, 0, 0.042, 0.054], [0.36, 0, 0, 0.034]]), p.alloy)
      part(at, drawn([[0.3, 0, 0.003, 0.036], [0.44, 0, 0.012, 0.0385], [1.3, 0, 0.003, 0.0255]], { flat: 0.5, back: 1 }), p.glow)
    },
  },
  /** Only for filming the staff's moves until there are spells. */
  rod: {
    colors: { body: '#2a2320', trim: '#5d6470', edge: '#c9ccd2', alloy: '#8d7a50', cloth: '#2b2015', bone: '#060505', glow: '#8fd8ff' },
    build(at, p) {
      part(at, shaft(-1.05, 1.3, 0.03), p.body)
      part(at, shaft(-0.2, 0.25, 0.037), p.cloth)
      part(at, turned([[-1.12, 0.012], [-1.06, 0.046], [-0.98, 0.034]]), p.trim)
      for (const s of SIDES) part(at, drawn([[1.22, 0, 0.034, 0.036], [1.34, s * 0.12, 0.028, 0.026], [1.6, s * 0.16, 0.022, 0.018], [1.88, s * 0.03, 0, 0]], { steps: 3 }), p.trim)
      part(at, gem(0.06, 1, 1, 1.8), p.glow, 0, 0, 1.55)
    },
  },
} satisfies Record<string, Model>
