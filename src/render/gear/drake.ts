import { belt, boots, gauntlets, knees } from './fittings'
import { forge } from './forge'
import { type KnightSet, LIMBS, SIDES } from './kit'

/** A young dragon worn whole. Its one big mark is the pale belly, from the breast to the tip of the tail. Everything else is plain red plate. */
export const drake: KnightSet = {
  // `trim` is the plate and `glass` the darker plate under it. `spark` is belly, horn and claw. `edge` and `alloy` are only on its weapons.
  colors: { body: '#140a0c', trim: '#6e121c', edge: '#e3c78c', alloy: '#b3925a', cloth: '#2e0a12', bone: '#060304', glass: '#2c080d', spark: '#cdb78f', glow: '#ffd48a', aura: '#a06cff' },
  finish: { glass: 'metal', spark: 'matte' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head, { origin: [0, 10, 0] })
    loft(p.bone, [[-124, 54, 62, 18], [-60, 78, 90, 4], [10, 88, 100, 0], [60, 84, 96, -6]])
    // The skull runs out into a snout that drops to a beak, so the mouth is a wedge from the side and never a box from the front.
    loft(p.trim, [[24, 100, 124, 4, 0, 46, 104], [58, 108, 130, -2, 0, 10, 82], [94, 96, 114, -16, 0, 0, 38], [130, 60, 72, -30], [148, 1, 2, -38]])
    loft(p.glass, [[-150, 24, 34, 44, 0, 0, 30], [-128, 66, 82, 24, 0, -10, 46], [-98, 88, 104, 8, 0, -40, 26]])
    loft(p.glass, [[-126, 90, 78, -48], [-50, 104, 88, -42], [44, 102, 98, -30]])
    sweep(p.trim, [[0, 30, 212, 4], [0, 60, 200, 17], [0, 104, 138, 20], [0, 146, 34, 20], [0, 152, -62, 15], [0, 104, -124, 2]])
    for (const s of SIDES) {
      // The dragon's own eyes, under heavy brows. The wearer's stay in the dark.
      sweep(p.glow, [[s * 52, 56, 150, 3], [s * 78, 68, 104, 14], [s * 97, 84, 52, 3]])
      sweep(p.trim, [[s * 34, 66, 176, 4], [s * 78, 94, 106, 19], [s * 106, 112, 34, 16], [s * 124, 130, -26, 0]])
      // Two fangs above and one below on each side, big enough to be seen as teeth.
      for (const [x, z, long] of [[70, 104, 44], [34, 168, 66]]) sweep(p.spark, [[s * x, 28, z, 15], [s * x, 28 - long * .6, z + 3, 10], [s * x * .94, 28 - long, z - 4, 0]])
      sweep(p.spark, [[s * 48, -100, 126, 13], [s * 50, -72, 130, 9], [s * 50, -48, 124, 0]])
      scale(p.trim, [[s * 82, -124, 42, 14, 12], [s * 96, -64, 26, 30, 44], [s * 102, 10, 26, 36, 48], [s * 98, 54, 22, 18, 22]])
      sweep(p.spark, [[s * 66, 92, 26, 36], [s * 108, 134, -30, 36], [s * 142, 160, -112, 28], [s * 154, 208, -196, 15], [s * 142, 276, -252, 0]])
      sweep(p.trim, [[s * 96, 0, -24, 34], [s * 138, 6, -90, 26], [s * 170, 30, -170, 0]])
    }
  },
  chest(j, p) {
    const { loft, scale, sweep } = forge(j.chest)
    loft(p.glass, [[-40, 178, 140], [70, 170, 134], [130, 180, 142], [200, 196, 150]])
    loft(p.trim, [[176, 202, 162, 0, 0, 92, 22], [262, 224, 180, 0, 0, 40, 26], [356, 246, 196, 0, 0, 0, 18], [440, 238, 164], [502, 178, 122], [530, 128, 112]])
    loft(p.glass, [[484, 152, 142, -2, 0, 24], [540, 126, 118, 2], [580, 138, 130, 4]])
    loft(p.trim, [[448, 268, 152, -14, 0, 0, 10], [520, 240, 136, -14], [566, 176, 126, -8], [584, 140, 122, -2]])
    // The belly: broad pale plates that shrink toward the tail, which hangs from the legs.
    for (const [y, w, h, z] of [[384, 118, 82, 214], [254, 104, 80, 204], [134, 88, 74, 178], [26, 78, 66, 160]])
      scale(p.spark, [[0, y - h, z - 6, w * .3, 8], [0, y - h * .62, z + 6, w * .82, 34], [0, y + h * .1, z + 6, w, 48], [0, y + h * .62, z - 8, w * .92, 44]])
    for (const [k, s] of LIMBS) {
      // One plate over the arm, one tall fin that leans back like a folded wing, and a horn below it.
      loft(p.glass, [[286, 100, 128, 0, s * 316, 44], [360, 112, 142, -4, s * 306], [440, 80, 104, -14, s * 284]])
      loft(p.trim, [[379, 154, 193, -2, s * 330, 48, 10], [470, 159, 190, -10, s * 344, 0, 8], [548, 120, 159, -34, s * 374], [640, 71, 110, -72, s * 417], [778, 1, 2, -132, s * 475]])
      sweep(p.spark, [[s * 440, 420, -6, 41], [s * 496, 436, -28, 34], [s * 552, 480, -54, 18], [s * 586, 550, -78, 0]])
      forge(j[`upper${k}`]).loft(p.glass, [[-250, 64, 70, 0, 0, 22, 6], [-170, 74, 82], [-80, 72, 80]])
    }
  },
  gloves(j, p) {
    gauntlets(j, p.trim, 1.83)
    // A cuff over the fist.
    for (const [k] of LIMBS) forge(j[`fore${k}`]).loft(p.trim, [[-372, 70, 78], [-300, 82, 90], [-190, 74, 80], [-150, 60, 66]])
  },
  legs(j, p) {
    belt(j, p.glass, p.spark, 200, 58)
    const tail = forge(j.skirt[0])
    for (let i = 0; i < 3; i++) {
      const y = -350 + i * 160, w = 44 + i * 13
      tail.scale(p.spark, [[0, y - 118, 44 + i * 3, i ? w * .3 : 1, 0], [0, y - 50, 56 + i * 3, w * .8, 24], [0, y + 40, 58 + i * 3, w, 32], [0, y + 100, 40 + i * 3, w * .9, 26]])
    }
    for (const s of SIDES) tail.scale(p.trim, [[s * 92, -330, 6, 2, 1], [s * 96, -200, 22, 40, 20], [s * 96, -20, 26, 62, 30], [s * 84, 84, 4, 60, 28]])
    for (const [k, s] of LIMBS) {
      const { loft } = forge(j[`thigh${k}`])
      loft(p.glass, [[-404, 78, 88, 6, 0, 22, 10], [-260, 96, 108, 8], [-40, 112, 126]])
      loft(p.trim, [[-300, 100, 120, 4, s * 18, 62, 16], [-190, 114, 136, 0, s * 20, 20, 14], [-60, 112, 130, -4, s * 14]])
    }
    knees(j, p.trim, 1.83)
  },
  boots(j, p) {
    boots(j, p.glass, p.bone)
    for (const [k] of LIMBS) {
      const shin = forge(j[`shin${k}`]), foot = forge(j[`foot${k}`])
      shin.loft(p.trim, [[-406, 62, 76, -2, 0, 24, 18], [-290, 68, 84, -6, 0, 0, 26], [-160, 86, 100, -11, 0, 0, 30], [-60, 82, 92]])
      shin.loft(p.trim, [[-440, 84, 104, 6, 0, 0, 10], [-330, 78, 94, -4], [-250, 72, 88, -8]])
      foot.loft(p.trim, [[34, 82, 172, 58], [76, 80, 156, 54], [124, 64, 104, 20], [160, 56, 66]])
      for (const x of [-32, 32]) foot.sweep(p.spark, [[x * .7, 104, 90, 6], [x, 74, 172, 16], [x * 1.05, 38, 236, 12], [x * 1.05, 12, 268, 0]])
    }
  },
  cloak: { width: .22, flare: .17, length: 1.3, stiff: .1, lean: .04, weave: (u, v) => (v > .97 - .15 * Math.abs(Math.sin(u * Math.PI * 1.8)) ? null : 'cloth') },
  arms: {
    polearm(j, p) {
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.body, [[-1096, 0, 0], [-1040, 32, 32], [1070, 30, 30], [1190, 54, 50]], p.edge)
      loft(p.trim, [[946, 41, 38], [1120, 75, 52], [1280, 42, 34]], p.edge)
      loft(p.edge, [[1080, 35, 12], [1283, 133, 19, 0, 33], [1530, 123, 17, 0, 58], [1780, 62, 9, 0, 3], [1900, 0, 0, 0, -96]], undefined, 8)
      loft(p.trim, [[1050, 33, 28], [1290, 112, 32, 0, 28], [1540, 94, 27, 0, 47], [1780, 45, 12], [1888, 0, 0, 0, -90]], undefined, 8)
      sweep(p.alloy, [[0, 1030, 0, 33], [-94, 1155, 0, 47], [-157, 1223, 0, 34], [-199, 1390, 0, 0]])
    },
    // A long throat, no thicker than a forearm, that opens into jaws.
    launcher(j, p) {
      const { sweep } = forge(j)
      sweep(p.body, [[0, -107, -37, 34], [0, 50, 0, 40]])
      sweep(p.glass, [[0, 84, -440, 0], [0, 84, -436, 46], [0, 88, -300, 70], [0, 92, 380, 64], [0, 92, 640, 56]], 12)
      for (const z of [-250, -110, 30]) sweep(p.trim, [[0, 90, z, 82], [0, 90, z + 60, 80], [0, 90, z + 120, 66]], 10)
      sweep(p.trim, [[0, 92, 540, 60], [0, 92, 660, 78], [0, 92, 740, 92], [0, 92, 742, 66]], 12)
      sweep(p.bone, [[0, 92, 741, 68], [0, 92, 700, 0]], 12)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2, [x, y] = [Math.cos(a), Math.sin(a)]
        sweep(p.edge, [[x * 80, 92 + y * 80, 700, 13], [x * 88, 92 + y * 88, 752, 10], [x * 74, 92 + y * 74, 804, 0]], 5)
      }
      sweep(p.edge, [[0, 170, -200, 2], [0, 182, 0, 10], [0, 164, 420, 8], [0, 150, 600, 2]], 6)
    },
  },
}
