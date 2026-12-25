import * as THREE from 'three'
import { slowIn, slowOut, v } from '../foes/kit'
import { forge } from '../gear/forge'
import { mix, reach } from '../rig'
import { type Beat, type Look, pose } from './figure'
import { bar } from './shapes'

/**
 * The iron stag of the Overgrown Works. First it lies in its hill with only its head, neck and forelegs out of it. At half its health it tears
 * loose and stands. It is hollow: its ribs are open below, and its heart hangs in them. Metres and radians, +Z ahead, its right at -X.
 *
 * Its head and feet are placed, and its neck and legs follow them, so a pose says where things are and never how a joint is bent.
 */

export const LIE = {
  /** The middle of its chest, and how that is turned. Positive `pitch` is chest down. */
  x: 0, y: 1.5, z: -0.6, pitch: -0.12, yaw: 0, roll: 0,
  /** Its rump against its chest: tipped, and bent round. */
  sit: 0, bend: 0,
  /** Where its head joins its neck, and the head's own angles. `nod` is down. */
  hx: 0, hy: 1.25, hz: 2.5, nod: -0.02, look: 0, cock: 0, jaw: 0,
  /** Forefeet, then hind feet. */
  frx: -1.75, fry: 0.1, frz: 1.7, flx: 1.75, fly: 0.1, flz: 1.7, brx: -1.3, bry: -0.6, brz: -3.6, blx: 1.3, bly: -0.6, blz: -3.6,
  /** From legs that fold under it, 0, to elbows up beside it as it drags itself along, 1. */
  crawl: 1,
  /** How bright its eyes and heart are, and how big the heart has swollen. */
  heat: 0, heart: 1,
  /** How much of its heart is out from under it, from 0 to 1, for its light to fall on the floor. */
  bare: 0,
  /** How much is left of the roots that hold it down, and how far flowers have opened on it. */
  roots: 1, bloom: 0,
}
export type Beast = typeof LIE

/** Awake, and still held by the hill. */
export const ROOTED = pose(LIE, { y: 1.95, z: -0.3, pitch: -0.3, hy: 3.75, hz: 2.15, nod: 0.12, frx: -1.9, frz: 2.5, flx: 1.9, flz: 2.1, heat: 1 })
/** On its feet. */
export const STANDS = pose(LIE, {
  y: 4.75, z: 0, pitch: -0.08, hy: 6.9, hz: 2.6, nod: 0.12, crawl: 0, heat: 1.3, roots: 0,
  frx: -1.2, fry: 0, frz: 1.05, flx: 1.2, fly: 0, flz: 0.7, brx: -0.95, bry: 0, brz: -3, blx: 0.95, bly: 0, blz: -3.5,
})

const [ARM, FOREARM, THIGH, HOCK] = [2.1, 2.45, 2.3, 2.5]
const NECK = 1.75
const JOINTS = ['chest', 'rump', 'neck', 'nape', 'head', 'jaw', 'heart', 'armL', 'armR', 'foreL', 'foreR', 'hoofFL', 'hoofFR', 'thighL', 'thighR', 'hockL', 'hockR', 'hoofBL', 'hoofBR', 'roots', 'bloomC', 'bloomR', 'bloomH'] as const
type J = (typeof JOINTS)[number]

const [A, B, P] = [v(), v(), v()]
const SIDES = [1, -1] as const

/** Hangs one joint on another by a hinge. */
function hang(o: THREE.Object3D, from: THREE.Object3D, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
  from.updateMatrix()
  o.position.set(x, y, z).applyMatrix4(from.matrix)
  o.rotation.set(rx, ry, rz)
  o.quaternion.premultiply(from.quaternion)
}

/** A tuft of flat broken pieces, lying on whatever faces up. */
const tuft = (g: THREE.Object3D, d: Parameters<typeof bar>[1], x: number, y: number, z: number, r: number) => {
  for (const [i, [dx, dz, k]] of ([[0, 0, 1], [0.8, 0.35, 0.62], [-0.7, 0.5, 0.55], [0.25, -0.85, 0.6], [-0.6, -0.6, 0.45]] as const).entries())
    bar(g, d, [r * k * 1.5, r * k * 0.5, r * k * 1.4], x + dx * r, y - (dx * dx + dz * dz) * r * 0.2, z + dz * r, [dz * 0.3, i * 1.3, -dx * 0.3])
}
/** A flower: a stalk's end with four petals and an eye. */
const flower = (g: THREE.Object3D, petal: Parameters<typeof bar>[1], eye: Parameters<typeof bar>[1], x: number, y: number, z: number, r: number, turn: number) => {
  for (let i = 0; i < 2; i++) bar(g, petal, [r * 2, r * 0.3, r * 0.7], x, y + i * 0.02, z, [0, turn + (i * Math.PI) / 2, 0.12])
  bar(g, eye, [r * 0.55, r * 0.45, r * 0.55], x, y + r * 0.2, z, [0, turn, 0])
}

type Moves = Beat<Beast>[]
const WAKING = pose(ROOTED, { y: 1.75, pitch: -0.35, hx: 0.3, hy: 4.1, hz: 1.7, nod: -0.35, cock: 0.12, jaw: 0.55, frx: -2, frz: 2.7, flx: 1.7, fly: 1.2, flz: 2.3, heat: 1.6 })
const WAKES: Moves = [
  [0, LIE],
  [0.45, pose(LIE, { hy: 1.4, cock: -0.08, heat: 1.2 })],
  [0.7, pose(LIE, { hy: 1.35, hx: 0.12, cock: 0.05, heat: 0.7 })],
  [1.15, WAKING, slowOut],
  [1.55, pose(WAKING, { hx: -0.2, hy: 4.2, cock: -0.1, fly: 0.1 })],
  [1.9, ROOTED],
]

const DRAWN = pose(ROOTED, { y: 1.9, pitch: 0, yaw: -0.3, hx: -2.1, hy: 2.8, hz: 2.5, nod: 2, look: -0.75, cock: 0.1 })
const RAKED = pose(ROOTED, { y: 1.8, pitch: 0.05, yaw: 0.3, hx: 2.1, hy: 2.5, hz: 2.4, nod: 2.05, look: 0.7, cock: 0.28 })
const TUGS = pose(RAKED, { y: 2, pitch: -0.1, hy: 2.75, hz: 2.2, cock: 0.18, jaw: 0.3 })
const RAKE: Moves = [
  [0, ROOTED],
  [0.6, DRAWN, slowOut],
  [1.15, pose(DRAWN, { yaw: -0.4, hx: -2.35, look: -0.9 })],
  [1.3, pose(DRAWN, { yaw: -0.2, hx: -1.7, hz: 2.8, look: -0.5 }), slowIn],
  [1.6, RAKED, slowOut],
  [2.1, RAKED], [2.4, TUGS, slowOut], [2.6, RAKED], [3, TUGS, slowOut], [3.25, RAKED],
  [3.7, pose(TUGS, { y: 1.9 })],
  [4, pose(ROOTED, { hy: 4, hx: 0.6, cock: -0.15, jaw: 0.2 }), slowOut],
  [4.6, ROOTED],
]

const UP = pose(ROOTED, { y: 3.1, z: -0.2, pitch: -0.75, hy: 6, hz: 0.9, nod: -0.35, jaw: 0.4, frx: -2, fry: 4.9, frz: 2.6, flx: 2, fly: 4.9, flz: 2.6, crawl: 0.3, heat: 1.6 })
const DOWN = pose(ROOTED, { y: 1.6, pitch: 0.04, hy: 2.9, hz: 2.7, nod: 0.5, frx: -1.3, fry: 0, frz: 3.3, flx: 1.3, fly: 0, flz: 3.3, crawl: 0.5 })
const ROOTS: Moves = [
  [0, ROOTED],
  [0.25, pose(ROOTED, { y: 1.7, hy: 3.4 })],
  [0.8, UP, slowOut],
  [1.05, pose(UP, { y: 3.2, pitch: -0.8, fry: 5.1, fly: 5.1 })],
  [1.2, DOWN, slowIn],
  [1.34, pose(DOWN, { y: 1.75 })],
  [1.8, DOWN],
  [2.64, ROOTED],
]
const SPROUTS: Moves = [
  [0, DOWN],
  [0.55, pose(UP, { hx: 0.4, cock: 0.12 }), slowOut],
  [0.8, pose(UP, { y: 3.2, pitch: -0.8, fry: 5.1, fly: 5.1 })],
  [0.95, DOWN, slowIn],
  [1.09, pose(DOWN, { y: 1.75 })],
  [1.7, DOWN],
  [2.59, ROOTED],
]
const LIFTED = pose(ROOTED, { y: 2.3, roll: 0.12, pitch: -0.3, hx: 0.7, hy: 4.3, hz: 1.9, nod: 0.35, frx: -0.7, fry: 3, frz: 3, crawl: 0.5 })
const PAW: Moves = [
  [0, ROOTED],
  [0.45, LIFTED, slowOut],
  [0.66, pose(LIFTED, { fry: 3.4, y: 2.4 })],
  [0.8, pose(ROOTED, { y: 1.7, roll: -0.05, hx: 0.6, hy: 3.6, nod: 0.5, frx: -0.2, fry: 0, frz: 3, crawl: 0.6 }), slowIn],
  [1.05, pose(ROOTED, { y: 1.75, hx: 0.5, hy: 3.6, nod: 0.45, frx: -0.2, fry: 0, frz: 3, crawl: 0.6 })],
  [1.7, ROOTED],
]
const CALL: Moves = [
  [0, ROOTED],
  [0.5, pose(ROOTED, { hy: 3, hz: 2.7, nod: 0.55 })],
  [1.15, pose(ROOTED, { y: 2.2, pitch: -0.45, hy: 4.8, hz: 1.1, nod: -0.85, jaw: 0.25, heat: 1.6 }), slowOut],
  [1.3, pose(ROOTED, { y: 2.3, pitch: -0.5, hy: 5, hz: 1.2, nod: -0.95, jaw: 0.75, heat: 2 })],
  [1.9, pose(ROOTED, { y: 2.2, pitch: -0.5, hx: 0.3, hy: 4.9, hz: 1.2, nod: -0.85, jaw: 0.7, heat: 2 })],
  [2.32, ROOTED],
]
const STRAINS = pose(ROOTED, { y: 2.7, pitch: -0.55, hy: 5.2, hz: 1.4, nod: -0.4, jaw: 0.5, frz: 3, flz: 2.7, heat: 1.8 })
const UPROOT: Moves = [
  [0, ROOTED],
  [0.35, pose(ROOTED, { y: 1.5, hy: 3, nod: 0.4 })],
  [0.8, STRAINS, slowOut],
  [1.05, pose(ROOTED, { y: 1.6, hy: 3.2, hx: 0.4, cock: 0.15, nod: 0.35, frz: 3, flz: 2.7 })],
  [1.7, pose(UP, { y: 4.2, pitch: -0.9, hy: 7.2, hz: 0.6, jaw: 0.7, crawl: 0.1, bry: 0, bly: 0, brz: -2.6, blz: -3, heat: 2.2 }), slowOut],
  [1.85, pose(UP, { y: 4.3, pitch: -0.95, hy: 7.3, hz: 0.6, jaw: 0.7, crawl: 0.1, bry: 0, bly: 0, brz: -2.6, blz: -3, heat: 2.4 })],
  [2, pose(STANDS, { y: 3.6, pitch: 0.12, hy: 4.8, hz: 3.4, nod: 0.5, frz: 2, flz: 1.8, heat: 2.2 }), slowIn],
  [2.5, pose(STANDS, { y: 3.9, hy: 5.4, hz: 3.2, frz: 1.4 })],
  [3, pose(STANDS, { hy: 7.1, hz: 2.2, nod: -0.4, jaw: 0.6, heat: 2 })],
  [3.64, STANDS],
]

const LOWERED = pose(STANDS, { y: 4.2, pitch: 0.08, hy: 4.2, hz: 3.9, nod: 0.85, heat: 1.6 })
const RUN: Moves = [
  [0, STANDS],
  [0.3, pose(LOWERED, { y: 4.5, fry: 1.3, frz: 1.6 })],
  [0.5, pose(LOWERED, { y: 4.5, frz: -0.2 }), slowIn],
  [0.72, pose(LOWERED, { y: 4.5, fry: 1.2, frz: 1.5 })],
  [0.98, pose(LOWERED, { y: 3.9, z: -0.7, frz: 0.6, flz: 0.9, hz: 3.2 })],
  [1.15, LOWERED, slowIn],
  [2.25, LOWERED],
  [2.7, pose(LOWERED, { y: 4.1, z: -0.4, pitch: -0.12, frz: 2.4, flz: 2, brz: -2.2, blz: -2.6, hy: 5.2, nod: 0.5 }), slowOut],
  [3.45, STANDS],
]
/** Antlers in the wall. */
const HUNG = pose(STANDS, { y: 4, z: -0.5, pitch: 0.14, hy: 3.7, hz: 2.8, nod: 1.05, frz: 1.7, flx: 1.7, flz: 0.2, brz: -3.6, blx: 1.5, blz: -2.6, heart: 1.25, heat: 1.7, bare: 0.7 })

const REARED = pose(STANDS, { y: 5.5, z: -1.3, pitch: -1.2, hy: 8, hz: -0.4, nod: -0.7, jaw: 0.5, frx: -2.2, fry: 7.4, frz: 2, flx: 2.2, fly: 8, flz: 1.7, brx: -1.2, brz: -1.3, blx: 1.2, blz: -2.1, heart: 1.4, heat: 2, bare: 1 })
const REAR: Moves = [
  [0, STANDS],
  [0.3, pose(STANDS, { y: 4.2, pitch: 0.1, hy: 5.6, hz: 3 })],
  [0.8, REARED, slowOut],
  [1.2, pose(REARED, { fry: 8, fly: 7.3, hx: 0.3, cock: 0.1 })],
  [1.58, pose(REARED, { y: 5.7, pitch: -1.28, hz: -0.7 })],
  [1.75, pose(STANDS, { y: 3.8, pitch: 0.14, hy: 4.9, hz: 3.3, nod: 0.5, frz: 2.2, flz: 2, heat: 1.8 }), slowIn],
  [2.1, pose(STANDS, { y: 3.9, pitch: 0.1, hy: 5, hz: 3.3, nod: 0.45, frz: 2.2, flz: 2 })],
  [3.07, STANDS],
]
const SCOOPS = pose(STANDS, { y: 4, pitch: 0.2, hx: -0.8, hy: 2.9, hz: 3.6, nod: 1.95, look: -0.3, frz: 1.7, flz: 0.2, heat: 1.6 })
const TOSS: Moves = [
  [0, STANDS],
  [0.7, SCOOPS, slowOut],
  [0.97, pose(SCOOPS, { z: -0.5, hz: 3 })],
  [1.1, pose(SCOOPS, { z: 0.3, hx: 0, hz: 4.2, nod: 1.7, look: 0 }), slowIn],
  [1.28, pose(STANDS, { y: 5, z: 0.3, pitch: -0.3, hx: 0.6, hy: 7.4, hz: 2.4, nod: -0.5, look: 0.25, cock: 0.2, frz: 1.7, flz: 0.4 }), slowOut],
  [1.65, pose(STANDS, { y: 4.9, pitch: -0.2, hx: 0.4, hy: 7.2, hz: 2.4, nod: -0.3, cock: 0.12 })],
  [2.36, STANDS],
]
const KICKS = pose(STANDS, { y: 4.3, z: 0.4, pitch: 0.32, sit: 0.2, hy: 5, hz: 3.4, nod: 0.6, frz: 1.7, flz: 1.4, bry: 1.8, brz: -1.9, bly: 1.8, blz: -2.1 })
const KICK: Moves = [
  [0, STANDS],
  [0.5, KICKS, slowOut],
  [0.64, pose(KICKS, { bry: 2.1, bly: 2.1 })],
  [0.75, pose(KICKS, { pitch: 0.4, bry: 2, brz: -6, bly: 1.7, blz: -6.1 }), slowIn],
  [0.9, pose(KICKS, { pitch: 0.36, bry: 1.8, brz: -5.6, bly: 1.5, blz: -5.7 })],
  [1.55, STANDS],
]

const LYING = pose(STANDS, { y: 1.15, pitch: 0.05, roll: 0.3, hx: 0.9, hy: 1.05, hz: 3.4, nod: -0.05, look: 0.4, cock: 0.25, frx: -0.6, frz: 2.6, flx: 2.4, flz: 1.7, brx: -1, brz: -1.4, blx: 2.2, blz: -1.6, crawl: 0.2, heart: 0.9, heat: 0.9 })
const FALL: Moves = [
  [0, STANDS],
  [0.35, pose(STANDS, { y: 4.9, pitch: -0.3, hy: 7.2, hz: 1.8, nod: -0.5, jaw: 0.6, heat: 2.2 }), slowOut],
  [1.2, pose(STANDS, { y: 2.9, pitch: 0.35, hy: 4, hz: 3.6, nod: 0.4, frz: 1.9, flz: 0.4, crawl: 0.15, heat: 1.6 }), slowIn],
  [1.6, pose(STANDS, { y: 2.8, pitch: 0.3, roll: 0.05, hy: 3.8, hz: 3.5, nod: 0.45, frz: 1.9, flz: 0.4, crawl: 0.15, heat: 1.4 })],
  [2.3, LYING, slowIn],
  [3.7, pose(LYING, { hy: 1.1, heat: 0.6 })],
  [4.1, pose(LYING, { heat: 0.02, bloom: 0.15 })],
  [5.2, pose(LYING, { heat: 0.02, bloom: 1 })],
]

export const stag: Look<J, Beast> = {
  name: 'The Iron Stag',
  size: 1,
  joints: JOINTS,
  limbs: ['neck', 'nape', 'armL', 'armR', 'foreL', 'foreR', 'thighL', 'thighR', 'hockL', 'hockR'],
  // Bare blue iron, as it lies in the hall, with antlers and ribs as pale as those in the rooms inside it.
  colors: { body: '#33444f', trim: '#5b7484', edge: '#a3b6b8', cloth: '#527f2c', bone: '#cfc7a2', glow: '#c8f060', alloy: '#8a5a34', glass: '#0b1417', spark: '#ff9d2e', aura: '#ffcf6a' },
  finish: { glass: 'matte', cloth: 'matte' },
  rest: ROOTED,
  rage: STANDS,
  stride: 5.2,
  walk(p, { time, cycle, amount }) {
    const slow = Math.sin(time * 1.5)
    p.hy += slow * 0.1 * (1 - amount)
    p.y += slow * 0.04 * (1 - amount)
    if (p.crawl > 0.5) return
    // Each foot in turn, a hind one and then the fore one on the same side.
    for (const [y, z, off] of [['bly', 'blz', 0], ['fly', 'flz', 0.25], ['bry', 'brz', 0.5], ['fry', 'frz', 0.75]] as const) {
      const u = (cycle + off) % 1
      const down = u < 0.68
      const k = down ? u / 0.68 : (u - 0.68) / 0.32
      p[z] += (down ? mix(1.3, -1.3, k) : mix(-1.3, 1.3, k * k * (3 - 2 * k))) * amount
      p[y] += down ? 0 : Math.sin(Math.PI * k) * 0.9 * amount
    }
    p.hz += Math.sin(cycle * Math.PI * 4) * 0.18 * amount
    p.y += Math.sin(cycle * Math.PI * 4) * 0.07 * amount
  },
  attacks: { rake: RAKE, roots: ROOTS, sprouts: SPROUTS, paw: PAW, call: CALL, uproot: UPROOT, run: RUN, rear: REAR, toss: TOSS, kick: KICK },
  fall: FALL,
  wakes: WAKES,
  gaze: [0.8, 0.1],
  lands: { roots: [3.3, 0.9], sprouts: [3.3, 0.8], paw: [2.6, 0.6], uproot: [1.5, 1], rear: [2, 1] },
  heart: [0.25, 1.15, 2.3, 3.7],
  shines: { from: 'heart', bare: (p) => p.bare },
  stays: true,
  sleeps(p) { Object.assign(p, LIE) },
  /** Both forelegs and then both hind ones, with its back going up and down over them. */
  gallop(p, cycle) {
    for (const [y, z, off, to] of [['fry', 'frz', 0, 1.7], ['fly', 'flz', 0.12, 1.7], ['bry', 'brz', 0.5, 1.6], ['bly', 'blz', 0.62, 1.6]] as const) {
      const a = (cycle * 1.4 + off) * Math.PI * 2
      p[z] += Math.cos(a) * to
      p[y] += Math.max(0, -Math.sin(a)) * 1.1
    }
    const c = cycle * 1.4 * Math.PI * 2
    p.y += Math.sin(c) * 0.22
    p.pitch += Math.cos(c) * 0.09
    p.hy += Math.sin(c + 0.5) * 0.2
  },
  /** Its antlers are in the wall and its side is open. */
  dazed(p, time) {
    Object.assign(p, HUNG)
    p.roll = Math.sin(time * 3.1) * 0.05
    p.hx = Math.sin(time * 7.3) * 0.14
    p.z = -0.5 + Math.sin(time * 3.7) * 0.12
  },
  always(p, stage, beat) {
    p.heart *= 1 + beat * (stage === 2 ? 0.24 : 0.12)
    p.heat *= 1 + beat * (stage === 2 ? 0.5 : 0.2)
    // What held it down is gone the instant it is loose, and never fades.
    p.roots = stage === 2 ? 0 : 1
  },

  solve(p, j) {
    j.chest.position.set(p.x, p.y, p.z)
    j.chest.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ')
    hang(j.rump, j.chest, 0, -0.05, -2.35, p.sit, p.bend, 0)
    hang(j.heart, j.chest, 0, -0.62, -0.3)
    j.heart.scale.setScalar(p.heart)
    j.head.position.set(p.hx, p.hy, p.hz)
    j.head.rotation.set(p.nod, p.yaw + p.look, p.cock, 'YXZ')
    hang(j.jaw, j.head, 0, -0.3, 0.3, 0.3 + p.jaw)
    // A stag's neck leaves the chest upward and only then goes ahead.
    j.chest.updateMatrix(); j.head.updateMatrix(); j.rump.updateMatrix()
    reach(j.neck, j.nape, A.set(0, 0.6, 1).applyMatrix4(j.chest.matrix), B.set(0, 0.05, -0.45).applyMatrix4(j.head.matrix), NECK, NECK, P.set(0, 0.8, 0.6))
    const crawl = p.crawl
    for (const [upper, lower, hoof, s, body, x, y, z, a, b, fx, fy, fz, fore] of [
      [j.armL, j.foreL, j.hoofFL, 1, j.chest, 0.95, -0.35, 0.75, ARM, FOREARM, p.flx, p.fly, p.flz, true],
      [j.armR, j.foreR, j.hoofFR, -1, j.chest, 0.95, -0.35, 0.75, ARM, FOREARM, p.frx, p.fry, p.frz, true],
      [j.thighL, j.hockL, j.hoofBL, 1, j.rump, 0.85, 0, -0.35, THIGH, HOCK, p.blx, p.bly, p.blz, false],
      [j.thighR, j.hockR, j.hoofBR, -1, j.rump, 0.85, 0, -0.35, THIGH, HOCK, p.brx, p.bry, p.brz, false],
    ] as const) {
      // Forelegs fold ahead and hind ones back, unless it drags itself along on its elbows.
      if (fore) P.set(s * mix(0.15, 0.8, crawl), crawl * 0.75, mix(1, 0.3, crawl))
      else P.set(s * 0.2, 0, -1)
      const end = reach(upper, lower, A.set(s * x, y, z).applyMatrix4(body.matrix), B.set(fx, fy + 0.35, fz), a, b, P)
      hoof.position.copy(end)
      // It hangs from a raised leg and lies flat on the ground.
      hoof.rotation.set(Math.min(1.1, Math.max(0, fy) * 0.5) * (fore ? 1 : -0.6), s * 0.12, 0, 'YXZ')
    }
    const gone = (o: THREE.Object3D, k: number) => o.scale.setScalar(Math.max(1e-4, k))
    hang(j.roots, j.chest, 0, 0, 0)
    gone(j.roots, p.roots > 0.02 ? 1 : 0)
    for (const [o, on] of [[j.bloomC, j.chest], [j.bloomR, j.rump], [j.bloomH, j.head]] as const) { hang(o, on, 0, 0, 0); gone(o, p.bloom) }
  },

  build(j, p) {
    // -------------------------------------------------- chest: a roof of plates over open ribs
    const chest = forge(j.chest, { blade: true })
    chest.loft(p.body, [[-1800, 300, 640, 0, 780], [-900, 420, 900, 0, 860], [300, 520, 1060, 0, 940], [1050, 480, 900, 0, 900], [1500, 260, 520, 0, 820]])
    for (const [z, w, y] of [[-1450, 860, 1090], [-750, 1010, 1210], [0, 1140, 1330], [750, 1060, 1300]] as const) for (const s of SIDES) {
      bar(j.chest, p.trim, [w * 0.00105, 0.16, 0.82], s * w * 0.00052, y * 0.001 - 0.04, z * 0.001, [0.08, 0, -s * 0.42])
      bar(j.chest, p.trim, [0.16, 0.72, 0.74], s * w * 0.00104, y * 0.001 - 0.62, z * 0.001, [0.06, 0, s * 0.16])
    }
    // Its backbone, worn bright.
    for (let i = 0; i < 6; i++) bar(j.chest, p.edge, [0.34, 0.34, 0.34], 0, 1.3 + Math.sin((i / 5) * 2.4) * 0.16, -1.65 + i * 0.52, [0.5, 0, 0])
    const ribs = forge(j.chest)
    for (const s of SIDES) for (let i = 0; i < 4; i++) {
      const z = -1560 + i * 640
      const w = 1 - Math.abs(i - 2) * 0.06
      ribs.sweep(p.bone, [[s * 820 * w, 820, z, 120], [s * 1240 * w, 420, z + 20, 150], [s * 1330 * w, -200, z + 60, 135], [s * 1200 * w, -780, z + 130, 105], [s * 900 * w, -1130, z + 200, 30]])
    }
    // Shoulders, and a breastbone that stops short, so that nothing covers its heart once it rears.
    for (const s of SIDES) {
      const plate = forge(j.chest)
      plate.loft(p.trim, [[-850, 190, 420, 780, s * 1080, 60], [-250, 330, 640, 760, s * 1130, 40], [500, 330, 620, 720, s * 1010], [1050, 200, 380, 640, s * 700]])
      plate.loft(p.edge, [[-900, 205, 440, 780, s * 1085, 60], [-760, 235, 480, 776, s * 1090, 60]])
    }
    chest.loft(p.body, [[1180, 640, 560, 0, 160], [1560, 560, 470, 0, 200], [1800, 300, 260, 0, 260]])
    ribs.loft(p.edge, [[-520, 90, 120, 1560], [-160, 210, 160, 1700], [300, 260, 190, 1780], [640, 130, 150, 1680]])
    // Moss along its back, and the ruff that hangs from its throat.
    for (const [x, y, z, r] of [[0.3, 1.46, -1.2, 0.62], [-0.45, 1.52, -0.2, 0.7], [0.5, 1.44, 0.55, 0.52], [-0.7, 1.2, -1.35, 0.44]]) tuft(j.chest, p.cloth, x, y, z, r)

    // -------------------------------------------------- its heart, in iron bands
    const heart = forge(j.heart)
    heart.loft(p.spark, [[-760, 140, 160], [-520, 480, 500], [-80, 700, 660], [320, 640, 600], [640, 320, 320]])
    for (const [y, w] of [[-330, 640], [230, 700]]) heart.loft(p.glass, [[y - 60, w, w * 0.94], [y + 60, w, w * 0.94]])
    for (const s of SIDES) heart.sweep(p.glass, [[s * 180, 420, 0, 130], [s * 330, 800, -60, 110], [s * 520, 1050, -120, 70]])

    // -------------------------------------------------- rump
    const rump = forge(j.rump, { blade: true })
    rump.loft(p.body, [[-1350, 420, 480, 0, 120], [-950, 860, 860, 0, 60], [-150, 960, 960, 0, 60], [600, 640, 760, 0, 240], [1000, 400, 560, 0, 480]])
    for (const s of SIDES) {
      forge(j.rump).loft(p.trim, [[-780, 200, 520, -420, s * 900, 60], [-100, 300, 760, -380, s * 880], [560, 240, 620, -350, s * 720], [900, 80, 300, -330, s * 420]])
      bar(j.rump, p.trim, [0.8, 0.16, 1.1], s * 0.42, 1, -0.2, [0, 0, -s * 0.4])
    }
    for (let i = 0; i < 3; i++) bar(j.rump, p.edge, [0.32, 0.32, 0.32], 0, 1.12 - i * 0.05, 0.5 - i * 0.55, [0.5, 0, 0])
    rump.loft(p.bone, [[-1900, 40, 60, 0, 150], [-1600, 230, 200, 0, 260], [-1250, 160, 170, 0, 480]])
    tuft(j.rump, p.cloth, 0.2, 1.2, -0.45, 0.6)

    // -------------------------------------------------- neck: rings of plate, and moss under it
    const neck = forge(j.neck), nape = forge(j.nape)
    neck.loft(p.body, [[-1850, 560, 620], [-900, 680, 800], [150, 800, 900]])
    nape.loft(p.body, [[-1800, 480, 520], [-900, 520, 580], [100, 560, 620]])
    for (const [f, y, w, d] of [[neck, -500, 800, 900], [neck, -1150, 720, 800], [neck, -1700, 640, 710], [nape, -500, 610, 680], [nape, -1150, 570, 610]] as const) f.loft(p.trim, [[y - 260, w * 0.9, d * 0.9], [y + 180, w, d, 0, 0, 0, 60], [y + 250, w * 0.92, d * 0.92]])
    for (const [f, y, long] of [[neck, -500, 900], [neck, -1200, 1100], [nape, -200, 1000], [nape, -900, 700]] as const)
      for (const x of [-420, 0, 420]) f.scale(p.cloth, [[x * 0.8, y - 300, -620 - long + Math.abs(x), 6, 4], [x, y - 120, -620 - long * 0.5, 190, 60], [x, y + 160, -520, 260, 80]])

    // -------------------------------------------------- head
    const { head, jaw } = j
    bar(head, p.trim, [1.75, 1.2, 1.35], 0, 0.3, 0, [0.12, 0, 0])
    bar(head, p.body, [1.3, 0.34, 1.35], 0, 0.93, -0.12, [0.12, 0, 0])
    for (let i = 0; i < 5; i++) bar(head, i % 2 ? p.trim : p.body, [1.4 - i * 0.14, 0.98 - i * 0.09, 0.62], 0, 0.14 - i * 0.2, 0.75 + i * 0.44, [0.42, 0, 0])
    bar(head, p.edge, [0.52, 0.2, 1.36], 0, 0.62, 0.95, [0.44, 0, 0])
    bar(head, p.edge, [0.42, 0.18, 1.3], 0, 0.02, 2.05, [0.42, 0, 0])
    bar(head, p.trim, [0.98, 0.66, 0.46], 0, -0.7, 2.84, [0.2, 0, 0])
    bar(jaw, p.body, [0.82, 0.26, 2.1], 0, -0.16, 1.05, [0.1, 0, 0])
    bar(jaw, p.edge, [0.6, 0.2, 0.3], 0, -0.16, 2.1)
    for (const s of SIDES) {
      bar(head, p.glass, [0.24, 0.26, 0.14], s * 0.27, -0.6, 3.04, [0.2, s * 0.3, 0])
      // A socket, the light in it, and a brow that comes down over both.
      bar(head, p.glass, [0.66, 0.5, 0.9], s * 0.68, 0.46, 0.5, [0.3, s * 0.3, -s * 0.35])
      bar(head, p.glow, [0.44, 0.34, 0.5], s * 0.76, 0.56, 0.66, [0.3, s * 0.3, -s * 0.35])
      bar(head, p.trim, [0.7, 0.2, 0.62], s * 0.66, 0.92, 0.3, [0.5, s * 0.45, -s * 0.3])
      bar(head, p.body, [1.05, 0.18, 0.5], s * 1.35, 0.62, -0.42, [0.4, s * 0.4, -s * 0.12])
      // Antlers, thick at the root, out to both sides and up, with clear points.
      const f = forge(head)
      const beam: [number, number, number, number][] = [[s * 420, 900, -250, 330], [s * 1200, 1560, -500, 300], [s * 2350, 1750, -650, 270], [s * 3400, 2250, -600, 230], [s * 4050, 3200, -380, 170], [s * 4150, 4350, 0, 40]]
      f.sweep(p.bone, beam)
      for (const [i, x, y, z, r] of [[1, 0.1, 1750, 500, 200], [2, 0.2, 2000, 320, 195], [3, 0.15, 1850, 200, 170], [4, 0.95, 800, 60, 135], [1, 0.4, -100, 1250, 170]]) {
        const [a, b, c] = beam[i]
        f.sweep(p.bone, [[a, b, c, r], [a + s * x * 350, b + y * 0.5, c + z * 0.75, r * 0.8], [a + s * x * 1000, b + y, c + z, 30]])
      }
      bar(head, p.alloy, [0.72, 0.3, 0.72], s * 0.68, 1.12, -0.32, [0, 0, -s * 0.75])
    }
    tuft(head, p.cloth, -0.35, 1.18, -0.3, 0.42)

    // -------------------------------------------------- legs
    for (const [k, s] of [['L', 1], ['R', -1]] as const) {
      const arm = forge(j[`arm${k}`]), fore = forge(j[`fore${k}`]), thigh = forge(j[`thigh${k}`]), hock = forge(j[`hock${k}`])
      arm.loft(p.body, [[-2150, 250, 270], [-1500, 330, 370], [-500, 430, 520], [150, 420, 480]])
      arm.loft(p.trim, [[-1750, 330, 380, 40], [-1100, 430, 500, 40, 0, 0, 40], [-250, 500, 580, 20], [0, 420, 480]])
      fore.loft(p.body, [[-2200, 190, 210], [-1200, 220, 240], [0, 270, 300]])
      fore.loft(p.trim, [[-1750, 240, 270, 20], [-900, 300, 330, 30], [-380, 330, 360, 30], [-300, 250, 280]])
      fore.loft(p.edge, [[-230, 300, 330, 30], [60, 370, 400, 40], [260, 280, 300, 20]])
      thigh.loft(p.body, [[-2350, 230, 250], [-1500, 380, 440], [-500, 520, 720], [200, 480, 620]])
      thigh.loft(p.trim, [[-1500, 410, 470, 30], [-700, 560, 740, 20], [-50, 560, 720]])
      hock.loft(p.body, [[-2250, 200, 220], [-1200, 230, 250], [0, 280, 330]])
      hock.loft(p.trim, [[-1700, 250, 280], [-700, 310, 350], [-300, 320, 360]])
      hock.loft(p.edge, [[-200, 300, 350], [80, 350, 420], [260, 220, 280]])
      for (const h of [j[`hoofF${k}`], j[`hoofB${k}`]]) {
        const hoof = forge(h)
        // Moss over the hoof, as on a cart horse, and two toes.
        hoof.loft(p.cloth, [[-120, 380, 400], [60, 340, 350], [360, 200, 210]])
        for (const t of SIDES) hoof.loft(p.glass, [[-350, 210, 400, 130, t * 200], [-60, 170, 260, 30, t * 150]])
      }
      // Two roots over its back, that hold it down, and one round each leg.
      const root = forge(j.roots)
      root.sweep(p.alloy, [[s * 2100, -1500, -900 + s * 500, 190], [s * 1600, 300, -500 + s * 400, 210], [s * 500, 1640, -200 + s * 400, 200], [-s * 700, 1500, 100 + s * 350, 180], [-s * 1700, 200, 300 + s * 300, 170], [-s * 2200, -1500, 300, 120]])
    }

    // -------------------------------------------------- what grows on it in the end
    for (const [joint, list] of [
      [j.bloomC, [[0.2, 1.5, -1.5], [-0.6, 1.45, -0.9], [0.65, 1.42, -0.5], [-0.1, 1.66, 0.1], [-0.85, 1.25, 0.35], [0.8, 1.3, 0.4], [0.1, 1.55, 0.9], [-0.95, 1, -1.5], [1.05, 0.95, -1.2], [1.35, 0.55, 0.7], [-1.35, 0.5, 0.75], [0.45, 1.3, 1.25]]],
      [j.bloomR, [[0.3, 1.2, 0.1], [-0.5, 1.15, -0.3], [0.55, 1.05, -0.7], [-0.15, 1.1, -0.95], [0.95, 0.75, -0.1], [-0.95, 0.75, 0.2], [0, 1.25, 0.6]]],
      [j.bloomH, [[-0.4, 1.3, -0.2], [0.35, 1.2, 0.05], [0, 0.98, 0.55], [-0.35, 0.72, 0.95], [0.3, 0.5, 1.4], [0, 0.2, 2], [1.1, 1.75, -0.5], [-1.2, 1.75, -0.5], [2.2, 1.95, -0.55], [-2.3, 2, -0.55], [-0.75, 0.85, 0.25]]],
    ] as const) for (const [i, [x, y, z]] of list.entries()) {
      if (i % 3 === 0) tuft(joint, p.cloth, x, y - 0.02, z, 0.5)
      flower(joint, i % 3 === 1 ? p.edge : p.bone, p.alloy, x + 0.12, y + 0.14, z + 0.1, 0.24 + (i % 3) * 0.05, i * 1.7)
    }
  },
}
