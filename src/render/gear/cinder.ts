import { box, part } from '../parts'
import { barrel, drum, facet, FORE, type GearSet, gem, horn, LIMBS, plate, shaft, SHIN, SIDES, spike, THIGH, UPPER, wedge } from './kit'
import * as THREE from 'three'

/** Three bars of a furnace grate, standing on a face that looks along +Z. */
const grate = (parent: THREE.Object3D, glow: THREE.Material, x: number, y: number, z: number, h: number, gap: number, w = 0.045, turn: [number, number, number] = [0, 0, 0]) => {
  const face = new THREE.Group()
  face.position.set(x, y, z)
  face.rotation.set(...turn)
  parent.add(face)
  face.updateMatrix()
  for (const i of [-1, 0, 1]) part(parent, box(w, h, 0.03).translate(i * gap, 0, 0).applyMatrix4(face.matrix), glow)
  face.removeFromParent()
}

/** A furnace knight: square, heavy and wide, with fire behind every grate. */
export const cinder: GearSet = {
  name: 'Cinder',
  colors: { body: '#15141b', trim: '#383745', edge: '#8f8e9c', cloth: '#a32a2c', bone: '#cdb18c', glow: '#ff6410' },

  helm({ head }, p) {
    part(head, wedge([0.32, 0.34], [0.27, 0.28], 0.3), p.trim, 0, 0.02, 0)
    part(head, wedge([0.24, 0.2], [0.32, 0.34], 0.1), p.body, 0, -0.17, 0.01)
    part(head, wedge([0.29, 0.3], [0.14, 0.22], 0.09), p.trim, 0, 0.21, -0.01)
    // A crest from brow to nape, because the camera mostly sees the top of the head.
    part(head, wedge([0.05, 0.4], [0.04, 0.22], 0.13), p.edge, 0, 0.27, -0.02)
    part(head, box(0.25, 0.055, 0.04), p.glow, 0, 0.03, 0.165)
    part(head, box(0.055, 0.25, 0.04), p.glow, 0, 0, 0.17)
    for (const s of SIDES) part(head, box(0.04, 0.2, 0.2), p.edge, s * 0.165, -0.02, -0.02)
  },

  chest(j, p) {
    part(j.hips, wedge([0.4, 0.3], [0.36, 0.26], 0.18), p.body, 0, 0.02, 0)
    part(j.hips, box(0.46, 0.09, 0.34), p.edge, 0, 0.1, 0)
    part(j.hips, box(0.15, 0.14, 0.05), p.trim, 0, 0.1, 0.17)
    const [front, left, right, back] = j.skirt
    for (const f of [left, right]) {
      part(f, wedge([0.36, 0.05], [0.28, 0.07], 0.3), p.trim, 0, -0.15, 0.02)
      part(f, box(0.38, 0.05, 0.07), p.edge, 0, -0.31, 0.02)
    }
    part(front, box(0.2, 0.52, 0.04), p.cloth, 0, -0.26, 0)
    part(front, facet(new THREE.ConeGeometry(0.14, 0.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.2)), p.cloth, 0, -0.6, 0, [Math.PI, 0, 0])
    for (const s of SIDES) part(back, box(0.14, 0.5 + s * 0.05, 0.04), p.cloth, s * 0.09, -0.26, 0)

    part(j.chest, wedge([0.36, 0.26], [0.62, 0.38], 0.36), p.trim, 0, 0.32, 0)
    part(j.chest, wedge([0.34, 0.25], [0.36, 0.26], 0.16), p.body, 0, 0.08, 0)
    part(j.chest, wedge([0.46, 0.36], [0.26, 0.24], 0.1), p.edge, 0, 0.54, 0)
    part(j.chest, barrel(0.16, 0.18, 0.08, 8), p.edge, 0, 0.32, 0.18)
    grate(j.chest, p.glow, 0, 0.32, 0.23, 0.2, 0.075)
    part(j.chest, wedge([0.36, 0.1], [0.3, 0.08], 0.36), p.trim, 0, 0.34, -0.19)
    grate(j.chest, p.glow, 0, 0.34, -0.25, 0.24, 0.085, 0.05)
    for (const s of SIDES) {
      // Slabs, not domes: the straight top edge is what says Cinder from across the room.
      const tilt = -s * 0.22
      part(j.chest, wedge([0.4, 0.5], [0.34, 0.38], 0.26), p.trim, s * 0.47, 0.54, 0, [0, 0, tilt])
      part(j.chest, box(0.44, 0.06, 0.54), p.edge, s * 0.45, 0.42, 0, [0, 0, tilt])
      grate(j.chest, p.glow, s * 0.47, 0.55, 0.225, 0.15, 0.1, 0.05, [-0.2, 0, tilt])
      grate(j.chest, p.glow, s * 0.47, 0.55, -0.225, 0.15, 0.1, 0.05, [0.2, 0, tilt])
      grate(j.chest, p.glow, s * 0.665, 0.51, 0, 0.13, 0.12, 0.05, [0, Math.PI / 2, tilt])
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.095, 0.125, THIGH), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.07, 0.08, SHIN), p.body, 0, 0, SHIN / 2)
      part(shin, barrel(0.145, 0.105, 0.36, 4).rotateZ(Math.PI / 4), p.trim, 0, 0, 0.28)
      part(shin, gem(0.13, 0.9, 0.8, 1.1), p.edge, 0, 0.07, 0.03)
      part(shin, box(0.05, 0.04, 0.16), p.glow, 0, 0.105, 0.27)
      part(foot, wedge([0.2, 0.38], [0.17, 0.26], 0.13, [0, -0.05]), p.trim, 0, 0.065, 0.06)
      part(upper, barrel(0.08, 0.09, UPPER), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.06, 0.065, FORE), p.body, 0, 0, FORE / 2)
      part(fore, barrel(0.125, 0.095, 0.26, 4).rotateZ(Math.PI / 4), p.trim, 0, 0, 0.18)
      part(fore, box(0.05, 0.04, 0.17), p.glow, 0, 0.095, 0.18)
      part(fore, box(0.12, 0.12, 0.12), p.body, 0, 0, FORE)
    }
  },

  /** A short mantle split up the middle, so the furnace on the back still shows. */
  cloak: {
    width: 0.32, flare: 0.16, length: 0.95, stiff: 0, lean: 0,
    weave(u, v) {
      const tail = Math.abs(u)
      const gap = 0.16 + v * 0.3
      const hem = 0.98 - 0.16 * Math.abs(Math.sin(u * 9)) - (u > 0 ? 0.2 : 0)
      if (tail < gap && v > 0.1) return null
      if (v > hem) return null
      return v > hem - 0.09 ? 'glow' : 'cloth'
    },
    mantle({ chest }, p) {
      // A scarf wound round the neck.
      part(chest, drum(0.18, 0.25, 0.1, 8).scale(1, 1, 0.9), p.cloth, 0, 0.6, 0, [0.1, 0, 0.06])
      part(chest, drum(0.15, 0.2, 0.08, 8), p.cloth, 0, 0.66, -0.01, [-0.1, 0, -0.08])
    },
  },

  weapon: {
    blade(hand, p, rank) {
      part(hand, shaft(-0.3, 0.16), p.cloth)
      part(hand, gem(0.09), rank ? p.glow : p.edge, 0, 0, -0.35)
      part(hand, box(0.13, 0.2, 0.18), p.trim, 0, 0, 0.24)
      part(hand, gem(0.09 + rank * 0.025, 1.1), p.glow, 0, 0, 0.26)
      // Horn hooks for a guard, which grow with rank.
      const reach = 0.22 + rank * 0.09
      for (const s of SIDES) part(hand, horn([[0, s * 0.08, 0.24], [0, s * reach, 0.2], [0, s * (reach + 0.1), 0.38 + rank * 0.08]], 0.065, 0.01), p.bone)
      part(hand, plate([[0.3, -0.12], [1.35, -0.17], [1.52, -0.13], [1.9, 0.1], [1.5, 0.15], [0.3, 0.12]], 0.085), p.trim)
      part(hand, plate([[0.42, -0.2], [1.35, -0.22], [1.88, 0.06], [1.35, -0.13], [0.42, -0.1]], 0.05), rank > 1 ? p.glow : p.edge)
      part(hand, box(0.1, 0.055, 0.95 + rank * 0.1), p.glow, 0, 0.0, 0.85)
      if (rank) for (const z of [0.6, 0.9, 1.2].slice(0, 1 + rank)) part(hand, horn([[0, 0.1, z], [0, 0.24, z + 0.02], [0, 0.3, z + 0.18]], 0.05, 0.008), p.bone)
    },
    hammer(hand, p, rank) {
      part(hand, shaft(-0.45, 0.98, 0.05), p.body)
      part(hand, gem(0.09), p.edge, 0, 0, -0.48)
      for (const z of [-0.25, 0.35]) part(hand, shaft(z, z + 0.14, 0.065), p.cloth)
      part(hand, box(0.3, 0.5, 0.36), p.glow, 0, 0, 1.25)
      // The fire shows between the cage bars.
      for (const x of SIDES) for (const z of [1.09, 1.25, 1.41]) part(hand, box(0.07, 0.5, 0.075), p.trim, x * 0.155, 0, z)
      for (const s of SIDES) {
        part(hand, wedge([0.48, 0.56], [0.42, 0.48], 0.24), p.trim, 0, s * 0.36, 1.25, [s > 0 ? 0 : Math.PI, 0, 0])
        part(hand, box(0.52, 0.06, 0.6), p.edge, 0, s * 0.26, 1.25)
        if (rank) part(hand, horn([[0, s * 0.42, 1.0], [0, s * 0.62, 0.86], [0, s * (0.7 + rank * 0.05), 0.6]], 0.09, 0.012), p.bone)
        if (rank > 1) part(hand, box(0.3, 0.04, 0.36), p.glow, 0, s * 0.49, 1.25)
      }
      if (rank > 1) part(hand, spike(0.12, 0.3).rotateX(Math.PI / 2), p.bone, 0, 0, 1.65)
    },
    polearm(hand, p, rank) {
      part(hand, shaft(-1.08, 1.05, 0.042), p.body)
      part(hand, spike(0.08, 0.18).rotateX(-Math.PI / 2), p.edge, 0, 0, -1.14)
      for (const z of [-0.5, 0.2]) part(hand, shaft(z, z + 0.16, 0.058), p.cloth)
      part(hand, box(0.12, 0.16, 0.2), p.trim, 0, 0, 1.02)
      part(hand, gem(0.08 + rank * 0.02, 1.2), p.glow, 0, 0, 1.04)
      part(hand, plate([[1.08, -0.08], [1.18, -0.3], [1.9, 0], [1.18, 0.3], [1.08, 0.08]], 0.08), p.trim)
      part(hand, plate([[1.14, -0.36], [1.24, -0.32], [1.9, -0.01], [1.24, -0.22]], 0.05), rank > 1 ? p.glow : p.edge)
      part(hand, plate([[1.14, 0.36], [1.24, 0.22], [1.9, 0.01], [1.24, 0.32]], 0.05), rank > 1 ? p.glow : p.edge)
      part(hand, box(0.1, 0.06, 0.5), p.glow, 0, 0, 1.38)
      for (const s of SIDES) part(hand, horn([[0, s * 0.06, 0.98], [0, s * (0.24 + rank * 0.06), 0.9], [0, s * (0.32 + rank * 0.08), 0.68]], 0.055, 0.01), p.bone)
    },
  },

  gun: {
    sidearm(gun, p, rank) {
      part(gun, box(0.08, 0.2, 0.1), p.cloth, 0, -0.08, -0.02, [0.3, 0, 0])
      part(gun, box(0.13, 0.15, 0.46), p.trim, 0, 0.06, 0.18)
      part(gun, box(0.15, 0.06, 0.3), p.glow, 0, 0.07, 0.22)
      part(gun, box(0.16, 0.17, 0.07), p.edge, 0, 0.05, 0.42)
      part(gun, horn([[0, 0.12, 0.08], [0, 0.22 + rank * 0.03, -0.04], [0, 0.2 + rank * 0.08, -0.24 - rank * 0.06]], 0.05 + rank * 0.01, 0.01), p.bone)
      if (rank) for (const s of SIDES) part(gun, horn([[s * 0.06, 0.08, 0.36], [s * 0.28, 0.18, 0.34], [s * 0.32, 0.42 + rank * 0.05, 0.14]], 0.065, 0.014), p.bone)
      if (rank > 1) part(gun, horn([[0, 0.12, 0.28], [0, 0.26, 0.24], [0, 0.34, 0.06]], 0.05, 0.01), p.bone)
    },
    rifle(gun, p, rank) {
      part(gun, wedge([0.08, 0.1], [0.08, 0.14], 0.2), p.bone, 0, -0.02, -0.34)
      part(gun, box(0.07, 0.08, 0.3), p.body, 0, 0.02, -0.18)
      part(gun, box(0.07, 0.18, 0.08), p.cloth, 0, -0.09, 0, [0.3, 0, 0])
      part(gun, box(0.12, 0.17, 0.44), p.trim, 0, 0.05, 0.12)
      part(gun, box(0.14, 0.06, 0.26), p.glow, 0, 0.06, 0.14)
      part(gun, box(0.1, 0.1, 0.44), p.body, 0, 0.03, 0.5)
      part(gun, shaft(0.6, 1.05, 0.045), p.edge, 0, 0.05, 0)
      part(gun, box(0.12, 0.12, 0.12), p.trim, 0, 0.05, 0.98)
      part(gun, box(0.06, 0.05, 0.22), p.edge, 0, 0.18, 0.12)
      if (rank) part(gun, horn([[0, 0.08, 0.86], [0, 0.36, 0.84], [0, 0.54, 0.5]], 0.085, 0.014), p.bone)
      if (rank) part(gun, box(0.11, 0.05, 0.4), p.glow, 0, 0.06, 0.74)
      if (rank > 1) {
        part(gun, horn([[0, 0.12, 0.52], [0, 0.34, 0.46], [0, 0.44, 0.2]], 0.07, 0.01), p.bone)
        part(gun, horn([[0, 0.02, 0.78], [0, -0.12, 0.84], [0, -0.13, 1.02]], 0.045, 0.01), p.bone)
      }
    },
    launcher(gun, p, rank) {
      part(gun, box(0.08, 0.18, 0.09), p.cloth, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, barrel(0.17, 0.17, 1.1, 8), p.trim, 0, 0.06, 0.18)
      part(gun, barrel(0.19, 0.19, 0.12, 8), p.body, 0, 0.06, -0.38)
      part(gun, barrel(0.23, 0.2, 0.2, 8), p.edge, 0, 0.06, 0.68)
      part(gun, barrel(0.17, 0.17, 0.05, 8), p.glow, 0, 0.06, 0.78)
      for (const a of [-1, 0, 1]) part(gun, box(0.06, 0.05, 0.36).translate(0, 0.17, 0).rotateZ(a * 0.8), p.glow, 0, 0.06, 0.2)
      part(gun, horn([[0, 0.2, 0.44], [0, 0.38, 0.34], [0, 0.42 + rank * 0.06, 0.08 - rank * 0.08]], 0.07, 0.012), p.bone)
      // The muzzle grows a jaw.
      if (rank) for (const s of SIDES) part(gun, horn([[s * 0.16, 0.06, 0.54], [s * 0.48, 0.12, 0.66], [s * 0.4, 0.14, 1.06]], 0.085, 0.014), p.bone)
      if (rank > 1) {
        part(gun, horn([[0, -0.1, 0.56], [0, -0.26, 0.7], [0, -0.2, 0.98]], 0.06, 0.012), p.bone)
        part(gun, horn([[0, 0.22, -0.1], [0, 0.36, -0.2], [0, 0.4, -0.42]], 0.055, 0.012), p.bone)
      }
    },
  },
}
