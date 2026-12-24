import * as THREE from 'three'
import { arms, foot, hands, feet, legs, type Limbs, slowIn, slowOut, torso, v } from '../foes/kit'
import { forge } from '../gear/forge'
import { SIDES } from '../gear/kit'
import { mix, smooth } from '../rig'
import { type Beat, type Look, pose, STILL } from './figure'
import { bar, hoop, slab } from './shapes'

/** A bull-headed giant that tore the door off its hinges and fights with it. Its one big mark is the door. */
const LIMBS: Limbs = { thigh: 0.86, shin: 0.86, upper: 0.98, fore: 1.02, hip: 0.46, shoulder: [0.98, 1.16, 0.06], neck: [0, 1.2, 0.62], knee: v(0, 0.15, 1), elbow: v(0.8, -0.2, -1) }
/** From the door's middle to its foot, and where the hands take hold: in the middle of its back, or near its foot. */
const FOOT = 1.45
const HOLD = { l: [v(0.1, 0.25, -0.3), v(0.12, -1, -0.24)], r: [v(-0.78, 0.35, -0.24), v(-0.12, -1.42, -0.24)] }

const JOINTS = ['hips', 'chest', 'head', 'thighR', 'thighL', 'shinR', 'shinL', 'upperR', 'upperL', 'foreR', 'foreL', 'footR', 'footL', 'door'] as const

const REST = pose(STILL, {
  hipY: 1.44, hipZ: -0.1, lean: 0.38, nod: -0.2, twist: -0.12, ...hands(1.5, 1.02, 0.62), ...feet(0.66, 0.16, -0.34, 0.3),
  dx: 1.46, dy: 1.76, dz: 0.94, dyaw: 0.6, dpitch: -0.1, heat: 0.36,
})

const RAISED = pose(REST, {
  hipY: 1.62, hipZ: -0.16, lean: -0.24, nod: 0.1, twist: 0, ...feet(0.8, 0.16, -0.36, 0.3),
  dx: 0, dy: 3.5, dz: 1.2, dyaw: 0, dpitch: -0.3, haft: 0.62, grip: 1, heat: 0.4,
})
const KNOCKED = pose(REST, {
  hipY: 1, hipZ: -0.1, lean: 0.66, nod: 0.56, twist: 0, ...feet(0.9, 0.16, -0.5, 0.24),
  dx: 0, dy: 1.22, dz: 2.24, dyaw: 0, dpitch: -0.04, haft: 0.3, grip: 1, heat: 0.5,
})
const KNOCK: Beat[] = [
  [0, REST],
  // Gathers the door in and sinks under its weight, so the lift reads as effort.
  [0.34, pose(KNOCKED, { hipY: 1.14, hipZ: -0.15, lean: 0.5, nod: 0.3, dy: 1.42, dz: 1.86, dpitch: -0.08, heat: 0.4 })],
  [0.86, RAISED, slowOut],
  [1.06, pose(RAISED, { hipY: 1.67, hipZ: -0.24, lean: -0.34, dy: 3.64, dz: 1.08, dpitch: -0.44 })],
  [1.2, KNOCKED, slowIn],
  [1.28, pose(KNOCKED, { hipY: 1.08, dy: 1.3, lean: 0.6 }), slowOut],
  [1.44, pose(KNOCKED, { hipY: 0.94, lean: 0.72, nod: 0.62 })],
  [1.9, pose(KNOCKED, { hipY: 1.02, lean: 0.62, nod: 0.5 })],
  [2.5, REST],
]

const SET = pose(REST, {
  hipY: 1.2, hipZ: -0.44, lean: 0.56, nod: 0.2, twist: 0.3, ...feet(0.7, 0.16, -1, 0.42),
  dx: 0.1, dy: 1.76, dz: 1.72, dyaw: 0, dpitch: 0.06, grip: 1, heat: 0.4,
})
const RUN = pose(SET, { hipY: 1.26, hipZ: 0.1, lean: 0.74, nod: 0.36, twist: 0.12, dy: 1.74, dz: 2.36, dpitch: 0.2, ...feet(0.52, 0.16, 0, 0) })
const CHARGE: Beat[] = [
  [0, REST],
  [0.3, pose(SET, { hipY: 1.36, hipZ: -0.2, lean: 0.46, ...feet(0.66, 0.16, -0.5, 0.36) })],
  // One hoof rakes the floor twice while the door comes round.
  [0.44, pose(SET, { hipY: 1.34, hipZ: -0.26, fry: 0.52, frz: -0.2 }), slowOut],
  [0.58, pose(SET, { hipY: 1.26, frz: -1.05 }), slowIn],
  [0.7, pose(SET, { hipY: 1.32, hipZ: -0.34, fry: 0.52, frz: -0.24 }), slowOut],
  [0.84, SET, slowIn],
  [1.04, pose(SET, { hipY: 1.06, hipZ: -0.64, lean: 0.62, dz: 1.56 }), slowOut],
  [1.14, RUN, slowIn],
  [1.9, RUN],
  // Digs in, and the weight of the door drags it on.
  [2.08, pose(RUN, { hipY: 1.06, hipZ: -0.3, lean: 0.3, nod: 0.1, dz: 1.75, dpitch: -0.12, ...feet(0.8, 0.16, -0.1, 0.9) }), slowOut],
  [2.5, pose(RUN, { hipY: 1.16, hipZ: -0.2, lean: 0.58, nod: 0.5, dz: 1.96, dpitch: -0.02, ...feet(0.8, 0.16, -0.4, 0.5), heat: 0.5 })],
  [3.1, REST],
]

const HAFT = { haft: 1, dspin: Math.PI / 2, grip: 1 }
const AXE = pose(REST, {
  ...HAFT, hipY: 1.6, hipZ: -0.22, lean: -0.2, nod: 0.16, twist: -0.3, ...feet(0.8, 0.16, -0.6, 0.42),
  dx: -0.1, dy: 3.5, dz: 0.34, dyaw: 0, dpitch: -0.5, heat: 0.4,
})
const STUCK = pose(REST, {
  ...HAFT, hipY: 1.02, hipZ: 0.34, lean: 0.86, nod: 0.4, twist: 0, ...feet(0.86, 0.16, -0.7, 0.66),
  dx: 0, dy: 1.42, dz: 2.12, dyaw: 0, dpitch: 1.86, heat: 2.2,
})
/** Hauling on the door: the whole body goes back and the door hardly gives. */
const haul = (k: number) => pose(STUCK, { hipY: 1.02 + k * 0.12, hipZ: 0.34 - k * 0.32, lean: 0.86 - k * 0.4, nod: 0.4 - k * 0.6, dy: 1.42 + k * 0.05, dpitch: 1.86 - k * 0.03, roll: k * 0.06, heat: 2.2 + k * 0.6 })
const WEDGE: Beat[] = [
  [0, REST],
  [0.4, pose(AXE, { hipY: 1.3, lean: 0.4, twist: 0.3, haft: 0.6, dspin: 0.9, dx: 0.5, dy: 1.6, dz: 1.7, dpitch: 0.1, grip: 0.6 })],
  [0.95, AXE, slowOut],
  [1.22, pose(AXE, { hipY: 1.68, hipZ: -0.32, lean: -0.34, dy: 3.58, dz: 0.2, dpitch: -0.72 })],
  [1.36, STUCK, slowIn],
  [1.46, pose(STUCK, { hipY: 1.12, lean: 0.8 }), slowOut],
  [1.66, STUCK],
  // It will not let go of the door. This is the player's opening.
  [2.1, haul(1), slowOut],
  [2.4, haul(0)],
  [2.8, haul(1.15), slowOut],
  [3.1, haul(0)],
  [3.5, haul(1.3), slowOut],
  [3.72, pose(AXE, { hipY: 1.36, hipZ: -0.5, lean: -0.1, dy: 2.1, dz: 1.3, dpitch: 0.5, heat: 0.8 }), slowIn],
  [4.4, REST],
]

const KNEELS = pose(REST, {
  hipY: 0.86, hipZ: -0.2, lean: 0.5, nod: 0.5, twist: 0, ...feet(0.72, 0.16, -0.9, -0.2),
  dx: 0.1, dy: 1.62, dz: 1.7, dyaw: 0, dpitch: -0.06, grip: 1, heat: 1.4,
})
const FALL: Beat[] = [
  [0, REST],
  // Struck upright, then it comes down on its knees and hangs on the door.
  [0.2, pose(KNEELS, { hipY: 1.5, hipZ: -0.42, lean: -0.3, nod: -0.5, roll: 0.12, dy: 2.1, dz: 1.3, heat: 3 }), slowOut],
  [0.62, KNEELS, slowIn],
  [1.02, pose(KNEELS, { hipY: 1.08, lean: 0.3, nod: -0.1, dy: 1.7, heat: 2.4 }), slowOut],
  // The door goes, and it goes down on top of it.
  [1.5, pose(KNEELS, { hipY: 0.6, hipZ: 0.3, lean: 1.2, nod: 0.9, dy: 0.5, dz: 2.2, dpitch: 1.42, heat: 0.7 }), slowIn],
  [1.9, pose(KNEELS, { hipY: 0.52, hipZ: 0.34, lean: 1.28, nod: 1, dy: 0.42, dz: 2.25, dpitch: 1.5, heat: 0 })],
]

const HAND = v()
const TO = v()

export const bull: Look<(typeof JOINTS)[number]> = {
  name: 'The Gatebull',
  size: 1.16,
  joints: JOINTS,
  limbs: ['thighR', 'thighL', 'shinR', 'shinL', 'upperR', 'upperL', 'foreR', 'foreL'],
  // `body` is the hide, `cloth` the mane, `trim` iron, `alloy` the door's bronze, `glass` its old wood, `bone` horn and hoof.
  colors: { body: '#3a2a25', cloth: '#140f12', trim: '#3f3d45', edge: '#6a6670', alloy: '#2b2a30', glass: '#2f7565', bone: '#c9b48c', glow: '#c9f27a', aura: '#c9f27a' },
  finish: { glass: 'matte', bone: 'matte', cloth: 'matte', body: 'matte' },
  rest: REST,
  stride: 3.6,
  attacks: { knock: KNOCK, charge: CHARGE, wedge: WEDGE },
  fall: FALL,
  walk(p, { time, cycle, amount }) {
    const c = cycle * Math.PI * 2
    const since = (cycle * 2) % 1
    const drop = Math.exp(-since * 6) * (1 - Math.exp(-since * 40))
    const right = Math.cos(c)
    const breath = Math.sin(time * 1.7)
    p.hipY += (0.06 - drop * 0.2) * amount + breath * 0.025
    p.hipX = -right * 0.16 * amount
    p.roll = right * 0.09 * amount
    p.lean += (0.06 + drop * 0.1) * amount + breath * 0.03
    p.twist += -Math.sin(c + 0.5) * 0.2 * amount
    foot(p, 'fr', cycle, 0.6, 0.72 * amount, 0.34 * amount, 1, 0)
    foot(p, 'fl', cycle + 0.5, 0.6, 0.72 * amount, 0.34 * amount, 1, 0)
    p.rz -= Math.sin(c + 0.9) * 0.5 * amount
    p.ry += breath * 0.04 - drop * 0.1 * amount
    // The door is lifted clear of the floor to walk, and set down again to stand.
    p.dy += (0.16 - drop * 0.1) * amount + breath * 0.012
    p.dz += Math.sin(c + 0.4) * 0.06 * amount
    p.nod += drop * 0.12 * amount - breath * 0.03
  },
  solve(p, j) {
    torso(p, LIMBS, j.hips, j.chest, j.head)
    legs(p, LIMBS, j.hips, j.thighR, j.thighL, j.shinR, j.shinL)
    for (const [f, x, y, z, s] of [[j.footR, p.frx, p.fry, p.frz, -1], [j.footL, p.flx, p.fly, p.flz, 1]] as const) {
      f.position.set(x, y, z)
      f.rotation.set(Math.max(0, y - 0.16) * 1.5, s * 0.22, 0, 'YXZ')
    }
    const { door } = j
    door.rotation.set(0, p.dyaw, 0)
    door.quaternion.multiply(spin(1, 0, 0, p.dpitch)).multiply(spin(0, 1, 0, p.dspin))
    door.position.set(p.dx, p.dy, p.dz).sub(HAND.set(0, -FOOT * p.haft, 0).applyQuaternion(door.quaternion))
    door.updateMatrix()
    const on = (which: 'l' | 'r') => HAND.lerpVectors(HOLD[which][0], HOLD[which][1], smooth(p.haft)).applyMatrix4(door.matrix)
    on('l')
    p.lx = HAND.x; p.ly = HAND.y; p.lz = HAND.z
    on('r')
    const k = smooth(p.grip)
    const free = TO.set(p.rx, p.ry, p.rz)
    p.rx = mix(free.x, HAND.x, k); p.ry = mix(free.y, HAND.y, k); p.rz = mix(free.z, HAND.z, k)
    arms(p, LIMBS, j.chest, j.upperR, j.upperL, j.foreR, j.foreL)
    p.rx = free.x; p.ry = free.y; p.rz = free.z
  },
  build(j, p) {
    // -------------------------------------------------- trunk
    const hips = forge(j.hips)
    hips.loft(p.body, [[-260, 330, 300], [-60, 540, 430], [160, 560, 440]])
    hips.loft(p.trim, [[60, 590, 480, 0, 0, 60, 20], [250, 570, 460]])
    // Iron hangs front and back like a smith's apron.
    hips.scale(p.trim, [[0, -640, 400, 60, 10], [0, -560, 430, 230, 60], [0, -200, 470, 280, 90], [0, 90, 450, 300, 90]])
    for (const s of SIDES) hips.loft(p.cloth, [[-520, 150, 170, -60, s * 480, 60], [-200, 200, 280, -30, s * 470], [80, 170, 260, 0, s * 440]])

    const chest = forge(j.chest)
    chest.loft(p.body, [[-60, 560, 450], [320, 660, 520, 20], [760, 900, 640, 10], [1080, 960, 640, -40], [1330, 700, 500, -60], [1440, 380, 330, -40]])
    // Two plates over the chest and one on the belly.
    for (const s of SIDES) chest.scale(p.trim, [[s * 330, 520, 560, 150, 60], [s * 400, 640, 640, 330, 170], [s * 460, 940, 640, 360, 200], [s * 440, 1140, 520, 260, 130]])
    chest.scale(p.edge, [[0, 60, 470, 40, 10], [0, 160, 530, 240, 90], [0, 420, 590, 270, 120], [0, 540, 590, 190, 80]])
    // A bison's hump and mane: big dark locks that lie back over one another.
    chest.loft(p.cloth, [[700, 640, 420, -420, 0, 0, 0], [1100, 780, 520, -380], [1460, 560, 440, -300], [1660, 260, 240, -240], [1700, 1, 2, -240]])
    for (const [x, y, w, long] of [[-640, 1300, 260, 560], [640, 1300, 260, 560], [-330, 1330, 280, 760], [330, 1330, 280, 760], [0, 1290, 300, 940]] as const) {
      const z = 610 - Math.abs(x) * 0.42
      chest.scale(p.cloth, [[x * 0.92, y - long, z + 130, 2, 2], [x * 0.96, y - long * 0.6, z + 170, w * 0.66, 90], [x, y - long * 0.22, z + 120, w, 150], [x, y + 110, z - 160, w * 0.8, 110]])
    }
    // Light shows through the seam down its back, where the door does not cover it.
    chest.sweep(p.glow, [[0, 420, -520, 10], [0, 700, -870, 46], [0, 1100, -935, 52], [0, 1460, -775, 42], [0, 1620, -540, 5]])
    for (const y of [640, 940, 1240]) chest.scale(p.edge, [[0, y - 90, -700, 20, -10], [0, y, -860, 210, -60], [0, y + 90, -820, 160, -40], [0, y + 130, -720, 40, -10]])
    // The arm that is not behind the door is plated.
    chest.loft(p.trim, [[900, 330, 420, 20, -1040, 90, 30], [1130, 370, 450, 0, -1060], [1350, 290, 360, -40, -1000], [1480, 120, 170, -70, -930]])
    chest.loft(p.edge, [[1150, 210, 330, -10, -1250, 60, 20], [1330, 200, 290, -40, -1240], [1500, 110, 170, -90, -1230], [1680, 1, 2, -140, -1260]])
    chest.loft(p.body, [[880, 280, 360, 10, 1010], [1150, 320, 400, -10, 1010], [1370, 230, 280, -40, 940]])

    // -------------------------------------------------- head
    const head = forge(j.head)
    const snout = forge(j.head, { blade: true })
    snout.loft(p.cloth, [[-460, 300, 380, 0, 60], [-160, 390, 460, 0, 60], [60, 330, 380, 0, 60]])
    snout.loft(p.body, [[-60, 310, 340, 0, 60], [220, 300, 330, 0, 30], [420, 240, 260, 0, -40], [600, 200, 235, 0, -100]])
    snout.loft(p.cloth, [[560, 205, 240, 0, -98], [690, 180, 215, 0, -108], [730, 110, 140, 0, -112]])
    // An iron faceplate from the horns to the nose.
    head.scale(p.trim, [[0, 0, 730, 110, 30], [0, 90, 650, 190, 70], [0, 230, 420, 200, 90], [0, 380, 220, 300, 140], [0, 480, 20, 270, 100], [0, 500, -140, 140, 40]])
    snout.loft(p.cloth, [[60, 110, 250, 0, -270], [440, 100, 200, 0, -320], [590, 60, 150, 0, -310]])
    for (const s of SIDES) {
      head.sweep(p.glow, [[s * 170, 170, 440, 6], [s * 262, 200, 320, 44], [s * 330, 240, 180, 6]])
      // The brow comes down over the eye, so it scowls from every side.
      head.sweep(p.trim, [[s * 90, 210, 540, 24], [s * 250, 296, 350, 84], [s * 370, 360, 110, 50]])
      head.sweep(p.bone, [[s * 260, 330, -20, 165], [s * 620, 370, -60, 168], [s * 960, 470, 30, 135], [s * 1110, 700, 240, 86], [s * 1060, 1010, 450, 0]])
      head.loft(p.trim, [[190, 190, 190, -20, s * 480], [540, 200, 200, -40, s * 500]])
      head.scale(p.body, [[s * 560, -10, -140, 10, 10], [s * 480, 90, -120, 110, 40], [s * 330, 160, -100, 90, 30]])
    }

    // -------------------------------------------------- limbs
    for (const [k, s] of [['L', 1], ['R', -1]] as const) {
      forge(j[`thigh${k}`]).loft(p.body, [[-900, 210, 230], [-620, 270, 300, 20], [-240, 350, 380, 20], [60, 340, 360]])
      const shin = forge(j[`shin${k}`])
      shin.loft(p.body, [[-820, 170, 190], [-420, 230, 260, -30], [-40, 230, 250]])
      shin.scale(p.trim, [[0, -640, 170, 90, 40], [0, -420, 240, 190, 120], [0, -60, 280, 220, 140], [0, 120, 300, 150, 80], [0, 230, 300, 20, 10]])
      // Hair over the hoof, as on a cart horse.
      const hoof = forge(j[`foot${k}`])
      hoof.loft(p.cloth, [[-30, 300, 320, 0, 0, 20], [120, 270, 280, -10], [330, 190, 200, -20], [400, 150, 160, -20]])
      hoof.loft(p.bone, [[-160, 270, 340, 90], [40, 220, 250, 60]])

      const upper = forge(j[`upper${k}`]), fore = forge(j[`fore${k}`])
      upper.loft(p.body, [[-1020, 220, 230], [-700, 270, 280, 20], [-300, 330, 340, 10], [40, 330, 340]])
      fore.loft(p.body, [[-900, 170, 180], [-520, 260, 270], [-60, 250, 250]])
      fore.loft(p.trim, [[-880, 240, 250, 0, 0, 0, 0], [-560, 300, 310, 0], [-260, 300, 310, 0, 0, 0, 60], [-180, 250, 260]])
      // A fist: one block, and a thumb across it.
      fore.loft(p.body, [[-1290, 190, 170, -20], [-1220, 240, 220, -20], [-1010, 240, 220], [-880, 170, 170]])
      fore.loft(p.body, [[-1200, 70, 90, -150, -s * 170], [-1010, 90, 100, -130, -s * 200], [-940, 60, 70, -90, -s * 180]])
    }

    // -------------------------------------------------- the door
    const { door } = j
    const arch: [number, number][] = [[-0.95, -1.7], [0.95, -1.7], [0.95, 0.72], [0.7, 1.22], [0.36, 1.56], [0, 1.78], [-0.36, 1.56], [-0.7, 1.22], [-0.95, 0.72]]
    const inner = arch.map(([x, y]): [number, number] => [x * 0.76, y < 0 ? y + 0.26 : y * 0.8 + 0.02])
    slab(door, p.glass, arch, 0.2)
    slab(door, p.alloy, arch, 0.36, 0, 0, 0, inner)
    for (const y of [-0.72, 0.52]) bar(door, p.alloy, [1.7, 0.27, 0.32], 0, y, 0)
    // The knocker that nobody lifts twice.
    slab(door, p.alloy, [[-0.3, -0.34], [0.3, -0.34], [0.42, 0], [0.3, 0.34], [-0.3, 0.34], [-0.42, 0]], 0.2, 0, -0.08, 0.14)
    hoop(door, p.bone, 0.3, 0.07, 0, -0.26, 0.31, [0.12, 0, 0], 8)
    // Hinges, still holding lumps of the wall.
    for (const y of [-0.95, 0.4]) {
      bar(door, p.trim, [0.34, 0.3, 0.26], 1.08, y, 0)
      bar(door, p.edge, [0.3, 0.42, 0.42], 1.32, y + 0.04, -0.02, [0.2, 0.3, 0.25])
    }
  },
}
const AXIS = v()
const TURN = new THREE.Quaternion()
const spin = (x: number, y: number, z: number, a: number) => TURN.setFromAxisAngle(AXIS.set(x, y, z), a)
