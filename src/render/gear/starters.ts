import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { barrel, FORE, type GearSet, type Joints, type Paint, plate, type Rank, shaft, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

const chest = (j: Joints, p: Paint) => {
  // A narrow waist under broad shoulders reads as a figure even at forty pixels tall.
  part(j.hips, cyl(0.2, 0.23, 0.2, 7), p.body, 0, 0.02, 0)
  part(j.hips, box(0.42, 0.08, 0.3), p.trim, 0, 0.1, 0)
  part(j.hips, box(0.11, 0.11, 0.06), p.glow, 0, 0.1, 0.16)
  for (const flap of j.skirt) {
    part(flap, box(0.27, 0.44, 0.045), p.cloth, 0, -0.22, 0)
    part(flap, box(0.13, 0.3, 0.06), p.trim, 0, -0.16, 0.012)
  }
  part(j.chest, cyl(0.31, 0.17, 0.5, 8).scale(1, 1, 0.68), p.body, 0, 0.26, 0)
  part(j.chest, cyl(0.3, 0.2, 0.3, 6).scale(1, 1, 0.5), p.trim, 0, 0.35, 0.09, [-0.08, 0, 0])
  part(j.chest, new THREE.OctahedronGeometry(0.075), p.glow, 0, 0.36, 0.25)
  part(j.chest, box(0.05, 0.4, 0.05), p.glow, 0, 0.27, -0.22, [0.15, 0, 0])
  part(j.chest, cyl(0.1, 0.13, 0.12, 6), p.body, 0, 0.55, 0)
  // One heavy shoulder and one light one, so facing is readable from any side.
  part(j.chest, new THREE.IcosahedronGeometry(0.22, 1).scale(1.05, 0.8, 1), p.trim, 0.38, 0.5, 0, [0, 0, -0.35])
  part(j.chest, box(0.09, 0.26, 0.3), p.trim, 0.44, 0.66, 0, [0, 0, -0.5])
  part(j.chest, box(0.3, 0.045, 0.06), p.glow, 0.39, 0.62, 0.15, [0, 0, -0.4])
  part(j.chest, new THREE.IcosahedronGeometry(0.15, 1).scale(1.1, 0.8, 1), p.trim, -0.35, 0.5, 0, [0, 0, 0.35])

  const bone = (g: THREE.Group, length: number, a: number, b: number) => part(g, cyl(b, a, length, 6).rotateX(Math.PI / 2), p.body, 0, 0, length / 2)
  for (const s of ['L', 'R'] as const) {
    bone(j[`thigh${s}`], THIGH, 0.115, 0.08)
    bone(j[`upper${s}`], UPPER, 0.08, 0.06)
    // Lower limbs carry the armour, which puts visual weight at the ends where motion shows.
    bone(j[`shin${s}`], SHIN, 0.075, 0.055)
    part(j[`shin${s}`], cyl(0.075, 0.11, 0.36, 6).rotateX(Math.PI / 2), p.trim, 0, 0, 0.24)
    part(j[`shin${s}`], box(0.1, 0.14, 0.1), p.trim, 0, 0.07, 0.02)
    bone(j[`fore${s}`], FORE, 0.06, 0.05)
    part(j[`fore${s}`], cyl(0.065, 0.095, 0.24, 6).rotateX(Math.PI / 2), p.trim, 0, 0, 0.18)
    part(j[`fore${s}`], box(0.1, 0.1, 0.1), p.body, 0, 0, FORE)
    part(j[`foot${s}`], box(0.13, 0.1, 0.32), p.body, 0, 0.05, 0.07)
  }
}

/** Rank shows on these plain weapons as gold metal, a winged guard and more light. */
const metal = (p: Paint, rank: Rank) => (rank > 1 ? p.edge : p.trim)
const wings = (hand: THREE.Group, p: Paint, rank: Rank, z: number, size: number) => {
  if (rank) for (const s of SIDES) part(hand, plate([[z, s * 0.05], [z + 0.04, s * size], [z - 0.16 - rank * 0.06, s * size * 1.45], [z - 0.08, s * size * 0.6]], 0.06), p.edge)
}

const weapon: GearSet['weapon'] = {
  blade(hand, p, rank) {
    const m = metal(p, rank)
    part(hand, box(0.07, 0.08, 0.5), p.body, 0, 0, -0.06)
    part(hand, box(0.12, 0.12, 0.12), p.glow, 0, 0, -0.34)
    part(hand, box(0.09, 0.52, 0.1), m, 0, 0, 0.22)
    part(hand, box(0.055, 0.24, 1.25), p.trim, 0, 0.03, 0.88)
    part(hand, new THREE.ConeGeometry(0.15, 0.42, 4).rotateX(Math.PI / 2).scale(0.3, 1, 1), p.trim, 0, 0.02, 1.7)
    part(hand, box(0.075, 0.07 + rank * 0.03, 1.4), p.glow, 0, -0.09, 0.95)
    wings(hand, p, rank, 0.3, 0.3)
  },
  hammer(hand, p, rank) {
    part(hand, shaft(-0.48, 1.0, 0.05), p.body)
    part(hand, box(0.12, 0.12, 0.1), p.trim, 0, 0, -0.48)
    part(hand, box(0.4, 0.62, 0.44), p.trim, 0, 0, 1.25)
    for (const s of SIDES) {
      part(hand, box(0.46, 0.09, 0.5), p.glow, 0, s * 0.2, 1.25)
      part(hand, wedge([0.44, 0.5], [0.5, 0.58], 0.16), metal(p, rank), 0, s * 0.36, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
    }
    wings(hand, p, rank, 1.0, 0.36)
  },
  polearm(hand, p, rank) {
    part(hand, shaft(-1.05, 1.05, 0.04), p.body)
    part(hand, box(0.1, 0.1, 0.12), p.trim, 0, 0, -1.08)
    part(hand, box(0.1, 0.24, 0.1), metal(p, rank), 0, 0, 1.0)
    part(hand, plate([[1.05, -0.06], [1.3, -0.17], [1.9, 0], [1.3, 0.17], [1.05, 0.06]], 0.07), p.trim)
    part(hand, box(0.09, 0.055 + rank * 0.02, 0.6), p.glow, 0, 0, 1.36)
    wings(hand, p, rank, 1.06, 0.26)
  },
}

const gun: GearSet['gun'] = {
  sidearm(gun, p, rank) {
    part(gun, box(0.1, 0.17, 0.5), metal(p, rank), 0, 0.02, 0.16)
    part(gun, box(0.06, 0.06, 0.46), p.glow, 0, 0.09, 0.24)
    part(gun, box(0.14, 0.12, 0.14), p.body, 0, 0, 0.42)
    if (rank) part(gun, plate([[0, 0.12], [0.2, 0.24], [0.42, 0.12]], 0.05), p.edge)
  },
  rifle(gun, p, rank) {
    part(gun, wedge([0.07, 0.12], [0.07, 0.16], 0.18), p.trim, 0, -0.02, -0.33)
    part(gun, box(0.06, 0.07, 0.3), p.body, 0, 0.03, -0.14)
    part(gun, box(0.06, 0.16, 0.08), p.body, 0, -0.08, 0, [0.3, 0, 0])
    part(gun, box(0.11, 0.16, 0.36), metal(p, rank), 0, 0.05, 0.12)
    part(gun, box(0.09, 0.09, 0.4), p.body, 0, 0.03, 0.46)
    part(gun, shaft(0.6, 1.0, 0.04), p.trim, 0, 0.04, 0)
    part(gun, box(0.1, 0.11, 0.09), metal(p, rank), 0, 0.04, 1.0)
    part(gun, box(0.05, 0.05, 0.62), p.glow, 0, 0.12, 0.36)
    if (rank) part(gun, plate([[0.06, 0.14], [0.22, 0.28], [0.5, 0.14]], 0.05), p.edge)
  },
  launcher(gun, p, rank) {
    part(gun, box(0.07, 0.18, 0.09), p.body, 0, -0.16, 0, [0.3, 0, 0])
    part(gun, barrel(0.16, 0.16, 1.1, 8), p.trim, 0, 0.05, 0.1)
    for (const z of [-0.38, 0.3]) part(gun, barrel(0.185, 0.185, 0.1, 8), p.body, 0, 0.05, z)
    part(gun, barrel(0.21, 0.18, 0.2, 8), metal(p, rank), 0, 0.05, 0.69)
    part(gun, barrel(0.15, 0.15, 0.04, 8), p.glow, 0, 0.05, 0.79)
    part(gun, box(0.07, 0.05, 0.4), p.glow, 0, 0.21, 0.0)
    if (rank) for (const s of SIDES) part(gun, plate([[0.36, 0.14], [0.5, 0.36], [0.74, 0.18]], 0.05).rotateZ(s * 0.9), p.edge, 0, 0.05, 0)
  },
}

/** A plain full cloak to the calves. */
const cloak: GearSet['cloak'] = { width: 0.27, flare: 0.15, length: 1.3, stiff: 0, lean: 0, weave: () => 'cloth' }

/** The three looks the game began with. They share everything but the helm and the colours. */
export const starters = {
  warden: {
    name: 'Warden',
    colors: { body: '#33293f', trim: '#cfd8e2', cloth: '#2f86a8', edge: '#ffffff', bone: '#e0b090', glow: '#58d6f5' },
    chest, cloak, weapon, gun,
    helm({ head }, p) {
      part(head, cyl(0.16, 0.18, 0.32, 8), p.trim)
      part(head, box(0.21, 0.045, 0.08), p.glow, 0, 0.02, 0.15)
      part(head, box(0.035, 0.24, 0.05), p.body, 0, -0.03, 0.17)
      for (const s of [-1, 1]) {
        part(head, new THREE.ConeGeometry(0.05, 0.26, 5), p.trim, s * 0.21, 0.13, 0, [0, 0, -s * 0.95])
        part(head, new THREE.ConeGeometry(0.042, 0.3, 5), p.trim, s * 0.31, 0.3, -0.02, [0, 0, s * 0.12])
      }
    },
  },
  courier: {
    name: 'Courier',
    colors: { body: '#2a2c46', trim: '#c3cbe6', cloth: '#dfe4ff', edge: '#ffffff', bone: '#e0b090', glow: '#2ff5e0' },
    chest, cloak, weapon, gun,
    helm({ head }, p) {
      part(head, new THREE.IcosahedronGeometry(0.17, 1).scale(0.92, 1.12, 1), p.body)
      part(head, box(0.25, 0.055, 0.12), p.glow, 0, 0.02, 0.12)
      part(head, box(0.035, 0.2, 0.32), p.trim, 0, 0.17, -0.06, [-0.45, 0, 0])
      for (const s of [-1, 1]) part(head, box(0.03, 0.26, 0.06), p.trim, s * 0.17, 0.12, -0.05, [-0.6, 0, 0])
    },
  },
  pilgrim: {
    name: 'Pilgrim',
    colors: { body: '#2c2e4c', trim: '#d9d6ea', cloth: '#c23a34', edge: '#ffffff', bone: '#f0c8a4', glow: '#ffb548' },
    chest, cloak, weapon, gun,
    helm({ head }, p) {
      part(head, new THREE.IcosahedronGeometry(0.14, 1), p.bone, 0, 0, 0.03)
      part(head, new THREE.ConeGeometry(0.22, 0.46, 8), p.cloth, 0, 0.07, -0.05, [-0.4, 0, 0])
      part(head, box(0.16, 0.035, 0.04), p.glow, 0, 0, 0.165)
    },
  },
} satisfies Record<string, GearSet>

