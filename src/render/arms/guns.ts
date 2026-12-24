import type * as THREE from 'three'
import type { Dye } from '../finish'
import { gem, SIDES } from '../gear/kit'
import { part } from '../parts'
import type { GunModel } from './index'
import { drawn, turned } from './shapes'

/** A grip raked back from the barrel, long enough to show below the fist, and swelling a little at the end. */
const handle = (at: THREE.Group, ink: Dye, cap: Dye) => {
  part(at, drawn([[0.02, 0.07, 0.052, 0.034], [-0.01, -0.02, 0.043, 0.032], [-0.06, -0.12, 0.041, 0.032], [-0.1, -0.18, 0.046, 0.035]], { steps: 2, flat: 0.5, back: 0.6 }), ink)
  part(at, drawn([[-0.092, -0.165, 0.05, 0.039], [-0.112, -0.2, 0.046, 0.034]], { flat: 0.5, back: 0.6 }), cap)
}
/** A thin hoop round the trigger. */
const guard = (at: THREE.Group, ink: Dye) => part(at, drawn([[0.05, 0.035, 0.007, 0.012], [0.065, -0.03, 0.007, 0.012], [0.12, -0.045, 0.007, 0.012], [0.165, 0, 0.007, 0.012], [0.17, 0.05, 0.007, 0.012]], { steps: 2, flat: 0.6, back: 1 }), ink)

/** All held in one hand. The class shows in the outline: a pistol is short, a piercing gun long and thin, and a mortar mostly mouth. */
export const guns = {
  /** A flintlock: a slim walnut stock under a steel barrel, with brass bands. */
  old: {
    colors: { body: '#17120d', trim: '#4b301e', edge: '#b9b8b0', alloy: '#8a7147', cloth: '#33251a', bone: '#060505', glass: '#6f7276', glow: '#ffb060' },
    finish: { trim: 'wax', glass: 'metal' },
    barrel: [0.122, 0.584],
    build(at, p) {
      handle(at, p.trim, p.alloy)
      part(at, drawn([[-0.13, 0.095, 0.014, 0.022], [-0.04, 0.075, 0.042, 0.036], [0.12, 0.068, 0.036, 0.033], [0.42, 0.078, 0.02, 0.024]], { steps: 2, flat: 0.5, back: 0.8 }), p.trim)
      part(at, turned([[-0.06, 0.036], [0.1, 0.034], [0.48, 0.026], [0.53, 0.028], [0.58, 0.042]], 0.122), p.glass)
      part(at, turned([[0.579, 0.03], [0.584, 0.03]], 0.122), p.bone)
      for (const z of [0.14, 0.36]) part(at, turned([[z, 0.041], [z + 0.03, 0.041]], 0.112), p.alloy)
      guard(at, p.alloy)
      // The hammer, drawn back, with a lit match in its jaws.
      part(at, drawn([[-0.02, 0.13, 0.02, 0.012], [-0.055, 0.19, 0.015, 0.012], [-0.03, 0.235, 0.012, 0.01], [0.01, 0.235, 0, 0]], { steps: 2, flat: 0.4 }), p.edge)
      part(at, gem(0.018), p.glow, 0, 0.243, -0.002)
    },
  },
  /** Long and lean. Two ears lie back over the breech, and light shows along a slit under the barrel. */
  scent: {
    colors: { body: '#15120f', trim: '#42454a', edge: '#b9b9b2', alloy: '#5b4a38', cloth: '#2b1e15', bone: '#a59c86', glow: '#ffb45a' },
    barrel: [0.125, 0.759],
    build(at, p) {
      handle(at, p.cloth, p.alloy)
      part(at, drawn([[-0.17, 0.12, 0.012, 0.022], [-0.06, 0.105, 0.052, 0.042], [0.14, 0.1, 0.05, 0.04], [0.26, 0.1, 0.03, 0.03]], { steps: 2, flat: 0.45, back: 0.7 }), p.trim)
      part(at, turned([[0.1, 0.032], [0.7, 0.022], [0.705, 0.03], [0.755, 0.028]], 0.125), p.trim)
      part(at, turned([[0.754, 0.018], [0.759, 0.018]], 0.125), p.bone)
      part(at, drawn([[0.2, 0.062, 0.026, 0.022], [0.46, 0.078, 0.017, 0.017], [0.64, 0.09, 0, 0.006]], { flat: 0.4, back: 0.8 }), p.alloy)
      part(at, drawn([[0.2, 0.09, 0.004, 0.026], [0.3, 0.093, 0.009, 0.028], [0.58, 0.104, 0.003, 0.021]], { flat: 0.6, back: 1 }), p.glow)
      for (const s of SIDES) part(at, drawn([[0.07, 0.14, 0.03, 0.015], [-0.05, 0.19, 0.027, 0.012], [-0.24, 0.29, 0, 0]], { steps: 3 }).rotateZ(-s * 0.35), p.trim)
      guard(at, p.alloy)
    },
  },
  /** A short, wide cannon in dark red scales. Four fangs close round its mouth, and the fire sits deep inside. */
  firedrake: {
    colors: { body: '#140a0c', trim: '#6b1420', edge: '#d9c296', alloy: '#3a0c13', cloth: '#29090e', bone: '#bfa981', glow: '#ffa040' },
    barrel: [0.125, 0.474],
    build(at, p) {
      handle(at, p.cloth, p.bone)
      part(at, turned([[-0.2, 0.03], [-0.15, 0.062], [0.02, 0.08], [0.3, 0.082], [0.42, 0.1], [0.47, 0.098]], 0.125), p.alloy)
      part(at, turned([[0.469, 0.076], [0.474, 0.076]], 0.125), p.glow)
      for (const [z, y, long, wide] of [[0.2, 0.205, 0.24, 0.058], [0.08, 0.2, 0.22, 0.062], [-0.05, 0.185, 0.21, 0.056]]) part(at, drawn([[z, y - 0.03, 0.03, wide], [z + long * 0.45, y - 0.008, 0.03, wide * 0.9], [z + long, y - 0.022, 0.006, 0.012]], { flat: 0.2, back: 0.35 }), p.trim)
      part(at, drawn([[-0.02, 0.05, 0.03, 0.05], [0.2, 0.034, 0.03, 0.055], [0.44, 0.036, 0.008, 0.02]], { flat: 0.2, back: 1 }), p.trim)
      for (const s of SIDES) {
        for (const [y, tip] of [[0.205, 0.165], [0.045, 0.085]]) part(at, drawn([[0.4, y, 0.024, 0.02], [0.5, y + (y > 0.1 ? 0.012 : -0.012), 0.019, 0.016], [0.61, tip, 0, 0]], { steps: 2 }), p.bone, s * 0.052)
        part(at, drawn([[0.06, 0.17, 0.028, 0.026], [-0.06, 0.235, 0.022, 0.02], [-0.22, 0.27, 0.012, 0.012], [-0.34, 0.255, 0, 0]], { steps: 3 }).rotateZ(-s * 0.4), p.bone)
      }
      guard(at, p.alloy)
    },
  },
  /** A revolver in blue steel and old gold, with a crest swept back over the fist and a slim blade under the barrel. */
  spur: {
    colors: { body: '#10131c', trim: '#24465c', edge: '#e9c777', alloy: '#a67a3a', cloth: '#122734', bone: '#070b11', glass: '#4f7890', glow: '#ffc75e' },
    finish: { glass: 'metal' },
    barrel: [0.128, 0.564],
    build(at, p) {
      handle(at, p.cloth, p.alloy)
      part(at, drawn([[-0.1, 0.11, 0.02, 0.022], [-0.03, 0.1, 0.056, 0.036], [0.16, 0.098, 0.055, 0.036], [0.22, 0.1, 0.04, 0.03]], { flat: 0.55, back: 0.7 }), p.trim)
      part(at, turned([[0, 0.05], [0.015, 0.066], [0.125, 0.066], [0.14, 0.05]], 0.1, 6), p.glass)
      part(at, turned([[0.062, 0.0675], [0.078, 0.0675]], 0.1, 6), p.glow)
      part(at, turned([[0.14, 0.032], [0.5, 0.025], [0.505, 0.033], [0.56, 0.031]], 0.128), p.glass)
      part(at, turned([[0.559, 0.02], [0.564, 0.02]], 0.128), p.bone)
      part(at, drawn([[0.44, 0.168, 0.008, 0.01], [0.16, 0.178, 0.018, 0.017], [-0.06, 0.222, 0.023, 0.016], [-0.27, 0.33, 0, 0]], { steps: 3 }), p.alloy)
      part(at, drawn([[0.16, 0.05, 0.026, 0.018], [0.36, 0.058, 0.024, 0.013], [0.56, 0.046, 0.019, 0.009], [0.71, 0.092, 0, 0]], { steps: 3, ridge: 0.3 }), p.edge)
      guard(at, p.alloy)
    },
  },
} satisfies Record<string, GunModel>
