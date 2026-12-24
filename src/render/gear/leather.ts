import { belt, boots, gauntlets, knees, tabard } from './fittings'
import { forge } from './forge'
import { type KnightSet, LIMBS, type Paint, SIDES } from './kit'

/** A heavy buckle: a plate with a dark slot in it. */
const buckle = ({ sweep, scale }: ReturnType<typeof forge>, p: Paint, x: number, y: number, z: number, size: number) => {
  scale(p.spark, [[x, y - size, z, size * .7, 6], [x, y - size * .8, z + 6, size, 9], [x, y + size * .8, z + 6, size, 9], [x, y + size, z, size * .7, 6]])
  sweep(p.bone, [[x - size * .55, y, z + 8, size * .2], [x, y, z + 11, size * .42], [x + size * .55, y, z + 8, size * .2]])
}

/** One hide, boiled hard and waxed. Its one big mark is the pale strap across the chest, and the same strap holds the boots and belt. */
export const leather: KnightSet = {
  // `trim` is the hide and `glass` the darker hide under it. `alloy` is the strap, and `edge` a worn hem of the same colour. `bone` is shadow, and `spark` steel.
  colors: { body: '#15120d', trim: '#38291a', edge: '#bd9f6a', alloy: '#a07c4a', bone: '#060505', cloth: '#1c1810', glass: '#2a1d12', spark: '#85847c', glow: '#ffd79a', aura: '#38e0d0' },
  finish: { trim: 'wax', glass: 'wax', edge: 'wax', alloy: 'matte', spark: 'metal' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head)
    loft(p.bone, [[-122, 50, 58, 22], [-60, 80, 92, 6], [10, 88, 102, 0], [70, 80, 92, -6]])
    // The cap comes down to a short point between the eyes, and behind to the nape.
    loft(p.trim, [[30, 104, 122, -6, 0, 20, 8], [72, 100, 116, -12, 0, 6, 8], [112, 76, 92, -20], [138, 38, 50, -26], [146, 1, 2, -28]])
    loft(p.glass, [[-128, 96, 84, -46], [-60, 100, 86, -38], [36, 101, 96, -26]])
    sweep(p.trim, [[0, 34, 126, 4], [0, 96, 100, 16], [0, 142, 32, 18], [0, 146, -50, 16], [0, 96, -118, 6]])
    for (const s of SIDES) {
      // Cheek guards, long enough to pass the jaw. They leave a slot to see and breathe through.
      scale(p.trim, [[s * 40, -168, 76, 2, 1], [s * 48, -138, 88, 24, 22], [s * 60, -84, 98, 35, 40], [s * 72, -30, 88, 36, 50], [s * 84, 30, 58, 32, 50]])
      // Eyes: only what the lamps find in the dark.
      sweep(p.edge, [[s * 26, 4, 95, 1], [s * 33, 6, 96, 4], [s * 40, 8, 93, 1]])
    }
  },
  chest(j, p) {
    const chest = forge(j.chest)
    const { loft, sweep, scale } = chest
    // The hide is moulded over the ribs and belly in one piece with the panel below.
    loft(p.glass, [[-60, 184, 146], [70, 172, 138, 0, 0, 0, 10], [170, 186, 148]])
    loft(p.trim, [[136, 194, 158, 0, 0, 64, 18], [262, 220, 180, 0, 0, 26, 20], [350, 240, 192, 0, 0, 0, 12], [430, 236, 164], [496, 184, 122], [520, 130, 110]], p.edge)
    for (const s of SIDES) scale(p.trim, [[s * 60, 252, 184, 10, 4], [s * 78, 290, 200, 56, 26], [s * 90, 362, 202, 72, 38], [s * 92, 424, 176, 58, 30], [s * 88, 456, 148, 14, 8]])
    // A yoke and a collar high enough to meet the cap.
    loft(p.glass, [[448, 262, 150, -14], [518, 226, 134, -12], [560, 150, 122, -6]])
    loft(p.glass, [[486, 134, 122, -4], [540, 112, 106, 2], [586, 116, 112, 4]])
    sweep(p.alloy, [[196, 492, 70, 36], [132, 412, 188, 38], [20, 292, 212, 38], [-90, 186, 178, 38], [-172, 120, 92, 36], [-150, 90, -76, 34], [30, 260, -170, 34], [160, 420, -154, 36], [200, 500, -40, 36]])
    buckle(chest, p, 58, 338, 240, 46)
    for (const [k, s] of LIMBS) {
      // Short caps, flicked up at the ends.
      loft(p.glass, [[310, 84, 108, -2, s * 304, 24], [374, 98, 124, -4, s * 294], [430, 84, 106, -8, s * 276]])
      loft(p.trim, [[376, 110, 136, -4, s * 300, 28], [440, 112, 136, -8, s * 290], [492, 86, 108, -14, s * 270], [530, 1, 2, -16, s * 246]])
      loft(p.trim, [[404, 66, 116, -6, s * 350, 16], [446, 60, 102, -12, s * 380], [492, 38, 70, -22, s * 416], [548, 1, 2, -36, s * 458]])
      forge(j[`upper${k}`]).loft(p.glass, [[-290, 64, 70, 0, 0, 16], [-200, 76, 84], [-90, 74, 82]])
    }
  },
  gloves: (j, p) => gauntlets(j, p.trim, .9),
  legs(j, p) {
    belt(j, p.alloy, p.spark, 200, 66)
    tabard(j, p.trim, 470, 84)
    for (const [k, s] of LIMBS) {
      const { loft } = forge(j[`thigh${k}`])
      loft(p.glass, [[-404, 78, 88, 4, 0, 20, 8], [-280, 94, 104, 6], [-120, 110, 124, 2], [-20, 112, 126]])
      loft(p.trim, [[-240, 102, 118, 2, s * 20, 40, 10], [-60, 112, 130, -2, s * 14]])
    }
    knees(j, p.trim, .9)
  },
  boots(j, p) {
    boots(j, p.trim, p.body)
    for (const [k, s] of LIMBS) {
      const shin = forge(j[`shin${k}`])
      shin.loft(p.trim, [[-400, 62, 74, -2, 0, 16, 8], [-300, 68, 82, -6, 0, 0, 10], [-180, 82, 96, -10], [-70, 86, 98, -4], [-52, 80, 90, -2]])
      shin.loft(p.alloy, [[-270, 84, 98, -8], [-222, 88, 102, -9]])
      buckle(shin, p, s * 30, -246, 96, 27)
    }
  },
  cloak: { width: .18, length: .4, lean: 0, stiff: 0, flare: 0, weave: () => null },
  arms: {
    blade(j, p) {
      const { loft, sweep } = forge(j, { blade: true })
      loft(p.glass, [[-217, 31, 30], [126, 29, 26]])
      loft(p.alloy, [[-272, 1, 1], [-227, 47, 43], [-190, 33, 31]])
      sweep(p.alloy, [[-188, 158, 0, 12], [-130, 121, 0, 23], [0, 108, 0, 39], [130, 121, 0, 23], [188, 158, 0, 12]])
      loft(p.spark, [[115, 82, 22], [286, 78, 22], [1580, 48, 15], [1900, 0, 0]], undefined, 6)
    },
    sidearm(j, p) {
      const { sweep } = forge(j)
      sweep(p.trim, [[0, -118, -88, 33], [0, -72, -45, 43], [0, 45, 0, 39], [0, 46, 191, 26]])
      sweep(p.spark, [[0, 71, -61, 26], [0, 77, 78, 42], [0, 77, 378, 28], [0, 77, 401, 37], [0, 77, 401, 20]], 10)
      sweep(p.bone, [[0, 77, 401, 21], [0, 77, 394, 0]])
      sweep(p.alloy, [[0, 51, -35, 15], [0, 128, -58, 17], [0, 149, -25, 13]])
    },
  },
}
