import { forge } from './forge'
import { type Joints, type BodyJoints, LIMBS, type Paint, SIDES } from './kit'

/** Shared cuts, measured on the arming suit. Widths are horizontal radii in mm. */
export function belt(j: Joints, leather: Paint['body'], buckle: Paint['body'], width = 184, height = 61) {
  const { loft, scale } = forge(j.hips)
  loft(leather, [[63, width, 149], [63 + height, width - 12, 136]])
  scale(buckle, [[0, 50, 172, 34, 4], [0, 58, 178, 44, 12], [0, 62 + height, 168, 44, 12], [0, 70 + height, 158, 34, 4]])
}

/** A shoe and its ankle. The greave above it is the set's own, and has to reach the knee. */
export function boots(j: BodyJoints, hide: Paint['body'], sole: Paint['body']) {
  for (const [k] of LIMBS) {
    const { loft } = forge(j[`foot${k}`])
    loft(sole, [[0, 66, 163, 67], [27, 66, 163, 67], [36, 59, 144, 56]])
    loft(hide, [[22, 65, 160, 65], [56, 65, 146, 61], [79, 59, 112, 37], [115, 54, 77, 4], [161, 51, 59]])
    forge(j[`shin${k}`]).loft(hide, [[-410, 56, 67], [-340, 55, 64], [-300, 60, 70]])
  }
}

/**
 * The points that every knight's outline is made of: elbows and knees that run up past the joint. `size` grows with tier, from 1
 * on the first set. A gauntlet runs from the wrist to its elbow, and forward on an arm is out through the elbow.
 */
export function gauntlets(j: Joints, shell: Paint['trim'], size: number) {
  for (const [k, s] of LIMBS) {
    const [up, out] = [70 * size, 40 * size]
    const arm = forge(j[`fore${k}`])
    arm.loft(shell, [[-296, 50, 52], [-210, 57, 60], [-110, 74, 78], [-40, 88 + 6 * size, 92, 4, -s * 8, 0, 34], [-22, 74, 78, 4, -s * 8, 0, 34]])
    arm.loft(shell, [[-150, 44, 40, 46, -s * 14, 26, 10], [-60, 52, 50, 62, -s * 22, 0, 12], [up * .5, 36, 36, 84 + out * .4, -s * (24 + out * .4)], [up * 1.7, 1, 2, 108 + out * 1.5, -s * (30 + out)]])
  }
}
export function knees(j: Joints, shell: Paint['trim'], size: number) {
  const up = 70 * size
  for (const [k] of LIMBS)
    forge(j[`shin${k}`]).scale(shell, [[0, -176, 92, 4, 1], [0, -112, 106, 50, 52], [0, -20, 126 + 6 * size, 74, 84], [0, 40 + up * .3, 132 + 8 * size, 56, 60], [0, 60 + up, 140 + 12 * size, 22, 18], [0, 84 + up * 1.5, 148 + 14 * size, 0, 0]])
}

/** A long panel down the front, split up the middle so the legs can stride through it. It hangs from the waist. */
export function tabard(j: Joints, face: Paint['trim'], length: number, width = 60) {
  const { scale } = forge(j.skirt[0])
  for (const s of SIDES)
    scale(face, [[s * width * .5, -length, 34, 2, 1], [s * width * .62, -length * .86, 44, width * .36, 14], [s * width * .72, -length * .5, 50, width * .62, 22], [s * width * .66, -length * .1, 40, width * .6, 22], [s * width * .6, 34, 10, width * .56, 16]])
}
