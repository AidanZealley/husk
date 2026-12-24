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
  colors: { body: '#161c2e', trim: '#41557c', edge: '#c4dcf4', cloth: '#2c4278', bone: '#dfe9f4', glow: '#74bcff', alloy: '#9db4d2', glass: '#3f78c8', spark: '#bfe4ff' },
  finish: { spark: 'arc' },
  body: { size: 1.1, broad: 1.04, bearing: { hipY: 0.05, lean: -0.05, nod: 0.03, spread: -0.03 } },

  helm({ head }, p) {
    // A dark face under a bell jar.
    part(head, drum(0.15, 0.12, 0.26, 8), p.body, 0, -0.03, 0.01)
    for (const s of SIDES) part(head, box(0.085, 0.04, 0.04), p.glow, s * 0.06, 0.0, 0.145, [0, s * 0.4, s * 0.25])
    lame(head, p.trim, p.edge, [0.2, 0.24, 0.24, 1.0, Math.PI * 2 - 1.0], [0, -0.02, -0.01])
    part(head, drum(0.24, 0.24, 0.06, 12), p.alloy, 0, 0.1, 0)
    part(head, ball(0.22).scale(1, 1.12, 1), p.glass, 0, 0.17, 0)
    for (const a of [0, 1, 2, 3]) part(head, box(0.03, 0.05, 0.27).translate(0, 0, 0).rotateX(-0.9).translate(0, 0.27, 0.16).rotateY(a * Math.PI / 2 + Math.PI / 4), p.alloy)
    insulator(head, p, 0.42, 0.13)
    part(head, drum(0.018, 0.03, 0.42, 5), p.alloy, 0, 0.74, 0)
    part(head, gem(0.07, 0.8, 1.5, 0.8), p.glow, 0, 0.98, 0)
    spark(head, p, [[0, 0.98, 0], [0.12, 0.86, 0.05], [0.08, 0.72, 0.03], [0.24, 0.56, 0.08]])
    spark(head, p, [[0, 0.98, 0], [-0.13, 0.9, 0], [-0.1, 0.76, -0.03], [-0.25, 0.62, -0.06]])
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
    for (const s of SIDES) part(j.chest, box(0.05, 0.36, 0.04), p.edge, s * 0.12, 0.36, 0.215, [-0.08, 0, -s * 0.38])
    part(j.chest, barrel(0.12, 0.13, 0.05, 10), p.alloy, 0, 0.36, 0.22)
    part(j.chest, ball(0.095, 10), p.glass, 0, 0.36, 0.25)
    // A tall collar that frames the jar from behind.
    part(j.chest, shell(0.4, 0.2, 0.4, Math.PI - 1.25, Math.PI + 1.25), p.cloth, 0, 0.72, 0.0)
    part(j.chest, shell(0.42, 0.4, 0.05, Math.PI - 1.28, Math.PI + 1.28, 0.06), p.edge, 0, 0.93, 0.0)
    part(j.chest, drum(0.13, 0.2, 0.12, 9), p.alloy, 0, 0.57, 0)

    for (const s of SIDES) {
      const [x, y] = [s * 0.52, 0.6]
      part(j.chest, drum(0.23, 0.13, 0.16, 9), p.trim, x, y - 0.2, 0, [0, 0, -s * 0.12])
      part(j.chest, drum(0.25, 0.24, 0.05, 10), p.edge, x, y - 0.12, 0, [0, 0, -s * 0.12])
      part(j.chest, ball(0.26), p.glass, x, y, 0)
      insulator(j.chest, p, y + 0.25, 0.12, 2)
      part(j.chest, spike(0.035, 0.2, 5), p.alloy, x, y + 0.42, 0)
      // The disc belongs to the insulator above it, so it is moved out over the dome.
      j.chest.children.slice(-3, -1).forEach((o) => { o.position.x = x })
      for (const a of [-0.9, 0.9, 2.7]) part(j.chest, horn([[0, -0.16, 0.2], [0, 0, 0.29], [0, 0.17, 0.21]], 0.035, 0.018, 4).rotateY(a * s), p.alloy, x, y, 0)
      const hoop = j.move(j.chest, (g, { t }) => g.rotation.set(0.45 * Math.sin(t * 0.7 + s), s * t * 1.5, 0.5 * s))
      hoop.position.set(x, y, 0)
      part(hoop, ring(0.37, 0.024, 20), p.edge)
      for (const e of SIDES) part(hoop, gem(0.05), p.glow, e * 0.37, 0, 0)

      // Glass rods that stand in the air behind, and are left behind a little when the hero runs.
      ;([[0.36, 1.02, -0.36, 0.2], [0.74, 0.98, -0.32, 0.5]] as const).forEach(([rx, ry, rz, lean], i) => {
        const lag = loose(46, 7, 0.3)
        const rod = j.move(j.chest, (g, m) => {
          const at = lag(m)
          g.position.set(s * rx + at.x, ry + 0.05 * Math.sin(m.t * 1.7 + i * 2 + s), rz + at.z)
          g.rotation.z = -s * (lean + 0.05 * Math.sin(m.t * 1.3 + i))
        })
        const h = i ? 0.2 : 0.25
        part(rod, ball(0.085, 9).scale(1, h / 0.085, 1), p.glass)
        part(rod, drum(0.05, 0.08, 0.06, 7), p.alloy, 0, -h, 0)
        part(rod, spike(0.045, 0.16, 5), p.alloy, 0, h + 0.05, 0)
        if (!i) spark(rod, p, [[0, h, 0], [s * 0.12, h * 0.5, 0.02], [s * 0.2, h * 0.7, 0], [s * 0.36, 0.05, 0]])
      })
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
      for (const [i, z] of [0.96, 1.03].entries()) part(hand, barrel(0.1 + i * 0.03, 0.07 + i * 0.03, 0.05, 9), p.bone, 0, 0, z)
      part(hand, ball(0.18), p.glass, 0, 0, 1.28)
      for (const s of SIDES) {
        part(hand, plate([[1.02, s * 0.05], [1.12, s * 0.3], [1.4, s * 0.4], [1.72, s * 0.3], [1.46, s * 0.3], [1.24, s * 0.22], [1.12, s * 0.05]], 0.07), p.alloy)
        part(hand, plate([[1.24, s * 0.3], [1.42, s * 0.44], [1.74, s * 0.3], [1.44, s * 0.38]], 0.05), p.edge)
      }
      part(hand, spike(0.05, 0.5, 5).rotateX(Math.PI / 2), p.alloy, 0, 0, 1.68)
      part(hand, gem(0.05, 0.8, 0.8, 1.6), p.glow, 0, 0, 1.9)
      const hoop = move(hand, (g, { t }) => g.rotation.set(0, 0, t * 2.2))
      hoop.position.z = 1.28
      part(hoop, ring(0.25, 0.022, 16).rotateX(1.1), p.edge)
      spark(hand, p, [[0, 0.3, 1.7], [0.02, 0.12, 1.62], [0, 0.16, 1.5], [0, 0, 1.44]])
      spark(hand, p, [[0, -0.3, 1.7], [-0.02, -0.16, 1.66], [0, -0.13, 1.52], [0, 0, 1.44]])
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
