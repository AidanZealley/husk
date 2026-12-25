import type { SpellId } from '../../sim/spells'
import { gem, ring, SIDES } from '../gear/kit'
import type { GunModel } from '../arms/index'
import { drawn, turned } from '../arms/shapes'
import { part } from '../parts'

/** The colour of each, and of everything it does. Far from the red of a warning, from the violet of a friend and of the Crypt, and from the green of what is found. */
export const HUES: Record<SpellId, string> = { lash: '#7fd0ff', gyre: '#2fe0c0', cinder: '#ffd257' }

const iron = { body: '#101318', trim: '#3d434c', edge: '#c3c8cc', alloy: '#8a7147', cloth: '#1d232b', bone: '#07090c' }

/** What the hand holds in place of a gun: a small thing that glows, and floats a little ahead of the fingers. Until there are spells to be found, and each has a look of its own. */
export const FOCI: Record<SpellId, GunModel> = {
  /** Two bent prongs, with a spark between their ends. */
  lash: {
    colors: { ...iron, glow: HUES.lash }, barrel: [0.1, 0.4],
    build(at, p) {
      part(at, turned([[-0.1, 0.02], [-0.06, 0.036], [0.05, 0.032], [0.09, 0.044]], 0.02), p.trim)
      for (const s of SIDES) part(at, drawn([[0.06, 0.02, 0.022, 0.018], [0.18, 0.02 + s * 0.12, 0.02, 0.016], [0.36, 0.02 + s * 0.07, 0, 0]], { steps: 3, flat: 0.4 }), p.edge)
      part(at, gem(0.05, 0.7, 0.7, 1.5), p.glow, 0, 0.02, 0.25)
    },
  },
  /** A hoop that has caught something round. */
  gyre: {
    colors: { ...iron, glow: HUES.gyre }, barrel: [0.1, 0.4],
    build(at, p) {
      part(at, turned([[-0.1, 0.02], [-0.06, 0.036], [0.05, 0.032], [0.09, 0.044]], 0.02), p.trim)
      part(at, ring(0.13, 0.018, 14), p.alloy, 0, 0.02, 0.24)
      part(at, gem(0.07), p.glow, 0, 0.02, 0.24)
    },
  },
  /** An ember in three claws. */
  cinder: {
    colors: { ...iron, glow: HUES.cinder }, barrel: [0.1, 0.4],
    build(at, p) {
      part(at, turned([[-0.1, 0.02], [-0.06, 0.036], [0.05, 0.032], [0.09, 0.05]], 0.02), p.trim)
      for (const a of [0, 2.1, 4.2]) part(at, drawn([[0.06, 0.04, 0.02, 0.016], [0.17, 0.125, 0.017, 0.014], [0.32, 0.06, 0, 0]], { steps: 2, flat: 0.3 }).rotateZ(a), p.edge, 0, 0.02)
      part(at, gem(0.062, 1, 1, 1.25), p.glow, 0, 0.02, 0.2)
    },
  },
}
