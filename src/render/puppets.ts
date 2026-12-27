import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Many jointed bodies of one kind in a single draw call. The geometry holds a copy of the model for every body there is
 * room for, each copy following its own row of joints. All rows are written afresh every frame, so nothing is remembered here.
 */
export class Puppets {
  private count = 0
  private readonly mesh: THREE.SkinnedMesh
  private readonly rows: Float32Array
  private readonly joints: THREE.DataTexture
  private readonly vertices: number

  constructor(private readonly parts: THREE.BufferGeometry[], material: THREE.Material, private readonly room: number) {
    const model = mergeGeometries(parts)
    this.vertices = model.attributes.position.count
    const geometry = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(model.attributes)) {
      const all = new Float32Array(a.array.length * room)
      for (let i = 0; i < room; i++) all.set(a.array, i * a.array.length)
      geometry.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize))
    }
    // Every vertex follows exactly one joint.
    const follow = new Uint16Array(this.vertices * room * 4)
    const weight = new Uint8Array(follow.length)
    let v = 0
    for (let body = 0; body < room; body++)
      parts.forEach((p, i) => { for (let n = p.attributes.position.count; n--; v += 4) { follow[v] = body * parts.length + i; weight[v] = 1 } })
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(follow, 4))
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))

    this.rows = new Float32Array(parts.length * 16 * room)
    this.joints = new THREE.DataTexture(this.rows, parts.length * 4, room, THREE.RGBAFormat, THREE.FloatType)
    // Joints are written straight into the texture, so there are no bone objects for three to gather them from.
    const skeleton = new THREE.Skeleton()
    skeleton.boneMatrices = this.rows
    skeleton.boneTexture = this.joints
    skeleton.update = () => {}
    this.mesh = new THREE.SkinnedMesh(geometry, material)
    this.mesh.bind(skeleton, new THREE.Matrix4())
    this.mesh.frustumCulled = false
    // Without this three works one out from every joint. It is only used for sorting.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20)
    this.mesh.castShadow = this.mesh.receiveShadow = true
  }

  addTo(scene: THREE.Scene) {
    scene.add(this.mesh)
    return this
  }

  clear() {
    this.count = 0
  }

  /** Claims the next body, all of whose parts are missing until they are set. Returns -1 when there is no room. */
  add() {
    if (this.count >= this.room) return -1
    const size = this.parts.length * 16
    this.rows.fill(0, this.count * size, (this.count + 1) * size)
    return this.count++
  }

  /** The bottom row of a joint's matrix is unused, so it carries four numbers for the shader: `flash`, `heat`, `burn` and `tier`, which is how finely it is made (`tiers.ts`). */
  set(body: number, part: number, at: THREE.Matrix4, flash: number, heat: number, burn: number, tier = 0) {
    const o = (body * this.parts.length + part) * 16
    this.rows.set(at.elements, o)
    this.rows[o + 3] = flash
    this.rows[o + 7] = heat
    this.rows[o + 11] = burn
    this.rows[o + 15] = tier
  }

  /** Call once all bodies are set. */
  flush() {
    this.mesh.visible = this.count > 0
    this.mesh.geometry.setDrawRange(0, this.count * this.vertices)
    this.joints.needsUpdate = this.count > 0
  }
}
/** GLSL for the vertex shader of a puppet's material: the numbers given to `set`. */
export const PUPPET_STATE = 'vec4(boneMatX[0].w, boneMatX[1].w, boneMatX[2].w, boneMatX[3].w)'
