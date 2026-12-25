import { type GearSet, LIMBS, SIDES } from './kit'
import { starters } from './starters'
import { forge, shape, cutMetal, armingSuit } from './platework'

export const kestrel: GearSet = {
  arms: starters.warden.arms,
  body: { size: 1, broad: 0.8 },
  colors: {
    body: '#211c2b',
    bone: '#0d0a17',
    cloth: '#564355',
    glass: '#342b43',
    trim: '#be6835',
    alloy: '#f1ab50',
    edge: '#fff0a2',
    glow: '#25c48a',
    spark: '#067549',
  },
  finish: { glass: 'metal', spark: 'metal' },
  cloak: { width: 0.18, length: 0.4, lean: 0, stiff: 0, flare: 0, weave: () => null },
  helm({ head }, p) {
    const { loft, sweep, scale } = forge(head)
    loft(p.bone, [
      [-132, 52, 68, 16],
      [-60, 95, 110],
      [44, 98, 118],
      [93, 64, 83],
    ])
    loft(
      p.glass,
      [
        [-105, 81, 74, -30],
        [-35, 112, 100, -28],
        [74, 101, 110, -26],
      ],
      p.trim,
      12,
    )
    loft(
      p.trim,
      [
        [-68, 88, 99, 8, 0, 65, 31],
        [-29, 101, 113, 6, 0, 44, 24],
      ],
      p.alloy,
      12,
    )
    loft(
      p.alloy,
      [
        [39, 114, 130, -6, 0, 69, 27],
        [90, 106, 116, -12, 0, 48, 22],
        [130, 73, 86, -19],
        [152, 1, 2, -23],
      ],
      p.edge,
      12,
    )
    scale(
      p.trim,
      [
        [0, -33, 161, 1, 0],
        [0, 43, 157, 45, 25],
        [0, 105, 110, 38, 24],
        [0, 179, 30, 1, 1],
      ],
      p.edge,
    )
    for (const s of SIDES) {
      sweep(
        p.trim,
        [
          [s * 69, 34, 104, 26],
          [s * 105, 82, 33, 32],
          [s * 128, 152, -34, 19],
          [s * 145, 235, -116, 0],
        ],
        5,
      )
      sweep(
        p.edge,
        [
          [s * 46, 19, 136, 5],
          [s * 99, 91, 67, 9],
          [s * 123, 159, -15, 7],
          [s * 145, 235, -116, 0],
        ],
        5,
      )
      sweep(
        p.alloy,
        [
          [s * 85, 9, 84, 15],
          [s * 115, 33, 14, 43],
          [s * 117, 69, -57, 25],
          [s * 127, 114, -125, 0],
        ],
        6,
      )
      sweep(
        p.spark,
        [
          [s * 106, 10, 79, 1],
          [s * 137, 31, 32, 26],
          [s * 141, 56, -18, 21],
          [s * 121, 81, -74, 0],
        ],
        5,
      )
      sweep(p.glow, [
        [s * 107, 12, 77, 1],
        [s * 156, 33, 31, 4],
        [s * 158, 56, -15, 1],
      ])
    }
    cutMetal(head)
  },
  chest(j, p) {
    armingSuit(j, p)
    const { loft, sweep, scale } = forge(j.chest)
    loft(
      p.glass,
      [
        [183, 162, 120, 0, 0, 53],
        [333, 216, 159],
        [459, 233, 154],
        [518, 193, 114],
      ],
      p.trim,
    )
    loft(
      p.glass,
      [
        [464, 177, 141, 0, 0, 89],
        [564, 166, 139, 0, 0, 78],
        [613, 151, 123, 0, 0, 88],
      ],
      p.trim,
    )
    for (let i = 0; i < 3; i++) {
      const y = 110 + i * 75
      scale(
        i === 2 ? p.trim : p.alloy,
        [
          [0, y - 97, 157 + i * 20, 4, 2],
          [0, y, 179 + i * 18, 95 + 32 * i, 56],
          [0, y + 53, 169 + i * 17, 75 + 30 * i, 43],
        ],
        p.trim,
      )
    }
    for (const s of SIDES) {
      scale(p.trim, [
        [s * 80, 168, 137, 4, 1],
        [s * 130, 289, 182, 73, 61],
        [s * 164, 373, 153, 69, 46],
        [s * 209, 444, 95, 8, 3],
      ])
      // Gold brows framing the green inset on each side of the cuirass.
      sweep(
        p.alloy,
        [
          [s * 12, 387, 196, 18],
          [s * 93, 417, 187, 45],
          [s * 196, 481, 120, 45],
          [s * 280, 550, 45, 2],
        ],
        5,
      )
      sweep(p.edge, [
        [s * 14, 410, 202, 6],
        [s * 89, 454, 190, 9],
        [s * 202, 517, 121, 6],
        [s * 279, 549, 46, 1],
      ])
      sweep(
        p.spark,
        [
          [s * 47, 344, 205, 1],
          [s * 110, 359, 186, 27],
          [s * 172, 387, 143, 21],
          [s * 194, 408, 121, 2],
        ],
        6,
      )
      sweep(p.glow, [
        [s * 62, 347, 213, 1],
        [s * 121, 361, 207, 6],
        [s * 172, 390, 161, 1],
      ])
      sweep(
        p.alloy,
        [
          [s * 36, 314, 206, 3],
          [s * 134, 322, 176, 14],
          [s * 208, 393, 104, 3],
        ],
        5,
      )
      sweep(p.trim, [
        [s * 11, 352, 205, 7],
        [s * 24, 415, 211, 12],
        [s * 79, 514, 164, 9],
        [s * 148, 574, 86, 3],
      ])
      sweep(
        p.trim,
        [
          [s * 203, 482, -73, 18],
          [s * 138, 402, -139, 22],
          [0, 295, -148, 11],
        ],
        5,
      )
      sweep(
        p.alloy,
        [
          [s * 181, 451, -91, 6],
          [s * 92, 399, -155, 8],
          [0, 350, -164, 4],
        ],
        5,
      )
      const cap = forge(j.chest, { origin: [s * 286, 458, 0] })
      const shoulder = cap.loft(
        p.trim,
        [
          [-75, 137, 142],
          [-50, 126, 134],
          [0, 130, 145],
          [64, 93, 103],
          [80, 4, 5],
        ],
        undefined,
        12,
      )
      const rim = cap.loft(
        p.alloy,
        [
          [-79, 135, 141],
          [-72, 141, 146],
          [-62, 136, 140],
        ],
        undefined,
        12,
      )
      for (const mesh of [shoulder, rim]) shape(mesh, false, (x, y, z) => [x, y + (s * x - 286) * 0.27 - 14 * Math.abs(z / 145), z])

      cap.sweep(
        p.alloy,
        [
          [0, -23, 53, 59],
          [s * 78, 9, 31, 69],
          [s * 189, 74, 0, 0],
        ],
        5,
      )
      cap.sweep(p.spark, [
        [0, -36, 91, 34],
        [s * 52, -60, 72, 25],
        [s * 92, -84, 51, 0],
      ])
      // Two swept blades, with an inset copper face inside a raised gold rim.
      for (const i of [0, 1]) {
        const x = 238 + 48 * i,
          y = 486 - 32 * i,
          z = -62 + 110 * i
        const tip = 407 + 77 * i,
          top = 873 - 94 * i
        scale(
          p.alloy,
          [
            [s * (x - 52), y - 54, z + 48, 5, 2],
            [s * x, y + 57, z + 45, 57, 54],
            [s * (x + 67), y + 202, z + 14, 49, 44],
            [s * (tip - 41), top - 79, z - 9, 34, 28],
            [s * tip, top, z - 53, 1, 0],
          ],
          p.edge,
        )
        scale(p.trim, [
          [s * x, y + 26, z + 53, 1, 1],
          [s * (x + 31), y + 129, z + 43, 30, 20],
          [s * (tip - 48), top - 88, z + 6, 21, 13],
          [s * (tip - 9), top - 21, z - 35, 1, 0],
        ])
      }
    }

    cutMetal(j.chest)

    // Legs
    const belt = forge(j.hips)
    belt.loft(
      p.glass,
      [
        [12, 178, 149],
        [98, 163, 127],
      ],
      p.trim,
    )
    belt.scale(
      p.alloy,
      [
        [0, -157, 202, 3, 1],
        [0, -36, 191, 81, 37],
        [0, 57, 172, 44, 24],
        [0, 123, 127, 1, 1],
      ],
      p.edge,
    )
    for (const s of SIDES) {
      belt.sweep(
        p.alloy,
        [
          [0, -74, 196, 21],
          [s * 99, 1, 153, 31],
          [s * 177, 66, 59, 14],
        ],
        5,
      )
      const side = forge(j.skirt[s === 1 ? 1 : 2])
      side.scale(
        p.trim,
        [
          [0, -349, 54, 2, 1],
          [0, -193, 65, 86, 53],
          [0, -38, 44, 112, 46],
          [0, 6, 22, 43, 16],
        ],
        p.alloy,
      )
      belt.scale(
        p.alloy,
        [
          [s * 218, -205, 125, 2, 1],
          [s * 173, -102, 163, 69, 42],
          [s * 136, 2, 161, 79, 43],
          [s * 171, 71, 78, 19, 11],
        ],
        p.edge,
      )
    }
    belt.sweep(
      p.alloy,
      [
        [0, -143, 204, 2],
        [0, -57, 192, 38],
        [0, 7, 187, 3],
      ],
      5,
    )
    const apron = forge(j.skirt[0])
    for (const s of SIDES) {
      apron.scale(p.body, [
        [s * 44, -540, -3, 1, 1],
        [s * 83, -470, 0, 64, 12],
        [s * 89, -130, -14, 65, 15],
        [s * 85, -44, -58, 42, 9],
      ])
      for (let i = 0; i < 5; i++) {
        const x = s * (31 + i * 26)
        apron.sweep(
          p.cloth,
          [
            [x, -93, -28, 12],
            [x, -452, 4, 12],
            [x, -535 + i * 18, 1, 1],
          ],
          5,
        )
        for (let r = 0; r < 13; r++) {
          const y = -112 - r * 29 - (i % 2) * 13,
            z = -15 + ((-y - 93) * 32) / 359
          apron.sweep(
            (i + r) % 3 ? p.glass : p.trim,
            [
              [x, y - 10, z, 1],
              [x, y, z, 9],
              [x, y + 10, z, 1],
            ],
            4,
          )
        }
      }
    }
    for (const joint of [j.hips, ...j.skirt]) cutMetal(joint)

    // Gloves
    for (const [k, s] of LIMBS) {
      const arm = forge(j[`fore${k}`]),
        upper = forge(j[`upper${k}`])
      upper.loft(
        p.glass,
        [
          [-324, 53, 58],
          [-202, 70, 78],
          [-134, 73, 85],
        ],
        p.bone,
        10,
      )
      arm.loft(
        p.glass,
        [
          [-309, 38, 39],
          [-159, 68, 73],
          [-79, 84, 83],
        ],
        p.trim,
        10,
      )
      arm.sweep(
        p.spark,
        [
          [-s * 41, -265, 18, 7],
          [-s * 70, -173, 10, 37],
          [-s * 79, -109, 4, 31],
          [-s * 81, -74, 0, 1],
        ],
        6,
      )
      const gauntlet = j[`fore${k}`]
      const start = gauntlet.children.length
      arm.scale(
        p.alloy,
        [
          [0, -338, 44, 1, 0],
          [0, -225, 77, 43, 20],
          [0, -129, 88, 41, 24],
          [s * 21, -81, 79, 6, 1],
        ],
        p.edge,
      )
      arm.sweep(
        p.alloy,
        [
          [-s * 54, -147, 43, 2],
          [s * 22, -91, 89, 27],
          [s * 92, -47, 53, 37],
          [s * 178, 39, 6, 0],
        ],
        5,
      )
      arm.sweep(
        p.trim,
        [
          [-s * 41, -197, 38, 0],
          [0, -249, 68, 21],
          [s * 67, -288, 16, 0],
        ],
        5,
      )
      for (const mesh of gauntlet.children.slice(start)) mesh.rotation.z = Math.PI
      arm.loft(
        p.glass,
        [
          [-395, 32, 52],
          [-346, 41, 53],
          [-316, 36, 43],
        ],
        p.bone,
        10,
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
          [-440, 51, 57],
          [-260, 69, 76, -9],
          [-133, 84, 89, -7],
          [-54, 77, 86],
        ],
        p.trim,
        10,
      )
      for (const d of SIDES) {
        shin.sweep(
          p.spark,
          [
            [d * 53, -221, 51, 0],
            [d * 76, -151, 47, 29],
            [d * 73, -92, 54, 20],
            [d * 65, -61, 36, 1],
          ],
          6,
        )
        shin.sweep(
          p.alloy,
          [
            [0, -237, 83, 8],
            [d * 67, -185, 64, 14],
            [d * 97, -139, 27, 2],
          ],
          5,
        )
      }
      shin.scale(
        p.alloy,
        [
          [0, -254, 89, 2, 1],
          [0, -134, 114, 48, 31],
          [0, -32, 134, 65, 46],
          [s * 29, 83, 120, 37, 27],
          [s * 52, 133, 116, 1, 1],
        ],
        p.edge,
      )
      shin.sweep(
        p.trim,
        [
          [0, -438, 62, 7],
          [0, -298, 78, 12],
          [0, -231, 84, 15],
        ],
        5,
      )
      foot.loft(
        p.glass,
        [
          [1, 61, 153, 66],
          [52, 62, 142, 63],
          [117, 48, 68, 0],
        ],
        p.trim,
      )
      foot.sweep(
        p.alloy,
        [
          [0, 53, 95, 69],
          [0, 53, 163, 67],
          [0, 19, 272, 1],
        ],
        6,
      )
      foot.scale(
        p.trim,
        [
          [0, 18, 267, 1, 1],
          [0, 85, 158, 46, 18],
          [0, 115, 82, 37, 17],
          [0, 126, 38, 1, 1],
        ],
        p.edge,
      )

      cutMetal(j[`shin${k}`])
      cutMetal(j[`foot${k}`])
    }
  },
}
