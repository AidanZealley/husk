import { body } from './body'
import { belt, boots, bracers } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

/** A war dog's iron over boiled leather. One side is armoured and the other is not, so it never reads as a full suit. */
export const hound: GearSet = {
  // Black iron and peat-brown hide, with brass studs. `bone` is the dark inside the jaw.
  colors: { body: '#241c1a', trim: '#5d6364', edge: '#cba45c', alloy: '#343a3d', cloth: '#5b4a39', bone: '#0d0b0c', glass: '#5a3420', spark: '#38211a', glow: '#ffb45a', aura: '#8ff5dc' },
  finish: { glass: 'matte', spark: 'matte' },
  helm({ head }, p) {
    const { loft, sweep } = forge(head, { origin: [0, 14, 12] })
    loft(p.bone, [[-126, 56, 70, 14], [-60, 90, 108], [40, 96, 116], [96, 62, 80]])
    // Skull and nape. The brow comes down to a point between the eyes.
    loft(p.trim, [[34, 108, 134, -10, 0, 34, 12], [72, 104, 126, -14, 0, 14, 10], [116, 76, 96, -24], [143, 34, 46, -32], [150, 1, 2, -34]], p.edge, 22)
    loft(p.alloy, [[-104, 88, 74, -48], [-40, 104, 92, -44], [40, 103, 100, -34]], p.trim, 18)
    // The muzzle: a long upper jaw over a shorter lower one, parted enough to show the dark and the teeth.
    sweep(p.trim, [[0, 16, 62, 70], [0, 2, 118, 60], [0, -14, 176, 45], [0, -26, 226, 33], [0, -33, 252, 20], [0, -34, 258, 0]], 12)
    sweep(p.alloy, [[0, -70, 30, 68], [0, -88, 100, 48], [0, -92, 158, 34], [0, -88, 200, 20], [0, -84, 210, 0]], 10)
    sweep(p.edge, [[0, 70, 118, 2], [0, 64, 128, 8], [0, 34, 178, 7], [0, 10, 226, 8], [0, -6, 256, 3]], 6)
    sweep(p.bone, [[-16, -22, 248, 0], [0, -20, 254, 15], [16, -22, 248, 0]], 6)
    for (const s of SIDES) {
      // Ears laid back along the skull, as a dog's are before it bites.
      sweep(p.trim, [[s * 66, 84, 2, 30], [s * 96, 122, -48, 33], [s * 112, 146, -112, 20], [s * 116, 152, -178, 0]], 6)
      sweep(p.edge, [[s * 72, 112, 14, 1], [s * 106, 152, -44, 6], [s * 121, 166, -112, 5], [s * 116, 152, -178, 0]], 5)
      sweep(p.alloy, [[s * 92, -20, -6, 22], [s * 80, -44, 62, 26], [s * 54, -52, 120, 17], [s * 34, -52, 168, 6]], 8)
      for (let i = 0; i < 3; i++) sweep(p.edge, [[s * (40 - i * 8), -38 - i * 5, 148 + i * 30, 8], [s * (38 - i * 8), -72 - i * 3, 152 + i * 30, 0]], 5)
    }
  },
  chest(j, p) {
    const { glass: hide, spark: strap } = p
    body(j, p)
    const { loft, sweep, scale } = forge(j.chest)
    // Boiled leather, cut like a jerkin, with a mail-dark collar under it.
    loft(hide, [[-150, 204, 160, 0, 0, 26], [-30, 176, 138], [110, 165, 130], [277, 203, 149], [380, 237, 184], [452, 230, 154], [506, 180, 114]], strap)
    // The heart plate, strapped on. The leather shows all round it.
    scale(p.trim, [[0, 118, 158, 6, 2], [0, 142, 168, 62, 22], [0, 186, 184, 110, 50], [0, 250, 204, 143, 74], [0, 320, 219, 160, 92], [0, 386, 217, 161, 98], [0, 436, 202, 138, 82], [0, 470, 180, 96, 52], [0, 488, 158, 40, 20]], p.edge)
    scale(p.alloy, [[0, 26, 140, 6, 2], [0, 54, 152, 60, 24], [0, 102, 166, 104, 52], [0, 158, 176, 122, 62], [0, 216, 180, 118, 60]], p.trim)
    for (const s of SIDES) {
      sweep(strap, [[s * 96, 440, 168, 17], [s * 150, 506, 70, 20], [s * 146, 516, -40, 20], [s * 60, 420, -160, 18], [-s * 60, 280, -152, 17]], 6)
      sweep(strap, [[s * 128, 214, 128, 15], [s * 182, 206, 30, 16], [s * 150, 200, -96, 15], [0, 200, -142, 15]], 6)
    }
    // The collar is thick enough to stop a bite, and stands clear of the jaw.
    loft(strap, [[498, 146, 132, -2], [512, 156, 142, -2], [570, 138, 128, 4], [584, 126, 116, 5]], p.edge, 20)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2, [x, z] = [Math.sin(a), Math.cos(a)]
      sweep(p.edge, [[x * 138, 541, z * 126, 17], [x * 160, 544, z * 146, 14], [x * 196, 552, z * 180, 0]], 6)
    }
    // The good shoulder, on the side that faces the enemy: a round cop over two lames, with a guard for the neck.
    loft(p.alloy, [[262, 92, 116, 0, 316, 30], [318, 104, 134, -2, 300], [380, 92, 118, -8, 284]], p.edge, 18)
    loft(p.alloy, [[328, 108, 138, 0, 304, 32], [388, 116, 150, -4, 288], [446, 96, 120, -12, 266]], p.trim, 18)
    loft(p.trim, [[392, 126, 158, 0, 290, 30, 10], [446, 128, 160, -6, 276, 10, 14], [498, 108, 136, -14, 256, 0, 8], [540, 70, 92, -22, 238], [560, 1, 2, -24, 228]], p.edge, 22)
    sweep(p.trim, [[150, 548, 120, 4], [196, 566, 88, 22], [216, 590, 4, 30], [204, 582, -92, 22], [160, 552, -136, 2]], 8)
    for (let i = 0; i < 3; i++) sweep(p.edge, [[318 + i * 24, 520 - i * 34, 60 - i * 6, 13], [334 + i * 26, 536 - i * 34, 68 - i * 6, 0]], 6)
    // The other has a padded sleeve and a strap.
    forge(j.upperR).loft(hide, [[-236, 66, 74], [-150, 82, 90], [-40, 96, 104], [40, 88, 96], [78, 40, 48], [90, 2, 2]], strap)
    for (const [k, s] of LIMBS) {
      const thigh = forge(j[`thigh${k}`])
      thigh.scale(hide, [[s * 30, -330, 104, 6, 2], [s * 30, -296, 112, 46, 34], [s * 28, -222, 122, 78, 74], [s * 24, -90, 136, 92, 92], [s * 16, 30, 130, 76, 70]], strap)
      if (k === 'L') for (let i = 0; i < 2; i++) thigh.scale(p.trim, [[34, -262 + i * 96, 134 + i * 13, 4, 1], [34, -232 + i * 96, 143 + i * 13, 48, 26], [33, -186 + i * 96, 148 + i * 13, 80, 66], [30, -118 + i * 96, 150 + i * 13, 92, 88], [26, -72 + i * 96, 142 + i * 13, 74, 72]], p.edge)
      const shin = forge(j[`shin${k}`])
      shin.scale(p.trim, [[0, -112, 92, 4, 1], [0, -72, 106, 46, 36], [0, -18, 118, 66, 74], [0, 34, 114, 64, 74], [0, 76, 98, 40, 34], [0, 102, 86, 4, 1]], p.edge)
      if (k === 'L') shin.scale(p.alloy, [[0, -400, 82, 4, 1], [0, -364, 88, 44, 32], [0, -290, 94, 62, 66], [0, -180, 102, 74, 84], [0, -100, 98, 60, 62]], p.trim)
    }
    belt(j, strap, p.edge, 198, 58)
    boots(j, hide, p.body, 380)
    bracers(j, hide, strap, 68)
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
