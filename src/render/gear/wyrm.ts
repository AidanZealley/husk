import { forge } from './forge'
import { type KnightSet, LIMBS, SIDES } from './kit'

/** What is left of a dead dragon-god. Its one big mark is the golden lower jaw that still guards the throat. */
export const wyrm: KnightSet = {
  colors: {
    body: '#10131c', cloth: '#10212c', bone: '#070b11', trim: '#16303f',
    edge: '#ffdb82', alloy: '#b6853e', glow: '#f7bf69', aura: '#1fd0e8',
    // Use the two spare inks for the high crown and the raised plates. Neither emits light.
    glass: '#416982', spark: '#203e52',
  },
  finish: { glass: 'metal', spark: 'metal' },
  helm({ head }, p) {
    const { glass: crown, spark: steel } = p
    const { loft, sweep } = forge(head, { origin: [0, 32, 41] })
    loft(p.body, [[-141, 51, 60, 36], [-80, 99, 108], [20, 104, 131, -9], [94, 83, 95], [117, 16, 16]])
    loft(crown, [[52, 116, 153, -16, 0, 57, 32], [83, 108, 143, -13, 0, 33, 24], [123, 86, 121, -24, 0, 13, 12], [159, 2, 2, -55]], p.edge)
    loft(steel, [[-114, 74, 94, 7, 0, 41, 25], [-72, 103, 119, -2, 0, 19, 40], [12, 111, 143, -9, 0, 43, 33], [4, 94, 112, -8, 0, 43]])
    // Pointed nape under the swept crown.
    loft(p.trim, [[-79, 89, 80, -50], [-45, 107, 87, -62], [68, 106, 93, -54]])
    for (const s of SIDES) {
      sweep(crown, [[s * 83, 19, 26, 47], [s * 115, 69, -14, 45], [s * 144, 118, -72, 36], [s * 166, 166, -115, 27], [s * 176, 242, -160, 15], [s * 171, 331, -176, 0]])
      sweep(p.edge, [[s * 60, 28, 121, 2], [s * 123, 77, 43, 12], [s * 156, 129, -32, 12], [s * 180, 178, -89, 11], [s * 179, 239, -145, 13], [s * 171, 331, -176, 0]])
    }
  },
  chest(j, p) {
    const { glass: crown, spark: steel } = p
    const { loft, sweep, scale } = forge(j.chest)
    // A plain dark belly under one breastplate, which comes to a point.
    loft(p.trim, [[-60, 180, 142], [60, 172, 140, 0, 0, 0, 16], [250, 204, 160]])
    loft(steel, [[290, 212, 166, 0, 0, 130, 31], [361, 244, 188, 2, 0, 58, 27], [422, 246, 173, 0, 0, 23, 28], [488, 222, 132, 0, 0, 7, 12], [543, 106, 109]], p.edge)
    scale(p.edge, [[0, 220, 236, 2, 0], [0, 380, 232, 34, 18], [0, 440, 206, 2, 5]])
    // The spine passes over the top of the wing skin.
    loft(p.trim, [[310, 80, 66, -219, 0, 6], [440, 140, 76, -200], [560, 90, 60, -140]])
    loft(steel, [[470, 174, 66, -219, 0, 6], [541, 190, 71, -203], [602, 104, 45, -140]], p.edge)
    for (const s of SIDES) {
      // The jaw opens at the temples, exposing the teeth inside the collar.
      sweep(p.alloy, [[0, 441, 186, 30], [s * 90, 479, 160, 35], [s * 167, 531, 89, 36], [s * 181, 578, -32, 50], [s * 146, 623, -138, 26], [s * 88, 669, -190, 0]])
      for (let i = 0; i < 3; i++) {
        const k = i * 1.5, x = s * (65 + k * 35), y = 474 + k * 23, z = 176 - k * 27
        sweep(p.edge, [[x, y, z, 21 + k * 3], [x + 5 * s, y + 46, z, 15 + k * 2], [x, y + 97 + k * 12, z - 14, 0]])
      }
      // Folded wings. The leading bone hooks back over a broad web, with a shorter spur underneath.
      loft(p.trim, [[300, 122, 140, 0, s * 320, 52], [389, 126, 144, 0, s * 309], [520, 88, 110, -6, s * 286]])
      loft(steel, [[430, 158, 188, -7, s * 291, 80], [489, 149, 166, -21, s * 281, 33], [537, 117, 121, -49, s * 287], [575, 52, 73, -82, s * 303]], p.edge)
      loft(steel, [[451, 104, 179, -42, s * 328], [504, 122, 171, -103, s * 338], [557, 105, 144, -159, s * 383], [597, 71, 126, -213, s * 426], [635, 44, 79, -273, s * 467], [701, 1, 2, -424, s * 521]])
      sweep(crown, [[s * 296, 462, 19, 86], [s * 324, 515, 9, 67], [s * 388, 571, -63, 51], [s * 446, 619, -143, 37], [s * 493, 661, -273, 22], [s * 521, 701, -424, 0]])
      sweep(p.edge, [[s * 261, 389, 171, 1], [s * 285, 461, 174, 13], [s * 323, 515, 96, 18], [s * 382, 585, 3, 17], [s * 448, 645, -115, 14], [s * 496, 683, -251, 10], [s * 521, 701, -424, 0]])
      sweep(p.trim, [[s * 332, 395, 0, 75], [s * 410, 456, -25, 72], [s * 482, 506, -79, 53], [s * 547, 536, -171, 32], [s * 586, 598, -326, 0]])
    }
    for (const [k] of LIMBS) forge(j[`upper${k}`]).loft(p.trim, [[-297, 61, 64], [-222, 76, 80], [-80, 82, 92]])
  },
  gloves(j, p) {
    const { glass: crown, spark: steel } = p
    for (const [k] of LIMBS) {
      const { loft, scale } = forge(j[`fore${k}`])
      loft(steel, [[-300, 50, 53, 0, 0, 17], [-240, 54, 57], [-110, 78, 80, 3], [-30, 86, 88, 0, 0, 0, 26], [49, 58, 59, 0, 0, 0, 21]])
      // One blade of plate from the wrist up past the elbow.
      scale(crown, [[0, -302, 58, 2, 0], [0, -172, 92, 56, 44], [0, -50, 122, 58, 50], [0, 60, 150, 30, 24], [0, 170, 178, 0, 0]])
      // The cuff over the fist is the gold on this piece.
      loft(p.trim, [[-389, 58, 66], [-345, 60, 66], [-300, 50, 53]])
      loft(p.alloy, [[-322, 62, 66], [-292, 64, 68]])
    }
  },
  legs(j, p) {
    const { glass: crown, spark: steel } = p
    const waist = forge(j.hips)
    waist.loft(p.body, [[-94, 156, 116, 0, 0, 31], [-20, 193, 157], [140, 158, 120]])
    waist.loft(p.trim, [[50, 191, 157, 0, 0, 41, 15], [126, 178, 141, 0, 0, 34, 18]], p.edge)
    // Three plates of tail down the front, the last with a golden tip.
    const tail = forge(j.skirt[0])
    for (let i = 0; i < 3; i++) {
      const y = -300 + i * 150, w = 58 + i * 16
      tail.scale(i % 2 ? steel : p.trim, [[0, y - 120, 36, 1, 0], [0, y + 10, 52 + i * 3, w, 34], [0, y + 100, 26 + i * 3, w - 3, 26], [0, y + 150, 4, 24, 19]])
    }
    tail.scale(p.edge, [[0, -424, 42, 1, 0], [0, -350, 52, 26, 12], [0, -290, 56, 2, 2]])
    for (const [k, s] of LIMBS) {
      const thigh = forge(j[`thigh${k}`])
      thigh.loft(p.trim, [[-403, 76, 87, 6, 0, 25, 8], [-320, 92, 98, 8, 0, 12, 13], [-205, 102, 118, 6], [-65, 110, 130]])
      thigh.loft(steel, [[-250, 106, 140, 0, s * 38, 66, 10], [-130, 112, 142, 0, s * 34, 20, 12], [-30, 96, 124, -9, s * 22]])
      const shin = forge(j[`shin${k}`])
      shin.loft(p.trim, [[-60, 81, 95, 8, 0, 40, 17], [2, 92, 104, 3, 0, 0, 49], [57, 81, 88, 9, 0, 0, 11]])
      shin.scale(crown, [[0, -165, 117, 1, 0], [0, -17, 165, 66, 58], [0, 75, 140, 42, 46], [0, 190, 120, 0, 0]])
    }
  },
  boots(j, p) {
    const { glass: crown, spark: steel } = p
    for (const [k] of LIMBS) {
      forge(j[`shin${k}`]).loft(steel, [[-420, 64, 72, -5, 0, 24, 9], [-377, 58, 66, 0, 0, 20, 14], [-269, 66, 82, -8, 0, 0, 26], [-166, 86, 101, -13, 0, 0, 30], [-56, 80, 88]])
      const foot = forge(j[`foot${k}`])
      foot.loft(p.body, [[0, 72, 170, 72], [24, 72, 170, 72], [34, 66, 160, 70]])
      foot.loft(steel, [[18, 74, 168, 79, 0, 0, 37], [60, 70, 148, 62, 0, 0, 24], [119, 58, 80, 6], [175, 52, 57]])
      // A pointed cap over the toes.
      foot.scale(crown, [[0, 30, 292, 2, 0], [0, 62, 250, 44, 30], [0, 100, 170, 54, 40], [0, 150, 84, 34, 24]])
    }
  },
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
