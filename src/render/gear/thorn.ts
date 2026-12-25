import { box, part } from '../parts'
import { barrel, drum, FORE, type GearSet, gem, horn, ico, LIMBS, plate, SHIN, SIDES, THIGH, UPPER, wedge } from './kit'
import { starters } from './starters'

const shield = (width: number, height: number) => plate([
  [-width, 0], [0, height * 0.35], [width, 0], [width * 0.8, -height * 0.5],
  [0, -height], [-width * 0.8, -height * 0.5],
], 0.045).rotateY(Math.PI / 2)

export const thorn: GearSet = {
  colors: { body: '#211e2b', trim: '#625d74', alloy: '#aaa3ba', edge: '#eee8fa', cloth: '#512f31', bone: '#392f43', glow: '#b59aff' },
  helm({ head }, p) {
    part(head, ico(0.168, 1, 1.05, 1.04), p.body, 0, 0.035)
    part(head, drum(0.13, 0.205, 0.14, 8), p.alloy, 0, 0.14)
    part(head, gem(0.12, 0.5, 1.4, 0.55), p.trim, 0, -0.025, 0.158)
    for (const s of SIDES) {
      part(head, box(0.14, 0.038, 0.045), p.glow, s * 0.08, 0.025, 0.186, [0, s * 0.44, s * 0.26])
      part(head, box(0.2, 0.035, 0.065), p.edge, s * 0.09, 0.082, 0.176, [0, s * 0.45, s * 0.32])
      part(head, wedge([0.045, 0.1], [0.11, 0.22], 0.19, [s * 0.035, -0.05]), p.trim, s * 0.12, -0.065, 0.085)
    }
  },
  chest(j, p) {
    part(j.chest, drum(0.3, 0.17, 0.5, 8).scale(1, 1, 0.74), p.body, 0, 0.26)
    for (const i of [0, 1, 2]) {
      const w = 0.16 + i * 0.048
      part(j.chest, shield(w, 0.15), i === 2 ? p.alloy : p.trim, 0, 0.22 + i * 0.116, 0.14 + i * 0.04)
    }
    part(j.chest, gem(0.105, 1.8, 1, 0.55), p.trim, 0, 0.425, 0.24)
    part(j.hips, drum(0.2, 0.23, 0.19, 8), p.body, 0, 0.025)
    part(j.hips, drum(0.215, 0.22, 0.075, 8), p.cloth, 0, 0.1)
    part(j.hips, gem(0.069), p.alloy, 0, 0.1, 0.21)
    for (const s of SIDES) {
      part(j.chest, box(0.042, 0.255, 0.035), p.cloth, s * 0.1, 0.14, 0.188, [0, 0, -s * 0.69])
      for (const i of [0, 1]) {
        const x = s * (0.43 - i * 0.06)
        const y = 0.41 + i * 0.11
        part(j.chest, drum(0.12, 0.235, 0.19), p.trim, x, y, 0, [0, 0, s * 0.39])
        part(j.chest, drum(0.233, 0.245, 0.032), p.edge, x + s * 0.039, y - 0.093, 0, [0, 0, s * 0.39])
      }
      part(j.chest, gem(0.14, 1.1, 1.3, 0.55), p.alloy, s * 0.4, 0.48, 0.174)
      const flap = j.skirt[s === 1 ? 1 : 2]
      part(flap, shield(0.15, 0.48), p.edge, 0, -0.06)
      part(flap, shield(0.13, 0.415), p.trim, 0, -0.06, 0.03)
      part(flap, gem(0.09, 1, 2, 0.5), p.body, 0, -0.21, 0.058)
    }
    part(j.chest, horn([[0.34, 0.53, 0], [0.49, 0.67, -0.03], [0.59, 0.87, -0.07], [0.61, 1.06, -0.1]], 0.118, 0.006), p.alloy)
    for (const [k] of LIMBS) {
      const shin = j[`shin${k}`], fore = j[`fore${k}`]
      part(j[`thigh${k}`], barrel(0.085, 0.115, THIGH), p.body, 0, 0, THIGH / 2)
      part(j[`upper${k}`], barrel(0.07, 0.095, UPPER), p.body, 0, 0, UPPER / 2)
      part(fore, barrel(0.063, 0.115, FORE), p.trim, 0, 0, FORE / 2)
      part(fore, barrel(0.08, 0.09, 0.055), p.alloy, 0, 0, FORE - 0.06)
      part(fore, box(0.12, 0.12, 0.13), p.body, 0, 0, FORE)
      part(shin, barrel(0.072, 0.115, SHIN), p.trim, 0, 0, SHIN / 2)
      part(shin, gem(0.135, 1, 0.58, 1.34), p.alloy, 0, 0.09, 0.035)
      part(shin, gem(0.06, 0.6, 0.62, 3), p.edge, 0, 0.094, 0.23)
      part(j[`foot${k}`], wedge([0.17, 0.34], [0.14, 0.2], 0.14, [0, -0.055]), p.body, 0, 0.07, 0.065)
    }
  },
  cloak: {
    width: 0.22, flare: 0.11, length: 0.94, stiff: 0.5, lean: 0.1,
    weave(u, v) {
      const hem = 1 - Math.abs(Math.abs(u) - 0.65) * 0.48
      if (v > hem) return null
      return v > hem - 0.055 ? 'alloy' : 'body'
    },
  },
  arms: starters.warden.arms,
}
