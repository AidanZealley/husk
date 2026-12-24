import { forge } from './forge'
import { type Joints, LIMBS, type Paint } from './kit'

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
