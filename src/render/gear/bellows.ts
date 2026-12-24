import * as THREE from 'three'
import { breath } from '../finish'
import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, lame, LIMBS, shaft, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'

/** Copper ribs along +Y with a fire behind them, from 0 up. */
const ribs = (at: THREE.Object3D, copper: THREE.Material, fire: THREE.Material, n: number, r: number, gap: number, sides = 9) => {
  for (let i = 0; i < n; i++) {
    const k = r * (1 - i * 0.05)
    part(at, drum(k * 0.86, k, gap * 0.52, sides), copper, 0, i * gap, 0)
    if (i < n - 1) part(at, drum(k * 0.74, k * 0.74, gap * 0.6, sides), fire, 0, (i + 0.5) * gap, 0)
  }
}

/** A foundry hand in the first whole suit they ever owned: soot, copper, and a chest that heaves like the forge. */
export const bellows: GearSet = {
  // Iron first and copper second: copper alone vanishes into the crypt's floor.
  colors: { body: '#1a2030', trim: '#b8643a', edge: '#e8a878', cloth: '#2a3044', bone: '#56607a', glow: '#ff7a24', aura: '#1fd0e8', alloy: '#48546e' },
  finish: { glow: 'ember' },
  body: { size: 1.03, broad: 1.1, bearing: { spread: 0.04, lean: 0.05, hipY: -0.02 } },

  helm({ head }, p) {
    part(head, drum(0.17, 0.2, 0.28, 8), p.alloy, 0, 0.02, 0)
    part(head, drum(0.1, 0.18, 0.07, 8), p.alloy, 0, 0.19, 0)
    part(head, drum(0.215, 0.215, 0.06, 8), p.trim, 0, 0.12, 0)
    // A tuyere for a mouth, with the fire showing at the end of it.
    part(head, barrel(0.065, 0.125, 0.19, 7), p.trim, 0, -0.06, 0.23, [0.2, 0, 0])
    part(head, barrel(0.05, 0.05, 0.03, 7), p.glow, 0, -0.08, 0.33, [0.2, 0, 0])
    for (const s of SIDES) part(head, barrel(0.05, 0.05, 0.06, 7), p.glow, s * 0.085, 0.05, 0.175, [0, s * 0.35, 0])
    // One crooked flue, because the camera mostly sees the top of the head.
    part(head, drum(0.05, 0.055, 0.16, 6), p.trim, -0.08, 0.28, -0.06, [0, 0, 0.18])
    part(head, drum(0.07, 0.07, 0.035, 6), p.edge, -0.094, 0.36, -0.06, [0, 0, 0.18])
  },

  chest(j, p) {
    part(j.hips, wedge([0.42, 0.34], [0.4, 0.3], 0.2), p.body, 0, 0, 0)
    part(j.hips, drum(0.25, 0.26, 0.09, 8).scale(1, 1, 0.82), p.alloy, 0, 0.1, 0)
    part(j.hips, box(0.15, 0.13, 0.06), p.trim, 0, 0.1, 0.21)
    const [front, left, right, back] = j.skirt
    part(front, wedge([0.24, 0.04], [0.26, 0.05], 0.46), p.cloth, 0, -0.21, 0.02)
    for (const f of [left, right]) {
      part(f, wedge([0.36, 0.05], [0.28, 0.07], 0.24), p.alloy, 0, -0.11, 0.03)
      part(f, box(0.38, 0.05, 0.075), p.bone, 0, -0.24, 0.03)
      part(f, wedge([0.32, 0.03], [0.32, 0.04], 0.3), p.cloth, 0, -0.32, 0)
    }
    for (const s of SIDES) part(back, wedge([0.19, 0.03], [0.14, 0.04], 0.5 + s * 0.05), p.cloth, s * 0.09, -0.26, 0)

    part(j.chest, wedge([0.36, 0.28], [0.56, 0.36], 0.44), p.body, 0, 0.26, 0)
    lame(j.chest, p.alloy, p.bone, [0.27, 0.33, 0.3, -1.25, 1.25], [0, 0.36, -0.06])
    lame(j.chest, p.alloy, p.alloy, [0.31, 0.27, 0.15, -1.1, 1.1], [0, 0.14, -0.04])
    lame(j.chest, p.alloy, p.bone, [0.26, 0.31, 0.32, Math.PI - 1.2, Math.PI + 1.2], [0, 0.34, 0.06])
    // A round firebox: one light in the middle of a plain dark chest.
    part(j.chest, barrel(0.135, 0.145, 0.06, 10), p.trim, 0, 0.36, 0.27)
    part(j.chest, barrel(0.095, 0.095, 0.03, 10), p.glow, 0, 0.36, 0.3)
    part(j.chest, drum(0.15, 0.22, 0.1, 8), p.alloy, 0, 0.57, 0)

    for (const s of SIDES) {
      part(j.chest, drum(0.17, 0.12, 0.12, 9), p.alloy, s * 0.38, 0.46, 0, [0, 0, -s * 0.7])
      const lung = j.move(j.chest, (g, { t }) => g.scale.set(1, 0.82 + 0.4 * breath(t), 1))
      lung.position.set(s * 0.42, 0.5, 0)
      lung.rotation.z = -s * 0.7
      ribs(lung, p.trim, p.glow, 4, 0.25, 0.095)
      part(lung, drum(0.11, 0.19, 0.05, 9), p.alloy, 0, 0.33, 0)
      part(lung, drum(0.05, 0.05, 0.06, 6), p.edge, 0, 0.37, 0)
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.12, 0.15, THIGH, 7), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.1, 0.1, SHIN, 7), p.body, 0, 0, SHIN / 2)
      part(shin, barrel(0.165, 0.125, 0.34, 7), p.alloy, 0, 0, 0.3)
      part(shin, barrel(0.17, 0.17, 0.05, 7), p.bone, 0, 0, 0.45)
      part(shin, drum(0.1, 0.13, 0.09, 7), p.alloy, 0, 0.09, 0.04)
      part(foot, wedge([0.24, 0.42], [0.2, 0.26], 0.15, [0, -0.06]), p.alloy, 0, 0.075, 0.07)
      part(foot, wedge([0.25, 0.14], [0.2, 0.08], 0.11, [0, -0.03]), p.bone, 0, 0.055, 0.23)
      part(upper, barrel(0.115, 0.12, UPPER, 7), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.155, 0.105, 0.28, 7), p.alloy, 0, 0, 0.16)
      part(fore, barrel(0.165, 0.165, 0.045, 7), p.trim, 0, 0, 0.29)
      part(fore, box(0.15, 0.15, 0.15), p.body, 0, 0, FORE)
    }
  },

  /** A scorched leather back-cloth, still smouldering at the hem. */
  cloak: {
    width: 0.27, flare: 0.12, length: 0.86, stiff: 0.1, lean: 0.05,
    weave(u, v) {
      const hem = 0.93 - 0.13 * Math.abs(Math.sin(u * 5 + 1)) + 0.05 * Math.sin(u * 23)
      if (v > hem) return null
      if (v > hem - 0.05) return Math.sin(u * 31) > 0.1 ? 'glow' : 'body'
      return Math.abs(Math.abs(u) - 0.8) < 0.09 ? 'bone' : 'cloth'
    },
  },

  arms: {
    /** Drop forge: two anvils with a bellows between them. */
    hammer(hand, p, move) {
      part(hand, shaft(-0.46, 1.0, 0.05, 7), p.body)
      for (const z of [-0.36, 0.3]) part(hand, shaft(z, z + 0.2, 0.066, 7), p.cloth)
      part(hand, barrel(0.085, 0.085, 0.09, 7), p.trim, 0, 0, -0.48)
      part(hand, barrel(0.1, 0.075, 0.12, 7), p.trim, 0, 0, 0.98)
      const head = move(hand, (g, { t }) => g.scale.set(1, 0.95 + 0.12 * breath(t), 1))
      head.position.z = 1.27
      for (let i = -1; i <= 1; i++) part(head, box(0.42, 0.055, 0.46), p.trim, 0, i * 0.115, 0)
      part(head, box(0.34, 0.3, 0.38), p.glow)
      for (const s of SIDES) {
        part(head, wedge([0.42, 0.46], [0.5, 0.56], 0.16), p.alloy, 0, s * 0.27, 0, [s > 0 ? 0 : Math.PI, 0, 0])
        part(head, wedge([0.51, 0.57], [0.47, 0.53], 0.07), p.bone, 0, s * 0.385, 0, [s > 0 ? 0 : Math.PI, 0, 0])
      }
    },
    /** Clinker: a slag pot with a grip on it. */
    launcher(gun, p, move) {
      part(gun, box(0.08, 0.18, 0.1), p.cloth, 0, -0.16, 0, [0.3, 0, 0])
      part(gun, barrel(0.13, 0.13, 0.34, 8), p.alloy, 0, 0.05, -0.26)
      part(gun, barrel(0.17, 0.12, 0.07, 8), p.trim, 0, 0.05, -0.43)
      const lung = move(gun, (g, { t }) => g.scale.set(1, 1, 0.92 + 0.16 * breath(t)))
      lung.position.set(0, 0.05, -0.06)
      lung.userData.limb = true
      for (let i = 0; i < 4; i++) part(lung, barrel(0.19, 0.17, 0.05, 9), p.trim, 0, 0, i * 0.1)
      part(lung, barrel(0.14, 0.14, 0.32, 9), p.glow, 0, 0, 0.15)
      part(gun, barrel(0.27, 0.17, 0.36, 9), p.alloy, 0, 0.05, 0.52)
      part(gun, barrel(0.29, 0.29, 0.06, 9), p.trim, 0, 0.05, 0.71)
      part(gun, barrel(0.24, 0.24, 0.04, 9), p.body, 0, 0.05, 0.73)
      part(gun, barrel(0.13, 0.13, 0.03, 9), p.glow, 0, 0.05, 0.75)
    },
  },
}
