import * as THREE from 'three'
import type { ArmId } from '../../sim/weapons'

/** Lengths of the hero's limb bones. Limb joints point along +Z, from the joint to the next one. */
export const [THIGH, SHIN, UPPER, FORE] = [0.5, 0.52, 0.36, 0.36]

export const JOINTS = ['hips', 'chest', 'head', 'hand', 'gun', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR', 'upperL', 'upperR', 'foreL', 'foreR'] as const
/**
 * Where gear hangs. The torso joints are upright, with +Z the way the hero faces and +X the hero's left.
 * The right hand holds the weapon and the left holds the gun, both pointing along +Z.
 */
export type Joints = Record<(typeof JOINTS)[number], THREE.Group> & {
  /** Front, left, right and back flaps, each hanging down from the waist. */
  skirt: THREE.Group[]
}

/**
 * `body` is the dark layer underneath, `trim` the main plates, `edge` their pale worn rims, and `bone` anything
 * that grew: skin, horn, antler. Only `glow` shines.
 */
export type Ink = 'body' | 'trim' | 'edge' | 'cloth' | 'bone' | 'glow'
export type Palette = Record<Ink, string>
/** Materials that only carry colours to `lift`. They are never drawn. */
export type Paint = Record<Ink, THREE.MeshBasicMaterial>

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
  /** What is at a point of the cloth, or nothing: `u` runs from -1 to 1 across it and `v` from 0 at the top to 1 at the hem. */
  weave(u: number, v: number): Ink | null
}

/** What is worn on the body. Any piece can be worn with any other, so each may only assume its own joints. */
export type Armour = {
  helm(j: Joints, p: Paint): void
  chest(j: Joints, p: Paint): void
  cloak: Cut & { /** Collars and mantles that sit on the shoulders. */ mantle?(j: Joints, p: Paint): void }
}
/**
 * What is held. Weapons are built along +Z from the right hand at 0. The blade's tip is at 1.9. The hammer's shaft is bare from
 * -0.45 to 0.95 and its head is centred on 1.25. The polearm's shaft is bare from -1.05 to 1 and its tip is at 1.9. Edges and
 * striking faces point along Y. Guns are built along +Z from the trigger hand at 0: the rifle runs from -0.4 to 1.05 and is held
 * at 0.42, the launcher from -0.45 to 0.8, held at 0.35. A catalyst floats over the left palm, which is at 0, standing along +Y.
 */
export type Arms = Partial<Record<ArmId, (at: THREE.Group, p: Paint) => void>>
/** One set. A set of the ladder brings one weapon and one off-hand, and the earlier themes bring one of every class. */
export type GearSet = Armour & { colors: Palette; arms: Arms }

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

export const ico = (r: number, x = 1, y = 1, z = 1) => facet(new THREE.IcosahedronGeometry(r, 1).scale(x, y, z))
export const gem = (r: number, x = 1, y = 1, z = 1) => facet(new THREE.OctahedronGeometry(r).scale(x, y, z))
export const spike = (r: number, h: number, sides = 4) => facet(new THREE.ConeGeometry(r, h, sides))
export const ring = (r: number, tube: number, sides = 16, arc = Math.PI * 2) => facet(new THREE.TorusGeometry(r, tube, 4, sides, arc))
export const drum = (a: number, b: number, h: number, sides = 6) => facet(new THREE.CylinderGeometry(a, b, h, sides))
/** A drum lying along +Z, wider at `a` (the far end) or `b` (the near end). */
export const barrel = (a: number, b: number, length: number, sides = 6) => facet(new THREE.CylinderGeometry(a, b, length, sides).rotateX(Math.PI / 2))
/** A bare shaft along +Z. */
export const shaft = (from: number, to: number, r = 0.045, sides = 6) => barrel(r, r, to - from, sides).translate(0, 0, (from + to) / 2)
export const SIDES = [1, -1] as const
export const LIMBS = [['L', 1], ['R', -1]] as const
