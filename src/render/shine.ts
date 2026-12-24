import * as THREE from 'three'
import type { Joints } from './gear'
import { additive, decal, shared } from './materials'
import { lit, type TEMPER } from './temper'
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
 * The loose light of a tempered hero: stars that flash off the plates, wisps of smoke, sparks that rise among them, and a pool of
 * light underfoot. The smoke and the pool are drawn before attack warnings, so those always win.
 */
export class Shine {
  private stars = new Pool(12, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){
      vec2 p=abs(vUv*2.-1.); float f=1.-(p.x+p.y)-9.*min(p.x,p.y);
      if(f<0.) discard; gl_FragColor=vec4(mix(uTint*1.5+.5,vec3(2.8),step(.3,f)),1.); }`, lit),
    `vLeft=clamp(1.-t/.42,0.,1.); float size=.75*sin(3.14*vLeft); ${FACING}`)
  private sparks = new Pool(48, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){ gl_FragColor=vec4(mix(uTint*2.2,vec3(2.6),step(.62,vLeft)),step(.02,vLeft)); }`, lit),
    `vLeft=clamp(1.-t/(1.+own*.9),0.,1.); at+=vec3(sin(t*3.+own*6.)*.13,t*(.55+own*.7),cos(t*2.6+own*9.)*.13)+drift*.12*(1.-exp(-t*4.));
      float size=(.04+.055*own)*min(1.,vLeft*2.5); ${FACING}`)
  /**
   * Each wisp is a ribbon. Its far end left the hero a moment before its near end, from where the hero then was, so a running hero
   * trails streamers and a still one lets off a curl. It rises, curls wider, thins out and is gone.
   */
  private wisps = new Pool(40, new THREE.PlaneGeometry(1, 1, 1, 18), decal(`${HEAD} void main(){
      float x=abs(vUv.x*2.-1.); vec3 c=vOwn<.5?uTint:mix(uTint,vec3(1.),.35);
      // A dark edge keeps it clear on a floor of its own colour.
      gl_FragColor=vec4(x<.38?c*1.7+.08:x<.72?c*.75:uTint*.12, vLeft>.4?.95:vLeft>.18?.75:.5); }`, lit),
    `float s=uv.y, life=1.5+own*.7, lag=.85*s, age=t+lag, rise=.62+.3*own; vLeft=clamp(1.-t/life,0.,1.);
      vec2 flow=vec2(dot(-drift,uR),dot(-drift,uU)+rise), across=normalize(vec2(-flow.y,flow.x));
      float a=own*6.28+age*5.2, wide=.03+.24*smoothstep(0.,1.6,age);
      at+=uU*age*rise-drift*lag+(uR*across.x+uU*across.y)*(sin(a)-sin(own*6.28))*wide;
      vec2 side=flow+across*cos(a)*wide*5.2; side=normalize(vec2(-side.y,side.x));
      float w=(.085+.05*own)*pow(sin(3.1*s+.02),.6)*min(1.,t*6.)*smoothstep(.14,.6,vLeft);
      at+=(uR*side.x+uU*side.y)*(uv.x*2.-1.)*w;`)
  private pool = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 uTint; uniform float uPool; void main(){
      float r=length(vP.xz)/1.9, a=atan(vP.x,vP.z);
      float rays=smoothstep(.35,.9,vn(vec2(a*3.2+uTime*.35,r*2.-uTime*.5)));
      gl_FragColor=vec4(uTint*1.1,(1.-r)*(.35+.65*rays)*uPool); }`, lit))

  constructor(scene: THREE.Scene) {
    // Attack warnings are at 0.
    for (const [m, order] of [[this.pool, -2], [this.wisps.mesh, -1], [this.sparks.mesh, 4], [this.stars.mesh, 4]] as const) {
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
    }
  }

  update({ x, z, vx, vz }: { x: number; z: number; vx: number; vz: number }, joints: Joints | Omit<Joints, 'skirt' | 'move'>, { wisps, sparks, stars, pool }: (typeof TEMPER)[1], dt: number) {
    const on = ([joint, ...at]: Place) => P.set(...at).applyMatrix4(joints[joint].matrixWorld)
    this.pool.visible = pool > 0
    this.pool.position.set(x, 0.14, z)
    // How fast the weapon's tip is moving decides how much smoke it sheds and how long the streamers are.
    let swing = 0
    if (wisps && dt > 0) {
      joints.hand.updateWorldMatrix(true, false)
      GRIP.set(0, 0, 0.35).applyMatrix4(joints.hand.matrixWorld)
      WAS.copy(TIP)
      TIP.set(0, 0, 1.85).applyMatrix4(joints.hand.matrixWorld)
      WAS.subVectors(TIP, WAS).divideScalar(dt)
      // A hero who has only just appeared did not swing across the world to get there.
      if (WAS.length() > 60) WAS.set(0, 0, 0)
      swing = Math.min(1, WAS.length() / 12)
    }
    const run = Math.min(1, Math.hypot(vx, vz) / 6)
    const shed = () => {
      if (Math.random() < 0.35 + swing * 0.5) {
        const k = 0.25 + Math.random() * 0.75
        P.lerpVectors(GRIP, TIP, k)
        V.copy(WAS).multiplyScalar(k).clampLength(0, 2)
      } else {
        on(pick(VENTS))
        V.set(vx, 0, vz).clampLength(0, 2)
      }
      // Behind the hero, so it is never in front of them.
      P.addScaledVector(F, 0.3)
    }
    this.wisps.emit(wisps && wisps * (1 + run * 0.2 + swing * 0.4), dt, shed)
    this.sparks.emit(sparks, dt, shed)
    // Stars go where the hero goes, and stand in front of them.
    this.stars.mesh.position.set(x, 0, z)
    this.stars.emit(stars, dt, () => {
      on(pick(PLATES)).addScaledVector(F, -1.2)
      P.x -= x
      P.z -= z
    })
  }
}
