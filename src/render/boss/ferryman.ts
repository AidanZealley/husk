import * as THREE from 'three'
import { arms, hands, type Limbs, slowIn, slowOut, v } from '../foes/kit'
import { forge } from '../gear/forge'
import { facet, SIDES } from '../gear/kit'
import { part } from '../parts'
import { mix, smooth } from '../rig'
import { type Beat, type Look, pose, STILL, slump } from './figure'
import { slab } from './shapes'

/** Tall and robed, with a stag's skull, and antlers that meet over its head in the shape of the gate it keeps. Its one big mark is a key as tall as itself. */
const LIMBS: Limbs = { thigh: 1, shin: 1, upper: 0.98, fore: 1.06, hip: 0.3, shoulder: [0.92, 0.92, 0.02], neck: [0, 1.02, 0.5], knee: v(0, 0, 1), elbow: v(1, -0.3, -0.5) }
const JOINTS = ['hips', 'chest', 'head', 'skirt', 'hem', 'upperR', 'upperL', 'foreR', 'foreL', 'key'] as const

// `swing` and `tip` say how far the hem has been left behind. The key's `d` is where the right hand holds it.
const REST = pose(STILL, {
  hipY: 2.36, lean: 0.12, nod: 0.24, twist: 0.1, ...hands(0.9, 2.2, 0.86), lx: 0.9, ly: 1.95, lz: 1.05,
  dx: -1.5, dy: 2.5, dz: 0.8, dpitch: 0.03, dyaw: 0.3, heat: 0.42,
})
const HIGH = pose(REST, { hipY: 2.74, lean: -0.24, nod: 0.3, twist: 0, dx: -0.24, dy: 4.15, dz: 0.95, dpitch: -0.16, dyaw: 0, grip: 1, tip: -0.12, heat: 1.2 })
const STRUCK = pose(REST, { hipY: 1.86, lean: 0.62, nod: 0.5, twist: 0, dx: -0.14, dy: 2.2, dz: 1.44, dpitch: 0.06, dyaw: 0, grip: 1, tip: 0.1 })
const KNOCK: Beat[] = [
  [0, REST],
  [0.34, pose(REST, { hipY: 2.1, lean: 0.34, dx: -0.6, dy: 2.5, dz: 1, grip: 0.7 })],
  [0.9, HIGH, slowOut],
  [1.06, pose(HIGH, { hipY: 2.82, dy: 4.28, lean: -0.3 })],
  [1.2, STRUCK, slowIn],
  [1.9, pose(STRUCK, { hipY: 1.94 })],
  [2.5, REST],
]
const LEVEL = pose(REST, { hipY: 2.1, lean: 0.42, nod: 0, twist: -0.5, dx: -0.62, dy: 2.1, dz: 0.3, dpitch: 1.5, dyaw: 0, grip: 1, heat: 1.4 })
const CHARGE: Beat[] = [
  [0, REST],
  [0.84, LEVEL, slowOut],
  [1.04, pose(LEVEL, { hipZ: -0.4, dz: -0.1 })],
  [1.14, pose(LEVEL, { lean: 0.8, hipZ: 0.3, dz: 1, tip: -0.5 }), slowIn],
  [1.9, pose(LEVEL, { lean: 0.8, hipZ: 0.3, dz: 1, tip: -0.5 })],
  [3.1, REST],
]
const OVER = pose(REST, { hipY: 2.66, lean: -0.26, nod: 0.3, twist: -0.3, dx: -0.3, dy: 3.7, dz: 0.4, dpitch: -0.7, dyaw: 0, dspin: Math.PI / 2, grip: 1, heat: 1.2 })
const STUCK = pose(REST, { hipY: 1.76, hipZ: 0.3, lean: 0.84, nod: 0.6, dx: -0.1, dy: 1.32, dz: 1.62, dpitch: 1.92, dyaw: 0, dspin: Math.PI / 2, grip: 1, heat: 2.6 })
const WEDGE: Beat[] = [
  [0, REST],
  [1, OVER, slowOut],
  [1.22, pose(OVER, { dpitch: -0.95, lean: -0.34 })],
  [1.36, STUCK, slowIn],
  [2.1, pose(STUCK, { hipY: 1.96, hipZ: -0.1, lean: 0.5, nod: 0.1 }), slowOut],
  [2.5, STUCK],
  [4.4, REST],
]
const HAND = v()
const FREE = v()

export const ferryman: Look<(typeof JOINTS)[number]> = {
  name: 'The Turnkey',
  size: 1.08,
  joints: JOINTS,
  limbs: ['upperR', 'upperL', 'foreR', 'foreL'],
  // `cloth` is the shroud, `glass` the lighter shroud over it, `body` the dark inside the hood, `trim` the mantle's plates, `alloy` the key, `bone` skull and antler.
  colors: { body: '#07080c', cloth: '#2f2d2c', trim: '#2a2725', edge: '#47423b', alloy: '#47809a', glass: '#6d6455', bone: '#d9cba6', glow: '#bfe9ff', aura: '#bfe9ff' },
  finish: { glass: 'matte', bone: 'matte', cloth: 'matte' },
  rest: REST,
  stride: 3,
  gaze: [0.8, 0.8],
  lands: {},
  sleeps() {},
  attacks: { knock: KNOCK, charge: CHARGE, wedge: WEDGE },
  fall: slump(REST),
  walk(p, { time, cycle, amount }) {
    const c = cycle * Math.PI * 2
    // It does not step. It is drawn along, and the shroud follows.
    p.hipY += Math.sin(c) * 0.05 * amount + Math.sin(time * 1.3) * 0.04
    p.lean += 0.14 * amount
    p.tip -= 0.3 * amount + Math.sin(c) * 0.05 * amount
    p.swing = Math.sin(c * 0.5) * 0.06
    p.dy += 0.18 * amount
    p.dpitch += 0.1 * amount
    p.dz += 0.1 * amount
  },
  solve(p, j) {
    const { hips, chest, head, skirt, hem, key } = j
    hips.position.set(p.hipX, p.hipY, p.hipZ)
    hips.rotation.set(p.lean * 0.3, p.yaw + p.twist * 0.4, p.roll, 'YXZ')
    hips.updateMatrix()
    chest.position.set(0, 0.24, 0).applyMatrix4(hips.matrix)
    chest.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
    chest.updateMatrix()
    head.position.set(...LIMBS.neck).applyMatrix4(chest.matrix)
    head.rotation.set(p.nod, p.look, p.cock, 'YXZ')
    // Cloth reaches the floor however high it holds itself, so each tier stretches a little.
    skirt.position.copy(hips.position)
    skirt.rotation.set(-p.tip * 0.5, p.yaw + p.twist * 0.2, p.swing, 'YXZ')
    skirt.scale.y = p.hipY / REST.hipY
    skirt.updateMatrix()
    hem.position.set(0, -1.02, 0).applyMatrix4(skirt.matrix)
    hem.rotation.set(-p.tip, p.yaw, p.swing * 2, 'YXZ')
    hem.scale.y = hem.position.y / (REST.hipY - 1.02)
    key.rotation.set(0, p.dyaw, 0)
    key.rotateX(p.dpitch).rotateY(p.dspin)
    key.position.set(p.dx, p.dy, p.dz)
    key.updateMatrix()
    const k = smooth(p.grip)
    HAND.set(0, -0.95, 0).applyMatrix4(key.matrix)
    FREE.set(p.lx, p.ly, p.lz)
    p.lx = mix(FREE.x, HAND.x, k); p.ly = mix(FREE.y, HAND.y, k); p.lz = mix(FREE.z, HAND.z, k)
    p.rx = p.dx; p.ry = p.dy; p.rz = p.dz
    arms(p, LIMBS, chest, j.upperR, j.upperL, j.foreR, j.foreL)
    p.lx = FREE.x; p.ly = FREE.y; p.lz = FREE.z
  },
  build(j, p) {
    // -------------------------------------------------- shroud
    const skirt = forge(j.skirt), hem = forge(j.hem)
    skirt.loft(p.cloth, [[-1180, 800, 740, 0, 0, 120], [-500, 600, 540], [120, 470, 400]])
    hem.loft(p.cloth, [[-1340, 1180, 1120, -40, 0, 0, 0], [-1100, 1080, 1010, -30], [-300, 760, 700], [100, 640, 600]])
    // Heavy folds hang over it: one wide panel in front and long strips at the sides.
    skirt.scale(p.glass, [[0, -1500, 900, 130, 20], [0, -1300, 880, 260, 60], [0, -500, 620, 270, 90], [0, 100, 440, 230, 90]])
    for (const s of SIDES) {
      skirt.loft(p.glass, [[-1420, 200, 300, -40, s * 860, 60], [-700, 220, 360, -40, s * 640], [80, 170, 280, 0, s * 380]])
      hem.scale(p.trim, [[s * 520, -1300, 960, 200, 60], [s * 500, -1000, 900, 210, 90], [s * 430, -500, 760, 150, 80], [s * 360, -200, 640, 20, 10]])
    }
    skirt.loft(p.glass, [[-1700, 420, 200, -1050, 0], [-900, 460, 220, -720, 0], [80, 360, 200, -330, 0]])
    // -------------------------------------------------- body and mantle
    const chest = forge(j.chest)
    chest.loft(p.cloth, [[-160, 520, 440], [300, 620, 500], [740, 820, 540, -20], [1080, 640, 480, -80], [1260, 300, 300, -60]])
    chest.sweep(p.glow, [[0, 60, 450, 6], [0, 330, 530, 70], [0, 600, 540, 6]])
    // The mantle lies in three heavy layers, like wings folded over the shoulders, and rises behind the head.
    for (const s of SIDES) {
      chest.loft(p.trim, [[-240, 240, 460, -160, s * 1180, 90], [320, 440, 640, -120, s * 1020], [880, 440, 560, -90, s * 800], [1180, 200, 300, -90, s * 560]])
      chest.loft(p.edge, [[360, 300, 520, -40, s * 1210, 110, 30], [780, 440, 600, -60, s * 1000], [1190, 340, 430, -100, s * 660], [1360, 150, 220, -120, s * 430]])
      chest.loft(p.glass, [[800, 320, 480, 40, s * 860, 120, 50], [1100, 390, 480, -40, s * 640], [1370, 230, 300, -110, s * 380], [1500, 1, 2, -160, s * 260]])
    }
    chest.loft(p.trim, [[-300, 520, 260, -420, 0], [500, 700, 340, -400, 0], [1200, 480, 260, -330, 0], [1420, 1, 2, -260, 0]])
    // -------------------------------------------------- skull and antlers
    const head = forge(j.head), snout = forge(j.head, { blade: true })
    head.loft(p.cloth, [[-330, 330, 290, -190], [20, 370, 360, -170], [280, 310, 330, -170], [440, 130, 200, -190]])
    head.loft(p.body, [[-240, 230, 220, 30], [60, 270, 260, 20], [240, 230, 220, 10]])
    snout.loft(p.bone, [[-40, 200, 230, 0, 120], [180, 190, 225, 0, 90], [380, 130, 150, 0, 0], [640, 95, 105, 0, -110], [820, 75, 90, 0, -170], [860, 40, 60, 0, -180]])
    snout.loft(p.body, [[560, 40, 60, 0, -40], [760, 40, 55, 0, -110], [872, 20, 40, 0, -150]])
    for (const s of SIDES) {
      // Deep sockets with a cold light at the back, under a ridge of bone.
      head.loft(p.body, [[40, 60, 110, 260, s * 178], [120, 84, 130, 250, s * 186], [190, 40, 80, 230, s * 170]])
      head.sweep(p.glow, [[s * 236, 70, 400, 3], [s * 268, 110, 300, 36], [s * 262, 150, 170, 3]])
      head.sweep(p.bone, [[s * 110, 170, 420, 20], [s * 230, 210, 290, 52], [s * 250, 190, 120, 26]])
      snout.sweep(p.bone, [[s * 60, 330, -150, 34], [s * 60, 560, -200, 30], [s * 40, 720, -230, 0]])
      // Each antler goes out and up, and comes back to meet the other: a pointed arch, like every gate down here.
      head.sweep(p.bone, [[s * 130, 260, 40, 90], [s * 420, 420, -60, 96], [s * 700, 760, -110, 88], [s * 740, 1130, -100, 74], [s * 520, 1500, -60, 58], [s * 60, 1830, -10, 26]])
      for (const [x, y, z, tx, ty, tz, r] of [[440, 440, -60, 560, 700, 330, 60], [715, 860, -110, 1130, 1080, -40, 66], [735, 1130, -100, 1060, 1500, -60, 56], [560, 1450, -70, 760, 1800, -60, 44]] as const)
        head.sweep(p.bone, [[s * x, y, z, r], [s * mix(x, tx, .55), mix(y, ty, .4), mix(z, tz, .6), r * .8], [s * tx, ty, tz, 0]])
    }
    // -------------------------------------------------- arms
    for (const k of ['L', 'R'] as const) {
      const upper = forge(j[`upper${k}`]), fore = forge(j[`fore${k}`])
      upper.loft(p.cloth, [[-1020, 210, 230], [-400, 230, 260], [40, 250, 260]])
      // Wide sleeves, and long dark hands.
      fore.loft(p.glass, [[-780, 300, 330, -60, 0, 0, 0], [-420, 230, 250, -20], [20, 210, 230]])
      fore.loft(p.body, [[-1000, 90, 100], [-740, 80, 90]])
      fore.loft(p.bone, [[-1200, 100, 110, -30], [-1130, 135, 140, -20], [-960, 110, 120]])
    }
    // -------------------------------------------------- the key
    const { key } = j
    const shaft = (h: number, r: number, y: number, d = p.alloy) => part(key, facet(new THREE.CylinderGeometry(r, r, h, 6)), d, 0, y, 0)
    shaft(4.5, 0.095, -0.1)
    for (const y of [-1.3, 1.05]) shaft(0.2, 0.17, y, p.edge)
    // The bit, cut in wards, is heavy enough to be an axe.
    slab(key, p.alloy, [[0, 0.78], [-0.5, 0.86], [-1.04, 0.98], [-1.04, 0.46], [-0.66, 0.46], [-0.66, 0.24], [-1.04, 0.24], [-1.04, -0.24], [-0.5, -0.12], [0, 0]], 0.2, -0.05, 1.3, 0)
    slab(key, p.edge, [[0.36, 0.6], [0, 0.78], [0, 0], [0.36, 0.1]], 0.16, 0.04, 1.3, 0)
    part(key, facet(new THREE.ConeGeometry(0.17, 0.6, 4)), p.edge, 0, 2.4, 0)
    // The bow, at the foot.
    slab(key, p.alloy, [[-0.34, 0], [0.34, 0], [0.46, -0.32], [0.24, -0.64], [-0.24, -0.64], [-0.46, -0.32]], 0.16, 0, -1.9, 0, [[-0.17, -0.14], [0.17, -0.14], [0.24, -0.32], [0.12, -0.48], [-0.12, -0.48], [-0.24, -0.32]])
  },
}
