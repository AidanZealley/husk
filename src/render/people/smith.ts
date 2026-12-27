import * as THREE from 'three'
import { body } from '../gear/body'
import { boots } from '../gear/fittings'
import { forge } from '../gear/forge'
import { barrel, type BodyJoints, drum, dye, ico, LIMBS, shaft, SIDES, wedge } from '../gear/kit'
import { shape } from '../gear/platework'
import { shoulder } from '../human'
import { box, part } from '../parts'
import { mix, reach, smooth, span } from '../rig'
import { type Model, scale, size, stand } from './person'

/** The middle of the anvil's top, from the smith's feet. */
export const ANVIL = { y: 1.1, z: 1.4 }
/** Seconds between blows, and the fraction of a stroke when the sound plays. */
const [BLOW, LANDS] = [1.5, .71]
export const rang = (before: number, now: number) => Math.floor(now / BLOW - LANDS) > Math.floor(before / BLOW - LANDS)

const skin = dye('#c77a4e', 'matte'), soot = dye('#291e21', 'matte'), beard = dye('#553730', 'matte'), grey = dye('#d0bfa2', 'matte')
const shirt = dye('#e4cf9e', 'cloth'), linen = dye('#fff0c5', 'matte'), trousers = dye('#41383e', 'cloth')
const hide = dye('#87431f', 'wax'), worn = dye('#c97b39', 'wax'), boot = dye('#422720', 'wax'), scarf = dye('#27a698', 'cloth')
const iron = dye('#484450', 'metal'), face = dye('#adb1ae', 'metal'), brass = dye('#e9a547', 'metal'), wood = dye('#a36031', 'matte')
const hot = dye('#ff8d24', 'ember'), white = dye('#ffce60', 'glow')

function head(j: BodyJoints) {
  const { loft, sweep, scale } = forge(j.head)
  loft(skin, [[-113, 52, 64, 25], [-52, 87, 98, 6], [5, 91, 106, 3], [66, 88, 99], [110, 62, 67], [132, 1, 1]])
  // Swept back into a knot, with a broad leather band for the goggles.
  loft(beard, [[-88, 74, 60, -58], [10, 102, 92, -40], [70, 110, 124, -8], [126, 91, 96, -19], [157, 40, 58, -57], [162, 1, 1, -80]])
  part(j.head, drum(.055, .068, .054, 8), brass, 0, .134, -.101, [-.65, 0, 0])
  part(j.head, ico(.082, 1, .87, 1.15), beard, 0, .178, -.141)
  loft(boot, [[-18, 106, 131, -12], [24, 110, 135, -9]])
  // A long, blunt fork in the beard, singed pale on either cheek.
  loft(beard, [[-211, 32, 28, 176], [-166, 77, 66, 130], [-95, 99, 95, 56], [-43, 95, 93, 13]])
  for (const s of SIDES) {
    part(j.head, ico(.031, .65, 1.2, .85), skin, s * .09, -.021, -.008)
    sweep(grey, [[s * 89, 14, 37, 10], [s * 88, -57, 61, 21], [s * 67, -119, 116, 18], [s * 53, -165, 170, 1]])
    scale(beard, [[s * 30, -233, 218, 2, 1], [s * 37, -183, 212, 38, 34], [s * 44, -107, 165, 53, 47], [s * 51, -65, 121, 37, 32]])
    sweep(grey, [[0, -52, 130, 13], [s * 40, -65, 143, 26], [s * 81, -101, 125, 4]])
    const lens = (r: number, z: number, d: typeof iron) => part(j.head, barrel(r, r, .029, 10), d, s * .049, .004, z, [-.05, s * .33, 0])
    lens(.048, .108, brass)
    lens(.036, .12, soot)
    part(j.head, box(.036, .009, .005), grey, s * .05, .017, .138, [0, s * .33, .32])
    sweep(beard, [[s * 12, 44, 111, 6], [s * 44, 54, 98, 16], [s * 76, 52, 73, 8]])
  }
  loft(skin, [[-55, 16, 13, 119], [-43, 29, 27, 115], [-24, 20, 21, 108], [13, 10, 8, 100]])
}

function clothes(j: BodyJoints) {
  body(j, { body: skin })
  boots(j, boot, soot)
  const chest = forge(j.chest), belt = forge(j.hips)
  chest.loft(shirt, [[-102, 178, 153], [42, 176, 140], [179, 194, 149], [360, 244, 192], [446, 258, 174], [509, 240, 137], [552, 191, 106], [571, 103, 82]])
  chest.loft(scarf, [[459, 157, 156, 1, 0, 36], [500, 185, 153, 2, 0, 30], [549, 170, 137], [583, 123, 117], [564, 60, 53]])
  part(j.chest, ico(.052, 1.1, .9, 1.15), scarf, .136, .523, -.1)
  chest.sweep(scarf, [[130, 526, -110, 35], [186, 492, -174, 44], [209, 381, -182, 31], [252, 337, -166, 4]])
  // The bib and skirt overlap under the belt so the hide can fold at the waist.
  chest.scale(hide, [[0, -73, 169, 162, 82], [0, 99, 178, 191, 79], [0, 302, 217, 168, 57], [0, 392, 213, 137, 42]])
  belt.loft(trousers, [[-132, 107, 108], [-61, 198, 173, -10], [70, 199, 161, -13], [110, 172, 142]])
  const skirt = belt.loft(hide, [[-456, 211, 14, 284], [-408, 252, 29, 278], [-143, 242, 32, 227], [84, 176, 22, 142]], undefined, 16)
  shape(skirt, false, (x, y, z) => [x, y + Math.max(0, x * .29) * Math.max(0, -y / 450), z - x * x * .00088 + Math.max(0, x) * .13])
  belt.scale(boot, [[-61, -231, 278, 52, 22], [-61, -210, 298, 94, 33], [-58, -82, 268, 97, 28]])
  belt.sweep(worn, [[-154, -81, 240, 12], [-72, -80, 271, 12], [38, -83, 240, 12]])
  belt.loft(boot, [[22, 223, 217, 6], [102, 217, 212, 6], [111, 157, 135]], worn, 16)
  part(j.hips, box(.128, .082, .036), brass, -.038, .069, .224)
  part(j.hips, box(.086, .045, .04), boot, -.038, .069, .226)
  for (const [k, s] of LIMBS) {
    chest.sweep(boot, [[s * 106, 326, 190, 25], [s * 110, 434, 169, 29], [s * 133, 542, 72, 27], [s * 128, 548, -65, 28], [s * 73, 377, -185, 29], [-s * 126, -58, -113, 28]])
    part(j.chest, barrel(.019, .019, .023), brass, s * .109, .359, .218)
    const upper = forge(j[`upper${k}`])
    upper.loft(shirt, [[-232, 76, 91], [-183, 94, 103], [-117, 86, 100], [-47, 107, 119], [18, 102, 110], [74, 69, 79], [94, 1, 1]])
    upper.loft(linen, [[-272, 60, 65], [-264, 90, 92], [-217, 104, 109, 0, 0, 15], [-187, 85, 92]])
    forge(j[`thigh${k}`]).loft(trousers, [[-511, 71, 78], [-460, 81, 94], [-339, 89, 106], [-196, 111, 130], [-61, 122, 139], [31, 100, 103]])
    forge(j[`foot${k}`]).loft(boot, [[93, 58, 72], [167, 61, 68], [186, 46, 54]])
    const shin = forge(j[`shin${k}`])
    shin.loft(trousers, [[-245, 65, 83], [-149, 99, 102], [-71, 78, 89], [33, 75, 79]])
    shin.loft(boot, [[-368, 61, 71], [-300, 65, 77], [-207, 87, 98], [-178, 93, 108]])
    shin.loft(hide, [[-231, 92, 105], [-179, 100, 112], [-163, 91, 98]])
  }
  // A pair of punches in the belt and a long gauntlet on the tong hand.
  for (const z of [-.045, .04]) {
    part(j.hips, drum(.021, .012, .266), iron, .227, .04, z, [.15, 0, -.13])
    part(j.hips, drum(.026, .024, .03), face, .244, .168, z + .019)
  }
  belt.loft(worn, [[27, 51, 89, 0, 209], [84, 56, 91, 0, 211]])
  const glove = forge(j.foreL)
  glove.loft(boot, [[-439, 1, 1], [-427, 53, 53], [-407, 65, 71], [-355, 66, 73], [-298, 54, 59], [-194, 75, 87], [-84, 88, 95], [-73, 55, 55]])
  glove.loft(worn, [[-144, 90, 100], [-78, 102, 108], [-60, 62, 64]])
  glove.sweep(hide, [[-11, -312, 38, 24], [-48, -352, 59, 31], [-59, -392, 28, 19]])
  forge(j.foreR).loft(boot, [[-326, 47, 48], [-269, 51, 53]], worn)
}

const HAFT = .54, HEEL = .178, BAR = .07
function tools(j: BodyJoints) {
  part(j.hand, shaft(-.137, HAFT + .123, .032, 8), wood)
  part(j.hand, shaft(-.147, -.104, .04), brass)
  // A broad striking face and a narrow cross peen, drawn back into one dark head.
  part(j.hand, wedge([.152, .157], [.205, .205], .18), iron, 0, -.016, HAFT)
  part(j.hand, wedge([.204, .205], [.165, .165], .052), iron, 0, -.126, HAFT)
  part(j.hand, box(.208, HEEL - .152, .21), face, 0, -(.152 + HEEL) / 2, HAFT)
  part(j.hand, wedge([.198, .2], [.185, .063], .128), iron, 0, .136, HAFT)
  part(j.hand, box(.19, .027, .066), face, 0, .206, HAFT)
  part(j.hand, shaft(HAFT - .158, HAFT - .089, .048), brass)
  part(j.hand, drum(.034, .034, .204, 8), brass, 0, .007, HAFT, [0, 0, Math.PI / 2])
  // The reins cross at the pivot and bite the end of the billet.
  for (const s of SIDES) forge(j.gun).sweep(iron, [[0, s * 48, -142, 16], [0, s * 28, 0, 17], [0, 0, 347, 23], [0, -s * 49, 443, 17], [0, -s * 34, 605, 16]])
  part(j.gun, drum(.032, .032, .068), brass, 0, 0, .347, [0, 0, Math.PI / 2])
}

/** The anvil has a square heel, a waist and one long horn. Its face is exactly at ANVIL. */
function anvil(base: THREE.Group, bar: THREE.Group) {
  base.position.set(0, ANVIL.y, ANVIL.z)
  part(base, drum(.36, .42, .56, 10), boot, 0, -.813)
  part(base, drum(.372, .38, .08, 10), iron, 0, -.627)
  part(base, wedge([.82, .55], [.47, .32], .127), iron, 0, -.48)
  part(base, wedge([.43, .32], [.36, .284], .14), iron, 0, -.362)
  part(base, wedge([.36, .284], [.91, .447], .172, [.034, 0]), iron, 0, -.216)
  part(base, box(.934, .12, .46), iron, .034, -.096)
  part(base, box(.95, .04, .47), face, .034, -.02)
  // The underside sweeps up to meet the level top of the horn.
  const horn = barrel(.018, .158, .615, 8)
  horn.applyMatrix4(new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, .22))
  part(base, horn, face, -.731, -.124, 0, [0, -Math.PI / 2, 0])
  bar.position.set(0, ANVIL.y, ANVIL.z)
  part(bar, box(.74, BAR, .123), hot, -.035, BAR / 2)
  part(bar, box(.25, BAR + .001, .127), white, -.18, BAR / 2)
}

function hearth(g: THREE.Group) {
  g.position.set(1.53, 0, .02)
  g.rotation.y = .42
  const brick = dye('#673c30', 'matte'), clay = dye('#b96537', 'matte')
  const { loft } = forge(g)
  loft(brick, [[0, 643, 527], [715, 560, 510], [922, 546, 471], [1304, 510, 458], [1607, 428, 351, -38], [1826, 272, 251, -80], [2261, 224, 220, -95]])
  loft(soot, [[2137, 264, 258, -95], [2290, 269, 258, -95], [2290, 170, 161, -95], [2110, 161, 156, -95]])
  part(g, drum(.172, .172, .032), soot, 0, 2.185, -.095)
  part(g, drum(.296, .323, .072, 8), iron, 0, 1.82, -.08)
  part(g, wedge([1.05, .96], [1.24, 1.24], .19, [0, .12]), iron, 0, .804, .138)
  part(g, box(1.24, .078, 1.26), brick, 0, .924, .271)
  // Arch of firebrick over a dark throat, with a bed of coals carried out onto the ledge.
  part(g, barrel(.434, .434, .29, 10), soot, 0, 1.055, .373)
  part(g, barrel(.325, .325, .08, 10), brick, 0, 1.046, .502)
  for (let i = -3; i <= 3; i++) {
    const a = i * Math.PI / 7
    part(g, wedge([.168, .33], [.252, .37], .202), i % 2 ? brick : clay, .466 * Math.sin(a), 1.02 + .466 * Math.cos(a), .451, [0, 0, -a])
  }
  for (let i = -2; i <= 2; i++) {
    part(g, ico(.103, 1.2, .67, 1), i % 2 ? iron : soot, i * .173, 1.005, .766, [0, i, i * .4])
    part(g, ico(.102, 1.3, .77, 1.2), white, i * .119, 1.035, .643)
    const h = [117, 263, 178, 228, 96][i + 2]
    const x = i * 115
    loft(hot, [[1063, 79, 75, 639, x], [1102 + h * .4, 54, 49, 636, x + 13], [1082 + h, 1, 1, 605, x - 36]], undefined, 5)
  }
}

export const smith: Model = (j, prop) => {
  clothes(j)
  head(j)
  tools(j)
  const bar = prop()
  anvil(prop(), bar)
  hearth(prop())

  const [target, pole] = [new THREE.Vector3(), new THREE.Vector3()]
  return (time, hammer, near, yaw) => {
    const own = hammer === null
    bar.scale.setScalar(own ? 1 : 0)
    // Slowly up, down at once, then rest the hammer on the iron.
    const t = (time / BLOW) % 1
    const lift = hammer ?? (t < .62 ? Math.sin(t / .62 * Math.PI / 2) : Math.max(0, 1 - (t - .62) / (LANDS - .62)))
    const breath = Math.sin(time * 2.3)
    stand(j, .982 + lift * .037 + breath * .006, .029 - lift * .049, .33 - lift * .25 + breath * .016, .17 - lift * .38, .122)
    // Look back down before the hammer falls.
    const glance = own ? near * smooth(span(t, 0, .3)) * (1 - smooth(span(t, .44, LANDS))) : 0
    j.head.rotation.set(mix(.42 - lift * .16, -.06, glance), mix(-.12, yaw, glance), -.06 * lift, 'YXZ')

    // The fist follows the haft. At the bottom of the stroke, solve back from the striking face.
    const y = (ANVIL.y + (own ? BAR : 0)) / scale + HEEL * size.f.weapon
    target.set(-.16 - lift * .36, y + lift * .50, ANVIL.z / scale - HAFT - lift * lift * .322)
    const right = reach(j.upperR, j.foreR, shoulder(j, size, -1), target, size.upper, size.fore, pole.set(-.62, -.85, -.65))
    j.hand.position.copy(right)
    j.hand.rotation.set(-lift * 1.52, -.42 * lift, -.31 * lift, 'YXZ')

    target.set(.36, 1.15, .593)
    const left = reach(j.upperL, j.foreL, shoulder(j, size, 1), target, size.upper, size.fore, pole.set(.65, -.72, -.92))
    j.gun.position.copy(left)
    j.gun.rotation.set(own ? .302 : .06, own ? -.19 : .17, 0, 'YXZ')
  }
}
