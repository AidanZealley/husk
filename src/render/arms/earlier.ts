import * as THREE from 'three'
import { cinder } from '../gear/cinder'
import { fathom } from '../gear/fathom'
import { barrel, drum, gem, type GearSet, horn, ico, type Paint, plate, ring, shaft, SIDES, spike } from '../gear/kit'
import { nul } from '../gear/null'
import { paradox } from '../gear/paradox'
import { reliquary } from '../gear/reliquary'
import { starters } from '../gear/starters'
import { lamp, verdant } from '../gear/verdant'
import { vesper } from '../gear/vesper'
import { box, part } from '../parts'
import type { Hand } from './catalogue'
import type { Build, GunModel, Model } from './index'

/** The swords and pistols of the themes from before the house style, still cut the way they were. Each keeps the paints of its set. */
const wings = (hand: THREE.Group, p: Paint, z: number, size: number) => {
  for (const s of SIDES) part(hand, plate([[z, s * 0.05], [z + 0.04, s * size], [z - 0.22, s * size * 1.45], [z - 0.08, s * size * 0.6]], 0.06), p.edge)
}

/** On guns the wings are a pair of swept fins, high enough to break the outline, with a light between them. */
const fins = (gun: THREE.Group, p: Paint, z: number, size: number) => {
  const top = 0.15 + size
  for (const s of SIDES) part(gun, plate([[z + 0.22, 0.08], [z + 0.1, top], [z - 0.29, top + 0.12], [z - 0.06, 0.08]], 0.05).rotateZ(-s * 0.55), p.edge, 0, 0.04, 0)
  part(gun, box(0.07, 0.07, 0.36), p.glow, 0, 0.24, z)
}

type Shapes = Record<Hand, Build> & Pick<GunModel, 'barrel'>
const plain = {
  barrel: [0, 0.49],
  weapon(hand, p) {
    const m = p.trim
    part(hand, box(0.07, 0.08, 0.5), p.body, 0, 0, -0.06)
    part(hand, box(0.12, 0.12, 0.12), p.glow, 0, 0, -0.34)
    part(hand, box(0.09, 0.52, 0.1), m, 0, 0, 0.22)
    part(hand, box(0.055, 0.24, 1.25), p.trim, 0, 0.03, 0.88)
    part(hand, new THREE.ConeGeometry(0.15, 0.42, 4).rotateX(Math.PI / 2).scale(0.3, 1, 1), p.trim, 0, 0.02, 1.7)
    part(hand, box(0.075, 0.1, 1.4), p.glow, 0, -0.09, 0.95)
    wings(hand, p, 0.3, 0.3)
  },
  gun(gun, p) {
    part(gun, box(0.1, 0.17, 0.5), p.trim, 0, 0.02, 0.16)
    part(gun, box(0.06, 0.06, 0.46), p.glow, 0, 0.09, 0.24)
    part(gun, box(0.14, 0.12, 0.14), p.body, 0, 0, 0.42)
    fins(gun, p, 0.06, 0.24)
  },
} satisfies Shapes

const SHAPES = {
  warden: plain, courier: plain, pilgrim: plain,
  cinder: {
    barrel: [0.05, 0.455],
    weapon(hand, p) {
      part(hand, shaft(-0.3, 0.16), p.cloth)
      part(hand, gem(0.09), p.glow, 0, 0, -0.35)
      part(hand, box(0.13, 0.2, 0.18), p.trim, 0, 0, 0.24)
      part(hand, gem(0.115, 1.1), p.glow, 0, 0, 0.26)
      // Horn hooks for a guard.
      const reach = 0.31
      for (const s of SIDES) part(hand, horn([[0, s * 0.08, 0.24], [0, s * reach, 0.2], [0, s * (reach + 0.1), 0.46]], 0.065, 0.01), p.bone)
      part(hand, plate([[0.3, -0.12], [1.35, -0.17], [1.52, -0.13], [1.9, 0.1], [1.5, 0.15], [0.3, 0.12]], 0.085), p.trim)
      part(hand, plate([[0.42, -0.2], [1.35, -0.22], [1.88, 0.06], [1.35, -0.13], [0.42, -0.1]], 0.05), p.edge)
      part(hand, box(0.1, 0.055, 1.05), p.glow, 0, 0.0, 0.85)
      for (const z of [0.6, 0.9]) part(hand, horn([[0, 0.1, z], [0, 0.24, z + 0.02], [0, 0.3, z + 0.18]], 0.05, 0.008), p.bone)
    },
    gun(gun, p) {
      part(gun, box(0.08, 0.2, 0.1), p.cloth, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.13, 0.15, 0.46), p.trim, 0, 0.06, 0.18)
      part(gun, box(0.15, 0.06, 0.3), p.glow, 0, 0.07, 0.22)
      part(gun, box(0.16, 0.17, 0.07), p.edge, 0, 0.05, 0.42)
      part(gun, horn([[0, 0.12, 0.08], [0, 0.25, -0.04], [0, 0.28, -0.3]], 0.06, 0.01), p.bone)
      for (const s of SIDES) part(gun, horn([[s * 0.06, 0.08, 0.36], [s * 0.28, 0.18, 0.34], [s * 0.32, 0.47, 0.14]], 0.065, 0.014), p.bone)
    },
  },
  reliquary: {
    barrel: [0.12, 0.52],
    weapon(hand, p) {
      part(hand, shaft(-0.32, 0.18, 0.04), p.cloth)
      part(hand, gem(0.07, 0.8, 0.8, 1.6), p.edge, 0, 0, -0.38)
      const span = 0.36
      part(hand, plate([[0.16, -span], [0.3, -span * 0.4], [0.32, 0], [0.3, span * 0.4], [0.16, span], [0.2, 0]], 0.09), p.edge)
      part(hand, plate([[0.28, -0.085], [1.45, -0.06], [1.9, 0], [1.45, 0.06], [0.28, 0.085]], 0.06), p.edge)
      part(hand, plate([[0.3, -0.11], [0.75, -0.09], [0.9, 0], [0.75, 0.09], [0.3, 0.11]], 0.09), p.trim)
      part(hand, box(0.1, 0.07, 1.06), p.glow, 0, 0, 0.85)
      part(hand, ring(0.25, 0.032, 14).rotateY(Math.PI / 2), p.glow, 0, 0, 0.34)
    },
    gun(gun, p) {
      part(gun, box(0.07, 0.2, 0.09), p.cloth, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.1, 0.13, 0.42), p.trim, 0, 0.06, 0.16)
      part(gun, shaft(0.1, 0.52, 0.035), p.glow, 0, 0.12, 0)
      part(gun, box(0.12, 0.15, 0.05), p.edge, 0, 0.07, 0.4)
      for (const z of [0, 0.12]) part(gun, spike(0.045, 0.23), p.edge, 0, 0.25, z, [-0.5, 0, 0])
      part(gun, ring(0.22, 0.03, 12), p.glow, 0, 0.08, 0.34)
    },
  },
  verdant: {
    barrel: [0.06, 0.4225],
    weapon(hand, p) {
      part(hand, shaft(-0.34, 0.16, 0.05), p.bone)
      part(hand, ico(0.075), p.cloth, 0, 0, -0.36)
      lamp(hand, p.edge, p.glow, 0.13, 0, 0, 0.26, [0, Math.PI / 2, 0])
      // A leaf of iron, swelling toward the end, with roots gripping its base.
      part(hand, plate([[0.34, -0.09], [0.8, -0.13], [1.3, -0.24], [1.62, -0.18], [1.9, 0.04], [1.55, 0.14], [1.0, 0.12], [0.34, 0.09]], 0.07), p.trim)
      part(hand, plate([[0.6, -0.14], [0.8, -0.18], [1.3, -0.31], [1.66, -0.24], [1.92, 0.04], [1.62, -0.15], [1.3, -0.21], [0.8, -0.1]], 0.05), p.glow)
      for (const s of SIDES) part(hand, horn([[0, s * 0.08, 0.2], [0, s * 0.29, 0.28], [0, s * 0.27, 0.58]], 0.05, 0.01), p.bone)
      part(hand, plate([[0.34, 0.05], [1.0, 0.09], [1.5, 0.12], [1.0, 0.16], [0.34, 0.12]], 0.09), p.edge)
      part(hand, horn([[0, 0.1, 0.6], [0, 0.26, 0.74], [0, 0.24, 1.0]], 0.045, 0.01), p.bone)
    },
    gun(gun, p) {
      part(gun, box(0.08, 0.2, 0.09), p.bone, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, barrel(0.075, 0.1, 0.46), p.trim, 0, 0.06, 0.18)
      for (const z of [0, 0.25, 0.4]) part(gun, barrel(0.095, 0.095, 0.045), p.edge, 0, 0.06, z)
      part(gun, ico(0.13, 1, 1, 1.15), p.glow, 0, 0.1, 0.12)
      for (const s of SIDES) part(gun, horn([[s * 0.06, 0.1, 0.26], [s * 0.26, 0.24, 0.22], [s * 0.3, 0.49, 0.02]], 0.055, 0.014), p.bone)
      part(gun, horn([[0, 0.1, 0.2], [0, 0.2, 0.12], [0, 0.31, -0.08]], 0.04, 0.01), p.bone)
      part(gun, horn([[0, 0.02, 0.26], [0, -0.06, 0.36], [0, -0.02, 0.53]], 0.035, 0.01), p.bone)
    },
  },
  null: {
    barrel: [0.07, 0.5],
    weapon(hand, p) {
      part(hand, box(0.065, 0.085, 0.5), p.body, 0, 0, -0.08)
      part(hand, box(0.075, 0.095, 0.05), p.glow, 0, 0, -0.32)
      // One long edge, faintly curved. The guard is a slash, not a bar.
      part(hand, plate([[0.12, -0.2], [0.2, -0.06], [0.5, 0.12], [0.36, 0.2], [0.14, 0.06]], 0.1), p.edge)
      part(hand, plate([[0.26, -0.07], [0.9, -0.1], [1.45, -0.04], [1.9, 0.16], [1.4, 0.1], [0.9, 0.06], [0.26, 0.09]], 0.065), p.trim)
      part(hand, plate([[0.3, -0.14], [0.9, -0.175], [1.48, -0.12], [1.92, 0.16], [1.45, -0.03], [0.9, -0.08], [0.3, -0.05]], 0.045), p.glow)
      // Rarer blades are broken into shards that keep their formation.
      part(hand, plate([[0.62, 0.14], [1.15, 0.17], [1.35, 0.22], [0.8, 0.22]], 0.05), p.edge)
    },
    gun(gun, p) {
      part(gun, box(0.07, 0.2, 0.1), p.body, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, plate([[-0.08, 0.02], [-0.02, 0.14], [0.5, 0.14], [0.5, 0.0], [0.08, -0.03]], 0.11), p.trim)
      part(gun, box(0.125, 0.047, 0.36), p.glow, 0, 0.055, 0.32)
      part(gun, plate([[-0.2, 0.2], [0.02, 0.39], [0.5, 0.26], [0.1, 0.2]], 0.06), p.glow)
    },
  },
  vesper: {
    barrel: [0.06, 0.55],
    weapon(hand, p) {
      part(hand, shaft(-0.3, 0.2, 0.038), p.body)
      part(hand, ico(0.075), p.bone, 0, 0, -0.34)
      part(hand, drum(0.11, 0.07, 0.1, 7).rotateX(Math.PI / 2), p.bone, 0, 0, 0.18)
      for (const s of SIDES) part(hand, horn([[0, s * 0.04, 0.2], [0, s * 0.24, 0.24], [0, s * 0.37, 0.46]], 0.035, 0.012), p.edge)
      // A single wing, held by its root. The eye sits where it is widest.
      part(hand, plate([[0.24, -0.05], [0.8, -0.13], [1.3, -0.17], [1.9, 0.12], [1.5, 0.2], [0.9, 0.15], [0.24, 0.06]], 0.05), p.bone)
      part(hand, plate([[0.3, -0.08], [0.8, -0.17], [1.32, -0.23], [1.93, 0.12], [1.3, -0.09], [0.8, -0.06]], 0.067), p.glow)
      part(hand, plate([[0.26, -0.02], [0.8, -0.02], [1.6, 0.1], [0.8, 0.03], [0.26, 0.02]], 0.075), p.trim)
      part(hand, barrel(0.09, 0.09, 0.08, 8).rotateY(Math.PI / 2), p.glow, 0, 0.02, 1.2)
      part(hand, plate([[0.34, 0.08], [0.6, 0.3], [0.98, 0.39], [0.8, 0.14]], 0.045), p.edge)
    },
    gun(gun, p) {
      part(gun, box(0.07, 0.2, 0.09), p.trim, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, ico(0.11, 0.7, 0.8, 1.5), p.bone, 0, 0.06, 0.06)
      part(gun, barrel(0.03, 0.055, 0.36), p.edge, 0, 0.06, 0.34)
      part(gun, gem(0.05, 0.8, 0.8, 1.4), p.glow, 0, 0.06, 0.52)
      for (const s of SIDES) part(gun, plate([[0.16, 0.06], [0.0, 0.36], [-0.28, 0.3], [-0.04, 0.06]], 0.035), p.glow, s * 0.05, 0.02, 0, [0, 0, -s * 0.5])
    },
  },
  fathom: {
    barrel: [0.08, 0.515],
    weapon(hand, p) {
      part(hand, shaft(-0.32, 0.16, 0.048), p.bone)
      part(hand, ring(0.09, 0.028, 10).rotateY(Math.PI / 2), p.edge, 0, 0, -0.4)
      part(hand, barrel(0.13, 0.09, 0.12, 8), p.edge, 0, 0, 0.2)
      // The bill of a sawfish, set in copper.
      part(hand, plate([[0.22, -0.1], [1.6, -0.075], [1.9, 0], [1.6, 0.075], [0.22, 0.1]], 0.08), p.trim)
      part(hand, box(0.1, 0.057, 1.25), p.glow, 0, 0, 0.95)
      for (const s of SIDES) for (let i = 0; i < 5; i++) {
        const [z, out] = [0.42 + i * 0.27, 0.29 - i * 0.014]
        part(hand, plate([[z - 0.07, s * 0.06], [z + 0.03, s * out], [z + 0.09, s * 0.06]], 0.055), p.bone)
      }
      for (const s of SIDES) part(hand, horn([[0, s * 0.06, 0.22], [0, s * 0.3, 0.2], [0, s * 0.36, 0.0]], 0.045, 0.016), p.edge)
    },
    gun(gun, p) {
      // A flare pistol: short, fat and mostly mouth.
      part(gun, box(0.08, 0.2, 0.09), p.bone, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.11, 0.13, 0.2), p.trim, 0, 0.06, 0.04)
      part(gun, barrel(0.1, 0.08, 0.3, 8), p.trim, 0, 0.08, 0.26)
      part(gun, barrel(0.17, 0.11, 0.12, 8), p.edge, 0, 0.08, 0.43)
      part(gun, barrel(0.12, 0.12, 0.05, 8), p.glow, 0, 0.08, 0.49)
      part(gun, ico(0.095), p.glow, 0, 0.26, 0.12)
    },
  },
  paradox: {
    barrel: [0.09, 0.62],
    weapon(hand, p) {
      part(hand, box(0.075, 0.09, 0.52), p.body, 0, 0, -0.1)
      for (const z of [-0.26, -0.1, 0.06]) part(hand, box(0.085, 0.1, 0.045), p.edge, 0, 0, z)
      part(hand, gem(0.095, 0.8, 1, 1), p.glow, 0, 0, -0.4)
      // Steel under, light over, and the gap between them is the point.
      part(hand, plate([[0.24, -0.04], [0.3, -0.24], [0.6, -0.2], [1.3, -0.24], [1.62, -0.2], [1.96, 0.0], [1.5, -0.045]], 0.1), p.trim)
      part(hand, plate([[0.34, -0.26], [0.6, -0.225], [1.3, -0.27], [1.64, -0.22], [1.98, 0.0], [1.6, -0.16], [1.28, -0.2], [0.6, -0.165]], 0.065), p.bone)
      part(hand, plate([[0.3, 0.05], [1.5, 0.05], [1.84, 0.1], [1.46, 0.24], [1.0, 0.2], [0.5, 0.24], [0.34, 0.18]], 0.06), p.glass)
      part(hand, box(0.115, 0.06, 1.16), p.glow, 0, 0.0, 0.92)
      // One horn of the guard is gold, and the other is not there.
      part(hand, plate([[0.14, 0], [0.18, -0.18], [0.06, -0.42], [0.3, -0.36], [0.36, -0.14], [0.32, 0]], 0.12), p.alloy)
      part(hand, plate([[0.14, 0.02], [0.18, 0.16], [0.08, 0.36], [0.28, 0.3], [0.34, 0.14], [0.32, 0.02]], 0.08), p.glass)
      part(hand, gem(0.1, 1, 1, 1), p.glow, 0, 0, 0.23)
    },
    gun(gun, p, move) {
      part(gun, box(0.08, 0.2, 0.11), p.body, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, plate([[-0.14, -0.02], [-0.1, 0.07], [0.56, 0.07], [0.6, 0.0], [0.42, -0.06], [0.08, -0.05]], 0.13), p.trim)
      part(gun, plate([[0.1, -0.075], [0.42, -0.085], [0.62, -0.01], [0.4, -0.045], [0.1, -0.04]], 0.15), p.edge)
      part(gun, plate([[-0.16, 0.12], [0.62, 0.12], [0.44, 0.23], [0.0, 0.26], [-0.28, 0.34]], 0.09), p.glass)
      part(gun, box(0.15, 0.035, 0.62), p.glow, 0, 0.095, 0.22)
      const sight = move(gun, (g, { t }) => { g.rotation.z = t * 2 })
      sight.position.set(0, 0.09, 0.5)
      part(sight, ring(0.17, 0.028, 10), p.alloy)
      for (const s of SIDES) part(sight, gem(0.05), p.glow, s * 0.17, 0, 0)
    },
  },
} satisfies Record<string, Shapes>
type Early = keyof typeof SHAPES
const SETS: Record<Early, GearSet> = { cinder, reliquary, verdant, null: nul, vesper, fathom, paradox, ...starters }
const modelsFor = <T>(hand: Hand, more: (shapes: Shapes) => T) => Object.fromEntries(Object.entries(SETS).map(([id, { colors, finish }]) => [id, { colors, finish, build: SHAPES[id as Early][hand], ...more(SHAPES[id as Early]) }])) as Record<Early, Model & T>
export const earlier = { weapon: modelsFor('weapon', () => ({})), gun: modelsFor('gun', ({ barrel }) => ({ barrel })) }
