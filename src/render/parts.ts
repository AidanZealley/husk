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
