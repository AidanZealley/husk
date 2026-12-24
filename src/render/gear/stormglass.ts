import * as THREE from 'three'
import { box, part } from '../parts'
import { ball, barrel, drum, FORE, type GearSet, gem, horn, lame, LIMBS, loose, type Paint, plate, ring, shaft, SHIN, shell, SIDES, spike, THIGH, UPPER, wedge } from './kit'

/** A stack of porcelain discs, like the ones that hold a power line off its mast. */
const insulator = (at: THREE.Object3D, p: Paint, y: number, r: number, n = 3) => {
  for (let i = 0; i < n; i++) part(at, drum(r * (0.72 - i * 0.14), r * (1 - i * 0.16), 0.045, 9), i % 2 ? p.alloy : p.bone, 0, y + i * 0.06, 0)
}
/** A crooked spark along points. */
const spark = (at: THREE.Object3D, p: Paint, path: [number, number, number][]) => part(at, horn(path, 0.03, 0.008, 3), p.spark)

/** A lightning-catcher: tall, robed and upright, with the last storm still going round in the glass. */
export const stormglass: GearSet = {
  colors: { body: '#121828', trim: '#33425f', edge: '#9db8d6', cloth: '#26376a', bone: '#c8d4e2', glow: '#74bcff', aura: '#b8f4ff', alloy: '#70829f', glass: '#1f4080', spark: '#cfeaff' },
  finish: { spark: 'arc' },
  body: { size: 1.07, broad: 1.04, bearing: { hipY: 0.05, lean: -0.05, nod: 0.03, spread: -0.03 } },

  helm({ head }, p) {
    // A deep iron hood with two slits of light in it, darker than the glass on either side.
    part(head, drum(0.15, 0.12, 0.26, 8), p.body, 0, -0.03, 0.01)
    for (const s of SIDES) part(head, box(0.095, 0.04, 0.04), p.glow, s * 0.065, 0.0, 0.15, [0, s * 0.4, s * 0.28])
    lame(head, p.trim, p.alloy, [0.19, 0.25, 0.28, 0.85, Math.PI * 2 - 0.85], [0, 0, -0.01])
    part(head, drum(0.05, 0.2, 0.2, 8), p.trim, 0, 0.23, -0.02, [-0.12, 0, 0])
    // A brow that comes to a point over the face, and one rod.
    part(head, wedge([0.3, 0.05], [0.12, 0.05], 0.13), p.alloy, 0, 0.14, 0.17, [-0.5, 0, 0])
    part(head, drum(0.075, 0.095, 0.05, 8), p.bone, 0, 0.33, -0.03)
    part(head, drum(0.016, 0.028, 0.28, 5), p.alloy, 0, 0.47, -0.03)
    part(head, gem(0.055, 0.8, 1.5, 0.8), p.glow, 0, 0.63, -0.03)
  },

  chest(j, p) {
    part(j.hips, drum(0.2, 0.25, 0.2, 8).scale(1, 1, 0.85), p.body, 0, 0, 0)
    part(j.hips, drum(0.235, 0.235, 0.075, 8).scale(1, 1, 0.85), p.alloy, 0, 0.11, 0)
    part(j.hips, gem(0.085, 1, 1.3, 0.6), p.glow, 0, 0.1, 0.21)
    // A bell of robes in two lengths, wide enough to hide the feet.
    j.skirt.forEach((f, i) => {
      const end = i === 0 || i === 3
      part(f, wedge([end ? 0.62 : 0.58, 0.05], [end ? 0.32 : 0.26, 0.05], 0.84), p.cloth, 0, -0.42, 0.0)
      part(f, box(end ? 0.64 : 0.6, 0.06, 0.07), p.edge, 0, -0.83, 0.0)
      part(f, wedge([end ? 0.46 : 0.42, 0.05], [end ? 0.32 : 0.28, 0.06], 0.4), p.trim, 0, -0.18, 0.045)
      part(f, box(end ? 0.48 : 0.44, 0.045, 0.07), p.edge, 0, -0.38, 0.045)
    })
    // A fork of light down the front panel and up the back.
    for (const f of [j.skirt[0], j.skirt[3]]) {
      part(f, box(0.045, 0.24, 0.05).translate(0, -0.12, 0).rotateZ(0.35), p.glow, -0.06, -0.42, 0.04)
      part(f, box(0.045, 0.24, 0.05).translate(0, -0.12, 0).rotateZ(-0.3), p.glow, 0.03, -0.6, 0.04)
    }

    part(j.chest, wedge([0.3, 0.24], [0.5, 0.3], 0.46), p.body, 0, 0.26, 0)
    lame(j.chest, p.trim, p.edge, [0.25, 0.21, 0.4, -1.15, 1.15], [0, 0.3, -0.02], [0, 0, 0], 0.035)
    lame(j.chest, p.trim, p.edge, [0.25, 0.21, 0.4, Math.PI - 1.15, Math.PI + 1.15], [0, 0.3, 0.02], [0, 0, 0], 0.035)
    for (const s of SIDES) part(j.chest, box(0.05, 0.36, 0.04), p.alloy, s * 0.12, 0.36, 0.215, [-0.08, 0, -s * 0.38])
    part(j.chest, gem(0.08, 1, 1.4, 0.6), p.glow, 0, 0.36, 0.25)
    // A collar that parts the hood from the glass behind it.
    part(j.chest, shell(0.34, 0.2, 0.26, Math.PI - 1.25, Math.PI + 1.25), p.body, 0, 0.68, 0.0)
    part(j.chest, shell(0.36, 0.34, 0.04, Math.PI - 1.28, Math.PI + 1.28, 0.06), p.alloy, 0, 0.82, 0.0)
    part(j.chest, drum(0.13, 0.2, 0.12, 9), p.alloy, 0, 0.57, 0)

    for (const s of SIDES) {
      const [x, y] = [s * 0.52, 0.6]
      part(j.chest, drum(0.23, 0.13, 0.16, 9), p.trim, x, y - 0.2, 0, [0, 0, -s * 0.12])
      part(j.chest, drum(0.25, 0.24, 0.05, 10), p.edge, x, y - 0.12, 0, [0, 0, -s * 0.12])
      part(j.chest, ball(0.26), p.glass, x, y, 0)
      // A dark cage and cap, so the glass is a window and not a ball.
      part(j.chest, drum(0.07, 0.17, 0.09, 9), p.trim, x, y + 0.23, 0)
      part(j.chest, spike(0.035, 0.2, 5), p.alloy, x, y + 0.36, 0)
      for (const a of [-0.9, 0.9, 2.7]) part(j.chest, horn([[0, -0.16, 0.2], [0, 0, 0.29], [0, 0.17, 0.21]], 0.045, 0.028, 4).rotateY(a * s), p.trim, x, y, 0)
      const hoop = j.move(j.chest, (g, { t }) => g.rotation.set(0.45 * Math.sin(t * 0.7 + s), s * t * 1.5, 0.5 * s))
      hoop.position.set(x, y, 0)
      part(hoop, ring(0.36, 0.022, 20), p.alloy)
      part(hoop, gem(0.05), p.glow, 0.36, 0, 0)

      // A conductor stands in the air behind each shoulder, and is left behind a little when the hero runs.
      const lag = loose(46, 7, 0.3)
      const rod = j.move(j.chest, (g, m) => {
        const at = lag(m)
        g.position.set(s * 0.44 + at.x, 0.92 + 0.05 * Math.sin(m.t * 1.7 + s), -0.36 + at.z)
        g.rotation.z = -s * (0.3 + 0.05 * Math.sin(m.t * 1.3))
      })
      part(rod, drum(0.022, 0.05, 0.5, 6), p.trim)
      for (const y of [-0.12, 0.0]) part(rod, drum(0.06, 0.085, 0.045, 8), p.bone, 0, y, 0)
      part(rod, gem(0.05, 0.8, 1.7, 0.8), p.glow, 0, 0.3, 0)
      spark(rod, p, [[0, 0.28, 0], [s * 0.1, 0.12, 0.08], [s * 0.04, -0.02, 0.16], [s * 0.1, -0.2, 0.3]])
    }
    for (const [k] of LIMBS) {
      const [thigh, shin, foot, upper, fore] = [j[`thigh${k}`], j[`shin${k}`], j[`foot${k}`], j[`upper${k}`], j[`fore${k}`]]
      part(thigh, barrel(0.1, 0.13, THIGH, 7), p.body, 0, 0, THIGH / 2)
      part(shin, barrel(0.09, 0.1, SHIN, 7), p.trim, 0, 0, SHIN / 2)
      part(foot, wedge([0.16, 0.38], [0.12, 0.2], 0.14, [0, -0.07]), p.trim, 0, 0.07, 0.06)
      part(upper, barrel(0.12, 0.13, UPPER, 7), p.cloth, 0, 0, UPPER / 2)
      // Bell sleeves.
      part(fore, barrel(0.2, 0.1, 0.32, 8), p.cloth, 0, 0, 0.14)
      part(fore, barrel(0.215, 0.205, 0.05, 8), p.edge, 0, 0, 0.3)
      part(fore, barrel(0.1, 0.09, 0.14, 7), p.alloy, 0, 0, 0.3)
      part(fore, box(0.11, 0.11, 0.13), p.body, 0, 0, FORE)
    }
  },

  /** A wide mantle to the heels, with a storm drawn down the middle of it. */
  cloak: {
    width: 0.36, flare: 0.34, length: 1.36, stiff: 0, lean: 0.05,
    weave(u, v) {
      const x = Math.abs(u)
      const hem = 1 - 0.2 * Math.max(0, 1 - Math.abs(x - 0.02) * 4) - 0.03 * Math.sin(u * 14)
      if (v > hem) return null
      if (x > 0.88 || v > hem - 0.05) return 'edge'
      const main = 0.16 * Math.sin(Math.floor(v * 9) * 2.4)
      const limb = v > 0.35 ? main + (v - 0.35) * 0.9 : 9
      const twig = v > 0.5 ? main - (v - 0.5) * 1.1 : 9
      if (v > 0.1 && Math.abs(u - main) < 0.075) return 'glow'
      if (Math.abs(u - limb) < 0.05 || Math.abs(u - twig) < 0.05) return 'glow'
      return 'cloth'
    },
  },

  arms: {
    /** Groundfall: a lightning rod with the strike still in it. */
    polearm(hand, p, move) {
      part(hand, shaft(-1.08, 1.06, 0.04, 6), p.trim)
      for (const z of [-0.95, -0.35, 0.3, 0.84]) part(hand, barrel(0.065, 0.065, 0.07, 7), p.edge, 0, 0, z)
      part(hand, barrel(0.02, 0.085, 0.16, 7).rotateY(Math.PI), p.alloy, 0, 0, -1.14)
      for (const [i, z] of [0.96, 1.03].entries()) part(hand, barrel(0.1 + i * 0.02, 0.07 + i * 0.02, 0.05, 9), p.bone, 0, 0, z)
      // Two dark prongs, open in the middle, with the strike held between them.
      for (const s of SIDES) {
        part(hand, plate([[1.02, s * 0.04], [1.14, s * 0.27], [1.42, s * 0.33], [1.86, s * 0.16], [1.5, s * 0.2], [1.26, s * 0.16], [1.14, s * 0.03]], 0.08), p.trim)
        part(hand, plate([[1.16, s * 0.285], [1.42, s * 0.36], [1.88, s * 0.16], [1.44, s * 0.3]], 0.055), p.edge)
      }
      const heart = move(hand, (g, { t }) => g.rotation.set(0, 0, t * 2.2))
      heart.position.z = 1.38
      part(heart, gem(0.075, 1, 1, 2), p.glow)
      spark(hand, p, [[0, 0.18, 1.72], [0.03, 0.05, 1.6], [0, 0.1, 1.5], [0, 0, 1.4]])
      spark(hand, p, [[0, -0.18, 1.72], [-0.03, -0.08, 1.64], [0, -0.1, 1.5], [0, 0, 1.4]])
    },
    /** Caught storm: a jar of weather, with its own two orbits. */
    catalyst(palm, p, move) {
      part(palm, drum(0.12, 0.07, 0.06, 9), p.trim, 0, -0.02, 0)
      part(palm, drum(0.135, 0.135, 0.035, 9), p.edge, 0, 0.02, 0)
      part(palm, ball(0.17), p.glass, 0, 0.17, 0)
      insulator(palm, p, 0.35, 0.09, 2)
      part(palm, spike(0.025, 0.14, 5), p.alloy, 0, 0.51, 0)
      for (const s of SIDES) {
        const hoop = move(palm, (g, { t }) => g.rotation.set(s * 0.6, s * t * 1.9, 0.4 * Math.sin(t)))
        hoop.position.y = 0.17
        part(hoop, ring(s > 0 ? 0.25 : 0.3, 0.02, 16), s > 0 ? p.edge : p.alloy)
        part(hoop, gem(0.04), p.glow, s > 0 ? 0.25 : 0.3, 0, 0)
      }
    },
  },
}
