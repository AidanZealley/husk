import * as THREE from 'three'
import { type Dye, fit } from './finish'
import { grade, type Measures } from './frame'
import { JOINTS, type BodyJoints } from './gear/kit'
import { lift, skin } from './parts'

/** The same pattern body, in the same world units, for the hero and the people in camp. */
export const SCALE = 1.16

export function jointsOf(line = 1) {
  return Object.fromEntries(JOINTS.map((part) => {
    const joint = new THREE.Group()
    joint.userData = { part, line, limb: /^(thigh|shin|upper|fore)/.test(part) }
    return [part, joint]
  })) as BodyJoints
}

/** Only the body is graded. Furniture stands in world units. */
export function clothe(j: BodyJoints, size: Measures, bones: THREE.Object3D[], inverses: THREE.Matrix4[], furniture: THREE.Group[] = []) {
  // Bind each flexible pair in one local frame so the cloth and skin bend across the joint.
  const inverse = (joint: THREE.Group) => inverses[bones.indexOf(joint)]
  inverse(j.hips).makeTranslation(0, size.chest, 0)
  for (const k of ['L', 'R'] as const) {
    inverse(j[`shin${k}`]).makeTranslation(0, 0, -size.thigh)
    inverse(j[`fore${k}`]).makeTranslation(0, 0, -size.upper)
  }

  let own = 0
  const take = (joint: THREE.Group) => lift(joint, (piece, m) => fit(piece, (m as Dye).userData, (own += .618) % 1))
  const pieces = Object.values(j).flatMap(take)
  for (const piece of pieces) grade(size.f, piece)
  for (const prop of furniture) pieces.push(...take(prop))
  return skin(pieces, bones, inverses)
}

export const hip = (j: BodyJoints, m: Measures, side: number) => new THREE.Vector3(side * .098 * m.f.hip, -.02, 0).applyMatrix4(j.hips.matrix)
export const shoulder = (j: BodyJoints, m: Measures, side: number) => new THREE.Vector3(side * .224 * m.f.wide, .46 * m.f.torso, 0).applyMatrix4(j.chest.matrix)

/** After posing the hips and turning the chest, place the spine and neck. */
export function spine(j: BodyJoints, m: Measures) {
  j.chest.position.set(0, m.chest, 0).applyMatrix4(j.hips.matrix)
  j.chest.updateMatrix()
  j.head.position.set(0, m.neck, .013 * m.f.deep).applyMatrix4(j.chest.matrix)
}
