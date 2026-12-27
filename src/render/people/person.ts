import * as THREE from 'three'
import { type Vec, wrap } from '../../sim/math'
import { worn } from '../finish'
import { BUILD, frameOf, measure } from '../frame'
import { type BodyJoints, LIMBS } from '../gear/kit'
import { clothe, hip, jointsOf, SCALE, spine } from '../human'
import { skeleton } from '../parts'
import { reach, smooth, span } from '../rig'
import { newLit } from '../temper'

/** Everyone in camp stands on the hero's ordinary frame. Tools in the hand scale with it, the counter doesn't. */
export const size = measure(frameOf(BUILD.base))
export const scale = SCALE * size.scale
type Pose = (time: number, hammer: number | null, near: number, yaw: number) => void
export type Model = (j: BodyJoints, prop: () => THREE.Group) => Pose

/** Feet planted, one a little ahead of the other. The hands are for each trade to pose. */
export function stand(j: BodyJoints, high: number, sway: number, lean: number, twist: number, step: number) {
  j.hips.position.set(sway, size.hips(high), 0)
  j.hips.rotation.set(lean * .3, twist * .3, -sway, 'YXZ')
  j.hips.updateMatrix()
  j.chest.rotation.set(lean, twist, sway, 'YXZ')
  spine(j, size)
  for (const [k, s] of LIMBS) {
    const foot = j[`foot${k}`]
    foot.position.set(s * .185, 0, s * step)
    foot.rotation.y = s * .24
    const ankle = foot.position.clone().setY(size.ankle)
    reach(j[`thigh${k}`], j[`shin${k}`], hip(j, size, s), ankle, size.thigh, size.shin, new THREE.Vector3(s * .24, 0, 1))
  }
}

export function person(scene: THREE.Scene, make: Model) {
  const root = new THREE.Group()
  const body = new THREE.Group()
  const j = jointsOf(size.f.line)
  body.scale.setScalar(scale)
  body.add(...Object.values(j))
  root.add(body)
  const props: THREE.Group[] = []
  const pose = make(j, () => {
    const prop = new THREE.Group()
    root.add(prop)
    props.push(prop)
    return prop
  })
  const all = [...Object.values(j), ...props]
  const rig = skeleton(all)
  const mesh = new THREE.SkinnedMesh(clothe(j, size, all, rig.boneInverses, props), worn(newLit(1)))
  mesh.bind(rig, new THREE.Matrix4())
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  root.add(mesh)
  scene.add(root)
  return {
    root,
    tick(time: number, hammer: number | null, heroes: readonly Vec[]) {
      const at = root.position
      let far = 5, yaw = 0
      for (const h of heroes) {
        const d = Math.hypot(h.x - at.x, h.z - at.z)
        if (d >= far) continue
        far = d
        yaw = wrap(Math.atan2(h.x - at.x, h.z - at.z) - root.rotation.y)
      }
      pose(time, hammer, smooth(span(5 - far, 0, 1.6)), THREE.MathUtils.clamp(yaw, -1, 1))
    },
  }
}
