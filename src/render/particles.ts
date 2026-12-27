import * as THREE from 'three'
import { shared } from './materials'

const COUNT = 320

/** Thrown debris. The script writes each spark once, when it is thrown, and the shader works out where it is now. */
export class Sparks {
  readonly mesh: THREE.Mesh
  private start = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4) // position, time thrown
  private speed = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4) // velocity, size
  private tint = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4) // colour, seconds to live
  private next = 0

  constructor() {
    const g = new THREE.InstancedBufferGeometry()
    const box = new THREE.BoxGeometry(1, 1, 1)
    g.setIndex(box.index).setAttribute('position', box.attributes.position)
    g.setAttribute('start', this.start).setAttribute('speed', this.speed).setAttribute('tint', this.tint)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime },
      vertexShader: `attribute vec4 start, speed, tint; uniform float uTime; varying vec3 vC;
        const float FLOOR = .05, FALL = 14.;
        void main(){
          float t = uTime - start.w, left = tint.w - t;
          vec3 at = start.xyz, v = speed.xyz;
          at.y = max(at.y, FLOOR);
          // Whole flights from one bounce to the next, then the unfinished one.
          for (int i = 0; i < 4; i++) {
            float flight = (v.y + sqrt(v.y*v.y + 2.*FALL*(at.y - FLOOR))) / FALL;
            if (t < flight) break;
            at.xz += v.xz * flight; at.y = FLOOR;
            v = vec3(v.x*.7, (FALL*flight - v.y)*.4, v.z*.7);
            t -= flight;
          }
          at += v*t; at.y = max(FLOOR, at.y - .5*FALL*t*t);
          vC = tint.rgb;
          #ifdef TREADS
            at.y+=floorAt(at.xz);
          #endif
          gl_Position = projectionMatrix*viewMatrix*vec4(at + position*speed.w*clamp(left*5., 0., 1.), 1.); }`,
      fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }',
    }))
    this.mesh.frustumCulled = false
  }

  burst(x: number, y: number, z: number, n: number, color: string, power: number, dx: number, dz: number, size: number) {
    const c = new THREE.Color(color).multiplyScalar(2.2)
    for (let i = 0; i < n; i++) {
      const k = this.next++ % COUNT
      const a = Math.random() * 6.28
      const v = power * (0.3 + Math.random())
      const life = 0.3 + Math.random() * 0.45
      this.start.setXYZW(k, x, y, z, shared.uTime.value)
      this.speed.setXYZW(k, Math.cos(a) * v + dx * power, 1 + Math.random() * power, Math.sin(a) * v + dz * power, size * (0.5 + Math.random()))
      if (size < 0.2 && Math.random() < 0.3) this.tint.setXYZW(k, 2.4, 2.4, 2.4, life)
      else this.tint.setXYZW(k, c.r, c.g, c.b, life)
    }
    this.start.needsUpdate = this.speed.needsUpdate = this.tint.needsUpdate = true
  }
}

/** Dust or embers in the air, wherever the view goes. */
export function motes(color: string, rise: number) {
  const n = 170
  const p = new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 9 : (Math.random() - 0.5) * 30))
  const m = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)),
    new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, c: { value: new THREE.Color(color).multiplyScalar(1.6) } },
      vertexShader: `uniform float uTime; void main(){
        float i = float(gl_VertexID); vec3 p = position;
        p.y = mod(p.y + ${rise.toFixed(2)}*uTime*(.6 + mod(i, 7.)*.12), 9.);
        p.x -= cos(uTime*.7 + i)*.34;
        // Round the spot on the floor that is looked at, each coming in on one side as it leaves the other.
        vec3 f = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); vec2 at = cameraPosition.xz - f.xz*cameraPosition.y/f.y;
        p.xz = mod(p.xz - at + 15., 30.) - 15. + at;
        gl_PointSize = 1.; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); }',
    }),
  )
  m.frustumCulled = false
  return m
}
