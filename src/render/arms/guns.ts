import { barrel, gem, horn, type Paint, plate, SIDES } from '../gear/kit'
import { part } from '../parts'
import type { Model } from './index'
import { slab } from './shapes'

/** A grip raked back from the barrel, long enough to show below the fist. */
const grip = (at: Parameters<Model['build']>[0], ink: Paint['body']) =>
  part(at, plate([[-0.06, 0.08], [0.07, 0.06], [0.03, -0.07], [-0.05, -0.2], [-0.16, -0.17], [-0.1, -0.03]], 0.075), ink)

/** All held in one hand. The class shows in the outline: a pistol is short, a piercing gun long and thin, and a mortar mostly mouth. */
export const guns = {
  /** A bent stock, a flared mouth and a cocked hammer with a lit match in it. */
  old: {
    colors: { body: '#15120d', trim: '#4a3320', edge: '#b4b2a6', alloy: '#8d7a50', cloth: '#2b2015', bone: '#060505', glass: '#7c7b74', glow: '#ffb060' },
    finish: { trim: 'wax', glass: 'metal' },
    build(at, p) {
      grip(at, p.trim)
      part(at, plate([[-0.16, 0.03], [-0.08, 0.13], [0.26, 0.11], [0.2, 0.03], [0.04, -0.01]], 0.095), p.trim)
      part(at, slab([[-0.04, 0.17, 0.08, 0.045], [0.24, 0.165, 0.085, 0.04], [0.33, 0.18, 0.07, 0.052], [0.41, 0.23, 0.02, 0.095]], 0.55, 0.45), p.glass)
      part(at, barrel(0.06, 0.06, 0.02, 8), p.bone, 0, 0.125, 0.41)
      part(at, plate([[0.02, 0.14], [-0.04, 0.27], [-0.15, 0.3], [-0.1, 0.22], [-0.08, 0.13]], 0.05), p.alloy)
      part(at, gem(0.04), p.glow, 0, 0.3, -0.13)
    },
  },
  /** A hound's head stretched into a barrel: ears back, jaws parted, light between them. */
  scent: {
    colors: { body: '#15120d', trim: '#3a4247', edge: '#b9bdb4', alloy: '#20262a', cloth: '#231d15', bone: '#d8cfb6', glow: '#ffb45a' },
    build(at, p) {
      grip(at, p.cloth)
      part(at, slab([[-0.2, 0.1, 0.04, 0.03], [-0.08, 0.2, 0.01, 0.065], [0.1, 0.21, 0.05, 0.065], [0.2, 0.17, 0.08, 0.05], [0.74, 0.135, 0.09, 0.03]], 0.55, 0.5), p.trim)
      part(at, slab([[0, 0.03, -0.03, 0.055], [0.16, 0.005, -0.055, 0.045], [0.56, 0.02, -0.015, 0.026]], 0.55, 0.5), p.alloy)
      part(at, slab([[0.1, 0.08, 0.005, 0.03], [0.66, 0.095, 0.04, 0.022]], 0.8, 0.8), p.glow)
      for (const s of SIDES) part(at, plate([[0.06, 0.15], [-0.04, 0.24], [-0.3, 0.4], [-0.2, 0.22], [-0.14, 0.13]], 0.045).rotateZ(-s * 0.4), p.trim)
      part(at, plate([[0.6, 0.1], [0.74, 0.1], [0.72, -0.05]], 0.05), p.bone)
    },
  },
  /** A dragon's head and no more neck than it needs. The fire sits at the back of its throat. */
  firedrake: {
    colors: { body: '#140a0c', trim: '#7c1420', edge: '#e3c78c', alloy: '#2c080d', cloth: '#2e0a12', bone: '#cdb78f', glow: '#ffa040' },
    build(at, p) {
      grip(at, p.cloth)
      part(at, slab([[-0.24, 0.13, 0.03, 0.05], [-0.1, 0.23, -0.03, 0.12], [0.16, 0.25, -0.05, 0.135], [0.24, 0.24, -0.04, 0.12]], 0.55, 0.45), p.alloy)
      part(at, slab([[0.06, 0.3, 0.13, 0.11], [0.2, 0.33, 0.17, 0.15], [0.42, 0.38, 0.27, 0.115], [0.56, 0.36, 0.31, 0.06]], 0.6, 0.4), p.trim)
      part(at, slab([[0.08, 0.02, -0.1, 0.11], [0.22, 0, -0.13, 0.14], [0.44, -0.1, -0.17, 0.1], [0.54, -0.12, -0.15, 0.05]], 0.6, 0.4), p.trim)
      part(at, barrel(0.105, 0.09, 0.08, 8), p.glow, 0, 0.1, 0.26)
      for (const s of SIDES) {
        part(at, horn([[s * 0.09, 0.27, 0.12], [s * 0.17, 0.36, -0.04], [s * 0.18, 0.47, -0.22]], 0.055, 0.008, 4), p.bone)
        for (const [z, top, tip] of [[0.42, 0.3, 0.17], [0.42, -0.1, 0.01]]) part(at, plate([[z - 0.04, top], [z + 0.05, top], [z + 0.03, tip]], 0.04), p.bone, s * 0.085)
      }
    },
  },
  /** A fat drum, a crest swept back over the fist, and a hooked blade hung under the barrel. */
  spur: {
    colors: { body: '#10131c', trim: '#203e52', edge: '#ffdb82', alloy: '#b6853e', cloth: '#102330', bone: '#070b11', glass: '#4a7690', glow: '#ffc75e' },
    finish: { glass: 'metal' },
    build(at, p) {
      grip(at, p.cloth)
      part(at, slab([[-0.14, 0.14, 0.04, 0.04], [0, 0.19, 0, 0.06], [0.2, 0.17, 0.02, 0.055], [0.44, 0.13, 0.05, 0.03]], 0.55, 0.5), p.glass)
      part(at, barrel(0.13, 0.13, 0.14, 6), p.trim, 0, 0.09, 0.08)
      part(at, barrel(0.137, 0.137, 0.045, 6), p.glow, 0, 0.09, 0.08)
      part(at, plate([[0.34, 0.14], [0.1, 0.27], [-0.32, 0.46], [-0.14, 0.24], [-0.1, 0.14]], 0.06), p.alloy)
      part(at, plate([[0.14, 0.04], [0.2, -0.13], [0.36, -0.22], [0.52, -0.18], [0.68, 0.02], [0.52, -0.07], [0.38, -0.08], [0.3, 0.06]], 0.045), p.edge)
    },
  },
} satisfies Record<string, Model>
