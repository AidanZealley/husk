import * as THREE from 'three'
import { type Frame, place } from './frame'
import type { Joints } from './gear'
import { additive, decal, shared } from './materials'
import type { Lit, TEMPER } from './temper'
import { F } from './view'

type Place = [joint: 'head' | 'chest' | 'hips' | 'hand' | 'foreL' | 'foreR' | 'shinL' | 'shinR', x: number, y: number, z: number]
/** Where stars flash and smoke peels off. Places on the hero's joints, never on one set's shapes, so any set and any body can use them. */
const PLATES: Place[] = [
  ['head', 0, .134, .06], ['chest', .291, .485, .062], ['chest', -.291, .485, .062],
  ['chest', 0, .368, .185], ['hand', 0, 0, 1.3], ['hand', 0, 0, 1.75],
  ['foreL', 0, .06, .175], ['foreR', 0, .06, .175], ['shinL', 0, .09, .15], ['shinR', 0, .09, .15],
]
const VENTS: Place[] = [
  ['head', 0, .132, -.05], ['chest', .29, .5, -.09], ['chest', -.29, .5, -.09],
  ['chest', .14, .32, -.2], ['hips', -.145, -.154, -.19],
]
/** Smoke stays low, clear of the face. */
const CLOAK = VENTS.filter(([joint]) => joint !== 'head')
const pick = (from: Place[]) => from[Math.floor(Math.random() * from.length)]

const [P, V, TIP, WAS] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const GRIP = new THREE.Vector3()

/** A fixed number of one kind of light, in one draw. Each is written once, when it appears, and the shader works out the rest. */
class Pool {
  readonly mesh: THREE.Mesh
  private born: THREE.InstancedBufferAttribute
  private drift: THREE.InstancedBufferAttribute
  private next = 0
  private owed = 0
  /** `place` is GLSL that finds `at`, given the age `t`, the birthplace `born`, its speed `drift` and a number `own` of its own. */
  constructor(private count: number, shape: THREE.BufferGeometry, m: THREE.ShaderMaterial, place: string) {
    this.born = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(-99), 4)
    this.drift = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    const g = new THREE.InstancedBufferGeometry().setIndex(shape.index).setAttribute('position', shape.attributes.position).setAttribute('uv', shape.attributes.uv).setAttribute('born', this.born).setAttribute('drift', this.drift)
    m.vertexShader = `attribute vec4 born; attribute vec3 drift; uniform float uTime; uniform vec3 uR,uU; varying float vLeft,vOwn; varying vec2 vUv;
      void main(){ vUv=uv; float t=uTime-born.w, own=fract(born.w*7.13+born.x*3.7); vOwn=own; vec3 at=born.xyz; ${place}
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(at,1.); }`
    this.mesh = new THREE.Mesh(g, m)
  }
  /** Adds as many as are due at this many a second. `where` leaves the place of each in P and its speed in V. */
  emit(perSecond: number, dt: number, where: () => void) {
    this.mesh.visible = perSecond > 0
    if (!perSecond) return
    this.owed = Math.min(5, this.owed + dt * perSecond)
    for (; this.owed >= 1; this.owed--) {
      V.set(0, 0, 0)
      where()
      const i = this.next++ % this.count
      this.born.setXYZW(i, P.x, P.y, P.z, shared.uTime.value)
      this.drift.setXYZ(i, V.x, V.y, V.z)
      this.born.needsUpdate = this.drift.needsUpdate = true
    }
  }
}
const FACING = 'at+=(uR*position.x+uU*position.y)*size;'
const HEAD = 'varying float vLeft,vOwn; uniform vec3 uTint;'

/**
 * The loose light of a tempered hero: stars that flash off the plates, sparks and dim smoke that lift off them, and a pool of
 * light underfoot. The smoke and the pool are drawn before attack warnings, so those always win.
 */
export class Shine {
  private stars: Pool
  private sparks: Pool
  private smoke: Pool
  private pool: THREE.Mesh

  constructor(scene: THREE.Object3D, lit: Lit) {
    this.stars = new Pool(12, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){
        vec2 p=abs(vUv*2.-1.); float f=1.-(p.x+p.y)-9.*min(p.x,p.y);
        if(f<0.) discard; gl_FragColor=vec4(mix(uTint*1.5+.5,vec3(2.8),step(.3,f)),1.); }`, lit),
      `vLeft=clamp(1.-t/.42,0.,1.); float size=.42*sin(3.14*vLeft); ${FACING}`)
    /** White-hot, then the set's own colour, then a dull ember that flickers out. */
    this.sparks = new Pool(420, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){
        float flicker=.45+.55*step(.3,h21(vec2(floor(uTime*15.),vOwn*91.)));
        gl_FragColor=vec4(vLeft>.75?vec3(2.4):uTint*(.35+2.6*vLeft)*flicker,step(.02,vLeft)); }`, lit),
      `float life=.7+own*1.3; vLeft=clamp(1.-t/life,0.,1.); float wander=.05+.16*t;
        at+=vec3(sin(t*4.+own*50.)*wander,t*(.45+own*.85),cos(t*3.3+own*80.)*wander)+drift*.3*(1.-exp(-t*3.5));
        float size=own>.85?.07:.042; ${FACING}`)
    /** Soft and dim, with no edge or bright part, or it reads as flame. */
    this.smoke = new Pool(44, new THREE.PlaneGeometry(2, 2), decal(`${HEAD} void main(){
        vec2 p=vUv*2.-1.; float f=smoothstep(1.,0.,length(p)), n=fbm(p*1.7+vOwn*60.+vec2(0.,-uTime*.25));
        gl_FragColor=vec4(uTint*.3+.03, min(.8,f*smoothstep(.2,.7,n)*1.5)*vLeft); }`, lit),
      `float life=2.+own; vLeft=clamp(1.-t/life,0.,1.)*min(1.,t*4.);
        at+=uU*t*(.24+.2*own)+drift*.14*(1.-exp(-t*3.)); float size=.3+.42*sqrt(max(0.,t)); ${FACING}`)
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 uTint; uniform float uPool; void main(){
        float r=length(vP.xz)/1.9, a=atan(vP.x,vP.z);
        float rays=smoothstep(.35,.9,vn(vec2(a*3.2+uTime*.35,r*2.-uTime*.5)));
        gl_FragColor=vec4(uTint*1.1,(1.-r)*(.35+.65*rays)*uPool); }`, lit))

    // Attack warnings are at 0.
    for (const [m, order] of [[this.pool, -2], [this.smoke.mesh, -1], [this.sparks.mesh, 4], [this.stars.mesh, 4]] as const) {
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
    }
  }

  update({ x, z, vx, vz }: { x: number; z: number; vx: number; vz: number }, joints: Joints | Omit<Joints, 'skirt' | 'move'>, frame: Frame, { sparks, smoke, stars, pool }: (typeof TEMPER)[1], dt: number) {
    const on = ([joint, ...at]: Place) => place(frame, joint, P.set(...at)).applyMatrix4(joints[joint].matrixWorld)
    this.pool.visible = pool > 0
    this.pool.position.set(x, 0.14, z)
    // How fast the weapon's tip is moving decides how much it sheds and how far that is flung.
    let swing = 0
    if (sparks && dt > 0) {
      joints.hand.updateWorldMatrix(true, false)
      GRIP.set(0, 0, 0.35).applyMatrix4(joints.hand.matrixWorld)
      WAS.copy(TIP)
      TIP.set(0, 0, 1.85).applyMatrix4(joints.hand.matrixWorld)
      WAS.subVectors(TIP, WAS).divideScalar(dt)
      // A hero who has only just appeared did not swing across the world to get there.
      if (WAS.length() > 60) WAS.set(0, 0, 0)
      swing = Math.min(1, WAS.length() / 12)
    }
    const shed = (from: Place[], fling: number) => {
      if (Math.random() < 0.2 + swing * 0.6) {
        const k = Math.random()
        P.lerpVectors(GRIP, TIP, k)
        V.copy(WAS).multiplyScalar(k).clampLength(0, fling)
      } else {
        on(pick(from))
        V.set(vx, 0, vz).clampLength(0, fling)
      }
      // Behind the hero, so it is never in front of them.
      P.addScaledVector(F, 0.3)
    }
    this.sparks.emit(sparks * (1 + swing), dt, () => {
      shed(Math.random() < 0.5 ? VENTS : PLATES, 4)
      P.x += (Math.random() - 0.5) * 0.24
      P.y += (Math.random() - 0.5) * 0.24
      P.z += (Math.random() - 0.5) * 0.24
    })
    this.smoke.emit(smoke, dt, () => shed(CLOAK, 1.5))
    // Stars go where the hero goes, and stand in front of them.
    this.stars.mesh.position.set(x, 0, z)
    this.stars.emit(stars, dt, () => {
      on(pick(PLATES)).addScaledVector(F, -1.2)
      P.x -= x
      P.z -= z
    })
  }
}
