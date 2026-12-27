import * as THREE from 'three'
import type { Vec } from '../sim/math'
import { DUST } from './dust'
import { additive } from './materials'
import { smooth, span } from './rig'
import { Many } from './spells/many'
import { F, R, U } from './view'

/**
 * How a hero leaves a delve and comes home: they sink into a pool of light and rise from it as dust, and the same dust comes down and is them again.
 * Both are drawn from nothing but how long ago it began, so there is nothing to start, stop or clear.
 */

/** Seconds from falling to being taken apart, how long that takes, and how long being put together does. */
export const [LIES, PARTS, FORMS] = [1.1, 1.7, 1.5]
/** Seconds after waking until they get up off their knees. */
export const KNEELS = 1.35
const GRAINS = 220
/** How deep a hero has to be to be out of sight, on their feet or lying. */
const DEEP = 2.1
const [M, P, W] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]
/** Numbers of its own for each grain, the same every time. */
const own = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

export class Passing {
  readonly group = new THREE.Group()
  private many: Many
  private pool: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>

  constructor() {
    this.many = new Many(new THREE.PlaneGeometry(1, 1), additive(`uniform vec3 c; void main(){ float r=length(vUv-.5)*2.; float f=step(r,.5)+max(0.,1.-r)*.5; if(f<.05) discard;
      gl_FragColor=vec4(mix(c*1.3,vec3(2.4),step(r,.4)),min(1.,f)*vI.x); }`, { c: { value: new THREE.Color(DUST) } }), GRAINS, 6)
    // A disc that opens and closes, with a bright broken rim.
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 c; uniform float p; void main(){
      float r=length(vP.xz), t=atan(vP.x,vP.z), R=1.55*p; if(r>R||p<.02) discard;
      float rim=step(R-.1-.05*sin(t*5.+uTime*3.),r); gl_FragColor=vec4(c*(rim>.5?2.4:1.),rim>.5?1.:.3*p*(1.-.5*r/R)); }`, { c: { value: new THREE.Color(DUST) }, p: { value: 0 } }))
    this.pool.renderOrder = 1
    this.group.add(this.many.mesh, this.pool)
  }

  /** How far under the floor the hero is, `gone` seconds after they began to be taken apart or `back` seconds after they began to be put together. Null is neither. */
  draw(at: Vec, gone: number | null, back: number | null) {
    this.many.begin()
    const t = gone ?? back
    const long = gone === null ? FORMS : PARTS
    const on = t !== null && t < long + 0.6
    this.pool.visible = on
    if (on) {
      const k = t / long
      this.pool.position.set(at.x, 0.15, at.z)
      this.pool.material.uniforms.p.value = gone === null ? 1 - smooth(span(k, 0.75, 1.25)) : smooth(span(k, 0, 0.2)) * (1 - smooth(span(k, 0.85, 1.2)))
      for (let i = 0; i < GRAINS; i++) {
        // Each has a share of the time to itself. Going home is the same way backwards.
        const u = span(k, own(i, 0) * 0.62, own(i, 0) * 0.62 + 0.42)
        if (u <= 0 || u >= 1) continue
        const up = gone === null ? 1 - u : u
        const [turn, out] = [own(i, 1) * 6.283 + up * 2.2, (0.15 + own(i, 2) * 0.75) * (1 - up * 0.45) + up * up * own(i, 3) * 1.3]
        P.set(at.x + Math.sin(turn) * out, 0.2 + own(i, 4) * 0.9 + up ** 1.7 * 6, at.z + Math.cos(turn) * out)
        const s = (0.13 + own(i, 5) * 0.22) * (1 - 0.4 * up)
        this.many.add(M.makeBasis(R, U, F).scale(W.set(s, s, s)).setPosition(P), Math.min(1, (1 - up) * 3, up * 9))
      }
    }
    this.many.end()
    return gone !== null ? DEEP * 0.45 * smooth(span(gone / PARTS, 0.1, 0.65)) : back !== null ? DEEP * (1 - smooth(span(back / FORMS, 0.3, 0.85))) : 0
  }
}
