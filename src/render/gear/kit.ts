import * as THREE from 'three'
import type { ArmId } from '../../sim/weapons'
import type { Dye, Finish } from '../finish'
import { neon } from '../materials'
import { part } from '../parts'
import type { Pose } from '../swings'

/** Lengths of the hero's limb bones. Limb joints point along +Z, from the joint to the next one. */
export const [THIGH, SHIN, UPPER, FORE] = [0.46, 0.47, 0.345, 0.375]

export const JOINTS = ['hips', 'chest', 'head', 'hand', 'gun', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'upperL', 'upperR', 'foreL', 'foreR'] as const
/**
 * Where gear hangs. The torso joints are upright, with +Z the way the hero faces and +X the hero's left.
 * The right hand holds the weapon and the left holds the gun, both pointing along +Z.
 */
export type Joints = Record<(typeof JOINTS)[number], THREE.Group> & {
  /** Front, left, right and back flaps, each hanging down from the waist. */
  skirt: THREE.Group[]
  /** A place on another joint that moves by itself. `drive` poses it every frame. A hero has `MOVERS` of these to share. */
  move(parent: THREE.Object3D, drive: Drive): THREE.Group
}

export const MOVERS = 16
/** What moving parts can follow: time, how hard the hero runs (0 to 1), their stride, and their speed in their own space. */
export type Motion = { t: number; dt: number; run: number; stride: number; ahead: number; side: number }
export type Drive = (g: THREE.Group, m: Motion) => void

/** Something loose, pulled back to its place by a spring. Returns how far it has been left behind, sideways and backward. */
export function loose(pull: number, drag: number, most = 0.4) {
  const at = { x: 0, z: 0, vx: 0, vz: 0 }
  return ({ dt, ahead, side }: Motion) => {
    // Small steps, so a slow frame cannot fling it.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const k = Math.min(left, 1 / 120)
      at.vx += (-side * most - at.x) * pull * k - at.vx * drag * k
      at.vz += (-ahead * most - at.z) * pull * k - at.vz * drag * k
      at.x += at.vx * k
      at.z += at.vz * k
    }
    return at
  }
}

/**
 * `body` is the dark layer underneath, `trim` the main plates, `edge` their worn rims, and `bone` anything that grew: skin, horn,
 * antler. `alloy` is a second metal, `glass` holds light, and `spark` is a second light. A set that names none of these three
 * gets `edge`, `glow` and `glow`. `edge` is also what burns once tempered, so put it on seams and rims, never on whole plates.
 */
export const INKS = ['body', 'trim', 'edge', 'cloth', 'bone', 'glow', 'alloy', 'glass', 'spark'] as const
export type Ink = (typeof INKS)[number]
export type Palette = Record<Exclude<Ink, 'alloy' | 'glass' | 'spark'>, string> & {
  alloy?: string
  glass?: string
  spark?: string
  /**
   * The light a tempered hero gives off, and the colour of their sparks and smoke. Not a paint. Choose it by eye to set the armour
   * off, apart from both the plates and the line work, and never red, which is for danger.
   */
  aura: string
}
/** Paints only carry a colour and a finish to the hero's mesh. They are never drawn. */
export type Paint = Record<Ink, Dye>

/** Mixes a paint for each ink. What an ink is made of can differ from set to set. */
export function mixPaint(c: Palette, finish: Partial<Record<Ink, Finish>> = {}): Paint {
  const usual: Record<Ink, [color: string, finish: Finish]> = {
    body: [c.body, 'matte'], trim: [c.trim, 'metal'], edge: [c.edge, 'metal'], cloth: [c.cloth, 'cloth'], bone: [c.bone, 'matte'], glow: [c.glow, 'glow'],
    alloy: [c.alloy ?? c.edge, 'metal'], glass: [c.glass ?? c.glow, 'glass'], spark: [c.spark ?? c.glow, 'glow'],
  }
  return Object.fromEntries(INKS.map((ink) => {
    const [color, as] = [usual[ink][0], finish[ink] ?? usual[ink][1]]
    const m = neon(color, as === 'glow' || as === 'ember' || as === 'arc' ? 2.4 : 1)
    m.userData = { finish: as, seam: ink === 'edge' ? 1 : 0 }
    return [ink, m]
  })) as Paint
}

/** How a cloak hangs. Lengths are in the hero's own space. */
export type Cut = {
  /** Half the width at the shoulders, and how much wider each side is at the hem. */
  width: number
  flare: number
  length: number
  /** 0 is loose cloth. 1 holds its shape like a plate. */
  stiff: number
  /** How far a stiff cloak leans away from the back. */
  lean: number
  /** How far the side edges fold back behind the middle at the hem, which gives a stiff cloak some shape from the side. */
  sweep?: number
  /** Cut a shaped hem and press folds into the cloth. Offsets are in the local frame of the cape bones. */
  drape?(u: number, v: number): { across: number; down: number; depth: number; slope: number }
  /** Raised ribs down the outside of the cloth, at fractions of the half-width. */
  ribs?: number[]
  /** What is at a point of the cloth, or nothing: `u` runs from -1 to 1 across it and `v` from 0 at the top to 1 at the hem. */
  weave(u: number, v: number): Ink | null
}

/** The body under a chest piece. Bulk grows with tier, so a mightier set takes up more of the screen. */
export type Body = {
  /** Size of the whole hero, where 1 is the plain knight. */
  size: number
  /** How far apart the shoulders, hips and feet are, against the plain knight. */
  broad: number
  /** Added to the hero's stance while standing and running. */
  bearing?: Partial<Pose>
}

/**
 * What every set has. Any piece can be worn with any other, so each may only assume its own joints. A set without `Limbs` is from before
 * the five pieces: its chest covers everything below the neck and brings its own body.
 */
export type Armour = {
  helm(j: Joints, p: Paint): void
  chest(j: Joints, p: Paint): void
  body?: Body
  cloak: Cut & { /** Collars and mantles that sit on the shoulders. */ mantle?(j: Joints, p: Paint): void }
}
/**
 * What is held. Weapons are built along +Z from the right hand at 0. The blade's tip is at 1.9. The hammer's shaft is bare from
 * -0.45 to 0.95 and its head is centred on 1.25. The polearm's shaft is bare from -1.05 to 1 and its tip is at 1.9. Edges and
 * striking faces point along Y. Guns are built along +Z from the trigger hand at 0: the rifle runs from -0.4 to 1.05 and is held
 * at 0.42, the launcher from -0.45 to 0.8, held at 0.35. A catalyst floats over the left palm, which is at 0, standing along +Y.
 */
export type Arms = Partial<Record<ArmId, (at: THREE.Group, p: Paint, move: Joints['move']) => void>>
/**
 * The rest of a suit that comes in five pieces. The arming suit is worn under every one, so a mixed outfit has no bare holes, and each
 * piece covers its own stretch of it up to the next:
 * - `chest`: the trunk, shoulders and upper arms, from the collar to the belt.
 * - `gloves`: from above the elbow to the fingers.
 * - `legs`: the belt and the panel in front, then the thighs and knees.
 * - `boots`: from under the knee to the floor.
 */
export type Limbs = Record<'gloves' | 'legs' | 'boots', (j: Joints, p: Paint) => void>
/** One set. A set of the ladder brings one weapon and one off-hand, and the earlier themes bring one of every class. */
export type GearSet = Armour & { colors: Palette; finish?: Partial<Record<Ink, Finish>>; arms: Arms }
export type KnightSet = GearSet & Limbs

/** Gives every face its own flat shade, so armour looks cut rather than moulded. */
export function facet(g: THREE.BufferGeometry) {
  const flat = g.index ? g.toNonIndexed() : g
  flat.computeVertexNormals()
  return flat
}

/** A box whose top is a different size from its bottom, optionally slid sideways. */
export function wedge([bx, bz]: [number, number], [tx, tz]: [number, number], height: number, slide: [number, number] = [0, 0]) {
  const g = new THREE.BoxGeometry(1, height, 1)
  const at = g.attributes.position
  for (let i = 0; i < at.count; i++) {
    const top = at.getY(i) > 0
    at.setX(i, at.getX(i) * (top ? tx : bx) + (top ? slide[0] : 0))
    at.setZ(i, at.getZ(i) * (top ? tz : bz) + (top ? slide[1] : 0))
  }
  return facet(g)
}

/** A flat plate cut to an outline of [z, y] points, as thick along X as given, with bevelled edges. Made for blades. */
export function plate(outline: [number, number][], thick: number, bevel = 0.35) {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)))
  const rim = Math.min(0.05, thick) * bevel
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - rim * 2, bevelEnabled: rim > 0, bevelThickness: rim, bevelSize: rim, bevelSegments: 1 })
  // Drawn in XY and pushed along Z, then turned so the outline lies along the weapon.
  return facet(g.translate(0, 0, rim - thick / 2).rotateY(-Math.PI / 2))
}

/** A tapering, bending tube through points: horns, antlers, claws and cables. */
export function horn(path: [number, number, number][], from: number, to: number, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
  const steps = Math.max(3, path.length * 2)
  const g = new THREE.TubeGeometry(curve, steps, 1, sides)
  const at = g.attributes.position
  const around = sides + 1
  const centre = new THREE.Vector3()
  const p = new THREE.Vector3()
  for (let i = 0; i <= steps; i++) {
    curve.getPointAt(i / steps, centre)
    const r = from + (to - from) * (i / steps)
    for (let k = 0; k < around; k++) {
      p.fromBufferAttribute(at, i * around + k).sub(centre).multiplyScalar(r).add(centre)
      at.setXYZ(i * around + k, p.x, p.y, p.z)
    }
  }
  return facet(g)
}

/** A ball with a smooth surface, which is what glass needs. */
export const ball = (r: number, sides = 14) => new THREE.SphereGeometry(r, sides, Math.ceil(sides * 0.6))
export const ico = (r: number, x = 1, y = 1, z = 1) => facet(new THREE.IcosahedronGeometry(r, 1).scale(x, y, z))
export const gem = (r: number, x = 1, y = 1, z = 1) => facet(new THREE.OctahedronGeometry(r).scale(x, y, z))
export const spike = (r: number, h: number, sides = 4) => facet(new THREE.ConeGeometry(r, h, sides))
export const ring = (r: number, tube: number, sides = 16, arc = Math.PI * 2) => facet(new THREE.TorusGeometry(r, tube, 4, sides, arc))
export const drum = (a: number, b: number, h: number, sides = 6) => facet(new THREE.CylinderGeometry(a, b, h, sides))
/** A drum lying along +Z, wider at `a` (the far end) or `b` (the near end). */
export const barrel = (a: number, b: number, length: number, sides = 6) => facet(new THREE.CylinderGeometry(a, b, length, sides).rotateX(Math.PI / 2))
/** A bare shaft along +Z. */
export const shaft = (from: number, to: number, r = 0.045, sides = 6) => barrel(r, r, to - from, sides).translate(0, 0, (from + to) / 2)
/**
 * A curved plate with real thickness: part of a cone round the Y axis. `from` and `to` are angles from straight ahead toward the
 * hero's left, so -PI to 0 is the whole right side. Stack a few, each a little wider than the one above, for layered armour.
 */
export function shell(top: number, hem: number, height: number, from: number, to: number, thick = 0.04) {
  const n = Math.max(2, Math.ceil((to - from) / 0.5))
  const at = (i: number, up: number, inner: number) => {
    const a = from + ((to - from) * i) / n
    const r = (up ? top : hem) - inner * thick
    return [Math.sin(a) * r, (up - 0.5) * height, Math.cos(a) * r]
  }
  const out: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d)
  for (let i = 0; i < n; i++) {
    quad(at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, 1, 0), at(i, 1, 0))
    quad(at(i + 1, 0, 1), at(i, 0, 1), at(i, 1, 1), at(i + 1, 1, 1))
    quad(at(i, 1, 0), at(i + 1, 1, 0), at(i + 1, 1, 1), at(i, 1, 1))
    quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, 0, 0), at(i, 0, 0))
  }
  quad(at(0, 0, 1), at(0, 0, 0), at(0, 1, 0), at(0, 1, 1))
  quad(at(n, 0, 0), at(n, 0, 1), at(n, 1, 1), at(n, 1, 0))
  return facet(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2)))
}
/** A `shell` with a bright rim along its hem, which is what separates one layer from the next at play size. */
export function lame(parent: THREE.Object3D, plate: Dye, rim: Dye, [top, hem, height, from, to]: [number, number, number, number, number], [x, y, z]: [number, number, number], turn: [number, number, number] = [0, 0, 0], lip = 0.045) {
  const spin = new THREE.Euler(...turn)
  const put = (g: THREE.BufferGeometry, m: Dye) => part(parent, g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(spin)), m, x, y, z)
  put(shell(top, hem, height, from, to), plate)
  put(shell(hem + 0.01, hem + 0.022, lip, from, to, 0.05).translate(0, -height / 2, 0), rim)
}
export const SIDES = [1, -1] as const
export const LIMBS = [['L', 1], ['R', -1]] as const
