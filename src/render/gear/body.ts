import { smooth, span } from '../rig'
import { forge } from './forge'
import { type Joints, LIMBS, type Paint, THIGH, UPPER } from './kit'

/** The arming suit, with the volume of the muscles under it. Negative heights run down limbs. */
export function body(j: Joints, p: Paint, hands: 'open' | 'grip' = 'grip') {
  const { loft, sweep } = forge(j.chest)
  const core = loft(p.body, [
    [-231, 35, 62], [-206, 128, 97, -15], [-168, 169, 124, -21], [-118, 178, 132, -15], [-65, 165, 121, -5],
    [0, 146, 107], [55, 141, 101, 5], [115, 147, 109, 6], [186, 161, 114, 4], [245, 180, 120, -3],
    [302, 199, 124, -2], [330, 206, 131, -2], [365, 217, 140], [407, 224, 138], [447, 234, 126, -7], [488, 222, 105, -14], [525, 164, 89, -19],
    [551, 90, 75, -5], [582, 70, 73, 8], [636, 68, 77, 20],
  ], undefined, 24)
  // Ease the breast and shoulder blades out of the rib cage, leaving a groove along the sternum and spine.
  const at = core.geometry.attributes.position
  for (let i = 0; i < at.count; i++) {
    const x = Math.abs(at.getX(i)), y = at.getY(i), z = at.getZ(i)
    const muscle = Math.exp(-(((x - .112) / .091) ** 2 + ((y - .379) / .088) ** 2))
    const hollow = Math.exp(-((x / .022) ** 2)) * smooth(span(y, .05, .27)) * smooth(span(.54 - y, 0, .08))
    const rise = (.046 * muscle - .009 * hollow) * smooth(span(Math.abs(z), .012, .089))
    at.setZ(i, z + rise * (z > 0 ? 1 : -.46))
  }
  core.geometry.computeVertexNormals()
  core.userData.bend = { next: j.hips, weight: (y: number) => 1 - smooth(span(y, -.1, .17)) }
  for (const [k, s] of LIMBS) {
    sweep(p.body, [[s * 192, 478, 0, 61], [s * 110, 522, -22, 50], [s * 54, 567, 1, 36]])
    const leg = forge(j[`thigh${k}`]).loft(p.body, [
      [-945, 42, 49], [-891, 42, 46, -3], [-825, 39, 50, -6], [-744, 49, 63, -10], [-634, 68, 79, -18],
      [-578, 69, 74, -11], [-511, 57, 61, 1], [-479, 60, 67, 4], [-456, 61, 69, 6], [-417, 61, 67, 5],
      [-382, 68, 71, 5], [-320, 76, 83, 12], [-242, 86, 94, 14], [-142, 101, 115, 6], [-65, 101, 115, -4],
      [5, 83, 85, -8], [45, 30, 48],
    ])
    const sleeve = forge(j[`upper${k}`]).loft(p.body, [
      [-687, 31, 33], [-635, 34, 33], [-590, 37, 36], [-495, 53, 50, 3], [-441, 61, 58, 4], [-402, 59, 55],
      [-368, 48, 49, 3], [-345, 46, 53, 5], [-325, 45, 52], [-293, 46, 48], [-232, 56, 67, -7], [-176, 63, 72, -6],
      [-116, 64, 70], [-67, 81, 90], [-8, 86, 94], [42, 69, 78], [72, 36, 46], [77, 2, 2],
    ])
    const bend = (at: number) => (_: number, z: number) => smooth(span(z, at - .074, at + .074))
    leg.userData.bend = { next: j[`shin${k}`], weight: bend(THIGH) }
    sleeve.userData.bend = { next: j[`fore${k}`], weight: bend(UPPER) }
    const arm = forge(j[`fore${k}`])
    // Curl the fingers around the grip, or let them hang in a shallow arc.
    const open = hands === 'open'
    arm.loft(p.body, [[-404, 11, 36], [-389, open ? 22 : 36, 46], [-351, open ? 26 : 39, 46], [-315, 32, 37], [-282, 30, 32]], undefined, 12)
    for (let i = 0; i < 4; i++) {
      const z = 34.5 - 23 * i
      if (open) {
        const l = [472, 480, 472, 451][i]
        const tip = z * 1.14
        arm.sweep(p.body, [[s * 7, -378, z, 13], [s * 6, -409, z, 12], [-s * 1, -l + 29, tip, 11], [-s * (14 + 3 * i), -l, tip, 8], [-s * (21 + 3 * i), -l - 3, tip, 2]], 7)
      } else {
        const l = i === 3 ? 400 : 412
        arm.sweep(p.body, [[s * 20, -352, z, 14], [s * 32, -391, z, 14], [s * 23, -l, z, 13], [-s * 17, -l, z, 12], [-s * 36, -381, z, 9]], 6)
      }
    }
    if (open) arm.sweep(p.body, [[0, -323, 23, 17], [-s * 15, -350, 44, 16], [-s * 35, -383, 54, 13], [-s * 41, -409, 48, 8], [-s * 42, -415, 45, 1]])
    else arm.sweep(p.body, [[0, -325, 33, 20], [-s * 34, -357, 45, 18], [-s * 42, -379, 29, 16], [-s * 39, -394, 7, 10]], 7)
    const foot = forge(j[`foot${k}`])
    foot.loft(p.body, [[1, 54, 143, 63], [24, 61, 149, 63], [49, 60, 143, 61], [67, 54, 115, 40], [101, 46, 70, 2], [147, 42, 49, -4], [166, 36, 41, -4]])
  }
}

/** Padded coif for inspecting the unarmoured figure. */
export function coif({ head }: Joints, p: Paint) {
  const { loft } = forge(head)
  loft(p.body, [[-131, 29, 34, 56], [-115, 56, 61, 31], [-86, 72, 87, 8], [-53, 84, 98, -1], [-25, 88, 107, -6], [16, 89, 112, -10], [63, 86, 103, -15], [97, 71, 82, -18], [121, 42, 54, -16], [130, 3, 4, -13]], undefined, 24)
  loft(p.bone, [[-42, 65, 41, 60, 0, 14], [-15, 78, 53, 53], [11, 77, 47, 56], [22, 57, 31, 58]])
}
