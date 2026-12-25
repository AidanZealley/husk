import { type KnightSet, LIMBS, SIDES } from './kit'
import { coif } from './body'
import { forge, cutMetal } from './platework'

export const rook: KnightSet = {
  colors: {
    body: '#30212c',
    bone: '#170f1b',
    cloth: '#89241f',
    glass: '#a92b20',
    trim: '#ed5131',
    alloy: '#c1bdcc',
    edge: '#fff6ec',
    glow: '#ffad50',
    aura: '#ffc773',
  },
  finish: { glass: 'metal' },
  cloak: { width: 0.18, length: 0.4, lean: 0, stiff: 0, flare: 0, weave: () => null },
  helm(j, p) {
    coif(j, p)
    const { head } = j
    const { loft, sweep, scale } = forge(head)
    // The lower shell wraps the nape and temples, leaving the eye openings clear.
    loft(
      p.glass,
      [
        [-91, 73, 69, -51, 0, -39],
        [-43, 96, 94, -42, 0, -32],
        [37, 104, 120, -17],
      ],
      p.alloy,
      12,
    )
    // Drop the crown into the V of the mask.
    loft(
      p.glass,
      [
        [46, 105, 132, -10, 0, 65, 19],
        [80, 101, 125, -12, 0, 46, 17],
        [121, 77, 97, -20, 0, 22, 13],
        [144, 42, 57, -27, 0, 8, 7],
        [150, 1, 2, -30],
      ],
      p.trim,
      12,
    )
    sweep(
      p.trim,
      [
        [0, -13, 142, 2],
        [0, 40, 130, 9],
        [0, 105, 89, 11],
        [0, 146, 37, 9],
        [0, 154, -30, 7],
        [0, 132, -98, 2],
      ],
      6,
    )
    for (const s of SIDES) {
      sweep(
        p.alloy,
        [
          [0, -25, 144, 16],
          [s * 46, 11, 125, 24],
          [s * 89, 46, 71, 16],
          [s * 101, 65, 13, 13],
          [s * 88, 81, -69, 7],
          [s * 53, 87, -116, 0],
        ],
        5,
      )
      sweep(
        p.alloy,
        [
          [0, -102, 119, 6],
          [s * 49, -65, 112, 18],
          [s * 86, -23, 78, 17],
          [s * 101, 11, 34, 14],
          [s * 106, 59, 9, 6],
        ],
        5,
      )
      sweep(p.edge, [
        [s * 13, -32, 138, 3],
        [s * 58, -10, 114, 5],
        [s * 78, 3, 94, 1],
      ])
    }
    scale(
      p.alloy,
      [
        [0, -108, 123, 1, 0],
        [0, -62, 150, 30, 22],
        [0, -12, 154, 17, 13],
        [0, 23, 138, 1, 1],
      ],
      p.edge,
    )
    cutMetal(head)
  },
  chest(j, p) {
    const { loft, scale, sweep } = forge(j.chest)
    for (let i = 0; i < 3; i++)
      loft(
        p.body,
        [
          [80 + i * 61, 147 + i * 12, 119 + i * 8, 0, 0, 30, 13],
          [160 + i * 61, 163 + i * 12, 126 + i * 8, 0, 0, 26, 12],
        ],
        p.bone,
        10,
      )
    loft(
      p.glass,
      [
        [235, 182, 140, 0, 0, 36, 20],
        [370, 245, 181, 0, 0, 32, 22],
        [464, 245, 162],
        [505, 188, 132],
      ],
      p.trim,
      12,
    )
    loft(
      p.alloy,
      [
        [398, 214, 161, -9, 0, 45, 26],
        [488, 222, 148, -9, 0, 47, 34],
        [550, 167, 122, -12],
        [589, 122, 111, -5, 0, 40],
      ],
      p.edge,
      12,
    )
    loft(
      p.alloy,
      [
        [260, 6, 4, -163],
        [367, 157, 48, -157],
        [464, 197, 54, -122],
        [544, 121, 29, -111],
      ],
      p.glass,
      10,
    )
    sweep(p.edge, [
      [0, 264, -167, 1],
      [0, 367, -206, 6],
      [0, 464, -178, 5],
      [0, 540, -142, 1],
    ])
    for (let i = 0; i < 3; i++)
      scale(
        p.alloy,
        [
          [0, 264 + i * 85, 198 - i * 9, 1, 1],
          [0, 305 + i * 85, 210 - i * 9, 67 + i * 24, 32],
          [0, 382 + i * 85, 196 - i * 14, 78 + i * 21, 51],
        ],
        p.edge,
      )
    for (const s of SIDES) {
      sweep(p.alloy, [
        [0, 424, 194, 12],
        [s * 98, 485, 147, 17],
        [s * 154, 552, 79, 21],
        [s * 116, 588, -39, 13],
      ])
      const cap = forge(j.chest, { origin: [s * 288, 451, 0] })
      cap.loft(
        p.alloy,
        [
          [-128, 91, 107],
          [-71, 111, 124],
          [1, 108, 123],
        ],
        p.edge,
        10,
      )
      cap.loft(
        p.glass,
        [
          [-65, 123, 139],
          [22, 151, 155],
          [78, 116, 115],
          [99, 36, 39],
        ],
        p.trim,
        10,
      )
      if (s === 1) {
        for (const z of [-82, 65])
          cap.sweep(
            z > 0 ? p.glass : p.trim,
            [
              [0, 8, z, 79],
              [18, 83, z, 61],
              [9, 178, z - 10, 29],
              [-8, 253, z - 24, 0],
            ],
            6,
          )
        for (const d of SIDES)
          cap.sweep(
            p.alloy,
            [
              [d * 79, -15, 129, 4],
              [d * 36, 21, 154, 6],
              [d * 41, 69, 122, 5],
              [d * 13, 89, 120, 4],
              [0, 51, 143, 2],
            ],
            5,
          )
        cap.scale(
          p.trim,
          [
            [0, -54, 152, 1, 1],
            [0, 2, 165, 27, 16],
            [0, 58, 146, 1, 1],
          ],
          p.edge,
        )
      } else {
        cap.sweep(
          p.trim,
          [
            [0, 34, 0, 98],
            [-96, 49, 4, 64],
            [-187, 69, 9, 1],
          ],
          6,
        )
        for (const z of [-67, 63])
          cap.sweep(
            p.alloy,
            [
              [-52, 57, z, 44],
              [-81, 161, z, 0],
            ],
            5,
          )
      }
    }
    cutMetal(j.chest)
  },
  legs(j, p) {
    const belt = forge(j.hips)
    belt.loft(
      p.alloy,
      [
        [1, 187, 151, 0, 0, 42],
        [67, 174, 137, 0, 0, 24],
      ],
      p.edge,
      12,
    )
    belt.scale(
      p.glass,
      [
        [0, -29, 177, 2, 1],
        [0, 17, 179, 62, 25],
        [0, 53, 155, 3, 1],
      ],
      p.edge,
    )
    for (const [k, s] of LIMBS) {
      const hip = forge(j.skirt[s === 1 ? 1 : 2])
      hip.scale(
        p.glass,
        [
          [0, -238, 14, 1, 1],
          [0, -135, 52, 113, 34],
          [0, -53, 24, 128, 33],
          [0, -6, -18, 87, 32],
        ],
        p.trim,
      )
      belt.scale(
        p.glass,
        [
          [s * 196, -166, 89, 1, 1],
          [s * 149, -66, 144, 77, 40],
          [s * 139, 26, 118, 59, 27],
        ],
        p.trim,
      )
      const leg = forge(j[`thigh${k}`])
      leg.loft(
        p.glass,
        [
          [-454, 76, 86],
          [-372, 95, 99, 0, 0, 31],
          [-303, 99, 97, 0, 0, 67],
        ],
        p.trim,
        10,
      )
      for (const d of SIDES)
        leg.sweep(p.alloy, [
          [0, -368, 108, 7],
          [d * 66, -322, 83, 10],
          [d * 95, -279, 27, 3],
        ])
      cutMetal(j[`thigh${k}`])
    }
    for (const joint of [j.hips, ...j.skirt]) cutMetal(joint)
  },
  gloves(j, p) {
    for (const [k, s] of LIMBS) {
      const upper = forge(j[`upper${k}`])
      upper.loft(
        p.alloy,
        [
          [-217, 72, 78],
          [-168, 81, 84],
          [-149, 79, 80],
        ],
        p.edge,
        10,
      )
      cutMetal(j[`upper${k}`])
      const arm = forge(j[`fore${k}`])
      arm.loft(
        p.glass,
        [
          [-331, 44, 53],
          [-259, 52, 57],
          [-116, 80, 81],
          [-71, 91, 87],
          [-60, 73, 69],
        ],
        p.trim,
        10,
      )
      arm.loft(
        p.trim,
        [
          [-304, 53, 61],
          [-275, 55, 62],
        ],
        p.alloy,
        8,
      )
      // The silver blade is part of the outer cuff.
      arm.scale(
        p.alloy,
        [
          [-s * 48, -271, 37, 2, 1],
          [-s * 90, -102, 62, 42, 37],
          [-s * 134, 4, 44, 59, 42],
          [-s * 202, 143, -22, 21, 17],
          [-s * 235, 211, -46, 1, 1],
        ],
        p.edge,
      )
      arm.sweep(
        p.alloy,
        [
          [-s * 49, -270, 8, 5],
          [-s * 105, -78, 0, 32],
          [-s * 145, 16, -8, 39],
          [-s * 235, 211, -46, 0],
        ],
        5,
      )
      cutMetal(j[`fore${k}`])
    }
  },
  boots(j, p) {
    for (const [k, s] of LIMBS) {
      const shin = forge(j[`shin${k}`]),
        foot = forge(j[`foot${k}`])
      shin.loft(
        p.glass,
        [
          [-445, 48, 59],
          [-351, 57, 65],
          [-174, 82, 84, -9],
          [-93, 94, 92],
          [-35, 91, 94],
        ],
        p.trim,
        10,
      )
      shin.loft(
        p.alloy,
        [
          [-121, 94, 103, 0, 0, 32],
          [-75, 106, 107, 0, 0, 26],
          [-32, 95, 93, 0, 0, 54],
        ],
        p.edge,
        10,
      )
      shin.scale(
        p.trim,
        [
          [0, -207, 161, 1, 1],
          [0, -92, 141, 101, 53],
          [0, -32, 119, 87, 44],
          [0, -4, 100, 1, 1],
        ],
        p.glass,
      )
      for (const d of SIDES) {
        shin.sweep(
          p.glass,
          [
            [d * 39, -106, 108, 30],
            [d * 89, -42, 61, 38],
            [d * 127, 39, 11, 0],
          ],
          5,
        )
        shin.sweep(p.alloy, [
          [d * 42, -412, 39, 4],
          [d * 64, -236, 61, 9],
          [d * 84, -122, 75, 13],
        ])
      }
      foot.loft(
        p.glass,
        [
          [0, 67, 155, 72],
          [40, 68, 151, 72],
          [77, 60, 107, 32],
          [126, 48, 60],
        ],
        p.bone,
        10,
      )
      foot.scale(
        p.trim,
        [
          [0, 13, 228, 1, 1],
          [0, 43, 218, 61, 31],
          [0, 88, 112, 51, 23],
          [0, 120, 63, 4, 2],
        ],
        p.alloy,
      )
      cutMetal(j[`shin${k}`])
      cutMetal(j[`foot${k}`])
    }
  },
}
