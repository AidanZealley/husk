import * as THREE from 'three'
import { additive, toon } from './materials'
import { R, rng, U } from './view'

/** Collects boxes and emits a single instanced mesh. */
export class Blocks {
  private items: { m: THREE.Matrix4; c: THREE.Color }[] = []
  private random: () => number
  constructor(seed: number) {
    this.random = rng(seed)
  }

  add(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, rot: [number, number, number] = [0, 0, 0], jitter = 0) {
    const j = () => (this.random() - 0.5) * jitter
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x + j(), y, z + j()),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0] + j() * 0.5, rot[1] + j(), rot[2] + j() * 0.5, 'YXZ')),
      new THREE.Vector3(sx * (1 + j()), sy, sz * (1 + j())),
    )
    this.items.push({ m, c: new THREE.Color(color).multiplyScalar(1 + (this.random() - 0.5) * 0.28) })
    return this
  }

  /** A pointed arch standing at (x,z), opening along its local z axis. */
  arch(x: number, z: number, yaw: number, width: number, height: number, thick: number, color: string, inset = 0) {
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw))
    const half = width / 2
    const spring = height - width * 0.87
    const put = (u: number, y: number, len: number, lean: number) => {
      const p = new THREE.Vector3(x, y, z).addScaledVector(right, u).addScaledVector(fwd, inset)
      this.add(p.x, p.y, p.z, thick, len, thick, color, [0, yaw, lean])
    }
    for (const side of [-1, 1]) {
      const n = Math.max(1, Math.round(spring / 1.1))
      for (let i = 0; i < n; i++) put(side * half, ((i + 0.5) * spring) / n, (spring / n) * 0.985, 0)
      // Each side is an arc centred on the opposite springing point, which is what makes it gothic.
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6) * (Math.PI / 3)
        put(side * (width * Math.cos(a) - half), spring + width * Math.sin(a), (width * Math.PI) / 18 + 0.04, side * a)
      }
    }
    return this
  }

  pillar(x: number, z: number, height: number, size: number, color: string) {
    const r = this.random
    this.add(x, 0.18, z, size * 1.7, 0.36, size * 1.7, color)
    this.add(x, 0.5, z, size * 1.35, 0.3, size * 1.35, color)
    let y = 0.65
    while (y < height) {
      const h = 0.4 + r() * 0.5
      this.add(x, y + h / 2, z, size, h, size, color, [0, 0, 0], 0.09)
      y += h
    }
    if (r() > 0.4) this.add(x, y + 0.15, z, size * 1.4, 0.3, size * 1.4, color, [0, 0, 0], 0.06)
    return this
  }

  rubble(x: number, z: number, spread: number, n: number, color: string) {
    const r = this.random
    for (let i = 0; i < n; i++) {
      const s = 0.12 + r() * r() * 0.7
      this.add(x + (r() - 0.5) * spread, s * 0.3, z + (r() - 0.5) * spread, s, s * 0.7, s * 1.2, color, [r() * 0.5, r() * 6, r() * 0.5])
    }
    return this
  }

  mesh(material: THREE.Material) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, this.items.length)
    this.items.forEach(({ m, c }, i) => {
      im.setMatrixAt(i, m)
      im.setColorAt(i, c)
    })
    im.castShadow = im.receiveShadow = true
    im.frustumCulled = false
    return im
  }
}

const LEAF_HEAD = 'attribute vec3 aNormal; attribute float aRot;'

/** Leaf clumps: camera-facing cards that take their shading normal from the clump's sphere. */
export function foliage(clumps: { p: THREE.Vector3; r: number }[], color: string, seed: number, density = 90, leaf = 0.2, behind?: { player: THREE.IUniform; cut: string }) {
  const random = rng(seed)
  const n = clumps.reduce((t, c) => t + Math.round(density * c.r * c.r), 0)
  const shape = new THREE.Shape([[-1, -0.1], [-0.2, 0.55], [1, 0.1], [0.1, -0.5]].map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ShapeGeometry(shape)
  const normals = new Float32Array(n * 3)
  const rots = new Float32Array(n)
  const im = new THREE.InstancedMesh(g, toon({
    outline: false,
    double: true,
    fragmentHead: behind && 'uniform vec3 player,uR,uU;',
    after: behind?.cut,
    vertexHead: LEAF_HEAD,
    normal: 'vec3 objectNormal = aNormal;',
    vertex: `float q = aRot + sin(uTime*1.3 + io.x*.8 + io.z*.6)*.22;
      vec2 lp = mat2(cos(q), sin(q), -sin(q), cos(q)) * position.xy;
      transformed = uR*lp.x + uU*lp.y;`,
  }, behind && { player: behind.player }), n)
  const m = new THREE.Matrix4()
  const c = new THREE.Color()
  let i = 0
  for (const clump of clumps) {
    const count = Math.round(density * clump.r * clump.r)
    for (let k = 0; k < count; k++, i++) {
      const d = new THREE.Vector3().randomDirection()
      const z = random() * 2 - 1
      const a = random() * Math.PI * 2
      d.set(Math.sqrt(1 - z * z) * Math.cos(a), z, Math.sqrt(1 - z * z) * Math.sin(a))
      const s = leaf * (0.7 + random() * 0.7)
      m.makeScale(s, s, s).setPosition(d.x * clump.r + clump.p.x, d.y * clump.r * 0.82 + clump.p.y, d.z * clump.r + clump.p.z)
      im.setMatrixAt(i, m)
      im.setColorAt(i, c.set(color).multiplyScalar(0.8 + random() * 0.4))
      normals.set([d.x, d.y, d.z], i * 3)
      rots[i] = random() * 6.28
    }
  }
  g.setAttribute('aNormal', new THREE.InstancedBufferAttribute(normals, 3))
  g.setAttribute('aRot', new THREE.InstancedBufferAttribute(rots, 1))
  im.castShadow = true
  im.frustumCulled = false
  return im
}

/** Grass shares the ground's normal and albedo so only its silhouette shows, as in the reference shots. */
export function grass(points: [number, number, number][], albedo: string, seed: number) {
  const random = rng(seed)
  const pos: number[] = []
  for (let b = 0; b < 3; b++) {
    const x = (b - 1) * 0.09
    const lean = (b - 1) * 0.1
    const h = b === 1 ? 0.42 : 0.3
    pos.push(...[x - 0.03, 0, x + 0.03, 0, x + lean, h].flatMap((v, i, a) => (i % 2 ? [] : [R.x * v, a[i + 1], R.z * v])))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 27 }, (_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  const im = new THREE.InstancedMesh(g, toon({
    outline: false,
    double: true,
    normal: 'vec3 objectNormal = vec3(0.,1.,0.);',
    vertex: 'transformed.xz += (sin(uTime*1.6 + io.x*.7 + io.z*.9)*.16 + sin(uTime*3.1+io.x*2.)*.05) * position.y;',
    albedo: `${albedo} c *= 1. + smoothstep(0.,.45,fract(vW.y+.02))*.28;`,
  }), points.length)
  const m = new THREE.Matrix4()
  points.forEach(([x, y, z], i) => {
    const s = 0.7 + random() * 0.8
    im.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z))
  })
  im.receiveShadow = true
  im.frustumCulled = false
  im.renderOrder = 3 // after the hidden-hero outline, so grass never triggers it
  return im
}

export function flame(size: number, colors: [string, string, string], power = 2.2) {
  const u = Object.fromEntries(colors.map((c, i) => [`c${i}`, { value: new THREE.Color(c).multiplyScalar(power) }]))
  const m = additive(`uniform vec3 c0,c1,c2; void main(){
      vec2 p=vec2(vUv.x*2.-1., vUv.y);
      p.x += (vn(vec2(p.y*3.-uTime*3.2,uTime*.7))-.5)*p.y*1.5;
      float w=(1.-p.y)*sqrt(max(p.y,0.))*1.9*(.75+.5*vn(vec2(uTime*2.,p.y*4.-uTime*4.)));
      float f=w-abs(p.x);
      if(f<.0) discard;
      gl_FragColor=vec4(f>.42?c2:f>.2?c1:c0,1.); }`, u, true)
  m.blending = THREE.NoBlending
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.9).translate(0, size * 0.8, 0), m)
  mesh.frustumCulled = false
  return mesh
}
