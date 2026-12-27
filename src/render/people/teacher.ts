import * as THREE from 'three'
import { body } from '../gear/body'
import { boots } from '../gear/fittings'
import { forge } from '../gear/forge'
import { type BodyJoints, dye, gem, ico, LIMBS, shell, SIDES } from '../gear/kit'
import { shape } from '../gear/platework'
import { shoulder } from '../human'
import { box, part } from '../parts'
import { mix, reach } from '../rig'
import { type Model, size, stand } from './person'

const skin = dye('#ba7954', 'matte'), hair = dye('#fff2ce', 'matte'), grey = dye('#afa7ac', 'matte')
const ink = dye('#241933', 'cloth'), violet = dye('#6846a1', 'cloth'), iris = dye('#a689df', 'cloth'), cream = dye('#f1dda9', 'cloth')
const leather = dye('#522840', 'wax'), gold = dye('#ffc669', 'metal'), wood = dye('#713b32', 'matte'), star = dye('#ffe598', 'glow')

function elder(j: BodyJoints) {
  const { loft, sweep, scale } = forge(j.head)
  loft(skin, [[-123, 49, 61, 36], [-62, 83, 92, 9], [8, 92, 104], [91, 82, 93]])
  loft(grey, [[-147, 104, 77, -60], [-53, 109, 101, -39], [81, 109, 125, -21]])
  loft(skin, [[-66, 14, 16, 121], [-52, 24, 28, 117], [-24, 19, 19, 109], [19, 8, 9, 99]])
  loft(grey, [[-296, 14, 21, 235], [-183, 69, 52, 198], [-88, 94, 87, 75], [-43, 91, 93, 6]])
  for (const s of SIDES) {
    part(j.head, ico(.012, 1.6, .74, 1), ink, s * .041, -.012, .095)
    sweep(hair, [[s * 8, 4, 110, 11], [s * 48, 18, 98, 17], [s * 97, 23, 61, 2]])
    sweep(hair, [[s * 93, 37, 13, 17], [s * 103, -74, 26, 24], [s * 128, -151, -10, 2]])
    sweep(hair, [[0, -58, 126, 12], [s * 55, -76, 143, 24], [s * 87, -116, 153, 10], [s * 107, -128, 172, 2]])
    scale(hair, [[0, -373, 301, 1, 1], [s * 20, -235, 292, 34, 46], [s * 26, -164, 234, 41, 55], [s * 33, -96, 150, 39, 42]])
  }
  loft(gold, [[-301, 38, 29, 277], [-276, 49, 38, 267]])
  // A turned-up brim with a low crown, pitched up over the eyes.
  const brim = loft(ink, [[66, 99, 98], [24, 366, 341], [51, 422, 381], [79, 426, 387], [63, 364, 345], [114, 178, 163]], undefined, 16)
  shape(brim, false, (x, y, z) => [x, y + z * .13 + x * .07, z])
  loft(violet, [[85, 204, 177], [157, 169, 155, -13], [239, 141, 132, -32, -21], [271, 106, 103, -46, -37], [279, 1, 1, -51, -42]], gold, 12)
  loft(iris, [[114, 203, 179, -6], [162, 183, 161, -13]], gold, 12)
  part(j.head, gem(.054, .8, 1.17, .51), gold, 0, .143, .164)
  sweep(cream, [[-139, 137, 77, 15], [-217, 241, 42, 42], [-279, 304, 8, 31], [-355, 336, -35, 1]])
}

function coat(j: BodyJoints) {
  body(j, { body: skin })
  boots(j, leather, ink)
  const hips = forge(j.hips), chest = forge(j.chest)
  hips.loft(iris, [[-862, 337, 288, 12], [-672, 319, 272, 12], [-405, 294, 254, 28], [-240, 259, 220, 19], [89, 196, 165]], cream, 16)
  // Travelling coat cut away in front to show the pleated robe.
  for (const s of SIDES) {
    hips.scale(cream, [[s * 57, -837, 307, 51, 31], [s * 49, -418, 317, 46, 29], [s * 26, 49, 184, 31, 28]])
    const flap = shell(.235, .455, .853, s > 0 ? .35 : -Math.PI, s > 0 ? Math.PI : -.35, .032)
    const panel = part(j.hips, flap, violet, 0, -.363)
    shape(panel, false, (x, y, z) => [x, y + z * .34, z * .95 + 19])
    hips.sweep(gold, [[s * 156, -657, 416, 13], [s * 128, -367, 353, 12], [s * 80, 54, 236, 13]])
  }
  chest.loft(violet, [[-126, 207, 172], [41, 171, 147], [344, 246, 195], [447, 258, 169], [539, 202, 113], [583, 97, 86]])
  chest.scale(iris, [[-83, -69, 155, 49, 48], [-27, 149, 195, 61, 39], [59, 365, 208, 72, 62], [107, 502, 128, 63, 53]], gold)
  chest.loft(cream, [[347, 378, 207, -13, 0, 64, 39], [434, 384, 197, -14], [510, 335, 163], [567, 228, 138], [614, 135, 121]], gold, 12)
  chest.loft(ink, [[505, 200, 153], [561, 182, 147], [598, 145, 129], [587, 66, 69]], iris)
  hips.loft(leather, [[0, 261, 227], [87, 241, 204]], gold)
  part(j.hips, gem(.072, 1, 1, .35), gold, 0, .052, .229)
  for (const [k] of LIMBS) {
    forge(j[`shin${k}`]).loft(leather, [[-359, 64, 81], [-156, 87, 96]])
    forge(j[`upper${k}`]).loft(violet, [[-415, 86, 85], [-339, 115, 113], [-186, 97, 105], [-26, 109, 116], [102, 62, 69]])
    const fore = forge(j[`fore${k}`])
    fore.loft(ink, [[-312, 51, 54], [-187, 79, 88], [-31, 83, 93]])
    fore.loft(violet, [[-244, 115, 119], [-155, 106, 111], [-68, 91, 103], [48, 112, 114], [96, 52, 58]], gold)
    fore.loft(cream, [[-282, 88, 88], [-223, 103, 108]], iris)
  }
  // The book hangs spine out, on two loops through the belt.
  for (const x of [-.268, -.142]) part(j.hips, box(.027, .19, .044), leather, x, -.013, .202)
  part(j.hips, box(.212, .272, .086), cream, -.21, -.205, .238)
  for (const z of [.182, .294]) part(j.hips, box(.239, .299, .028), leather, -.21, -.205, z)
  part(j.hips, box(.042, .302, .145), wood, -.319, -.205, .238)
  part(j.hips, box(.235, .043, .15), gold, -.209, -.205, .24)
  part(j.hips, gem(.065, .8, 1.19, .41), gold, -.21, -.205, .319)
}

/** The crook is rooted at the foot of the staff. Its pearl floats between the two shoots. */
function staff(j: BodyJoints) {
  const { sweep, loft } = forge(j.gun)
  sweep(wood, [[0, 0, 0, 27], [-14, 559, -8, 32], [0, 1080, 0, 33], [0, 1490, 0, 32], [24, 1842, -16, 39], [104, 2011, 0, 62], [127, 2161, 0, 49], [66, 2269, 0, 42], [-51, 2303, 0, 33], [-143, 2234, 0, 18], [-141, 2162, 0, 2]])
  sweep(gold, [[8, 1779, 0, 25], [-36, 1930, 0, 32], [-127, 2016, 0, 24], [-153, 2101, 0, 1]])
  loft(gold, [[0, 39, 39], [109, 34, 34]])
  loft(gold, [[1667, 46, 46, -9, 12], [1752, 54, 54, -12, 18]])
  sweep(iris, [[26, 1727, 0, 23], [143, 1646, 13, 43], [194, 1447, 42, 21], [166, 1359, 36, 1]])
  part(j.hand, ico(.073, 1, 1.15, 1), star)
  for (const s of SIDES) part(j.hand, gem(.026, .76, 1.7, .76), star, 0, s * .122, 0)
}

export const teacher: Model = (j) => {
  coat(j)
  elder(j)
  staff(j)
  const target = new THREE.Vector3(), pole = new THREE.Vector3()
  j.gun.position.set(.582, 0, .35)
  return (t, _, near, yaw) => {
    const breath = Math.sin(t * 1.7)
    stand(j, 1.028 + breath * .005, .009, .016 + breath * .01, .083, .069)
    j.head.rotation.set(mix(.065 + breath * .034, -.07, near), mix(.18 * Math.sin(t * .51), yaw, near), -.038, 'YXZ')
    target.copy(j.gun.position).setY(1.364)
    reach(j.upperL, j.foreL, shoulder(j, size, 1), target, size.upper, size.fore, pole.set(.24, -1, -.83))
    reach(j.upperR, j.foreR, shoulder(j, size, -1), target.set(-.112, 1.05, -.232), size.upper, size.fore, pole.set(-.9, -.8, -.29))
    j.hand.position.copy(j.gun.position)
    j.hand.position.x += .026 * Math.cos(2 * t) - .022
    j.hand.position.y = (2.127 + .038 * breath) * size.f.weapon
    j.hand.rotation.z = .32 * Math.sin(t)
  }
}
