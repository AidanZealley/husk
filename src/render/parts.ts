import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function part(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, r: [number, number, number] = [0, 0, 0]) {
  const mesh = new THREE.Mesh(g, m)
  mesh.position.set(x, y, z)
  mesh.rotation.set(...r)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z)
export const cyl = (a: number, b: number, h: number, n = 6) => new THREE.CylinderGeometry(a, b, h, n)

/** Joins meshes that share a parent and a material. Models are built from many boxes, but each draw call costs. */
export function bake(root: THREE.Object3D) {
  for (const child of [...root.children]) if (!(child instanceof THREE.Mesh)) bake(child)
  const groups = new Map<THREE.Material, THREE.Mesh[]>()
  for (const o of root.children)
    if (o instanceof THREE.Mesh && !o.name && !o.children.length) {
      const m = o.material as THREE.Material
      groups.set(m, [...(groups.get(m) ?? []), o])
    }
  for (const [material, list] of groups) {
    if (list.length < 2) continue
    const g = mergeGeometries(list.map((o) => {
      o.updateMatrix()
      const flat = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
      o.geometry.dispose()
      return flat.applyMatrix4(o.matrix)
    }))
    for (const o of list) o.removeFromParent()
    part(root, g, material)
  }
}

/** A rigid plate or a soft piece that crosses a joint. */
export type Piece = { joint: THREE.Object3D; geometry: THREE.BufferGeometry; bend?: { next: THREE.Object3D; weight: (y: number, z: number, i: number) => number } }

/** Takes the meshes out of a posed tree, leaving the bare joints. `finish` may add to each piece before its material is forgotten. */
export function lift(root: THREE.Object3D, finish?: (piece: Piece, m: THREE.Material) => void): Piece[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o) })
  return meshes.map((o) => {
    o.updateMatrix()
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    geometry.applyMatrix4(o.matrix).deleteAttribute('uv')
    const { color } = o.material as THREE.MeshToonMaterial
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const joint = o.parent!
    o.removeFromParent()
    finish?.({ joint, geometry }, o.material as THREE.Material)
    return { joint, geometry, bend: o.userData.bend && { ...o.userData.bend } }
  })
}

/**
 * A pair of bones shares the upper bone's coordinates in the bind pose. That lets a continuous sleeve
 * bend at the elbow, while the rigid pieces on either side still use their own local coordinates.
 */
export function skin(pieces: Piece[], joints: THREE.Object3D[], inverses: THREE.Matrix4[]) {
  const count = pieces.reduce((n, p) => n + p.geometry.attributes.position.count, 0)
  const index = new Uint8Array(count * 4)
  const weight = new Float32Array(count * 4)
  const bind = new THREE.Matrix4()
  const bone = (joint: THREE.Object3D) => joints.indexOf(joint)
  let offset = 0
  for (const { joint, geometry, bend } of pieces) {
    const k = bone(joint)
    geometry.applyMatrix4(bind.copy(inverses[k]).invert())
    const next = bend ? bone(bend.next) : 0
    const at = geometry.attributes.position
    for (let i = 0; i < at.count; i++, offset += 4) {
      const w = bend ? bend.weight(at.getY(i), at.getZ(i), i) : 0
      index[offset] = k
      index[offset + 1] = next
      weight[offset] = 1 - w
      weight[offset + 1] = w
    }
  }
  return mergeGeometries(pieces.map((p) => p.geometry))
    .setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
    .setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
}

export const skeleton = (joints: THREE.Object3D[], inverses = joints.map(() => new THREE.Matrix4())) =>
  new THREE.Skeleton(joints as THREE.Bone[], inverses)
