import { body } from './body'
import { belt, boots, points, tabard } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, SIDES } from './kit'

/** A war dog's iron over the same black hide as Leather. One shoulder is much the bigger, on the side that faces the enemy. */
export const hound: GearSet = {
  // `trim` is dark iron and `alloy` the darker iron under it. `glass` is the hide, `edge` iron worn bright, and `bone` the dark in the jaw.
  colors: { body: '#15120d', trim: '#30363a', edge: '#b9bdb4', alloy: '#1c2124', cloth: '#231d15', bone: '#07070a', glass: '#1e1910', spark: '#14110c', glow: '#ffb45a', aura: '#8ff5dc' },
  finish: { glass: 'wax', spark: 'wax' },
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
    loft(hide, [[-128, 188, 150, 0, 0, 30, 6], [-30, 176, 140], [90, 174, 138], [200, 196, 150]], p.edge, 20)
    // Two lames at the waist, pointed like the chest above them.
    for (let i = 0; i < 2; i++) loft(p.alloy, [[8 + i * 74, 176 + i * 8, 142 + i * 6, 0, 0, 46, 14], [92 + i * 74, 186 + i * 10, 148 + i * 8, 0, 0, 22, 12]], p.edge, 20)
    loft(p.trim, [[160, 198, 160, 0, 0, 76, 20], [262, 222, 180, 0, 0, 34, 22], [352, 243, 194, 0, 0, 0, 14], [436, 238, 164], [500, 182, 122], [526, 130, 112]], p.edge, 26)
    // A dog's chest: two heavy muscles with a bright seam round each.
    for (const s of SIDES) {
      scale(p.trim, [[s * 66, 236, 182, 12, 4], [s * 86, 282, 204, 66, 30], [s * 98, 362, 206, 82, 44], [s * 100, 430, 176, 64, 34], [s * 94, 462, 146, 14, 8]], p.edge)
      for (let i = 0; i < 2; i++) sweep(p.edge, [[s * 14, 176 - i * 60, 178 - i * 12, 3], [s * 80, 206 - i * 60, 172 - i * 12, 11], [s * 150, 224 - i * 60, 130 - i * 8, 8], [s * 186, 226 - i * 60, 76, 0]], 6)
    }
    // The yoke and the collar, which is thick enough to stop a bite.
    loft(p.alloy, [[452, 264, 150, -14, 0, 0, 8], [518, 226, 134, -12], [560, 170, 124, -6]], p.edge, 22)
    loft(strap, [[508, 146, 132, -2], [522, 158, 144, -2], [570, 142, 132, 4], [584, 128, 118, 5]], p.edge, 20)
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, [x, z] = [Math.sin(a), Math.cos(a)]
      sweep(p.edge, [[x * 142, 546, z * 130, 20], [x * 166, 550, z * 152, 16], [x * 206, 562, z * 190, 0]], 6)
    }
    for (const [k, s] of LIMBS) {
      const big = k === 'L' ? 1.22 : 1
      loft(p.alloy, [[290, 94 * big, 120 * big, 0, s * 314, 32], [348, 104 * big, 132 * big, -2, s * 302], [404, 88 * big, 114 * big, -8, s * 286]], p.edge, 18)
      loft(p.trim, [[366, 112 * big, 142 * big, -2, s * 300, 34, 8], [424, 116 * big, 144 * big, -6, s * 290, 8, 10], [484, 94 * big, 118 * big, -14, s * 270], [524, 52 * big, 74 * big, -20, s * 250], [544, 1, 2, -22, s * 240]], p.edge, 22)
      // Flicked out at the end, like a dog's shoulder.
      loft(p.trim, [[396, 62 * big, 116 * big, -6, s * 360, 18], [446, 56 * big, 98 * big, -14, s * 392], [496, 34 * big, 62 * big, -28, s * 430], [552, 1, 2, -48, s * 474]], p.edge, 14)
      if (k === 'L') {
        // The good shoulder carries a guard for the neck and three studs.
        loft(p.trim, [[486, 52, 128, -6, 196, 12, 6], [560, 44, 116, -14, 214], [628, 26, 78, -34, 234], [690, 1, 2, -66, 252]], p.edge, 16)
        for (let i = 0; i < 3; i++) sweep(p.edge, [[402 - i * 18, 420, 78 - i * 78, 17], [452 - i * 12, 440, 94 - i * 94, 14], [500 - i * 8, 470, 106 - i * 112, 0]], 6)
      }
      const arm = forge(j[`upper${k}`])
      for (let i = 0; i < 2; i++) arm.loft(p.alloy, [[-250 + i * 84, 62, 68, 0, 0, 20, 4], [-206 + i * 84, 72, 80], [-150 + i * 84, 70, 78]], p.edge, 14)
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(hide, [[-404, 78, 88, 4, 0, 20, 8], [-280, 94, 104, 6], [-120, 110, 124, 2], [-20, 112, 126]], p.edge)
      for (let i = 0; i < 2; i++) thigh.loft(p.trim, [[-236 + 96 * i, 106, 124, 2, s * 22, 48, 12], [-176 + 96 * i, 112, 134, 0, s * 20, 18, 10], [-112 + 96 * i, 104, 124, -4, s * 14]], p.edge, 18)
      const shin = forge(j[`shin${k}`])
      shin.loft(p.trim, [[-406, 62, 76, -2, 0, 22, 14], [-290, 68, 84, -6, 0, 0, 18], [-160, 86, 100, -11, 0, 0, 20], [-60, 82, 92]], p.edge)
      shin.loft(strap, [[-300, 80, 104, -6], [-268, 82, 106, -7]], undefined, 14)
      const foot = forge(j[`foot${k}`])
      for (const x of [-32, 0, 32]) foot.sweep(p.edge, [[x, 48, 196, 5], [x * 1.05, 34, 226, 9], [x * 1.05, 14, 250, 0]], 5)
    }
    points(j, p.trim, p.edge, 1.1)
    boots(j, hide, p.body, 210)
    belt(j, strap, p.edge, 200, 62)
    tabard(j, hide, p.edge, 480, 80)
    // Iron down the middle of the panel.
    const front = forge(j.skirt[0])
    for (let i = 0; i < 3; i++) front.scale(p.trim, [[0, -300 + i * 118, 58, 1, 0], [0, -244 + i * 118, 70, 34, 16], [0, -180 + i * 118, 66, 44, 20], [0, -160 + i * 118, 56, 34, 12]], p.edge)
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
