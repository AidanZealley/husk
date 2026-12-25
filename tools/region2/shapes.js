// Shared by the three sketches of region 2. They are only pictures: none of this is in the game.
import * as THREE from 'three'
import { additive, NOISE, shared, toon } from '../../src/render/materials'
import { R, rng, U } from '../../src/render/view'

const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8)
const GEO = { box: new THREE.BoxGeometry(1, 1, 1), cyl: CYL, cone: new THREE.CylinderGeometry(0.16, 0.5, 1, 6), spike: new THREE.ConeGeometry(0.5, 1, 5), ball: new THREE.IcosahedronGeometry(0.5, 1), rock: new THREE.IcosahedronGeometry(0.5, 0) }
const UP = new THREE.Vector3(0, 1, 0)
export const v = (x, y, z) => new THREE.Vector3(x, y, z)

/** Solid shapes in any frame, drawn with one mesh for each kind. */
export class Pile {
  items = {}
  frame = new THREE.Matrix4()
  constructor(seed) { this.random = rng(seed) }
  /** Everything added until the next call stands here, turned by `yaw`. */
  at(x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0, size = 1) {
    this.frame.compose(v(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), v(size, size, size))
    return this
  }
  put(kind, x, y, z, w, h, d, color, rot = [0, 0, 0], vary = 0.22) {
    const m = new THREE.Matrix4().compose(v(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), v(w, h, d)).premultiply(this.frame)
    ;(this.items[kind] ??= []).push({ m, c: new THREE.Color(color).multiplyScalar(1 + (this.random() - 0.5) * vary) })
    return this
  }
  box(...a) { return this.put('box', ...a) }
  cyl(...a) { return this.put('cyl', ...a) }
  spike(...a) { return this.put('spike', ...a) }
  /** Segments along points, thinning from `r0` to `r1`. */
  tube(points, r0, r1, color, kind = 'cyl', over = 1.12) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]]
      const dir = b.clone().sub(a)
      const long = dir.length()
      const r = r0 + ((r1 - r0) * (i - 0.5)) / (points.length - 1)
      const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()), v(r * 2, long * over, r * 2)).premultiply(this.frame)
      ;(this.items[kind] ??= []).push({ m, c: new THREE.Color(color).multiplyScalar(1 + (this.random() - 0.5) * 0.2) })
    }
    return this
  }
  /** Where a point of the current frame is in the world. */
  world(x, y, z) { return v(x, y, z).applyMatrix4(this.frame) }
  into(scene, material, shadow = true) {
    for (const [kind, all] of Object.entries(this.items)) {
      const im = new THREE.InstancedMesh(GEO[kind], material, all.length)
      all.forEach(({ m, c }, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c) })
      im.castShadow = im.receiveShadow = shadow
      im.frustumCulled = false
      scene.add(im)
    }
  }
}
/** Points on a smooth line through a few. */
export const curve = (points, n = 10) => new THREE.CatmullRomCurve3(points).getPoints(n)
/** Bright enough to bloom. Shapes keep their own colour times `power`. */
export const glowing = (power) => new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power) })
/** Seen by nothing but the sun. */
export const unseen = () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })

export function sun(scene, color, power, dir) {
  const l = new THREE.DirectionalLight(color, power)
  l.position.set(...dir).normalize().multiplyScalar(40)
  l.castShadow = true
  l.shadow.mapSize.set(2048, 2048)
  Object.assign(l.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 })
  l.shadow.bias = -0.0008
  l.shadow.normalBias = 0.03
  scene.add(l)
}
export function lamp(scene, color, power, x, y, z, reach) {
  const l = new THREE.PointLight(color, power, reach, 1.4)
  l.position.set(x, y, z)
  scene.add(l)
}

/** A shaft of light that ends on the floor at a point, leaning `lean` across the screen for each metre up it. */
export function shafts(scene, list, color, power) {
  const [C, light] = [new THREE.Color(color), []]
  const m = additive(`uniform vec3 c; void main(){ float x=1.-abs(vUv.x*2.-1.); float d=.7+.6*vn(vec2(vUv.x*6.+vI.x*9.,vUv.y*5.-uTime*.2));
    gl_FragColor=vec4(c*d*vI.y,smoothstep(0.,.6,x)*smoothstep(0.,.14,vUv.y)*(.35+.65*vUv.y)); }`, { c: { value: C.multiplyScalar(power) } })
  m.depthTest = false
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m, list.length)
  list.forEach(([x, z, w, h, lean, k = 1], i) => {
    const up = U.clone().addScaledVector(R, lean)
    const f = v(0, 0, 0).crossVectors(R, U).normalize()
    im.setMatrixAt(i, new THREE.Matrix4().makeBasis(R.clone().multiplyScalar(w), up.multiplyScalar(h), f).setPosition(x, 0.1, z))
    im.setColorAt(i, new THREE.Color(i * 0.37 % 1, k, 0))
  })
  im.frustumCulled = false
  im.renderOrder = 5
  im.layers.set(1)
  light.push(im)
  scene.add(im)
}
/** Puffs that rise and thin out. */
export function steam(scene, list, color, power) {
  const m = additive(`uniform vec3 c; void main(){ vec2 q=vUv*2.-1.; float t=uTime*.25+vI.x*7.; q.x+=(vn(vec2(q.y*1.7-t*2.,t))-.5)*.8;
    float n=fbm(vec2(q.x*1.6+vI.x*5.,q.y*1.5-t*2.4)); float f=smoothstep(.3,.62,n)*(1.-smoothstep(.45,1.,length(q*vec2(1.15,1.))));
    gl_FragColor=vec4(c,floor(f*4.+.5)/4.*.8); }`, { c: { value: new THREE.Color(color).multiplyScalar(power) } })
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), m, list.length)
  const f = v(0, 0, 0).crossVectors(R, U).normalize()
  list.forEach(([x, y, z, w, h, lean = 0], i) => {
    im.setMatrixAt(i, new THREE.Matrix4().makeBasis(R.clone().multiplyScalar(w), U.clone().addScaledVector(R, lean).multiplyScalar(h), f).setPosition(x, y, z))
    im.setColorAt(i, new THREE.Color(i * 0.37 % 1, 0, 0))
  })
  im.frustumCulled = false
  im.renderOrder = 4
  scene.add(im)
}
export { additive, NOISE, shared, toon }
