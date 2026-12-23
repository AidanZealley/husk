import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { toon } from './materials'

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

/** A piece of a model that moves with one joint, painted with its material's colour. */
export type Piece = { joint: THREE.Object3D; geometry: THREE.BufferGeometry }

/** Takes the meshes out of a posed tree, leaving the bare joints. */
export function lift(root: THREE.Object3D): Piece[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => { if (o instanceof THREE.Mesh) meshes.push(o) })
  return meshes.map((o) => {
    o.updateMatrix()
    const geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    geometry.applyMatrix4(o.matrix).deleteAttribute('uv')
    const { color } = o.material as THREE.MeshToonMaterial
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geometry.attributes.position.count }, () => color.toArray()).flat(), 3))
    const joint = o.parent!
    o.removeFromParent()
    return { joint, geometry }
  })
}

/** Joins pieces into one geometry whose vertices each follow a single joint, so a whole model is one draw call. */
export function skin(pieces: Piece[]) {
  const joints = [...new Set(pieces.map((p) => p.joint))]
  const geometry = mergeGeometries(pieces.map((p) => p.geometry))
  const follow = pieces.flatMap((p) => Array.from({ length: p.geometry.attributes.position.count }, () => [joints.indexOf(p.joint), 0, 0, 0]).flat())
  geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(follow, 4))
  geometry.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(follow.map((_, i) => (i % 4 ? 0 : 1)), 4))
  return { geometry, joints }
}

/** Pieces are already in joint space, so a joint's world matrix is its whole transform. */
export const skeleton = (joints: THREE.Object3D[]) => new THREE.Skeleton(joints as THREE.Bone[], joints.map(() => new THREE.Matrix4()))

/** Material for lifted models. Colours above 1 glow and ignore the light, as with `neon`. */
export function painted(grime: number) {
  const m = toon({ grime, after: 'if (max(vColor.r, max(vColor.g, vColor.b)) > 1.) o = vColor.rgb;' })
  m.vertexColors = true
  return m
}
