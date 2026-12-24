import * as THREE from 'three'
import { box, cyl, part } from '../parts'
import { barrel, drum, FORE, type GearSet, ico, type Joints, LIMBS, type Paint, plate, type Rank, shaft, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

const wardenChest = (j: Joints, p: Paint) => {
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

/** A runner in a short jacket: slim, bare-armed, a satchel on one hip and small wings at the heels. */
const courierChest = (j: Joints, p: Paint) => {
  part(j.hips, drum(0.16, 0.19, 0.2, 7), p.body, 0, 0.02, 0)
  part(j.hips, drum(0.2, 0.2, 0.06, 7), p.trim, 0, 0.1, 0)
  const [front, left, right, back] = j.skirt
  for (const f of [front, back]) part(f, wedge([0.16, 0.03], [0.24, 0.04], 0.2), p.body, 0, -0.09, 0)
  // The satchel hangs from the left hip on a strap over the right shoulder.
  part(left, box(0.32, 0.26, 0.15), p.bone, 0, -0.14, 0.08)
  part(left, box(0.34, 0.11, 0.17), p.trim, 0, -0.05, 0.08)
  part(left, box(0.07, 0.07, 0.04), p.glow, 0, -0.12, 0.17)
  part(right, wedge([0.1, 0.03], [0.2, 0.04], 0.16), p.body, 0, -0.07, 0)
  part(j.chest, drum(0.24, 0.16, 0.48, 7).scale(1, 1, 0.68), p.body, 0, 0.26, 0)
  part(j.chest, drum(0.255, 0.2, 0.2, 7).scale(1, 1, 0.7), p.trim, 0, 0.42, 0)
  for (const z of SIDES) part(j.chest, box(0.075, 0.66, 0.05), p.bone, 0.01, 0.28, z * 0.175, [-z * 0.06, 0, 0.72])
  part(j.chest, box(0.09, 0.09, 0.05), p.glow, -0.04, 0.34, 0.21)
  for (const s of SIDES) part(j.chest, ico(0.105), p.trim, s * 0.31, 0.47, 0)
  for (const [k, s] of LIMBS) {
    const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
    part(thigh, barrel(0.065, 0.1, THIGH), p.body, 0, 0, THIGH / 2)
    part(shin, barrel(0.05, 0.07, SHIN), p.body, 0, 0, SHIN / 2)
    for (const z of [0.14, 0.24, 0.34]) part(shin, barrel(0.075, 0.075, 0.05), p.trim, 0, 0, z)
    part(foot, wedge([0.13, 0.34], [0.1, 0.2], 0.12, [0, -0.06]), p.trim, 0, 0.06, 0.06)
    part(foot, plate([[-0.06, 0.08], [-0.16, 0.34], [-0.36, 0.44], [-0.3, 0.26], [-0.22, 0.12]], 0.035), p.cloth, s * 0.07, 0, 0, [0, -s * 0.35, 0])
    part(upper, barrel(0.05, 0.065, UPPER), p.bone, 0, 0, UPPER / 2)
    part(fore, barrel(0.055, 0.05, 0.3), p.body, 0, 0, 0.15)
    part(fore, barrel(0.07, 0.07, 0.07), p.trim, 0, 0, 0.26)
    part(fore, box(0.09, 0.09, 0.1), p.body, 0, 0, FORE)
  }
}

/** A wanderer in a long robe: sloping shoulders under a shawl, wide sleeves, a rope belt and a lantern. */
const pilgrimChest = (j: Joints, p: Paint) => {
  part(j.hips, drum(0.2, 0.26, 0.24, 8), p.bone, 0, 0, 0)
  part(j.hips, drum(0.225, 0.225, 0.07, 8), p.cloth, 0, 0.11, 0)
  const [front, left, right, back] = j.skirt
  // The robe falls to the shins, open at the front over a red one.
  part(front, wedge([0.3, 0.04], [0.2, 0.05], 0.6), p.cloth, 0, -0.28, -0.02)
  for (const s of SIDES) part(front, wedge([0.14, 0.05], [0.1, 0.06], 0.62), p.bone, s * 0.13, -0.29, 0.01, [0, 0, s * 0.06])
  for (const f of [left, right]) part(f, wedge([0.38, 0.05], [0.28, 0.06], 0.6), p.bone, 0, -0.28, 0)
  part(back, wedge([0.42, 0.05], [0.3, 0.06], 0.62), p.bone, 0, -0.29, 0)
  part(left, box(0.13, 0.17, 0.13), p.glow, 0.1, -0.26, 0.12)
  for (const y of [-0.16, -0.36]) part(left, box(0.17, 0.045, 0.17), p.body, 0.1, y, 0.12)
  part(j.chest, drum(0.25, 0.2, 0.44, 8).scale(1, 1, 0.75), p.bone, 0, 0.22, 0)
  // The shawl is one cone, so the shoulders slope where every other look has plates.
  part(j.chest, drum(0.12, 0.43, 0.32, 8).scale(1, 1, 0.72), p.cloth, 0, 0.45, 0)
  part(j.chest, drum(0.435, 0.45, 0.05, 8).scale(1, 1, 0.72), p.bone, 0, 0.285, 0)
  part(j.chest, box(0.1, 0.1, 0.06), p.glow, 0, 0.43, 0.2, [0, 0, Math.PI / 4])
  for (const [k] of LIMBS) {
    const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
    part(thigh, barrel(0.09, 0.12, THIGH), p.body, 0, 0, THIGH / 2)
    part(shin, barrel(0.06, 0.08, SHIN), p.cloth, 0, 0, SHIN / 2)
    part(foot, box(0.13, 0.08, 0.32), p.body, 0, 0.04, 0.07)
    part(upper, barrel(0.1, 0.08, UPPER, 7), p.bone, 0, 0, UPPER / 2)
    part(fore, barrel(0.155, 0.09, 0.3, 7), p.bone, 0, 0, 0.13)
    part(fore, barrel(0.158, 0.158, 0.04, 7), p.cloth, 0, 0, 0.29)
    part(fore, box(0.09, 0.09, 0.11), p.body, 0, 0, FORE)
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

/** On guns the wings are a pair of swept fins, high enough to break the outline, with a light between them. */
const fins = (gun: THREE.Group, p: Paint, rank: Rank, z: number, size: number) => {
  if (!rank) return
  const top = 0.1 + size + rank * 0.05
  for (const s of SIDES) part(gun, plate([[z + 0.22, 0.08], [z + 0.1, top], [z - 0.24 - rank * 0.05, top + 0.12], [z - 0.06, 0.08]], 0.05).rotateZ(-s * 0.55), p.edge, 0, 0.04, 0)
  part(gun, box(0.07, 0.07, 0.3 + rank * 0.06), p.glow, 0, 0.24, z)
}

const gun: GearSet['gun'] = {
  sidearm(gun, p, rank) {
    part(gun, box(0.1, 0.17, 0.5), metal(p, rank), 0, 0.02, 0.16)
    part(gun, box(0.06, 0.06, 0.46), p.glow, 0, 0.09, 0.24)
    part(gun, box(0.14, 0.12, 0.14), p.body, 0, 0, 0.42)
    fins(gun, p, rank, 0.06, 0.24)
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
    fins(gun, p, rank, 0.1, 0.3)
  },
  launcher(gun, p, rank) {
    part(gun, box(0.07, 0.18, 0.09), p.body, 0, -0.16, 0, [0.3, 0, 0])
    part(gun, barrel(0.16, 0.16, 1.1, 8), p.trim, 0, 0.05, 0.1)
    for (const z of [-0.38, 0.3]) part(gun, barrel(0.185, 0.185, 0.1, 8), p.body, 0, 0.05, z)
    part(gun, barrel(0.21, 0.18, 0.2, 8), metal(p, rank), 0, 0.05, 0.69)
    part(gun, barrel(0.15, 0.15, 0.04, 8), p.glow, 0, 0.05, 0.79)
    part(gun, box(0.07, 0.05, 0.4), p.glow, 0, 0.21, 0.0)
    fins(gun, p, rank, 0.3, 0.42)
  },
}

/** A plain full cloak to the calves. */
const wardenCloak: GearSet['cloak'] = { width: 0.27, flare: 0.15, length: 1.3, stiff: 0, lean: 0, weave: () => 'cloth' }

/** Not a cloak but a scarf: wound twice round the neck, with two long tails that fly out behind. */
const scarf: GearSet['cloak'] = {
  width: 0.11, flare: 0.16, length: 1.5, stiff: 0, lean: 0,
  weave(u, v) {
    // The tails part below the knot, and one is longer.
    if (v > 0.12 && Math.abs(u) < 0.16) return null
    if (u > 0 && v > 0.8) return null
    return (u > 0 ? v > 0.68 && v < 0.74 : v > 0.88 && v < 0.94) ? 'glow' : 'cloth'
  },
  mantle({ chest }, p) {
    part(chest, drum(0.15, 0.19, 0.1, 8), p.cloth, 0, 0.56, 0, [0.12, 0, 0])
    part(chest, drum(0.13, 0.16, 0.09, 8), p.cloth, 0, 0.64, 0, [-0.1, 0, 0])
    part(chest, box(0.16, 0.13, 0.12), p.cloth, 0, 0.55, -0.19)
  },
}

/** A short blanket thrown over the shoulders, striped at the hem and mended with a patch. */
const blanket: GearSet['cloak'] = {
  width: 0.36, flare: 0.22, length: 0.92, stiff: 0, lean: 0.1,
  weave(u, v) {
    if (v > 0.95 && Math.sin(u * 40) > 0) return null
    if ((v > 0.66 && v < 0.74) || v > 0.9) return 'bone'
    return Math.abs(u + 0.4) < 0.17 && Math.abs(v - 0.36) < 0.11 ? 'trim' : 'cloth'
  },
}

/** The three looks the game began with: humble next to the themed sets, and all carrying the same plain weapons. */
export const starters = {
  warden: {
    name: 'Warden',
    colors: { body: '#33293f', trim: '#cfd8e2', cloth: '#2f86a8', edge: '#ffffff', bone: '#e0b090', glow: '#58d6f5' },
    chest: wardenChest, cloak: wardenCloak, weapon, gun,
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
    colors: { body: '#2a2c46', trim: '#c3cbe6', cloth: '#eef0ff', edge: '#ffffff', bone: '#b98a62', glow: '#2ff5e0' },
    chest: courierChest, cloak: scarf, weapon, gun,
    helm({ head }, p) {
      part(head, new THREE.IcosahedronGeometry(0.17, 1).scale(0.92, 1.12, 1), p.body)
      part(head, box(0.25, 0.055, 0.12), p.glow, 0, 0.02, 0.12)
      part(head, box(0.035, 0.2, 0.32), p.trim, 0, 0.17, -0.06, [-0.45, 0, 0])
      for (const s of [-1, 1]) part(head, box(0.03, 0.26, 0.06), p.trim, s * 0.17, 0.12, -0.05, [-0.6, 0, 0])
    },
  },
  pilgrim: {
    name: 'Pilgrim',
    colors: { body: '#2c2e4c', trim: '#d9d6ea', cloth: '#a8322e', edge: '#ffffff', bone: '#e6cfa6', glow: '#ffb548' },
    chest: pilgrimChest, cloak: blanket, weapon, gun,
    helm({ head }, p) {
      part(head, new THREE.IcosahedronGeometry(0.14, 1), p.bone, 0, 0, 0.03)
      part(head, new THREE.ConeGeometry(0.22, 0.46, 8), p.cloth, 0, 0.07, -0.05, [-0.4, 0, 0])
      part(head, box(0.16, 0.035, 0.04), p.glow, 0, 0, 0.165)
    },
  },
} satisfies Record<string, GearSet>

