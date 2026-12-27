import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { BodyKind, Foe } from '../../sim/run'
import { cyl, lift, part } from '../parts'
import { aim, clamp01, mix, reach, smooth } from '../rig'

/** What every enemy is built from and moved with. Each enemy's own file has its model and its key poses. */

type V = THREE.Vector3
export const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UP = v(0, 1, 0)
export const BACK = v(0, 0, -1)

// -------------------------------------------------------------------- poses

/** Everything an enemy is solved from, in its own space: +Z is ahead and its right hand is at -X. */
export const ZERO = {
  hipX: 0, hipY: 0, hipZ: 0, lean: 0, yaw: 0, twist: 0, roll: 0,
  /** The head's own angles, not added to the body's. */
  nod: 0, look: 0, cock: 0,
  rx: 0, ry: 0, rz: 0, lx: 0, ly: 0, lz: 0,
  /** Where the claw or staff points: around the body, and up. */
  az: 0, el: 0,
  /** A shield: swung out to the side, and tipped back. */
  swing: 0, tip: 0,
  frx: 0, fry: 0, frz: 0, flx: 0, fly: 0, flz: 0,
  /** Brightness of its lights, and size of whatever swells: a halo or a belly. */
  heat: 1, aura: 1,
}
export type Pose = typeof ZERO
export const KEYS = Object.keys(ZERO) as (keyof Pose)[]
export type Ease = (k: number) => number
export type Track = [at: number, pose: Pose, ease?: Ease][]

export const slowIn: Ease = (k) => k * k * k
export const slowOut: Ease = (k) => 1 - (1 - k) ** 3

export const key = (base: Pose, over: Partial<Pose>): Pose => ({ ...base, ...over })
export const hands = (x: number, y: number, z: number): Partial<Pose> => ({ rx: -x, ry: y, rz: z, lx: x, ly: y, lz: z })
export const feet = (x: number, y: number, right: number, left: number): Partial<Pose> => ({ frx: -x, fry: y, frz: right, flx: x, fly: y, flz: left })

export function play(track: Track, t: number, out: Pose) {
  let i = 1
  while (i < track.length - 1 && t > track[i][0]) i++
  const [from, a] = track[i - 1]
  const [to, b, ease = smooth] = track[i]
  const k = ease(clamp01((t - from) / (to - from)))
  for (const n of KEYS) out[n] = mix(a[n], b[n], k)
}

/** Moves one foot or hand through a step. It stays planted for `duty` of the cycle, going back as fast as the ground does. */
export function foot(p: Pose, which: 'fr' | 'fl' | 'r' | 'l', cycle: number, duty: number, reach: number, lift: number, ahead: number, side: number) {
  const u = cycle % 1
  const down = u < duty
  const k = down ? u / duty : (u - duty) / (1 - duty)
  const at = down ? mix(reach, -reach, k) : mix(-reach, reach, smooth(k))
  p[`${which}x`] += at * side
  p[`${which}z`] += at * ahead
  if (!down) p[`${which}y`] += Math.sin(Math.PI * k ** 0.8) * lift
}
export const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5; return (s - Math.floor(s)) * 2 - 1 }

// -------------------------------------------------------------------- one enemy

export type Walk = { time: number; amount: number; ahead: number; side: number }
export type Spot = [part: number, x: number, y: number, z: number, size?: number]
/** Everything the renderer needs to know about one kind of enemy. */
export type Design = {
  size: number
  /** The part a crown floats above. */
  head: number
  /** Where its world's things stand on it and hang from it: which part, where on that part, and how big. */
  stand?: Spot[]
  hang?: Spot[]
  /** How far a blow throws its body about, where 1 is a husk. */
  loose: number
  /** Ground covered by one full cycle of steps. */
  stride: number
  rest: Pose
  /** Over the whole warning, from 0 to 1. Ends at the instant of contact. */
  windup: Track
  /** The same for a second charge, which starts out of the run of the first. */
  again?: Track
  /** In seconds from contact, through the strike and the recovery. */
  after: Track
  rise: Track
  daze: Pose
  /** How far over it lies once it has been thrown, if it does not stand upright: a low one ends on its back. */
  lies?: number
  walk(out: Pose, b: Body, w: Walk): void
  /** Laid over anything it does while it heats up, from 0 to 1. */
  primed?(out: Pose, heat: number, time: number): void
  /** Laid over a strike that covers ground. */
  charge?(out: Pose, b: Body): void
  /** Feet that land hard enough to be felt, twice each cycle: how far to the side and ahead. */
  tread?: [x: number, z: number]
  /** It burns through these poses for this long before it falls apart. */
  throes?: { time: number; track: Track }
  /** Comes apart entirely, whatever hits it. */
  brittle?: boolean
  /** The part that is used up when it bursts. */
  core?: number
  /** Keeps the colours it is built in, instead of the one its world gives all its enemies. */
  painted?: true
  /** What its blows bring up out of the floor, on the red that says where they hurt. */
  grows?: 'roots' | 'thorns' | 'spores'
  /** Hangs cloth or cable that trails behind it. */
  trails?: boolean
  build(k: Kit): Pick<Model, 'solve'> & { pieces: Part[][] }
}

/** What the renderer remembers about an enemy between frames. The simulation knows nothing of it. */
export type Body = {
  kind: BodyKind
  /** How finely it is made (`tiers.ts`). Its remains keep it. */
  tier: number
  /** Size against others of its kind. */
  grown: number
  x: number
  z: number
  facing: number
  seed: number
  cycle: number
  now: Pose
  /** What was left over from the previous move, and how much of it has yet to fade. */
  carry: Pose
  fade: number
  fadeTime: number
  doing: Foe['action']['kind'] | 'throes' | null
  /** Springs that take the shock of a hit: forward, sideways, around, and down. */
  shock: { at: number; v: number }[]
  /** The last blow in the enemy's own space. */
  blow: { ahead: number; side: number; spin: number; power: number }
  /** Robe tiers: where they trail in the world, and the same in the enemy's space. */
  trail: number[][]
  robe: number[][]
  spin: number
  /** How high it stands, on ground that is not flat. */
  y?: number
  /** While it is thrown: when that was last looked at, whether it came fast, and whether another body knocked it over. */
  thrown?: { t: number; fast: boolean; bowled: boolean }
  /** The shell round someone a choir protects: how far it has formed, and how much it still glows from the last blow. */
  shell: { on: number; hit: number }
  /** Where every part was last drawn, in the world. */
  shown: THREE.Matrix4[]
}


// -------------------------------------------------------------------- models

/** One joint of an enemy. */
export type Part = {
  geometry: THREE.BufferGeometry
  /** Goes with the top half when a cut kills. */
  upper: boolean
  centre: V
  /** The middle of its upper edge. */
  top: V
  /** Height of the centre when lying flat. */
  low: number
}
export type Model = {
  parts: Part[]
  /** Scratch joints, one for each part. */
  bones: THREE.Object3D[]
  /** Turns a pose into where each part is, in the enemy's own space. */
  solve(p: Pose, b: Body, bones: THREE.Object3D[]): void
}
/** Paints that only carry colour into a model. They are never drawn. */
export type Kit = Record<'skin' | 'pale' | 'dark' | 'hot', THREE.MeshBasicMaterial>

export function paints(look: { color: string; glow: string }): Kit {
  const paint = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c })
  const own = () => new THREE.Color(look.color)
  // Bodies are dark so that lamplight cannot wash them into the floor. Only weapons, heads and armour edges are pale.
  return { skin: paint(own().multiplyScalar(0.6)), pale: paint(own().lerp(new THREE.Color('#ffffff'), 0.3)), dark: paint(own().multiplyScalar(0.28)), hot: paint(new THREE.Color(look.glow).multiplyScalar(2.4)) }
}

/** Joins a hand-built shape into one part that carries its own colours. `twice` gives a left and a right. */
export function piece(upper: boolean, build: (g: THREE.Group) => void, twice = false): Part[] {
  const group = new THREE.Group()
  build(group)
  const geometry = mergeGeometries(lift(group).map((p) => p.geometry))
  geometry.computeBoundingBox()
  const size = geometry.boundingBox!.getSize(v())
  const centre = geometry.boundingBox!.getCenter(v())
  const p = { geometry, upper, centre, top: v(centre.x, geometry.boundingBox!.max.y, centre.z), low: Math.min(size.x, size.y, size.z) / 2 }
  return twice ? [p, p] : [p]
}
/** A limb segment from the joint along +Z. */
export const bone = (g: THREE.Group, length: number, a: number, b: number, m: THREE.Material) => part(g, cyl(b, a, length, 5).rotateX(Math.PI / 2), m, 0, 0, length / 2)

// -------------------------------------------------------------------- solving

export type Limbs = {
  thigh: number; shin: number; upper: number; fore: number
  hip: number; shoulder: [number, number, number]; neck: [number, number, number]
  knee: V; elbow: V
}
export const A = v()
export const B = v()
const POLE = v()

export function torso(p: Pose, l: Limbs, hips: THREE.Object3D, chest: THREE.Object3D, head: THREE.Object3D) {
  hips.position.set(p.hipX, p.hipY, p.hipZ)
  hips.rotation.set(p.lean * 0.35, p.yaw + p.twist * 0.35, p.roll * 0.6, 'YXZ')
  hips.updateMatrix()
  chest.position.set(0, l.hip * 0.35, 0).applyMatrix4(hips.matrix)
  chest.rotation.set(p.lean, p.yaw + p.twist, p.roll, 'YXZ')
  chest.updateMatrix()
  head.position.set(...l.neck).applyMatrix4(chest.matrix)
  // The head keeps its own angles, so it can stay on the target while the body winds up under it.
  head.rotation.set(p.nod, p.look, p.cock, 'YXZ')
}

export function legs(p: Pose, l: Limbs, hips: THREE.Object3D, thighR: THREE.Object3D, thighL: THREE.Object3D, shinR: THREE.Object3D, shinL: THREE.Object3D) {
  reach(thighR, shinR, A.set(-l.hip, 0, 0).applyMatrix4(hips.matrix), B.set(p.frx, p.fry, p.frz), l.thigh, l.shin, l.knee)
  reach(thighL, shinL, A.set(l.hip, 0, 0).applyMatrix4(hips.matrix), B.set(p.flx, p.fly, p.flz), l.thigh, l.shin, l.knee)
}

/** Returns where the right hand ended up. */
export function arms(p: Pose, l: Limbs, chest: THREE.Object3D, upperR: THREE.Object3D, upperL: THREE.Object3D, foreR: THREE.Object3D, foreL: THREE.Object3D) {
  const [x, y, z] = l.shoulder
  reach(upperL, foreL, A.set(x, y, z).applyMatrix4(chest.matrix), B.set(p.lx, p.ly, p.lz), l.upper, l.fore, l.elbow)
  return reach(upperR, foreR, A.set(-x, y, z).applyMatrix4(chest.matrix), B.set(p.rx, p.ry, p.rz), l.upper, l.fore, POLE.set(-l.elbow.x, l.elbow.y, l.elbow.z))
}

export function point(o: THREE.Object3D, from: V, az: number, el: number) {
  B.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
  aim(o, from, A.copy(from).add(B), Math.abs(B.y) > 0.92 ? BACK : UP)
  return B
}
