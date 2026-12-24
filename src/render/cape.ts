import * as THREE from 'three'
import { toon } from './materials'

type V = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const ROWS = 8
const LINK = 0.185
/** A cloak that hangs in world space, so it lags, swings through and settles by itself. */
export class Cape {
  readonly material = toon({ double: true })
  private mesh: THREE.Mesh
  private now: V[][] = [0, 1, 2].map(() => Array.from({ length: ROWS }, () => v()))
  private old: V[][] = this.now.map((c) => c.map((p) => p.clone()))
  private ready = false

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 2, ROWS - 1), this.material)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    scene.add(this.mesh)
  }

  update(a: V, b: V, back: V, dt: number, t: number) {
    const tops = [a, a.clone().lerp(b, 0.5).addScaledVector(back, 0.03), b]
    const out = a.clone().sub(b).setY(0).normalize()
    if (!this.ready || this.now[1][0].distanceTo(tops[1]) > 3) {
      this.now.forEach((c, i) => c.forEach((p, r) => { p.copy(tops[i]).addScaledVector(back, r * 0.03); p.y -= r * LINK; this.old[i][r].copy(p) }))
      this.ready = true
    }
    const steps = Math.min(4, Math.max(dt > 0 ? 1 : 0, Math.round(dt * 120)))
    for (let n = 0; n < steps; n++)
      this.now.forEach((c, i) => {
        c[0].copy(tops[i])
        for (let r = 1; r < ROWS; r++) {
          const p = c[r]
          const o = this.old[i][r]
          const vel = p.clone().sub(o).multiplyScalar(0.965).clampLength(0, 0.14)
          o.copy(p)
          p.add(vel)
          p.y -= 0.0017
          p.addScaledVector(back, 0.00035 + 0.00022 * Math.sin(t * 2.6 + r * 0.7 + i))
        }
        for (let pass = 0; pass < 4; pass++) {
          for (let r = 1; r < ROWS; r++) {
            const p = c[r]
            const d = p.clone().sub(c[r - 1])
            p.copy(c[r - 1]).addScaledVector(d.normalize(), LINK)
            // Keep it behind the body and off the floor, flaring toward the hem.
            const lie = p.clone().sub(tops[i]).dot(back)
            const min = 0.02 + r * 0.016
            if (lie < min) p.addScaledVector(back, min - lie)
            if (p.y < 0.07) p.y = 0.07
          }
        }
      })
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < 3; i++) {
        const p = this.now[i][r]
        const flare = (1 - i) * r * 0.022
        pos.setXYZ(r * 3 + i, p.x + out.x * flare, p.y, p.z + out.z * flare)
      }
    pos.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
