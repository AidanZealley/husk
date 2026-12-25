import * as THREE from 'three'
import { feet, foot, hands, slowIn, slowOut, v } from '../foes/kit'
import { forge } from '../gear/forge'
import { SIDES } from '../gear/kit'
import { aim, reach } from '../rig'
import { type Beat, type Look, pose, STILL, slump } from './figure'
import { hoop } from './shapes'

/** The lion from a door knocker, grown and come down off its door. Its one big mark is the ring it carries in its jaws. */
const FORE = { a: 0.86, b: 0.84, out: 0.56, at: 0.72, knee: v(0, 0.1, -1) }
const HIND = { a: 0.88, b: 0.8, out: 0.5, at: -1.3, knee: v(0, 0.2, 1) }
/** The long bone of a hind foot, from the paw up to the heel. */
const HEEL = v(0, 0.52, -0.3)

const JOINTS = ['rump', 'chest', 'neck', 'head', 'jaw', 'ring', 'tail', 'tuft', 'armR', 'armL', 'wristR', 'wristL', 'pawR', 'pawL', 'thighR', 'thighL', 'shinR', 'shinL', 'heelR', 'heelL', 'toesR', 'toesL'] as const

// Its hands are its front paws. `hipY` is the height of the shoulders, `tip` opens the jaw, `swing` and `el` move the tail, and `dpitch` swings the ring.
const REST = pose(STILL, { hipY: 1.72, lean: 0.03, nod: 0.12, ...hands(0.6, 0.13, 1), ...feet(0.6, 0.12, -1.5, -1.15), rz: 0.78, tip: 0.42, el: 0.5, heat: 0.5 })

const REAR = pose(REST, { hipY: 2.6, hipZ: -0.62, lean: -0.78, nod: -0.05, rx: -0.8, ry: 2.35, rz: 1.1, lx: 0.86, ly: 2.75, lz: 0.95, ...feet(0.72, 0.12, -1.35, -1.05), dpitch: -0.5, el: 0.1, heat: 1.2 })
const DOWN = pose(REST, { hipY: 1.24, hipZ: 0.1, lean: 0.24, nod: 0.36, ...hands(0.82, 0.13, 1.35), ...feet(0.72, 0.12, -1.35, -1.1), dpitch: 0.3, el: 1, heat: 1 })
const KNOCK: Beat[] = [
  [0, REST],
  [0.34, pose(REST, { hipY: 1.38, hipZ: -0.25, lean: 0.16, nod: 0.3, ...hands(0.62, 0.13, 0.86) })],
  [0.9, REAR, slowOut],
  [1.06, pose(REAR, { hipY: 2.7, hipZ: -0.7, lean: -0.86, ry: 2.5, ly: 2.9, dpitch: -0.8 })],
  [1.2, DOWN, slowIn],
  [1.36, pose(DOWN, { hipY: 1.34, nod: 0.2, dpitch: -0.2 }), slowOut],
  [1.8, pose(DOWN, { hipY: 1.28, dpitch: 0 })],
  [2.5, REST],
]
const CROUCH = pose(REST, { hipY: 1.16, hipZ: -0.42, lean: 0.14, nod: 0.12, ...hands(0.7, 0.13, 0.86), ...feet(0.68, 0.12, -1.35, -1.2), el: 1.1, heat: 1.4 })
const LUNGE = pose(REST, { hipY: 1.62, hipZ: 0.3, lean: -0.04, nod: 0.2, dpitch: -0.9, el: 0.1, heat: 1.3 })
const CHARGE: Beat[] = [
  [0, REST],
  [0.5, CROUCH, slowOut],
  [1.02, pose(CROUCH, { hipY: 1.06, hipZ: -0.62, lean: 0.18 })],
  [1.14, LUNGE, slowIn],
  [1.9, LUNGE],
  [2.1, pose(REST, { hipY: 1.3, hipZ: -0.3, lean: 0.16, ...hands(0.8, 0.13, 1.5), dpitch: 0.8 }), slowOut],
  [3.1, REST],
]
const STUCK = pose(DOWN, { hipY: 1.16, lean: 0.42, nod: 0.98, dpitch: 0.5, ...feet(0.72, 0.12, -1.7, -1.2), ...hands(0.92, 0.13, 0.95), heat: 2.6 })
const WEDGE: Beat[] = [
  [0, REST],
  [0.5, CROUCH],
  [1.1, pose(REAR, { hipY: 2.3, lean: -0.62, nod: -0.6, dpitch: -1.6 }), slowOut],
  [1.36, STUCK, slowIn],
  [2.1, pose(STUCK, { hipY: 1.36, hipZ: -0.36, lean: 0.2, nod: 0.72, roll: 0.1 }), slowOut],
  [2.5, STUCK],
  [3.1, pose(STUCK, { hipY: 1.36, hipZ: -0.4, lean: 0.18, nod: 0.7, roll: -0.12 }), slowOut],
  [4.4, REST],
]

const FROM = v()
const TO = v()
const HOCK = v()
const HEELED = v()

export const knocker: Look<(typeof JOINTS)[number]> = {
  name: 'The Knocker',
  size: 1.12,
  joints: JOINTS,
  limbs: ['armR', 'armL', 'wristR', 'wristL', 'thighR', 'thighL', 'shinR', 'shinL', 'heelR', 'heelL'],
  // `body` is the hide, `cloth` the dark under the mane, `trim` the mane's plates, `edge` its lit front row, `alloy` the ring, `bone` tooth and claw.
  colors: { body: '#282d3b', cloth: '#0e1118', trim: '#5a4022', edge: '#8d6a35', alloy: '#d3a04a', glass: '#3c4456', bone: '#d6c7a2', glow: '#ffe08a', aura: '#ffe08a' },
  finish: { glass: 'matte', bone: 'matte', cloth: 'matte', body: 'matte' },
  rest: REST,
  stride: 3.4,
  gaze: [0.8, 0.8],
  lands: {},
  sleeps() {},
  attacks: { knock: KNOCK, charge: CHARGE, wedge: WEDGE },
  fall: slump(REST),
  walk(p, { time, cycle, amount }) {
    const c = cycle * Math.PI * 2
    p.rz = p.lz = 0.88
    p.frz = p.flz = -1.32
    foot(p, 'r', cycle, 0.62, 0.52 * amount, 0.3 * amount, 1, 0)
    foot(p, 'l', cycle + 0.5, 0.62, 0.52 * amount, 0.3 * amount, 1, 0)
    foot(p, 'fr', cycle + 0.7, 0.62, 0.52 * amount, 0.26 * amount, 1, 0)
    foot(p, 'fl', cycle + 0.2, 0.62, 0.52 * amount, 0.26 * amount, 1, 0)
    p.hipY += Math.sin(c * 2) * 0.05 * amount + Math.sin(time * 1.7) * 0.02
    p.roll = Math.sin(c + 0.5) * 0.07 * amount
    p.twist = Math.cos(c) * 0.12 * amount
    p.nod += Math.sin(c * 2 + 1) * 0.06 * amount
    p.dpitch = Math.sin(c * 2) * 0.2 * amount
    p.swing = Math.sin(c + 1) * 0.3 + Math.sin(time * 1.3) * 0.15
  },
  solve(p, j) {
    const { chest, rump, neck, head, jaw, ring, tail, tuft } = j
    chest.position.set(p.hipX, p.hipY, p.hipZ)
    chest.rotation.set(p.lean, p.yaw + p.twist * 0.4, p.roll, 'YXZ')
    rump.position.copy(chest.position)
    rump.rotation.set(p.lean * 0.9, p.yaw - p.twist * 0.5, p.roll * 0.5, 'YXZ')
    chest.updateMatrix(); rump.updateMatrix()
    neck.position.set(0, 0.28, 0.72).applyMatrix4(chest.matrix)
    neck.rotation.set((p.lean + p.nod) * 0.5, p.yaw + p.look * 0.5 + p.twist * 0.3, p.cock * 0.4 + p.roll * 0.5, 'YXZ')
    neck.updateMatrix()
    head.position.set(0, 0.1, 0.42).applyMatrix4(neck.matrix)
    head.rotation.set(p.nod, p.yaw + p.look + p.twist * 0.3, p.cock, 'YXZ')
    head.scale.setScalar(1.2)
    head.updateMatrix()
    jaw.scale.setScalar(1.2)
    jaw.position.set(0, -0.2, 0.12).applyMatrix4(head.matrix)
    jaw.rotation.set(p.nod + p.tip, p.yaw + p.look, p.cock, 'YXZ')
    // The ring hangs straight down from the teeth, whatever the head does.
    ring.position.set(0, -0.24, 0.66).applyMatrix4(head.matrix)
    ring.rotation.set(p.dpitch, p.yaw + p.look, p.cock * 0.4, 'YXZ')
    tail.position.set(0, 0.2, -1.72).applyMatrix4(rump.matrix)
    tail.rotation.set(-0.2 + p.el, p.yaw - p.twist + p.swing, 0, 'YXZ')
    tail.updateMatrix()
    tuft.position.set(0, 0, -1.02).applyMatrix4(tail.matrix)
    tuft.rotation.set(-0.5 + p.el * 0.5, p.yaw + p.swing * 1.8, 0, 'YXZ')
    for (const [k, s, x, y, z, hx, hy, hz] of [['R', -1, p.rx, p.ry, p.rz, p.frx, p.fry, p.frz], ['L', 1, p.lx, p.ly, p.lz, p.flx, p.fly, p.flz]] as const) {
      const end = reach(j[`arm${k}`], j[`wrist${k}`], FROM.set(s * FORE.out, -0.12, FORE.at).applyMatrix4(chest.matrix), TO.set(x, y + 0.12, z), FORE.a, FORE.b, FORE.knee)
      const paw = j[`paw${k}`]
      paw.position.copy(end)
      paw.rotation.set(y > 0.6 ? 0.9 : Math.min(0.5, (y - 0.13) * 1.6), s * 0.12, 0, 'YXZ')
      HOCK.set(hx, hy, hz).add(HEELED.copy(HEEL))
      const heel = reach(j[`thigh${k}`], j[`shin${k}`], FROM.set(s * HIND.out, -0.06, HIND.at).applyMatrix4(rump.matrix), HOCK, HIND.a, HIND.b, HIND.knee)
      aim(j[`heel${k}`], heel, TO.set(hx, hy, hz), HIND.knee)
      j[`toes${k}`].position.set(hx, hy, hz)
      j[`toes${k}`].rotation.set(0, s * 0.15, 0)
    }
  },
  build(j, p) {
    // Lofts run along the body when the group is built like a blade: distance ahead, half-height, half-width, and how high the middle is.
    const along = (o: THREE.Group) => forge(o, { blade: true })
    const chest = along(j.chest), back = forge(j.chest)
    chest.loft(p.body, [[-520, 560, 500, 0, 0], [0, 700, 620, 0, 30], [480, 760, 660, 0, 40], [860, 640, 540, 0, 80], [1060, 400, 360, 0, 120]])
    const rump = along(j.rump), croup = forge(j.rump)
    rump.loft(p.body, [[-1820, 260, 260, 0, 60], [-1560, 480, 470, 0, 20], [-1180, 560, 540, 0, 0], [-700, 500, 450, 0, 10], [-300, 540, 480, 0, 10]])
    // Plates down its back, each lying over the next.
    for (const [z, w] of [[-560, 330], [-900, 330], [-1240, 340], [-1560, 290]] as const) croup.loft(p.trim, [[430, w, 250, z], [600, w * .72, 230, z - 20], [690, 60, 150, z - 90]])
    for (const s of SIDES) {
      back.loft(p.glass, [[-480, 200, 280, 700, s * 560], [-60, 260, 430, 690, s * 560], [380, 230, 380, 640, s * 480], [600, 110, 200, 560, s * 360]])
      croup.loft(p.glass, [[-420, 210, 300, -1240, s * 480], [0, 270, 460, -1290, s * 470], [340, 200, 340, -1320, s * 360], [480, 60, 160, -1340, s * 260]])
    }

    // -------------------------------------------------- the mane: a rosette of heavy leaves, as cast round the face of a knocker
    const neck = along(j.neck)
    neck.loft(p.cloth, [[-420, 640, 580, 0, 0], [-60, 700, 640, 0, 20], [240, 520, 480, 0, 40]])
    const leaves = (n: number, dye: typeof p.trim, from: number, to: number, w: number, z: number, back: number, turn: number) => {
      for (let i = 0; i < n; i++) {
        const leaf = new THREE.Group()
        const a = ((i + turn) / n) * Math.PI * 2
        forge(leaf).scale(dye, [[0, from, z, w * .6, 60], [0, from + (to - from) * .45, z + 40, w, 110], [0, from + (to - from) * .75, z - back * .4, w * .72, 80], [0, to, z - back, 2, 2]])
        const mesh = leaf.children[0]
        mesh.rotation.z = -a
        j.neck.add(mesh)
      }
    }
    leaves(9, p.trim, 330, 1420, 350, -80, 460, 0)
    leaves(9, p.edge, 280, 1060, 290, 190, 320, 0.5)

    // -------------------------------------------------- head
    const head = forge(j.head), snout = along(j.head)
    snout.loft(p.body, [[-160, 330, 360, 0, 40], [120, 350, 380, 0, 60], [320, 300, 370, 0, 10], [560, 240, 330, 0, -40], [690, 210, 300, 0, -50], [740, 120, 200, 0, -50]])
    head.scale(p.edge, [[0, 50, 780, 170, 40], [0, 170, 690, 200, 80], [0, 280, 440, 180, 80], [0, 420, 260, 250, 110], [0, 500, 40, 160, 80], [0, 520, -80, 60, 30]])
    snout.loft(p.cloth, [[640, 90, 160, 0, 60], [780, 76, 140, 0, 50], [800, 30, 60, 0, 40]])
    forge(j.jaw, { blade: true }).loft(p.body, [[-120, 120, 300, 0, -60], [280, 110, 240, 0, -60], [560, 100, 200, 0, -40], [640, 50, 130, 0, -30]])
    snout.loft(p.cloth, [[0, 110, 270, 0, -210], [560, 80, 190, 0, -190]])
    for (const s of SIDES) {
      head.sweep(p.glow, [[s * 130, 210, 430, 6], [s * 230, 235, 350, 44], [s * 310, 270, 200, 6]])
      head.sweep(p.edge, [[s * 90, 270, 500, 30], [s * 240, 330, 340, 74], [s * 350, 360, 120, 40]])
      // Fangs that close in front of the ring.
      head.sweep(p.bone, [[s * 250, -90, 600, 66], [s * 265, -270, 630, 46], [s * 250, -460, 600, 0]])
      forge(j.jaw).sweep(p.bone, [[s * 160, 0, 500, 46], [s * 180, 160, 520, 30], [s * 170, 260, 500, 0]])
      // Cheeks: broad, as cats' are.
      snout.loft(p.glass, [[300, 150, 120, -s * 0, -60], [460, 170, 130, 0, -70], [680, 120, 90, 0, -80]])
      head.loft(p.body, [[330, 90, 110, 0, s * 300], [470, 100, 90, -20, s * 350], [600, 30, 40, -40, s * 370]])
    }
    hoop(j.ring, p.alloy, 0.62, 0.115, 0, -0.56, 0, [0, 0, 0], 10)
    for (const a of [0.9, 2.24]) hoop(j.ring, p.edge, 0.13, 0.06, Math.cos(a - Math.PI) * 0.62, -0.56 - Math.sin(a) * 0.62, 0, [Math.PI / 2, a, 0], 6)

    // -------------------------------------------------- tail
    along(j.tail).loft(p.body, [[-1060, 60, 60], [-500, 95, 95], [0, 150, 150], [80, 120, 120]])
    along(j.tuft).loft(p.trim, [[-760, 2, 2, 0, -40], [-460, 190, 160, 0, -20], [-160, 170, 150], [60, 60, 60]])

    // -------------------------------------------------- legs
    for (const k of ['L', 'R'] as const) {
      forge(j[`arm${k}`]).loft(p.body, [[-880, 200, 220], [-460, 280, 320, 0], [40, 330, 380]])
      const wrist = forge(j[`wrist${k}`])
      wrist.loft(p.body, [[-860, 180, 200], [-400, 200, 220], [-20, 230, 250]])
      wrist.loft(p.trim, [[-760, 220, 230, -20], [-420, 250, 260, -20, 0, 0, 0], [-120, 270, 290, -10], [80, 180, 210, 30]])
      forge(j[`thigh${k}`]).loft(p.body, [[-900, 190, 230], [-480, 290, 380, 30], [40, 320, 420, 30]])
      forge(j[`shin${k}`]).loft(p.body, [[-820, 130, 150], [-460, 190, 210, -20], [0, 230, 270]])
      forge(j[`heel${k}`]).loft(p.trim, [[-560, 170, 170], [-200, 150, 150], [60, 150, 170]])
      for (const paw of [forge(j[`paw${k}`]), forge(j[`toes${k}`])]) {
        paw.loft(p.body, [[-130, 290, 330, 130], [40, 290, 320, 110], [180, 200, 210, 30]])
        for (const x of [-190, 0, 190]) paw.sweep(p.bone, [[x, 20, 330, 60], [x * 1.05, 10, 460, 50], [x * 1.08, -110, 580, 0]])
      }
    }
  },
}
