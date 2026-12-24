import { forge } from './forge'
import { type Joints, LIMBS, type Paint, SIDES } from './kit'

/** Shared cuts, measured on the arming suit. Widths are horizontal radii in mm. */
export function belt(j: Joints, leather: Paint['body'], buckle: Paint['edge'], width = 184, height = 61) {
  const { loft, scale } = forge(j.hips)
  loft(leather, [[63, width, 149], [63 + height, width - 12, 136]])
  scale(buckle, [[0, 55, 154, 0, 0], [0, 63, 156, 40, 10], [0, 62 + height, 145, 40, 12], [0, 72 + height, 139, 0, 0]])
}

export function boots(j: Joints, hide: Paint['body'], sole: Paint['body'], height: number) {
  for (const [k] of LIMBS) {
    const { loft } = forge(j[`foot${k}`])
    loft(sole, [[0, 66, 163, 67], [27, 66, 163, 67], [36, 59, 144, 56]])
    loft(hide, [[22, 65, 160, 65], [56, 65, 146, 61], [79, 59, 112, 37], [115, 54, 77, 4], [161, 51, 59]])
    forge(j[`shin${k}`]).loft(hide, [[-410, 56, 67], [-340, 55, 64], [height - 600, 74, 81, -10], [height - 570, 79, 89, -11]], sole)
  }
}

export function bracers(j: Joints, shell: Paint['trim'], rim: Paint['edge'], width: number) {
  for (const [k] of LIMBS) {
    const arm = forge(j[`fore${k}`])
    arm.loft(shell, [[-316, 45, 46], [-232, 52, 53], [-126, width, width, 0, 0, -32, 12], [-92, width, width + 4]], rim)
    arm.loft(shell, [[-397, 46, 52], [-366, 51, 58], [-310, 41, 42]])
  }
}

/**
 * The points that every knight's outline is made of: elbows and knees that run up past the joint. `size` grows with tier, from 1
 * on the first set.
 */
export function points(j: Joints, shell: Paint['trim'], rim: Paint['edge'], size: number) {
  for (const [k, s] of LIMBS) {
    const [up, out] = [70 * size, 40 * size]
    const arm = forge(j[`fore${k}`])
    arm.loft(shell, [[-296, 50, 52], [-210, 57, 60], [-110, 74, 78], [-40, 88 + 6 * size, 92, 4, -s * 8, 0, 34], [-22, 74, 78, 4, -s * 8, 0, 34]], rim)
    // Forward on an arm is out through the elbow, so this clears the upper arm however far it bends.
    arm.loft(shell, [[-150, 44, 40, 46, -s * 14, 26, 10], [-60, 52, 50, 62, -s * 22, 0, 12], [up * .5, 36, 36, 84 + out * .4, -s * (24 + out * .4)], [up * 1.7, 1, 2, 108 + out * 1.5, -s * (30 + out)]], rim, 14)
    const shin = forge(j[`shin${k}`])
    shin.scale(shell, [[0, -176, 92, 4, 1], [0, -112, 106, 50, 52], [0, -20, 126 + 6 * size, 74, 84], [0, 40 + up * .3, 132 + 8 * size, 56, 60], [0, 60 + up, 140 + 12 * size, 22, 18], [0, 84 + up * 1.5, 148 + 14 * size, 0, 0]], rim)
  }
}

/** A long panel down the front, split up the middle so the legs can stride through it. It hangs from the waist. */
export function tabard(j: Joints, face: Paint['trim'], rim: Paint['edge'], length: number, width = 60) {
  const { scale } = forge(j.skirt[0])
  for (const s of SIDES)
    scale(face, [[s * width * .5, -length, 34, 2, 1], [s * width * .62, -length * .86, 44, width * .36, 14], [s * width * .72, -length * .5, 50, width * .62, 22], [s * width * .66, -length * .1, 40, width * .6, 22], [s * width * .6, 90, 16, width * .56, 20]], rim)
}
