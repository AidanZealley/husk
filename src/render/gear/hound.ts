import { belt, boots, gauntlets, knees, tabard } from './fittings'
import { forge } from './forge'
import { type KnightSet, LIMBS, SIDES } from './kit'

/** A war dog: rust-brown iron strapped over tawny hide, with the hide showing between. Its one big mark is the wolf's head. */
export const hound: KnightSet = {
  // `trim` is the iron and `alloy` the darker iron under it. `glass` is the hide. `edge` is worn iron, `spark` tooth and claw, and `bone` the dark in the jaw.
  colors: { body: '#17100b', trim: '#66503f', edge: '#b9a68c', alloy: '#382d27', cloth: '#55311a', bone: '#080506', glass: '#683a1b', spark: '#d8c8a4', glow: '#ffb02e', aura: '#62e8c6' },
  finish: { glass: 'matte', spark: 'matte' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head, { origin: [0, 14, 12] })
    // Along the muzzle: distance ahead, half-height, half-width, and how high its middle is.
    const snout = forge(head, { blade: true })
    loft(p.bone, [[-126, 56, 70, 14], [-60, 90, 108], [40, 96, 116], [96, 62, 80]])
    // Skull and nape.
    loft(p.trim, [[20, 112, 134, -10], [72, 110, 128, -14, 0, 0, 10], [118, 78, 98, -24], [150, 1, 2, -34]])
    loft(p.alloy, [[-118, 92, 78, -48], [-40, 108, 94, -44], [40, 106, 102, -34]])
    // A long upper jaw over a shorter lower one, parted enough to show the dark and the teeth.
    snout.loft(p.trim, [[60, 60, 92, 0, 40], [140, 52, 70, 0, 22], [226, 38, 50, 0, 4], [286, 26, 36, 0, -4], [292, 0, 0, 0, -4]])
    snout.loft(p.alloy, [[40, 28, 84, 0, -86], [140, 24, 60, 0, -102], [226, 15, 38, 0, -104], [236, 0, 0, 0, -102]])
    scale(p.bone, [[0, -24, 270, 16, 6], [0, -4, 284, 26, 12], [0, 12, 272, 18, 8]])
    for (const s of SIDES) {
      // Ears up and turned back, as tall as Drake's horns are long.
      loft(p.trim, [[96, 40, 34, -34, s * 74], [160, 34, 26, -52, s * 92], [252, 1, 2, -92, s * 112]])
      // The wolf's eyes, under a brow that meets the muzzle.
      sweep(p.glow, [[s * 46, 60, 118, 3], [s * 70, 68, 98, 14], [s * 92, 78, 62, 3]])
      sweep(p.trim, [[s * 22, 74, 142, 8], [s * 70, 96, 98, 20], [s * 108, 104, 30, 10]])
      // A ruff of iron hair behind the jaw.
      scale(p.alloy, [[s * 88, -150, 14, 4, 4], [s * 104, -92, 14, 36, 40], [s * 108, -10, 6, 42, 46], [s * 100, 40, 0, 30, 30]])
      for (const [x, z, long] of [[52, 188, 44], [30, 258, 58]]) sweep(p.spark, [[s * x, -20, z, 14], [s * x, -20 - long * .6, z + 2, 9], [s * x * .92, -20 - long, z - 4, 0]])
      sweep(p.spark, [[s * 34, -98, 206, 11], [s * 36, -56, 208, 0]])
    }
  },
  chest(j, p) {
    const { loft, scale, sweep } = forge(j.chest)
    // The hide, and one breastplate on it, pointed like a dog's chest.
    loft(p.glass, [[-60, 186, 148], [70, 174, 140], [200, 198, 154], [300, 226, 172], [440, 238, 160], [520, 160, 118]])
    scale(p.trim, [[0, 110, 172, 4, 2], [0, 176, 190, 74, 40], [0, 290, 222, 150, 96], [0, 400, 220, 172, 112], [0, 470, 178, 120, 70], [0, 500, 150, 40, 24]])
    loft(p.glass, [[448, 266, 152, -14], [520, 232, 136, -12], [562, 160, 124, -6]])
    // The collar is thick enough to stop a bite.
    loft(p.alloy, [[500, 150, 136, -2], [522, 164, 150, -2], [572, 148, 138, 4], [588, 130, 120, 5]])
    for (let i = 0; i < 6; i++) {
      const a = ((i + .5) / 6) * Math.PI * 2, [x, z] = [Math.sin(a), Math.cos(a)]
      sweep(p.spark, [[x * 146, 546, z * 134, 26], [x * 172, 550, z * 158, 21], [x * 222, 562, z * 204, 0]])
    }
    for (const [k, s] of LIMBS) {
      forge(j[`upper${k}`]).loft(p.glass, [[-280, 64, 70, 0, 0, 18], [-190, 78, 86], [-60, 92, 100]])
      if (k === 'R') {
        // Hide on this side, flicked out like fur.
        loft(p.glass, [[340, 110, 138, -2, s * 302, 34], [430, 116, 142, -6, s * 292], [494, 88, 110, -14, s * 270], [536, 1, 2, -20, s * 244]])
        loft(p.glass, [[372, 64, 118, -6, s * 356, 22], [436, 56, 96, -14, s * 392], [520, 1, 2, -40, s * 456]])
      } else {
        // The good shoulder is one great plate over a dark one.
        loft(p.alloy, [[280, 118, 148, 0, s * 318, 34], [350, 130, 164, -2, s * 308], [420, 104, 132, -8, s * 288]])
        loft(p.trim, [[356, 146, 182, -2, s * 318, 46, 8], [440, 150, 180, -8, s * 318, 0, 8], [520, 112, 140, -20, s * 316], [590, 58, 84, -44, s * 336], [676, 1, 2, -84, s * 368]])
        sweep(p.spark, [[s * 420, 440, 0, 38], [s * 474, 452, -10, 31], [s * 548, 492, -28, 0]])
      }
    }
  },
  gloves(j, p) {
    gauntlets(j, p.trim, 1.2)
    for (const [k] of LIMBS) forge(j[`fore${k}`]).loft(p.glass, [[-360, 60, 68], [-300, 70, 76], [-250, 62, 68]])
  },
  legs(j, p) {
    belt(j, p.alloy, p.spark, 200, 62)
    tabard(j, p.glass, 480, 96)
    for (const [k, s] of LIMBS) {
      const { loft } = forge(j[`thigh${k}`])
      loft(p.glass, [[-404, 78, 88, 4, 0, 20, 8], [-280, 96, 106, 6], [-120, 112, 126, 2], [-20, 112, 126]])
      loft(p.trim, [[-226, 104, 124, 2, s * 24, 52, 12], [-130, 114, 136, 0, s * 22, 16, 10], [-46, 106, 124, -4, s * 16]])
    }
    knees(j, p.trim, 1.2)
  },
  boots(j, p) {
    boots(j, p.glass, p.body)
    for (const [k] of LIMBS) {
      const shin = forge(j[`shin${k}`]), foot = forge(j[`foot${k}`])
      shin.loft(p.glass, [[-420, 66, 80, -2], [-300, 74, 88, -6], [-160, 88, 100, -11], [-60, 82, 92]])
      shin.scale(p.trim, [[0, -410, 88, 24, 20], [0, -330, 104, 56, 60], [0, -200, 118, 72, 80], [0, -110, 112, 60, 64]])
      for (const x of [-30, 30]) foot.sweep(p.spark, [[x, 56, 180, 8], [x * 1.05, 40, 226, 15], [x * 1.05, 12, 266, 0]])
    }
  },
  // A short, torn hide, long enough to move and short enough to leave the legs clear.
  cloak: {
    width: .2, flare: .1, length: .86, stiff: .12, lean: .03,
    weave: (u, v) => (v > .9 - .2 * Math.abs(Math.sin(u * 7.3 + .6)) - .1 * Math.abs(u) ? null : 'cloth'),
  },
  arms: {
    // Upright, so X is the way it strikes. A lump of iron on a pole, with a flat face one way and a blunt fang the other.
    hammer(j, p) {
      const { glass: hide } = p
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.body, [[-470, 0, 0], [-462, 36, 36], [-430, 38, 38], [-412, 28, 28], [940, 31, 31], [1130, 40, 40]], p.edge, 10)
      for (let i = 0; i < 6; i++) loft(hide, [[-396 + i * 62, 35, 35, 0, 0, 10], [-342 + i * 62, 33, 33, 0, 0, 10]], undefined, 8)
      loft(p.alloy, [[1010, 38, 38], [1060, 62, 62], [1120, 74, 78], [1400, 72, 76], [1440, 48, 50], [1452, 0, 0]], p.trim, 10)
      sweep(p.trim, [[236, 1246, 0, 0], [234, 1246, 0, 116], [208, 1248, 0, 134], [150, 1250, 0, 122], [70, 1254, 0, 104], [-40, 1256, 0, 106], [-120, 1252, 0, 94], [-196, 1232, 0, 66], [-262, 1196, 0, 34], [-300, 1164, 0, 0]], 8)
      for (const x of [186, 40, -84]) sweep(p.edge, [[x + 10, 1250, 0, x > 100 ? 132 : 110], [x - 10, 1250, 0, x > 100 ? 130 : 110]], 8)
      for (const s of SIDES) sweep(p.edge, [[-20, 1254, s * 92, 26], [-20, 1254, s * 122, 18], [-20, 1254, s * 130, 0]], 6)
    },
    // Built along the barrel, so X is up and Z is across.
    rifle(j, p) {
      const { glass: wood } = p
      const { loft, sweep } = forge(j, { blade: true })
      loft(wood, [[-404, 0, 0, 0, -34], [-400, 74, 27, 0, -34], [-300, 62, 28, 0, -16], [-160, 38, 25, 0, 14], [-60, 30, 25, 0, 30], [40, 40, 29, 0, 38], [300, 34, 27, 0, 42], [600, 26, 23, 0, 48], [660, 0, 0, 0, 52]], undefined, 12)
      loft(p.edge, [[-410, 0, 0, 0, -34], [-408, 76, 29, 0, -34], [-386, 74, 29, 0, -32]], undefined, 12)
      sweep(wood, [[26, -30, 0, 24], [-34, -58, 0, 23], [-84, -78, 0, 19], [-92, -80, 0, 0]], 8)
      loft(p.trim, [[-52, 0, 0, 0, 78], [-48, 30, 24, 0, 78], [150, 32, 25, 0, 80], [210, 25, 23, 0, 82], [1010, 18, 18, 0, 82], [1016, 26, 26, 0, 82], [1050, 26, 26, 0, 82], [1051, 13, 13, 0, 82], [1030, 0, 0, 0, 82]], undefined, 8)
      for (const y of [300, 560]) loft(p.edge, [[y, 50, 30, 0, 62], [y + 26, 49, 29, 0, 62]], undefined, 10)
      sweep(p.alloy, [[92, -10, 14, 8], [124, -52, 24, 10], [136, -78, 26, 13], [138, -88, 26, 0]], 6)
      sweep(p.edge, [[6, -28, 0, 5], [-26, 0, 0, 6], [-26, 58, 0, 6], [8, 84, 0, 5]], 6)
      sweep(p.edge, [[98, 984, 0, 8], [128, 992, 0, 3]], 5)
    },
  },
}
