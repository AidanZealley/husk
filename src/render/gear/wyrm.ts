import { body } from './body'
import { forge } from './forge'
import { type GearSet, type Joints, LIMBS, type Paint, SIDES } from './kit'

/** From here up there is no room for the finest work, so there is less of it, and larger. */
const stocky = (j: { userData: Record<string, unknown> }) => (j.userData.line as number) >= 1.3

function helm({ head }: Joints, p: Paint) {
  const { glass: crown, spark: steel } = p
  const { loft, sweep } = forge(head, { origin: [0, 32, 41] })
  loft(p.body, [[-141, 51, 60, 36], [-80, 99, 108], [20, 104, 131, -9], [94, 83, 95], [117, 16, 16]])
  loft(crown, [[52, 116, 153, -16, 0, 57, 32], [83, 108, 143, -13, 0, 33, 24], [123, 86, 121, -24, 0, 13, 12], [148, 51, 81, -34], [159, 2, 2, -55]], p.edge, 24)
  loft(steel, [[-114, 74, 94, 7, 0, 41, 25], [-72, 103, 119, -2, 0, 19, 40], [12, 111, 143, -9, 0, 43, 33], [4, 94, 112, -8, 0, 43]], p.alloy, 24)
  sweep(p.edge, [[0, -148, 122, 3], [0, -85, 157, 7], [0, -31, 167, 8], [0, 2, 167, 9], [0, 71, 144, 12], [0, 135, 68, 12], [0, 165, -42, 9], [0, 144, -128, 1]])
  // Pointed nape under the swept crown.
  loft(p.trim, [[-79, 89, 80, -50], [-45, 107, 87, -62], [68, 106, 93, -54]], p.alloy, 18)
  for (const s of SIDES) {
    sweep(p.edge, [[s * 2, 42, -173, 6], [s * 51, 32, -153, 4], [s * 99, 1, -93, 1]])
    sweep(crown, [[s * 83, 19, 26, 47], [s * 115, 69, -14, 45], [s * 144, 118, -72, 36], [s * 166, 166, -115, 27], [s * 176, 242, -160, 15], [s * 171, 331, -176, 0]])
    sweep(p.edge, [[s * 60, 28, 121, 2], [s * 123, 77, 43, 9], [s * 156, 129, -32, 9], [s * 180, 178, -89, 8], [s * 179, 239, -145, 13], [s * 171, 331, -176, 0]])
    sweep(p.alloy, [[s * 84, -52, 48, 13], [s * 115, -19, 1, 16], [s * 132, 11, -88, 13], [s * 143, 61, -198, 0]])
    if (!stocky(head)) for (let i = 0; i < 3; i++) sweep(p.body, [[s * (21 + i * 18), -55 + i * 8, 146 - i * 14, 5], [s * (16 + i * 17), -107 + i * 13, 137 - i * 13, 2]])
  }
}

function cuirass({ chest, hips }: Joints, p: Paint) {
  const { glass: crown, spark: steel } = p
  const { loft, sweep, scale } = forge(chest)
  for (let i = 0; i < 4; i++) {
    const h = 36 + i * 67, w = 164 + i * 12, r = 131 + i * 9
    loft(p.trim, [[h, w, r, 0, 0, 48, 20], [h + 19, w + 2, r + 1, 0, 0, 47, 19], [h + 103, w + 7, r + 6, 0, 0, 42, 12]], i === 0 ? p.alloy : p.trim, 20)
  }
  loft(steel, [[307, 213, 166, 0, 0, 112, 31], [361, 244, 188, 2, 0, 58, 27], [422, 246, 173, 0, 0, 23, 28], [488, 222, 132, 0, 0, 7, 12], [543, 106, 109]], p.edge, 28)
  scale(crown, [[0, 155, 189, 1, 0], [0, 246, 226, 30, 24], [0, 329, 238, 24, 27], [0, 403, 221, 48, 34], [0, 466, 172, 6, 16]], p.edge)
  scale(p.edge, [[0, 247, 242, 1, 0], [0, 401, 226, 26, 16], [0, 439, 205, 2, 5]])
  // A row of vertebrae passes over the top of the wing skin.
  for (let i = 0; i < 4; i++) {
    const h = 310 + 60 * i, w = 75 + 33 * i
    loft(p.trim, [[h, w, 66, -219, 0, 6], [h + 51, w * 1.15, 71, -203], [h + 112, w * .6, 45, -140]], i === 3 ? p.edge : p.trim)
    sweep(p.alloy, [[0, h - 56, -326, 0], [0, h + 18, -289, 19], [0, h + 56, -251, 27]])
  }
  const waist = forge(hips)
  waist.loft(p.body, [[-94, 156, 116, 0, 0, 31], [-20, 193, 157], [140, 158, 120]], p.alloy)
  waist.loft(p.trim, [[50, 191, 157, 0, 0, 41, 15], [116, 178, 141, 0, 0, 44, 18]], p.edge, 20)
  for (const s of SIDES) {
    // Two tapered ribs on each side, with dark scales below them.
    sweep(p.edge, [[0, 220, 216, 10], [s * 43, 283, 197, 8], [s * 95, 328, 187, 6], [s * 158, 355, 151, 4], [s * 208, 397, 107, 0]])
    if (!stocky(chest)) sweep(p.edge, [[0, 285, 229, 4], [s * 51, 352, 199, 6], [s * 109, 391, 175, 10], [s * 175, 418, 128, 1]])
    if (stocky(chest)) for (let r = 0; r < 2; r++) scale(p.trim, [[s * 60, r * 92 - 10, 160, 1, 0], [s * 88, 62 + r * 92, 158, 66, 40], [s * 88, 130 + r * 92, 160, 60, 42], [s * 80, 190 + r * 92, 136, 22, 24]])
    else for (let i = 0; i < 3; i++) {
      const x = s * (51 + i * 51)
      for (let r = 0; r < 3; r++) {
        const y = 25 + r * 64 + i * 18, z = 156 + r * 10 - i * (18 + i * 5)
        scale(p.trim, [[x * .76, y - 31, z + 4, 1, 0], [x, y + 36, z + 8, 37, 22], [x, y + 84, z + 3, 31, 20], [x, y + 124, z - 23, 15, 20]])
      }
    }
    // The jaw opens at the temples, exposing the teeth inside the collar.
    sweep(p.alloy, [[0, 441, 186, 30], [s * 90, 479, 160, 35], [s * 167, 531, 89, 36], [s * 181, 578, -32, 50], [s * 146, 623, -138, 26], [s * 88, 669, -190, 0]])
    const [teeth, fat] = stocky(chest) ? [3, 1.35] : [4, 1]
    for (let i = 0; i < teeth; i++) {
      const k = (i * 3) / (teeth - 1), x = s * (65 + k * 35), y = 474 + k * 23, z = 176 - k * 27
      sweep(p.edge, [[x, y, z, (15 + k * 2) * fat], [x + 5 * s, y + 46, z, (11 + k) * fat], [x, y + (72 + k * 9) * fat, z - 14, 1]])
    }
    sweep(p.alloy, [[0, 342, -333, 3], [s * 120, 408, -329, 11], [s * 199, 472, -262, 12], [s * 305, 532, -196, 4]])
    sweep(p.edge, [[s * 182, 489, -239, 1], [s * 303, 510, -274, 10], [s * 405, 577, -340, 8], [s * 468, 640, -386, 2]])
  }
}

function wings({ chest }: Joints, p: Paint) {
  const { spark: steel } = p
  const { loft, sweep, scale } = forge(chest)
  for (const s of SIDES) {
    // Folded wing. The leading bone hooks back over a broad web, with a shorter spur underneath.
    loft(p.trim, [[300, 118, 135, 0, s * 320, 52], [389, 111, 127, 0, s * 309], [457, 64, 94, -10, s * 300]], p.alloy)
    loft(p.trim, [[364, 142, 160, 0, s * 309, 61], [439, 132, 156, 0, s * 291], [541, 78, 109, -6, s * 276]], p.trim)
    loft(steel, [[448, 154, 184, -7, s * 291, 74], [489, 149, 166, -21, s * 281, 33], [537, 117, 121, -49, s * 287], [575, 52, 73, -82, s * 303]], p.edge, 20)
    loft(steel, [
      [451, 104, 179, -42, s * 328], [504, 122, 171, -103, s * 338], [557, 105, 144, -159, s * 383],
      [597, 71, 126, -213, s * 426], [635, 44, 79, -273, s * 467], [701, 1, 2, -424, s * 521],
    ], undefined, 18)
    sweep(steel, [[s * 296, 462, 19, 86], [s * 324, 515, 9, 67], [s * 388, 571, -63, 51], [s * 446, 619, -143, 37], [s * 493, 661, -273, 22], [s * 521, 701, -424, 0]], 10)
    sweep(p.edge, [[s * 261, 389, 171, 1], [s * 285, 461, 174, 11], [s * 323, 515, 96, 16], [s * 382, 585, 3, 14], [s * 448, 645, -115, 11], [s * 496, 683, -251, 8], [s * 521, 701, -424, 0]])
    sweep(p.trim, [[s * 332, 395, 0, 75], [s * 410, 456, -25, 72], [s * 482, 506, -79, 53], [s * 547, 536, -171, 32], [s * 586, 598, -326, 0]], 10)
    sweep(p.alloy, [[s * 404, 433, 53, 2], [s * 495, 526, -25, 11], [s * 556, 565, -149, 9], [s * 586, 598, -326, 0]])
    for (let i = 0; i < 3; i++) {
      const x = s * (258 + i * 56), h = i === 1 ? 0 : 47, z = i === 1 ? 200 : 165
      scale(p.trim, [[x, 325 + h, z - 24, 0, 0], [x, 435 + h, z, 46, 29], [x + s * 18, 491 + h, z - 46, 39, 31], [x + s * 85, 554 + h, z - 181, 0, 0]], i === 1 ? p.edge : p.alloy)
    }
  }
}

function harness(j: Joints, p: Paint) {
  const { glass: crown, spark: steel } = p
  body(j, p)
  cuirass(j, p)
  wings(j, p)
  const tail = forge(j.skirt[0])
  for (let i = 0; i < 5; i++) {
    const h = -326 + i * 76, w = 52 + i * 11
    tail.scale(p.trim, [[0, h - 95, 33, 1, 0], [0, h + 12, 49, w, 33], [0, h + 91, 20, w - 3, 22], [0, h + 136, 0, 20, 19]], i === 4 || !i ? p.edge : p.alloy)
  }
  for (const [k, s] of LIMBS) {
    const thigh = forge(j[`thigh${k}`])
    thigh.loft(p.trim, [[-403, 76, 87, 6, 0, 25, 8], [-320, 92, 98, 8, 0, 12, 13], [-205, 102, 118, 6], [-65, 110, 130]], p.alloy)
    for (let i = 0; i < 3; i++) {
      const y = -231 + 75 * i, x = s * (42 - i * 4)
      thigh.loft(p.trim, [[y, 101, 141, 0, x, 69, 9], [y + 48, 105, 135, 0, x, 48, 12], [y + 116, 93, 122, -9, x - s * 15]], i === 2 ? p.edge : p.trim)
    }
    if (stocky(j.chest)) thigh.scale(p.trim, [[s * 30, -330, 128, 2, 0], [s * 40, -240, 156, 70, 44], [s * 44, -140, 168, 84, 56], [s * 60, -40, 120, 44, 34]], p.edge)
    else for (let i = 0; i < 3; i++) {
      const h = -262 + i * 76
      thigh.scale(p.trim, [[s * 27, h - 53, 140, 2, 0], [s * 41, h + 25, 169, 66, 36], [s * 46, h + 72, 155, 58, 39], [s * 65, h + 118, 103, 21, 19]], i === 2 ? p.edge : p.alloy)
    }
    const shin = forge(j[`shin${k}`])
    shin.loft(steel, [[-412, 62, 69, -5, 0, 24, 9], [-377, 53, 60, 0, 0, 20, 14], [-269, 63, 78, -8, 0, 0, 22], [-166, 84, 99, -13, 0, 0, 25], [-83, 77, 78, 0, 0, -27, 25]], p.edge)
    shin.sweep(p.edge, [[0, -435, 73, 1], [0, -279, 92, 5], [0, -148, 111, 7], [0, -64, 106, 4]])
    shin.loft(p.trim, [[-60, 81, 95, 8, 0, 73, 17], [2, 92, 104, 3, 0, 0, 49], [57, 81, 88, 9, 0, -60, 11], [44, 55, 45, 10]], p.edge)
    shin.scale(crown, [[0, -145, 117, 1, 0], [0, -17, 165, 60, 53], [0, 65, 135, 37, 43], [0, 142, 100, 0, 0]], p.edge)
    shin.sweep(p.alloy, [[s * 45, -80, 100, 0], [s * 85, -6, 71, 19], [s * 106, 72, 24, 13], [s * 118, 111, -47, 0]])
    const foot = forge(j[`foot${k}`])
    foot.loft(p.trim, [[16, 72, 167, 79, 0, 0, 37], [44, 69, 161, 73, 0, 0, 33], [74, 64, 129, 49, 0, 0, 12], [119, 55, 76, 2], [175, 49, 53]], p.alloy)
    for (let i = 0; i < 3; i++) {
      const y = 48 + i * 27, z = 198 - i * 47
      foot.loft(p.trim, [[y, 69, 57, z, 0, 18, 17], [y + 24, 59, 58, z - 21, 0, 9, 14], [y + 42, 22, 26, z - 38]], i === 0 ? p.edge : p.trim, 12)
    }
    foot.sweep(p.edge, [[0, 143, 71, 1], [0, 113, 155, 6], [0, 73, 231, 6], [0, 32, 289, 1]])
  }
  for (const [k, s] of LIMBS) {
    const arm = forge(j[`upper${k}`])
    arm.loft(p.trim, [[-297, 61, 64], [-222, 76, 80], [-80, 82, 92]], p.alloy)
    const fore = forge(j[`fore${k}`])
    fore.loft(p.trim, [[-293, 48, 51, 0, 0, 17], [-240, 49, 52], [-138, 71, 71, 3], [-60, 81, 80, 0, 0, -66, 18]], p.edge)
    fore.loft(p.trim, [[-63, 74, 69, 0, 0, 46, 18], [0, 76, 76, 0, 0, 0, 44], [49, 58, 59, 0, 0, -34, 21]], p.alloy)
    fore.scale(p.trim, [[0, -302, 55, 0, 0], [0, -172, 84, 53, 41], [0, -84, 109, 42, 36], [0, 24, 136, 0, 0]], p.edge)
    fore.loft(p.trim, [[-389, 53, 59], [-345, 51, 55], [-308, 43, 43]], p.edge, 12)
    fore.loft(p.alloy, [[-344, 52, 56, 0, 0, 9], [-334, 51, 54, 0, 0, 8]], undefined, 12)
    for (const z of [-36, -12, 12, 36]) fore.sweep(p.edge, [[s * 33, -366, z, 5], [s * 40, -395, z, 7], [s * 25, -416, z, 5], [s * 5, -422, z, 1]], 5)
  }
}

export const wyrm: GearSet = {
  colors: {
    body: '#10131c', cloth: '#10212c', bone: '#070b11', trim: '#102330',
    edge: '#ffdb82', alloy: '#b6853e', glow: '#f7bf69', aura: '#1fd0e8',
    // Use the two spare inks for the high crown and the raised plates. Neither emits light.
    glass: '#416982', spark: '#203e52',
  },
  finish: { glass: 'metal', spark: 'metal' },
  helm, chest: harness,
  cloak: {
    width: .267, flare: .205, length: 1.66, stiff: .12, lean: .025, sweep: .135,
    ribs: [-2 / 3, -1 / 3, 0, 1 / 3, 2 / 3],
    drape(u, v) {
      // The wing fingers fan out from the collar. Each bay has a low scallop and a few torn points.
      const x = Math.abs(u)
      const rib = u * Math.PI * 3
      const hem = .965 - .126 * Math.abs(Math.sin(rib)) - .087 * x + .028 * Math.sin(37 * u)
      const down = v + (hem - 1) * v ** 3
      const across = .5 + .5 * u * (1 - .76 * (1 - x) * (1 - v) ** 3) + .025 * (1 - x) * Math.sin(v * 7 - x * 3)
      const depth = -(.024 + .022 * v) * Math.cos(2 * rib) - .036 * Math.cos(5 * v + u * 3) + .055 * x
      return { across, down, depth, slope: -Math.sin(2 * rib) * 1.46 }
    },
    weave(u, v) {
      if (v > .83 && (Math.abs(u - .16) < .04 || Math.abs(u + .52) < .04)) return null
      return 'cloth'
    },
  },
  arms: {
    blade(j, p) {
      const { spark: steel } = p
      const { loft, sweep, scale } = forge(j, { blade: true })
      loft(p.body, [[-328, 22, 20], [-213, 27, 25], [-61, 24, 23], [102, 30, 25]], p.alloy, 10)
      for (let i = 0; i < 11; i++) {
        const y = -281 + i * 33
        loft(p.trim, [[y, 28, 26, 0, 0, 19], [y + 20, 26, 25, 0, 0, 19]], i === 0 || i === 10 ? p.edge : undefined, 8)
      }
      loft(p.alloy, [[-418, 1, 1], [-338, 49, 43], [-307, 42, 35], [-283, 24, 24]], undefined, 8)
      loft(p.edge, [[109, 82, 12], [315, 124, 19], [513, 98, 16], [1450, 72, 12], [1900, 0, 0]], undefined, 8)
      loft(steel, [[109, 74, 24], [315, 111, 33], [513, 86, 29], [1450, 60, 21], [1834, 0, 0]], undefined, 8)
      for (const s of SIDES) {
        sweep(p.trim, [[0, 120, 0, 74], [s * 103, 148, 0, 45], [s * 178, 199, 0, 36], [s * 225, 282, 0, 21], [s * 250, 394, 0, 0]], 10)
        sweep(p.edge, [[0, 72, 0, 10], [s * 104, 107, 0, 13], [s * 196, 169, 0, 11], [s * 247, 277, 0, 6], [s * 250, 394, 0, 0]])
        sweep(p.alloy, [[s * 66, 132, 0, 27], [s * 153, 119, 0, 24], [s * 228, 130, 0, 14], [s * 281, 168, 0, 1]])
        for (const face of SIDES) {
          sweep(p.edge, [[0, 232, face * 45, 5], [s * 61, 368, face * 23, 7], [s * 25, 595, face * 26, 4], [0, 1112, face * 23, 1]], 5)
          sweep(p.alloy, [[s * 180, 224, face * 22, 0], [s * 111, 182, face * 44, 12], [s * 68, 173, face * 56, 15], [s * 48, 209, face * 58, 9], [s * 21, 316, face * 39, 0]])
        }
        scale(p.trim, [[0, 4, s * 45, 1, 0], [0, 131, s * 80, 73, s * 44], [0, 215, s * 60, 44, s * 32], [0, 404, s * 34, 1, 0]], p.edge)
        sweep(p.edge, [[0, -402, s * 13, 0], [0, -337, s * 44, 10], [0, -294, s * 26, 3]])
      }
    },
    sidearm(j, p) {
      const { sweep } = forge(j)
      // A revolving chamber sits clear of the knuckles, behind a stepped, open muzzle.
      sweep(p.body, [[0, -99, -45, 35], [0, -77, -34, 37], [0, 52, 1, 30], [0, 85, 12, 35]])
      sweep(p.trim, [[0, 62, -97, 4], [0, 86, -42, 42], [0, 83, 99, 55], [0, 88, 173, 46], [0, 88, 413, 38]], 8)
      sweep(p.alloy, [[0, 69, 25, 47], [0, 69, 46, 74], [0, 69, 155, 74], [0, 69, 165, 43]], 12)
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * i / 3, x = 58 * Math.cos(a), y = 69 + 58 * Math.sin(a)
        sweep(p.trim, [[x, y, 39, 11], [x, y, 51, 24], [x, y, 145, 24], [x, y, 155, 12]], 6)
      }
      sweep(p.alloy, [[0, 26, 43, 9], [0, 15, 113, 10], [0, -35, 101, 10], [0, -47, 28, 8]], 6)
      sweep(p.edge, [[0, 124, -20, 3], [0, 149, 109, 11], [0, 119, 321, 6], [0, 140, 373, 2]])
      sweep(p.trim, [[0, 89, 314, 39], [0, 89, 386, 55], [0, 89, 414, 50], [0, 89, 415, 31], [0, 89, 364, 30]], 10)
      sweep(p.edge, [[0, 89, 372, 54], [0, 89, 388, 56]], 10)
      sweep(p.bone, [[0, 89, 390, 31], [0, 89, 391, 0]], 10)
    },
  },
}
