import { type GearSet, LIMBS, SIDES } from './kit'
import { starters } from './starters'
import { forge, shape, cutMetal, armingSuit } from './platework'

export const thorn: GearSet = {
  arms: starters.warden.arms,
  body: { size: 1, broad: 0.8 },
  colors: {
    body: '#211c29',
    bone: '#100e16',
    cloth: '#703d2c',
    glass: '#483d52',
    trim: '#95879f',
    alloy: '#d5cad9',
    edge: '#fff5ff',
    glow: '#b59aff',
  },
  finish: { glass: 'metal' },
  cloak: { width: 0.18, length: 0.4, lean: 0, stiff: 0, flare: 0, weave: () => null },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head)
    loft(p.bone, [
      [-135, 48, 63, 18],
      [-89, 81, 98, 7],
      [-32, 94, 119],
      [57, 94, 113],
      [105, 49, 59],
    ])
    loft(
      p.glass,
      [
        [-101, 74, 94, -6, 0, 33, 15],
        [-63, 94, 112, -2, 0, 32, 17],
        [-16, 103, 121, -4, 0, 39, 17],
      ],
      p.trim,
      16,
    )
    loft(
      p.trim,
      [
        [40, 111, 132, -5, 0, 58, 21],
        [62, 108, 128, -7, 0, 48, 20],
        [102, 84, 106, -10, 0, 21, 16],
        [143, 36, 55, -19],
        [150, 1, 3, -20],
      ],
      p.edge,
      12,
    )
    scale(
      p.alloy,
      [
        [0, -21, 150, 2, 1],
        [0, 32, 144, 41, 18],
        [0, 93, 111, 55, 23],
        [0, 145, 23, 16, 9],
      ],
      p.edge,
    )
    loft(
      p.glass,
      [
        [137, 43, 49, -23],
        [156, 45, 51, -25],
        [173, 27, 32, -27],
      ],
      p.alloy,
      8,
    )
    sweep(
      p.alloy,
      [
        [0, 163, -28, 22],
        [0, 200, -38, 35],
        [0, 235, -53, 26],
        [0, 336, -91, 0],
      ],
      6,
    )
    for (const s of SIDES) {
      sweep(p.glow, [
        [s * 15, -31, 132, 4],
        [s * 57, -12, 112, 8],
        [s * 88, 5, 70, 2],
      ])
      sweep(
        p.alloy,
        [
          [s * 51, 12, 116, 8],
          [s * 108, 33, 34, 18],
          [s * 128, 68, -78, 4],
        ],
        5,
      )
      scale(p.trim, [
        [s * 79, -109, 27, 3, 2],
        [s * 94, -25, 56, 17, 58],
        [s * 103, 25, 62, 13, 75],
      ])
    }
    cutMetal(head)
  },
  chest(j, p) {
    armingSuit(j, p)
    const { loft, sweep, scale } = forge(j.chest)
    // Faceted spine under the collar, with the ridge facing backwards.
    loft(p.glass, [
      [159, 4, 4, -150],
      [327, 169, 63, -153],
      [438, 146, 57, -151],
      [507, 58, 24, -137],
    ], p.trim, 8)
    for (const s of SIDES)
      sweep(p.trim, [
        [0, 162, -155, 3],
        [s * 160, 327, -169, 9],
        [s * 87, 433, -191, 8],
        [0, 476, -184, 3],
      ])
    // Stepped black lames visible inside the vaulted silver breastplate.
    for (let i = 0; i < 3; i++)
      loft(
        i === 2 ? p.glass : p.body,
        [
          [185 + i * 58, 166 + i * 23, 135 + i * 19, 0, 0, 57, 18],
          [262 + i * 58, 185 + i * 20, 141 + i * 19, 0, 0, 32, 21],
        ],
        p.bone,
        20,
      )
    loft(
      p.trim,
      [
        [217, 195, 157, -8, 0, -173, 47],
        [348, 235, 187, -5, 0, -69, 29],
        [440, 241, 173, -3, 0, -6, 20],
        [507, 209, 144],
        [543, 132, 113],
      ],
      p.alloy,
      16,
    )
    loft(
      p.glass,
      [
        [494, 157, 137],
        [553, 148, 122],
        [578, 142, 117],
      ],
      p.edge,
    )
    loft(
      p.alloy,
      [
        [522, 167, 140, -9, 0, 38],
        [560, 178, 152, -13, 0, 42],
        [645, 176, 149, -21, 0, 126],
        [650, 156, 129, -21, 0, 126],
      ],
      p.trim,
      20,
    )
    for (const s of SIDES) {
      scale(p.trim, [
        [s * 147, 146, 104, 2, 0],
        [s * 164, 246, 141, 39, 43],
        [s * 177, 353, 153, 49, 53],
        [s * 173, 439, 123, 35, 41],
      ])
      sweep(p.edge, [
        [0, 393, 199, 5],
        [s * 78, 366, 173, 6],
        [s * 141, 304, 145, 5],
        [s * 157, 208, 115, 2],
      ])
      sweep(p.cloth, [
        [s * 118, -50, 99, 14],
        [s * 80, 40, 108, 15],
        [0, 98, 125, 15],
        [-s * 89, 167, 111, 14],
        [-s * 143, 221, 82, 7],
      ])
      // A steep single cap opposite a flatter, scalloped double pauldron.
      const big = s === 1,
        x = s * (big ? 284 : 268)
      const shoulder = forge(j.chest, { origin: [x, 463, 0] })
      const cap = shoulder.loft(
        big ? p.alloy : p.trim,
        [
          [0, 158, 160],
          [14, 155, 159],
          [67, 104, 119],
          [big ? 79 : 104, 33, 52, -9, -s * 21],
          [big ? 86 : 113, 1, 1, -12, -s * 28],
        ],
        undefined,
        12,
      )
      shape(cap, false, (u, y, z) => [u, y + 36 - s * (u - x) * 0.29 - 27 * Math.abs(z / 160), z])
      const lip = shoulder.loft(
        p.edge,
        [
          [-5, 153, 156],
          [0, 164, 167],
          [11, 158, 162],
        ],
        undefined,
        12,
      )
      shape(lip, false, (u, y, z) => [u, y + 36 - s * (u - x) * 0.29 - 27 * Math.abs(z / 160), z])
      if (big) {
        for (const [ink, dy] of [
          [p.trim, 0],
          [p.edge, -6],
        ] as const) {
          const layer = shoulder.loft(
            ink,
            [[dy - 68, 192, 177, 0, 37], [dy - 53, 189, 174, 0, 36], ...(dy ? [] : [[38, 132, 136, 0, 6] as [number, number, number, number, number]])],
            undefined,
            20,
          )
          shape(layer, false, (u, y, z) => [u, y - 0.32 * (u - x - 38) + (y < 463 ? Math.cos(10 * Math.atan2(u - x - 37, z)) * 22 : 0), z])
        }
      }
    }
    // Two shallow dishes standing on edge, with their long axes fore to aft.
    for (const side of SIDES) {
      const x = 299 + side * 37
      const fin = loft(p.trim, [
        [472, 8, 100, -74, x],
        [554, 13, 151, -86, x],
        [629, 14, 148, -110, x],
        [688, 11, 111, -129, x],
        [721, 7, 63, -141, x],
        [732, 1, 1, -147, x],
      ], undefined, 12)
      shape(fin, false, (u, y, z) => {
        const bowl = Math.max(0, 1 - ((y - 606) / 126) ** 2 - ((z + 109) / 154) ** 2)
        return [u + (y - 472) * 0.18 - bowl * 33, y, z]
      })
      sweep(p.alloy, [
        [x + 13, 554, 65, 6],
        [x + 28, 629, 38, 8],
        [x + 39, 688, -18, 8],
        [x + 45, 721, -78, 8],
        [x + 47, 732, -147, 7],
        [x + 45, 721, -204, 7],
        [x + 39, 688, -240, 6],
        [x + 28, 629, -258, 5],
        [x + 15, 554, -237, 2],
      ], 6)
    }
    cutMetal(j.chest)

    // Legs
    const waist = forge(j.hips)
    waist.loft(
      p.cloth,
      [
        [51, 177, 144, 0, 0, 26],
        [94, 169, 134, 0, 0, 24],
      ],
      p.bone,
    )
    waist.scale(p.trim, [
      [0, 14, 156, 2, 0],
      [0, 42, 157, 36, 8],
      [0, 65, 149, 22, 7],
    ])
    // Split tails hang together from the rear flap. Stagger the overlap at the waist.
    const rear = forge(j.skirt[3], { origin: [0, 22, -54] })
    for (const s of SIDES) {
      const z = s * 7
      rear.scale(p.trim, [
        [s * 146, -398, 77 + z, 2, 1],
        [s * 111, -241, 65 + z, 99, 29],
        [s * 103, -124, 43 + z, 126, 36],
        [s * 92, -43, 6 + z, 111, 29],
      ], p.alloy)
      for (const side of SIDES)
        rear.sweep(p.alloy, [
          [s * 146, -398, 77 + z, 3],
          [s * 111 + side * 99, -241, 36 + z, 8],
          [s * 103 + side * 126, -124, 7 + z, 5],
        ])
    }
    rear.scale(p.glass, [
      [0, -171, 66, 1, 1],
      [0, -103, 56, 158, 39],
      [0, -38, 21, 174, 38],
    ], p.trim)
    const panel = forge(j.skirt[0])
    panel.scale(p.body, [
      [0, -305, 4, 88, 16],
      [0, -286, 6, 96, 19],
      [0, -175, -6, 104, 18],
      [0, -31, -36, 112, 20],
      [0, -8, -52, 105, 20],
    ])
    for (let i = -5; i <= 5; i++)
      panel.sweep(p.glass, [
        [i * 17, -28, -34, 4],
        [i * 16, -176, -5, 4],
        [i * 14, -279, 7, 3],
      ])
    panel.sweep(p.trim, [
      [-91, -288, -6, 4],
      [0, -302, 9, 5],
      [91, -288, -6, 4],
    ])
    for (const [k, s] of LIMBS) {
      const hip = forge(j.skirt[s === 1 ? 1 : 2])
      hip.scale(
        p.trim,
        [
          [s * 21, -404, 55, 1, 1],
          [0, -265, 59, 76, 38],
          [-s * 12, -98, 63, 132, 55],
          [0, -8, 31, 114, 47],
        ],
        p.alloy,
      )
      hip.loft(
        p.alloy,
        [
          [-64, 138, 62, 6, 0, 36],
          [-16, 147, 75],
          [38, 109, 45, -4],
          [46, 71, 18],
        ],
        p.edge,
      )
      waist.scale(
        p.alloy,
        [
          [s * 149, -66, 124, 8, 1],
          [s * 139, 7, 136, 79, 31],
          [s * 142, 59, 117, 64, 22],
          [s * 174, 92, 75, 22, 13],
        ],
        p.edge,
      )
      waist.sweep(
        p.glass,
        [
          [s * 150, 14, 126, 28],
          [s * 150, 14, 145, 22],
          [s * 150, 14, 153, 1],
        ],
        6,
      )
      const leg = forge(j[`thigh${k}`])
      for (let i = 0; i < 2; i++)
        leg.loft(
          p.glass,
          [
            [-418 + i * 51, 71 + i * 7, 79 + i * 7, 8, 0, 12],
            [-361 + i * 51, 79 + i * 7, 88 + i * 7, 10, 0, 12],
          ],
          p.bone,
        )
      cutMetal(j[`thigh${k}`])
    }
    for (const joint of [j.hips, ...j.skirt]) cutMetal(joint)

    // Gloves
    for (const [k, s] of LIMBS) {
      const upper = forge(j[`upper${k}`]),
        arm = forge(j[`fore${k}`])
      upper.loft(
        p.glass,
        [
          [-324, 56, 61],
          [-286, 64, 67],
          [-223, 75, 84],
          [-213, 69, 77],
        ],
        p.trim,
      )
      // The outer edge climbs above the elbow. The inside scoops down for the bend.
      for (const [ink, offset] of [
        [p.trim, 0],
        [p.edge, 1],
      ] as const) {
        const cuff = arm.loft(
          ink,
          offset
            ? [
                [-98, 91, 84],
                [-88, 96, 89],
                [-78, 91, 84],
              ]
            : [
                [-287, 41, 44],
                [-247, 47, 49],
                [-182, 67, 64],
                [-129, 81, 76],
                [-86, 94, 86],
                [-83, 79, 72],
              ],
          undefined,
          20,
        )
        shape(cuff, true, (x, y, z) => {
          const t = Math.max(0, (y + 210) / 127),
            wing = Math.pow(Math.max(0, (-s * x) / 94), 4) * t
          return [x - s * wing * 44, y + wing * 143 - t * s * x * 0.25, z - 23 * wing]
        })
      }
      for (const side of SIDES)
        arm.sweep(p.trim, [
          [-s * 62, -171, side * 32, 14],
          [-s * 93, -91, side * 47, 29],
          [-s * 136, -29, side * 57 - 25, 17],
          [-s * 174, 9, side * 64 - 55, 0],
        ], 5)
      arm.sweep(
        p.alloy,
        [
          [-s * 36, -267, 20, 3],
          [-s * 68, -181, 29, 8],
          [-s * 101, -76, 9, 11],
          [-s * 135, 66, -22, 1],
        ],
        5,
      )
      for (let i = 0; i < 2; i++)
        arm.loft(
          i ? p.trim : p.alloy,
          [
            [-326 + i * 34, 48, 54],
            [-310 + i * 34, 49, 54],
            [-287 + i * 34, 39, 44],
          ],
          p.edge,
        )
      arm.loft(
        p.glass,
        [
          [-389, 33, 55],
          [-350, 44, 55],
          [-322, 42, 49],
        ],
        p.trim,
      )

      cutMetal(j[`upper${k}`])
      cutMetal(j[`fore${k}`])
    }

    // Boots
    for (const [k, s] of LIMBS) {
      const shin = forge(j[`shin${k}`]),
        foot = forge(j[`foot${k}`])
      shin.loft(
        p.glass,
        [
          [-443, 48, 56],
          [-354, 54, 65, -6],
          [-220, 73, 76, -6],
          [-120, 81, 82, -5],
          [-52, 80, 83],
        ],
        p.trim,
      )
      for (let i = 0; i < 3; i++) {
        const y = -370 + i * 84
        shin.scale(
          i === 1 ? p.glass : p.trim,
          [
            [s * 37, y - 24, 58, 7, 4],
            [0, y + 30, 90 + i * 6, 59 + i * 6, 28],
            [-s * 59, y + 107, 63, 12, 8],
          ],
          p.alloy,
        )
      }
      const knee = shin.loft(
        p.alloy,
        [
          [-111, 73, 79, 5, 0, 55, 19],
          [-49, 105, 103, 4, 0, 36, 20],
          [6, 116, 107, 0, 0, -65, 23],
          [10, 100, 91, 0, 0, -64, 14],
        ],
        p.edge,
        12,
      )
      shape(knee, true, (x, y, z) => [x, y + Math.max(0, x * s - 59) * 1.29, z])
      shin.sweep(
        p.trim,
        [
          [s * 68, -149, 23, 21],
          [s * 107, -64, 17, 23],
          [s * 161, 48, -22, 0],
        ],
        5,
      )
      foot.loft(
        p.glass,
        [
          [3, 64, 155, 67],
          [45, 64, 147, 62],
          [86, 56, 92, 19],
          [144, 46, 57, -6],
        ],
        p.trim,
      )
      foot.sweep(
        p.trim,
        [
          [0, 55, 96, 66],
          [0, 59, 164, 64],
          [0, 38, 226, 42],
          [0, 9, 304, 1],
        ],
        7,
      )
      for (let i = 0; i < 2; i++)
        foot.loft(
          p.trim,
          [
            [42 + i * 35, 68 - i * 6, 104 - i * 19, 95 - i * 48, 0, -12],
            [72 + i * 34, 63 - i * 7, 93 - i * 17, 87 - i * 47],
            [120 + i * 24, 44, 53, 54 - i * 41],
          ],
          p.alloy,
          12,
        )

      cutMetal(j[`shin${k}`])
      cutMetal(j[`foot${k}`])
    }
  },
}
