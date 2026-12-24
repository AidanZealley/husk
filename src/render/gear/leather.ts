import { body } from './body'
import { belt, boots, points, tabard } from './fittings'
import { forge } from './forge'
import { type GearSet, LIMBS, type Paint, SIDES } from './kit'

/** A heavy buckle: a plate with a dark slot and a tongue across it. */
const buckle = ({ sweep, scale }: ReturnType<typeof forge>, p: Paint, x: number, y: number, z: number, size: number) => {
  scale(p.alloy, [[x, y - size, z, size * .7, 6], [x, y - size * .8, z + 6, size, 9], [x, y + size * .8, z + 6, size, 9], [x, y + size, z, size * .7, 6]])
  sweep(p.bone, [[x - size * .55, y, z + 8, size * .2], [x, y, z + 11, size * .42], [x + size * .55, y, z + 8, size * .2]], 6)
  sweep(p.alloy, [[x - size, y, z + 10, 5], [x + size * .7, y, z + 22, 6]], 5)
}

/** One hide, boiled hard and waxed. Humble, but a whole suit: nothing on it is cloth, and there is no face to see. */
export const leather: GearSet = {
  // `trim` is the hide and `glass` the darker hide under it. `edge` is where it has worn pale. `bone` is shadow, and `spark` steel.
  colors: { body: '#15120d', trim: '#2b2015', edge: '#bd9f6a', alloy: '#a39878', bone: '#060505', cloth: '#1c1810', glass: '#1b150e', spark: '#85847c', glow: '#ffd79a', aura: '#38e0d0' },
  finish: { trim: 'wax', glass: 'wax', edge: 'wax', spark: 'metal' },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head)
    loft(p.bone, [[-122, 50, 58, 22], [-60, 80, 92, 6], [10, 88, 102, 0], [70, 80, 92, -6]], undefined, 20)
    // The cap comes down to a short point between the eyes, and behind to the nape.
    loft(p.trim, [[30, 104, 122, -6, 0, 20, 8], [72, 100, 116, -12, 0, 6, 8], [112, 76, 92, -20], [138, 38, 50, -26], [146, 1, 2, -28]], p.edge, 22)
    loft(p.glass, [[-128, 96, 84, -46], [-60, 100, 86, -38], [36, 101, 96, -26]], p.edge, 18)
    sweep(p.trim, [[0, 40, 122, 2], [0, 96, 98, 9], [0, 142, 32, 13], [0, 146, -50, 12], [0, 96, -118, 6], [0, 30, -124, 1]], 6)
    for (const s of SIDES) {
      // Cheek guards, long enough to pass the jaw. They leave a slot to see and breathe through.
      scale(p.trim, [[s * 40, -168, 76, 2, 1], [s * 48, -138, 88, 24, 22], [s * 60, -84, 98, 35, 40], [s * 72, -30, 88, 36, 50], [s * 84, 30, 58, 32, 50]], p.edge)
      // Eyes: only what the lamps find in the dark.
      sweep(p.edge, [[s * 26, 4, 95, 1], [s * 33, 6, 96, 4], [s * 40, 8, 93, 1]], 5)
      loft(p.alloy, [[-22, 12, 12, 48, s * 104], [2, 12, 12, 48, s * 104]], undefined, 8)
    }
  },
  chest(j, p) {
    body(j, p)
    const chest = forge(j.chest)
    const { loft, sweep, scale } = chest
    // The hide is moulded over the ribs and belly in one piece with the panel below.
    loft(p.glass, [[-128, 188, 150, 0, 0, 30, 6], [-30, 176, 140, 0, 0, 0, 8], [70, 170, 136, 0, 0, 0, 10], [170, 184, 146]], p.edge, 20)
    loft(p.trim, [[52, 176, 142, 0, 0, 34, 14], [130, 180, 148, 0, 0, 20, 14], [220, 202, 160, 0, 0, 0, 10]], p.edge, 20)
    loft(p.trim, [[176, 196, 158, 0, 0, 44, 18], [262, 218, 178, 0, 0, 26, 20], [350, 240, 192, 0, 0, 0, 12], [430, 236, 164], [496, 184, 122], [520, 130, 110]], p.edge, 24)
    for (const s of SIDES) scale(p.trim, [[s * 60, 252, 184, 10, 4], [s * 78, 290, 200, 56, 26], [s * 90, 362, 202, 72, 38], [s * 92, 424, 176, 58, 30], [s * 88, 456, 148, 14, 8]])
    // Where the moulding stands proud it has rubbed pale.
    sweep(p.edge, [[0, 196, 184, 2], [0, 262, 206, 8], [0, 350, 204, 9], [0, 440, 170, 3]], 6)
    for (const s of SIDES) for (let i = 0; i < 2; i++) sweep(p.edge, [[s * 34, 150 - i * 62, 164 - i * 8, 2], [s * 92, 170 - i * 62, 152 - i * 8, 9], [s * 150, 182 - i * 62, 106 - i * 6, 2]], 6)
    // A collar high enough to meet the cap.
    loft(p.glass, [[486, 134, 122, -4], [540, 112, 106, 2], [586, 116, 112, 4]], p.edge, 20)
    // One heavy strap, over the left shoulder.
    sweep(p.glass, [[190, 484, 90, 26], [128, 412, 186, 27], [20, 292, 206, 27], [-90, 186, 172, 27], [-168, 120, 92, 26], [-150, 90, -70, 24], [30, 260, -164, 24], [160, 420, -150, 25], [196, 492, -40, 25]], 6)
    buckle(chest, p, 62, 340, 222, 34)
    for (const [k, s] of LIMBS) {
      // Short caps, flicked up at the ends.
      loft(p.glass, [[320, 84, 108, -2, s * 304, 24], [374, 98, 124, -4, s * 294], [430, 84, 106, -8, s * 276]], p.edge, 18)
      loft(p.trim, [[384, 106, 132, -4, s * 298, 28], [440, 108, 132, -8, s * 288], [488, 84, 106, -14, s * 268], [520, 40, 56, -16, s * 246], [528, 1, 2, -16, s * 240]], p.edge, 20)
      loft(p.trim, [[404, 60, 112, -6, s * 350, 16], [446, 54, 98, -12, s * 378], [488, 34, 66, -22, s * 412], [534, 1, 2, -36, s * 450]], p.edge, 14)
      const arm = forge(j[`upper${k}`])
      for (let i = 0; i < 2; i++) arm.loft(p.glass, [[-300 + i * 92, 66, 72, 0, 0, 16], [-250 + i * 92, 74, 82], [-196 + i * 92, 72, 80]], p.edge, 14)
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(p.glass, [[-404, 78, 88, 4, 0, 20, 8], [-280, 94, 104, 6], [-120, 110, 124, 2], [-20, 112, 126]], p.edge)
      forge(j[`shin${k}`]).loft(p.trim, [[-400, 62, 74, -2, 0, 16, 8], [-300, 68, 82, -6, 0, 0, 10], [-180, 82, 96, -10], [-70, 86, 98, -4], [-52, 80, 90, -2]], p.edge)
      for (const y of [-330, -210]) {
        const shin = forge(j[`shin${k}`])
        shin.loft(p.glass, [[y - 15, 78, 92, -7], [y + 15, 82, 96, -8]], undefined, 14)
        buckle(shin, p, s * 34, y, 88, 19)
      }
    }
    points(j, p.trim, p.edge, .8)
    boots(j, p.trim, p.body, 210)
    belt(j, p.glass, p.alloy, 200, 66)
    tabard(j, p.trim, p.edge, 470, 78)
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
