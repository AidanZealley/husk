import { body } from './body'
import { drake } from './drake'
import { belt, boots, points } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

/**
 * Two calmer Drakes, to find out how much detail suits the game. Both drop the line work and tell plates apart by two reds.
 * `calm` keeps the ribs, but few and broad. `bold` has no ribs: a pale belly like a dragon's is its one big mark.
 */
const dragon = (cut: 'calm' | 'bold', big = 1): GearSet => ({
  ...drake,
  colors: { ...drake.colors, trim: '#6e121c', glass: '#2c080d' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head, { origin: [0, 10, 0] })
    loft(p.bone, [[-124, 54, 62, 18], [-60, 78, 90, 4], [10, 88, 100, 0], [60, 84, 96, -6]], undefined, 20)
    // The skull runs out into a snout that drops to a beak, so the mouth is a wedge from the side and never a box from the front.
    loft(p.trim, [[24, 100, 124, 4, 0, 46, 104], [58, 108, 130, -2, 0, 10, 82], [94, 96, 114, -16, 0, 0, 38], [130, 60, 72, -30], [148, 1, 2, -38]], undefined, 24)
    loft(p.glass, [[-150, 24, 34, 44, 0, 0, 30], [-128, 66, 82, 24, 0, -10, 46], [-98, 88, 104, 8, 0, -40, 26]], undefined, 22)
    loft(p.glass, [[-126, 90, 78, -48], [-50, 104, 88, -42], [44, 102, 98, -30]], undefined, 18)
    sweep(p.trim, [[0, 30, 212, 4], [0, 60, 200, 17], [0, 104, 138, 20], [0, 146, 34, 20], [0, 152, -62, 15], [0, 104, -124, 2]], 6)
    for (const s of SIDES) {
      sweep(p.glow, [[s * 52, 56, 150, 3], [s * 78, 68, 104, 14], [s * 97, 84, 52, 3]], 6)
      sweep(p.trim, [[s * 34, 66, 176, 4], [s * 78, 94, 106, 19], [s * 106, 112, 34, 16], [s * 124, 130, -26, 0]], 6)
      // Two fangs above and one below on each side, big enough to be seen as teeth.
      for (const [x, z, long] of [[70, 104, 44], [34, 168, 66]]) sweep(p.spark, [[s * x, 28, z, 15], [s * x, 28 - long * .6, z + 3, 10], [s * x * .94, 28 - long, z - 4, 0]], 6)
      sweep(p.spark, [[s * 48, -100, 126, 13], [s * 50, -72, 130, 9], [s * 50, -48, 124, 0]], 6)
      scale(p.trim, [[s * 82, -124, 42, 14, 12], [s * 96, -64, 26, 30, 44], [s * 102, 10, 26, 36, 48], [s * 98, 54, 22, 18, 22]])
      sweep(p.spark, [[s * 66, 92, 26, 36], [s * 108, 134, -30, 36], [s * 142, 160, -112, 28], [s * 154, 208, -196, 15], [s * 142, 276, -252, 0]], 8)
      sweep(p.trim, [[s * 96, 0, -24, 34], [s * 138, 6, -90, 26], [s * 170, 30, -170, 0]], 6)
    }
  },
  chest(j, p) {
    body(j, p)
    const { loft, scale, sweep } = forge(j.chest)
    loft(p.glass, [[-40, 178, 140], [70, 170, 134], [130, 180, 142], [200, 196, 150]])
    loft(p.trim, [[176, 202, 162, 0, 0, 92, 22], [262, 224, 180, 0, 0, 40, 26], [356, 246, 196, 0, 0, 0, 18], [440, 238, 164], [502, 178, 122], [530, 128, 112]], cut === 'calm' ? p.edge : undefined, 28)
    loft(p.glass, [[484, 152, 142, -2, 0, 24], [540, 126, 118, 2], [580, 138, 130, 4]], cut === 'calm' ? p.edge : undefined, 20)
    loft(p.trim, [[448, 268, 152, -14, 0, 0, 10], [520, 240, 136, -14], [566, 176, 126, -8], [584, 140, 122, -2]], undefined, 22)
    const tail = forge(j.skirt[0])
    if (cut === 'calm') {
      // Two broad ribs a side, from a breastbone as wide as a hand.
      for (const s of SIDES) for (const [y, w, r] of [[250, .94, 21], [366, 1, 24]] as const)
        sweep(p.spark, [[s * 8, y - 18, 206, r * .8], [s * 70 * w, y + 24, 202, r], [s * 142 * w, y + 50, 172, r * .85], [s * 206 * w, y + 44, 116, r * .5], [s * 236 * w, y + 24, 56, 0]], 7)
      scale(p.spark, [[0, 96, 184, 1, 0], [0, 190, 210, 34, 18], [0, 340, 226, 38, 20], [0, 450, 184, 24, 14], [0, 500, 140, 1, 0]])
      for (let i = 0; i < 3; i++) {
        const y = -350 + i * 160, w = 56 + i * 18
        tail.scale(i % 2 ? p.glass : p.trim, [[0, y - 130, 42 + i * 3, 1, 0], [0, y - 50, 54 + i * 3, w * .8, 28], [0, y + 50, 56 + i * 3, w, 36], [0, y + 118, 36 + i * 3, w * .9, 28]], i ? undefined : p.edge)
      }
    } else {
      // The belly: broad pale plates that shrink from the breast to the tip of the tail.
      for (const [y, w, h, z] of [[384, 118, 82, 214], [254, 104, 80, 204], [134, 88, 74, 178], [26, 78, 66, 160]])
        scale(p.spark, [[0, y - h, z - 6, w * .3, 8], [0, y - h * .62, z + 6, w * .82, 34], [0, y + h * .1, z + 6, w, 48], [0, y + h * .62, z - 8, w * .92, 44]])
      for (let i = 0; i < 3; i++) {
        const y = -350 + i * 160, w = 44 + i * 13
        tail.scale(p.spark, [[0, y - 118, 44 + i * 3, i ? w * .3 : 1, 0], [0, y - 50, 56 + i * 3, w * .8, 24], [0, y + 40, 58 + i * 3, w, 32], [0, y + 100, 40 + i * 3, w * .9, 26]])
      }
      for (const s of SIDES) tail.scale(p.trim, [[s * 92, -330, 6, 2, 1], [s * 96, -200, 22, 40, 20], [s * 96, -20, 26, 62, 30], [s * 84, 84, 4, 60, 28]])
    }
    for (const [k, s] of LIMBS) {
      // One plate over the arm, and one tall fin that leans back like a folded wing.
      loft(p.glass, [[286, 100, 128, 0, s * 316, 44], [360, 112, 142, -4, s * 306], [440, 80, 104, -14, s * 284]], cut === 'calm' ? p.edge : undefined, 18)
      loft(p.trim, [[392 - 60 * (big - 1), 126 * big, 158 * big, -2, s * 306 * (1 + (big - 1) * .35), 48, 10], [470, 130 * big, 156 * big, -10, s * 316 * (1 + (big - 1) * .4), 0, 8], [548, 98 * big, 130 * big, -34, s * 340 * (1 + (big - 1) * .45)], [640, 58 * big, 90 * big, -72, s * 376 * (1 + (big - 1) * .5)], [752 + 120 * (big - 1), 1, 2, -132, s * 420 * (1 + (big - 1) * .6)]], undefined, 20)
      // The ridge of the fin, and one horn below it.
      if (cut === 'calm') sweep(p.spark, [[s * 418, 420, 70, 6], [s * 440, 500, 30, 17], [s * 424, 600, -30, 14], [s * 420, 752, -132, 0]], 6)
      { const o = 180 * (big - 1); sweep(p.spark, [[s * (400 + o), 420, -6, 34 * big], [s * (456 + o), 436, -28, 28 * big], [s * (512 + o), 480, -54, 15 * big], [s * (546 + o), 550, -78, 0]], 7) }
      const arm = forge(j[`upper${k}`])
      arm.loft(p.glass, [[-250, 64, 70, 0, 0, 22, 6], [-170, 74, 82], [-80, 72, 80]], undefined, 16)
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(p.glass, [[-404, 78, 88, 6, 0, 22, 10], [-260, 96, 108, 8], [-40, 112, 126]])
      thigh.loft(p.trim, [[-300, 100, 120, 4, s * 18, 62, 16], [-190, 114, 136, 0, s * 20, 20, 14], [-60, 112, 130, -4, s * 14]], cut === 'calm' ? p.edge : undefined, 18)
      const shin = forge(j[`shin${k}`])
      shin.loft(p.trim, [[-406, 62, 76, -2, 0, 24, 18], [-290, 68, 84, -6, 0, 0, 26], [-160, 86, 100, -11, 0, 0, 30], [-60, 82, 92]])
      if (big > 1) {
        // A cuff over the fist and a cap over the boot.
        forge(j[`fore${k}`]).loft(p.trim, [[-372, 70, 78, 0, 0, 0, 0], [-300, 82, 90], [-190, 74, 80], [-150, 60, 66]], undefined, 16)
        shin.loft(p.trim, [[-440, 84, 104, 6, 0, 0, 10], [-330, 78, 94, -4], [-250, 72, 88, -8]], undefined, 16)
        forge(j[`foot${k}`]).loft(p.trim, [[34, 82, 172, 58], [76, 80, 156, 54], [124, 64, 104, 20], [160, 56, 66]], undefined, 16)
      }
      const foot = forge(j[`foot${k}`])
      for (const x of [-32, 32]) foot.sweep(p.spark, [[x * .7, 104, 90, 6], [x, 74, 172, 16], [x * 1.05, 38, 236, 12], [x * 1.05, 12, 268, 0]], 6)
    }
    boots(j, p.glass, p.bone, 200)
    points(j, p.trim, cut === 'calm' ? p.edge : p.trim, 1.5 * big)
    belt(j, p.glass, cut === 'calm' ? p.edge : p.spark, 200, 58)
  },
})
export const calm = dragon('calm')
export const bold = dragon('bold')
export const block = dragon('bold', 1.22)
