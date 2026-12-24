import * as THREE from 'three'
import { shine } from './finish'
import { additive, shared } from './materials'

const MOTES = 72
const [A, B, P] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/**
 * What rises from a highly tempered hero: sparks off the weapon from 7, and off all of them at 9, over a pool of light. It only adds
 * light, and the pool is drawn before attack warnings, so those always win. The flames round the hero are in `pipeline.ts`.
 */
export class Shine {
  private motes: THREE.Mesh
  /** Where each mote set off and when, written once as it does. The shader works out the rest. */
  private born = new THREE.InstancedBufferAttribute(new Float32Array(MOTES * 4).fill(-99), 4)
  private next = 0
  private owed = 0
  private pool: THREE.Mesh

  constructor(scene: THREE.Scene) {
    const add = <M extends THREE.Mesh>(m: M, order: number) => {
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
      return m
    }
    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    g.setIndex(quad.index).setAttribute('position', quad.attributes.position).setAttribute('born', this.born)
    const m = additive('varying float vLeft; uniform vec3 uTint; void main(){ gl_FragColor=vec4(mix(uTint*2.2,vec3(2.6),step(.62,vLeft)),step(.02,vLeft)); }', shine)
    m.vertexShader = `attribute vec4 born; uniform float uTime; uniform vec3 uR,uU; varying float vLeft;
      void main(){
        float t=uTime-born.w, own=fract(born.x*7.3+born.w*3.1); vLeft=clamp(1.-t/(.8+own*.7),0.,1.);
        vec3 at=born.xyz+vec3(sin(t*3.+own*6.)*.09,t*(.5+own*.7),cos(t*2.6+own*9.)*.09);
        gl_Position=projectionMatrix*viewMatrix*vec4(at+(uR*position.x+uU*position.y)*(.035+.06*own)*min(1.,vLeft*2.5),1.); }`
    this.motes = add(new THREE.Mesh(g, m), 4)

    this.pool = add(new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 uTint; void main(){
        float r=length(vP.xz)/1.9, a=atan(vP.x,vP.z);
        float rays=smoothstep(.35,.9,vn(vec2(a*3.2+uTime*.35,r*2.-uTime*.5))) ;
        float f=(1.-r)*(.35+.65*rays);
        gl_FragColor=vec4(uTint*1.1, f*.26); }`, shine)), 0)
  }

  private spark(x: number, y: number, z: number) {
    this.born.setXYZW(this.next++ % MOTES, x, y, z, shared.uTime.value)
  }

  /** `hand` is the joint that holds the weapon and `height` how tall the hero stands. */
  update(x: number, z: number, hand: THREE.Object3D, height: number, shown: boolean, dt: number) {
    const temper = shown ? shine.uTemper.value : 0
    this.motes.visible = temper >= 7
    this.pool.visible = temper >= 9
    if (temper < 7) return
    hand.updateWorldMatrix(true, false)
    A.set(0, 0, 0.3).applyMatrix4(hand.matrixWorld)
    B.set(0, 0, 1.92).applyMatrix4(hand.matrixWorld)
    this.pool.position.set(x, 0.14, z)

    this.owed = Math.min(6, this.owed + dt * [16, 24, 40][temper - 7])
    for (; this.owed >= 1; this.owed--) {
      if (temper === 9 && Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2
        const r = 0.35 + Math.random() * 0.6
        this.spark(x + Math.sin(a) * r, Math.random() * height * 0.6, z + Math.cos(a) * r)
      } else {
        P.lerpVectors(A, B, Math.random())
        this.spark(P.x, P.y, P.z)
      }
      this.born.needsUpdate = true
    }
  }
}
