import * as THREE from 'three'

const NONE = new THREE.Matrix4().makeScale(0, 0, 0)

/** A fixed number of one thing, each with three numbers for its shader (`vI`). It is filled afresh for every picture, between `begin` and `end`, and never makes anything after the first. */
export class Many {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private n = 0

  constructor(shape: THREE.BufferGeometry, material: THREE.ShaderMaterial, private most: number, order: number) {
    this.mesh = new THREE.InstancedMesh(shape, material, most)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = order
    this.mesh.setColorAt(0, new THREE.Color(0, 0, 0))
    for (let i = 0; i < most; i++) this.mesh.setMatrixAt(i, NONE)
  }
  begin() { this.n = 0 }
  add(at: THREE.Matrix4, a: number, b = 0, c = 0) {
    if (this.n >= this.most) return
    this.mesh.setMatrixAt(this.n, at)
    this.mesh.instanceColor!.setXYZ(this.n++, a, b, c)
  }
  end() {
    this.mesh.count = this.n
    this.mesh.visible = this.n > 0
    if (this.n) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true
  }
}
