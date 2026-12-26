import { FORE, SHIN, THIGH, UPPER } from './gear/kit'
import type { Piece } from './parts'
import { mix, smooth, span } from './rig'

/**
 * The hero's proportions, and the only place that has them. All gear is cut once, on the pattern body that `gear/body.ts` measures,
 * and graded to the frame when it is worn, the way a tailor grades a pattern. The skeleton reads the same table. Every number is
 * a share of the pattern's.
 */
export type Frame = {
  /** Lengths. */
  leg: number
  torso: number
  arm: number
  /** Thickness at each joint. A limb runs smoothly from one to the next. */
  shoulder: number
  elbow: number
  hand: number
  hip: number
  knee: number
  foot: number
  /** The chest from side to side, and from front to back. */
  wide: number
  deep: number
  head: number
  weapon: number
  /** How much thicker line work is drawn. From 1.3, sets leave out their finest pieces. */
  line: number
}
const ROWS: Frame[] = [
  { leg: 1, torso: 1, arm: 1, shoulder: 1, elbow: 1, hand: 1, hip: 1, knee: 1, foot: 1, wide: 1, deep: 1, head: 1, weapon: 1, line: 1 },
  { leg: .87, torso: .94, arm: .95, shoulder: 1.12, elbow: 1.18, hand: 1.32, hip: 1.05, knee: 1.16, foot: 1.24, wide: 1.06, deep: 1.08, head: 1.13, weapon: 1.2, line: 1.45 },
  { leg: .74, torso: .85, arm: .87, shoulder: 1.2, elbow: 1.32, hand: 1.55, hip: 1.1, knee: 1.3, foot: 1.42, wide: 1.09, deep: 1.13, head: 1.228, weapon: 1.38, line: 1.8 },
]
/**
 * How the hero is built, in heads tall. This is the `build` setting, and Aidan plays at 7.2. Once nobody wants the slider any more, make that
 * one row the table, and remove `frameOf`, the setting, and `buildSlider` in `page.ts`.
 */
export const BUILD = { base: 7.2, tallest: 7.5, stockiest: 6, step: .02 }

/** The length of the forearm that is arm. The rest is the fist. */
const WRIST = FORE - 0.06
const ANKLE = 0.1
const [CHEST, NECK, CROWN, STANDING] = [0.12, 0.674, 0.131, 1.041]

/** Where the four flaps of a skirt hang from the hips of the pattern, and which way each faces: front, left, right and back. */
export const FLAPS = [[0, 0.17, 0], [0.21, 0, Math.PI / 2], [-0.21, 0, -Math.PI / 2], [0, -0.17, Math.PI]] as const
export const FLAP_UP = 0.06

/** What the skeleton needs, worked out from the table. */
export function measure(f: Frame) {
  const ankle = ANKLE * f.foot
  /** Where a height of the hips on the pattern body puts them on this one. */
  const hips = (y: number) => ankle + (y - ANKLE) * f.leg
  const chest = CHEST * f.torso
  // A bigger head needs a little more neck, or its chin sinks into the collar.
  const neck = NECK * f.torso + CROWN * (f.head - 1) * 0.55
  const tall = hips(STANDING) + chest + neck + CROWN * f.head
  return {
    f, ankle, hips, chest, neck,
    thigh: THIGH * f.leg, shin: SHIN * f.leg, upper: UPPER * f.arm, fore: WRIST * f.arm + (FORE - WRIST) * f.hand,
    heads: tall / (CROWN * 2 * f.head),
    /** Brings every frame to the same height on screen. */
    scale: (STANDING + CHEST + NECK + CROWN) / tall,
  }
}
export type Measures = ReturnType<typeof measure>

const HEADS = ROWS.map((f) => measure(f).heads)
/** The frame of a build: a blend of the two rows on either side of it. */
export function frameOf(build: number): Frame {
  const i = build > HEADS[1] ? 0 : 1
  const k = span(-build, -HEADS[i], -HEADS[i + 1])
  return Object.fromEntries((Object.keys(ROWS[0]) as (keyof Frame)[]).map((n) => [n, mix(ROWS[i][n], ROWS[i + 1][n], k)])) as Frame
}

/** How much a point of the pattern is stretched each way, in the space of the joint it hangs from. */
function stretch(f: Frame, part: string, y: number, z: number): [x: number, y: number, z: number] {
  const limb = (near: number, joint: number, far: number, bone: number, next: number, long: number): [number, number, number] => {
    const k = z < bone ? mix(near, joint, span(z, 0, bone)) : mix(joint, far, span(z, bone, bone + next))
    return [k, k, long]
  }
  switch (part.replace(/[LR]$/, '')) {
    case 'chest': {
      const k = smooth(span(y, -0.1, 0.25))
      return [mix(f.hip, f.wide, k), f.torso, mix(f.hip, f.deep, k)]
    }
    case 'hips': return [f.hip, f.torso, f.hip]
    case 'skirt': return [f.hip, f.leg, f.hip]
    case 'head': return [f.head, f.head, f.head]
    case 'foot': return [f.foot, f.foot, f.foot]
    // A weapon grows thicker but not longer, because its reach is the simulation's.
    case 'hand': return [f.weapon, f.weapon, 1]
    case 'gun': return [f.weapon, f.weapon, mix(1, f.weapon, 0.5)]
    case 'thigh': return limb(f.hip, f.knee, f.foot, THIGH, SHIN, f.leg)
    case 'shin': return limb(f.knee, f.foot, f.foot, SHIN, 1, f.leg)
    case 'upper': return limb(f.shoulder, f.elbow, f.hand, UPPER, FORE, f.arm)
    case 'fore': {
      const [k] = limb(f.elbow, f.hand, f.hand, WRIST, 1, f.arm)
      return [k, k, z > WRIST ? (WRIST * f.arm + (z - WRIST) * f.hand) / z : f.arm]
    }
  }
  return [1, 1, 1]
}

/** Moves one place on a joint from the pattern body to this one. */
export function place<P extends { x: number; y: number; z: number }>(f: Frame, part: string, p: P) {
  const [x, y, z] = stretch(f, part, p.y, p.z)
  p.x *= x
  p.y *= y
  p.z *= z
  return p
}

/** Grades a finished piece of gear. */
export function grade(f: Frame, { geometry, joint, bend }: Piece) {
  const [at, normal] = [geometry.attributes.position, geometry.attributes.normal]
  // A soft piece says how it bends from where it was on the pattern.
  if (bend) {
    const { weight } = bend
    const was = Array.from({ length: at.count }, (_, i) => weight(at.getY(i), at.getZ(i), i))
    bend.weight = (_y, _z, i) => was[i]
  }
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = stretch(f, joint.userData.part, at.getY(i), at.getZ(i))
    at.setXYZ(i, at.getX(i) * x, at.getY(i) * y, at.getZ(i) * z)
    const [u, v, w] = [normal.getX(i) / x, normal.getY(i) / y, normal.getZ(i) / z]
    const n = Math.hypot(u, v, w) || 1
    normal.setXYZ(i, u / n, v / n, w / n)
  }
}
