import * as THREE from 'three'
import { body } from '../gear/body'
import { boots } from '../gear/fittings'
import { forge } from '../gear/forge'
import { barrel, type BodyJoints, drum, dye, ico, LIMBS, ring, SIDES } from '../gear/kit'
import { shoulder } from '../human'
import { box, part } from '../parts'
import { mix, reach } from '../rig'
import { type Model, size, stand } from './person'

const skin = dye('#ab6545', 'matte'), dark = dye('#251c27', 'matte'), gold = dye('#ffc454', 'metal')
const sea = dye('#199f96', 'cloth'), fold = dye('#175366', 'cloth'), mint = dye('#83ebc8', 'cloth')
const sash = dye('#f8aa36', 'cloth'), hide = dye('#56302a', 'wax'), bag = dye('#9c5130', 'wax')
const flax = dye('#eace91', 'cloth'), light = dye('#73ffed', 'glow')

function hood(j: BodyJoints) {
  const { loft, sweep } = forge(j.head)
  loft(sea, [[-150, 171, 139, -41], [-53, 136, 146, -24], [61, 141, 173, -30], [141, 108, 142, -53], [196, 60, 94, -90], [229, 2, 3, -158]])
  loft(dark, [[-119, 63, 39, 95], [-60, 112, 58, 87], [44, 104, 63, 88], [92, 42, 35, 120]])
  loft(skin, [[-116, 42, 43, 122], [-55, 81, 67, 101], [16, 87, 69, 101], [67, 73, 63, 96]])
  loft(skin, [[-45, 21, 18, 167], [-33, 24, 22, 173], [9, 9, 8, 159]])
  for (const s of SIDES) {
    sweep(mint, [[0, 94, 165, 18], [s * 79, 64, 150, 16], [s * 122, 4, 110, 16], [s * 122, -84, 115, 17], [s * 90, -142, 137, 22]])
    sweep(dark, [[s * 12, 15, 170, 7], [s * 49, 25, 163, 12], [s * 77, 18, 141, 4]])
    part(j.head, ico(.012, 1.5, 1, 1), dark, s * .041, -.005, .161)
    part(j.head, ring(.031, .008, 10), gold, s * .098, -.063, .143)
  }
  loft(fold, [[-175, 146, 146, 21], [-106, 149, 161, 35, 0, 21], [-43, 109, 116, 76, 0, 23], [-64, 85, 69, 87]])
}

/** A wooden frame under the pack, a bedroll lashed across it and a lamp hung clear of the load. */
function pack(g: THREE.Group) {
  const { loft, sweep } = forge(g)
  loft(hide, [[-478, 317, 208, -436], [-377, 413, 257, -448], [610, 425, 258, -441], [839, 372, 206, -432], [889, 1, 1, -424]])
  loft(bag, [[416, 445, 284, -452], [729, 437, 273, -447], [853, 324, 209, -430]], flax)
  part(g, barrel(.164, .164, 1.12, 10), flax, 0, .936, -.441, [0, Math.PI / 2, 0])
  for (const s of SIDES) {
    part(g, box(.059, 1.43, .062), bag, s * .257, .172, -.215)
    part(g, barrel(.176, .176, .076, 10), hide, s * .328, .936, -.441, [0, Math.PI / 2, 0])
    part(g, ring(.098, .014, 10), bag, s * .562, .936, -.441, [0, Math.PI / 2, 0])
    sweep(hide, [[s * 328, 915, -299, 39], [s * 302, 766, -219, 38], [s * 190, 580, -76, 38], [s * 178, 484, 136, 41], [s * 135, 306, 181, 41], [s * 186, 70, 62, 36], [s * 252, -63, -213, 32]])
    part(g, box(.087, .077, .041), gold, s * .142, .344, .189)
    part(g, box(.075, 1.19, .05), hide, s * .24, .207, -.658)
    loft(sea, [[-302, 101, 118, -403, s * 400], [-216, 156, 189, -403, s * 400], [21, 127, 156, -403, s * 410], [86, 33, 41, -403, s * 413]], fold)
    sweep(flax, [[s * 320, 784, -369, 18], [s * 506, 491, -283, 17], [s * 445, 10, -342, 16]])
  }
  // A stoppered jug and a shallow beaten pan.
  loft(bag, [[146, 61, 63, -264, -502], [226, 121, 121, -264, -502], [329, 103, 106, -264, -502], [395, 48, 48, -264, -502], [461, 53, 53, -264, -502]], gold)
  part(g, drum(.044, .038, .075), flax, -.502, .462, -.264)
  part(g, barrel(.168, .127, .082, 10), dark, .405, .241, -.61, [0, -.56, 0])
  part(g, ring(.16, .016), gold, .43, .241, -.647, [0, -.56, 0])
  sweep(bag, [[233, 747, -287, 34], [622, 847, -137, 29], [668, 823, 35, 28]])
  part(g, ring(.079, .017), gold, .668, .766, .035)
  part(g, drum(.102, .105, .227), light, .668, .54, .035)
  part(g, drum(.041, .155, .102), hide, .668, .689, .035)
  part(g, drum(.14, .084, .075), gold, .668, .405, .035)
  for (const s of SIDES) part(g, box(.024, .241, .063), hide, .668 + s * .105, .54, .035)
}

function clothes(j: BodyJoints) {
  body(j, { body: skin })
  boots(j, hide, dark)
  const chest = forge(j.chest), belt = forge(j.hips)
  chest.loft(sea, [[-138, 201, 162], [48, 172, 142], [346, 243, 198], [466, 260, 158], [544, 183, 111], [568, 83, 79]])
  chest.loft(fold, [[415, 325, 186, 0, 0, 95, 53], [501, 298, 167], [557, 183, 144], [581, 129, 103]], mint)
  chest.loft(sash, [[486, 171, 201, 24, 0, 71], [536, 206, 189, 13], [573, 161, 147], [569, 97, 98]])
  belt.loft(fold, [[-418, 302, 258, 46], [-244, 261, 222, 36], [69, 197, 169]], mint)
  belt.loft(sea, [[-216, 306, 278, 39, 0, 112], [-72, 260, 219, 20], [104, 176, 153]], sash)
  belt.loft(hide, [[0, 232, 203], [98, 211, 183]], gold)
  part(j.hips, barrel(.057, .057, .037, 8), gold, 0, .05, .201)
  for (const [k] of LIMBS) {
    forge(j[`thigh${k}`]).loft(fold, [[-505, 79, 79], [-434, 109, 119], [-208, 115, 137], [-88, 94, 114]])
    const shin = forge(j[`shin${k}`])
    shin.loft(hide, [[-370, 71, 86], [-189, 98, 108], [35, 96, 103]])
    shin.loft(bag, [[-104, 104, 117], [-39, 109, 119], [-17, 76, 81]], flax)
    forge(j[`upper${k}`]).loft(sea, [[-407, 69, 81], [-309, 95, 101], [-172, 114, 118], [-47, 113, 119], [79, 68, 71], [98, 2, 2]])
    const arm = forge(j[`fore${k}`])
    arm.loft(fold, [[-296, 47, 51], [-179, 89, 97], [-95, 113, 113], [16, 93, 97], [74, 51, 54]])
    arm.loft(sash, [[-308, 57, 58], [-237, 79, 82]], gold)
  }
}

export const trader: Model = (j) => {
  clothes(j)
  hood(j)
  pack(j.chest)
  const purse = forge(j.hand)
  purse.loft(bag, [[-386, 1, 1], [-357, 101, 99], [-244, 119, 125], [-169, 52, 55], [-109, 89, 88], [-122, 1, 1]])
  for (const s of SIDES) purse.sweep(flax, [[0, 5, 0, 12], [s * 61, -159, 0, 12], [0, -161, 59, 13]])
  part(j.hand, barrel(.041, .041, .025), gold, 0, -.2, .084)
  part(j.gun, barrel(.067, .067, .018, 10), gold, 0, .064, 0)
  const target = new THREE.Vector3(), pole = new THREE.Vector3()
  return (t, _, near, yaw) => {
    const breath = Math.sin(t * 2), weigh = Math.max(0, Math.sin(t * 1.34)) ** 2
    stand(j, .998 + breath * .006, -.024, .161 + breath * .012, -.09 + weigh * .13, .095)
    j.head.rotation.set(mix(.39 - weigh * .2, -.08, near), mix(-.31, yaw, near), weigh * .13, 'YXZ')
    target.set(-.29, 1.23 + .33 * weigh + .035 * Math.sin(t * 8) * weigh, .56)
    j.hand.position.copy(reach(j.upperR, j.foreR, shoulder(j, size, -1), target, size.upper, size.fore, pole.set(-.73, -1, -.6)))
    j.hand.rotation.z = .13 * Math.sin(t * 4)
    target.set(.17, 1.25 + breath * .02, .49)
    j.gun.position.copy(reach(j.upperL, j.foreL, shoulder(j, size, 1), target, size.upper, size.fore, pole.set(.87, -1, -.7)))
    j.gun.rotation.y = .55 * breath
  }
}
