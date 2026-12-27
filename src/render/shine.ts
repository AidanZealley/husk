import * as THREE from 'three'
import { type Frame, place } from './frame'
import type { Joints } from './gear'
import { additive, decal, shared } from './materials'
import type { Lit, TEMPER } from './temper'
import { F } from './view'

type Place = [joint: 'head' | 'chest' | 'hips' | 'hand' | 'foreL' | 'foreR' | 'shinL' | 'shinR', x: number, y: number, z: number]
/** Where stars flash and motes appear. Places on the hero's joints, never on one set's shapes, so any set and any body can use them. */
const PLATES: Place[] = [
  ['head', 0, .134, .06], ['chest', .291, .485, .062], ['chest', -.291, .485, .062],
  ['chest', 0, .368, .185], ['hand', 0, 0, 1.3], ['hand', 0, 0, 1.75],
  ['foreL', 0, .06, .175], ['foreR', 0, .06, .175], ['shinL', 0, .09, .15], ['shinR', 0, .09, .15],
]
const VENTS: Place[] = [
  ['head', 0, .132, -.05], ['chest', .29, .5, -.09], ['chest', -.29, .5, -.09],
  ['chest', .14, .32, -.2], ['hips', -.145, -.154, -.19],
]
/** Haze stays low, clear of the face. */
const CLOAK = VENTS.filter(([joint]) => joint !== 'head')
const pick = (from: Place[]) => from[Math.floor(Math.random() * from.length)]

const [P, V] = [new THREE.Vector3(), new THREE.Vector3()]

/** Nothing lasts longer than this. */
const GONE = 4

/** A fixed number of one kind of light, in one draw. Each is written once, when it appears, and the shader works out the rest. */
class Pool {
  readonly mesh: THREE.Mesh
  private born: THREE.InstancedBufferAttribute
  private drift: THREE.InstancedBufferAttribute
  private next = 0
  private owed = 0
  private last = -99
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
    // Hidden only once the last of them has gone.
    if (perSecond > 0) this.last = shared.uTime.value
    this.mesh.visible = shared.uTime.value - this.last < GONE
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

/** Behind each shoulder, where the threads start. */
const SHOULDERS: Place[] = [['chest', .27, .42, -.16], ['chest', -.27, .3, -.16]]
/** How long a thread stays, how often it is given another stretch, and the speeds between which it comes to full strength. */
const [LASTS, EVERY, SLOW, FAST] = [0.62, 1 / 40, 2, 5]

/**
 * Threads of light that follow a moving hero. Each is a row of short stretches, and each stretch is written once, as it is left behind.
 * Both of its ends then drift by the same rule as the ends they share with their neighbours, so the row holds together. Someone who stands
 * still leaves none, so there is never anything licking upward from them.
 */
class Threads {
  readonly mesh: THREE.Mesh
  private ends: THREE.InstancedBufferAttribute[]
  private tail = SHOULDERS.map(() => new THREE.Vector4(0, 0, 0, -99))
  private strong = 0
  private next = 0
  private owed = 0
  constructor(lit: Lit) {
    const count = SHOULDERS.length * Math.ceil(LASTS / EVERY + 2)
    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 2)
    g.setIndex(quad.index).setAttribute('position', quad.attributes.position).setAttribute('uv', quad.attributes.uv)
    this.ends = ['from', 'to', 'force'].map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(-99), 4)
      g.setAttribute(name, a)
      return a
    })
    const m = additive(`varying float vLeft,vSide; uniform vec3 uTint; void main(){
        float f=1.-abs(vSide); gl_FragColor=vec4(mix(uTint*1.25,uTint*1.6+.25,f*f),vLeft*f); }`, lit)
    m.vertexShader = `attribute vec4 from,to,force; uniform float uTime; uniform vec3 uR,uU; varying float vLeft,vSide;
      vec3 now(vec4 p, float side){ float t=uTime-p.w; return p.xyz+vec3(sin(p.w*6.+side),.35,cos(p.w*5.+side*2.))*.22*t*(1.+t); }
      void main(){ vec3 a=now(from,force.z), b=now(to,force.z), way=b-a; bool late=position.x>0.;
        vec2 on=vec2(dot(way,uR),dot(way,uU)); on/=max(.0001,length(on));
        float k=clamp((uTime-(late?to.w:from.w))/${LASTS.toFixed(2)},0.,1.); vSide=position.y;
        // It starts thin at the shoulder, so it never looks fixed on.
        vLeft=(late?force.y:force.x)*(1.-k)*smoothstep(0.,.14,k);
        vec3 at=(late?b:a)+(uR*-on.y+uU*on.x)*position.y*(.035+.075*sin(3.14*min(1.,k*1.25)));
        gl_Position=vLeft>.001||k<1.?projectionMatrix*viewMatrix*modelMatrix*vec4(at,1.):vec4(2.,2.,2.,1.); }`
    this.mesh = new THREE.Mesh(g, m)
  }
  /** `on` leaves a place on the hero in P. */
  follow(much: number, speed: number, dt: number, on: (at: Place) => void) {
    this.mesh.visible = much > 0
    this.owed += dt
    if (!much || this.owed < EVERY) return
    this.owed %= EVERY
    const t = shared.uTime.value
    const was = this.strong
    this.strong = much * THREE.MathUtils.smoothstep(speed, SLOW, FAST)
    SHOULDERS.forEach((place, side) => {
      on(place)
      const tail = this.tail[side]
      // Nothing joins two places a hero did not run between.
      if ((was || this.strong) && t - tail.w < 0.2 && P.distanceTo(V.set(tail.x, tail.y, tail.z)) < 2.5) {
        const i = this.next++ % this.ends[0].count
        this.ends[0].setXYZW(i, tail.x, tail.y, tail.z, tail.w)
        this.ends[1].setXYZW(i, P.x, P.y, P.z, t)
        this.ends[2].setXYZW(i, was, this.strong, side * 3, 0)
        for (const a of this.ends) a.needsUpdate = true
      }
      tail.set(P.x, P.y, P.z, t)
    })
  }
}

/**
 * The loose light of a tempered hero: stars that flash off the plates, motes in the air round them, what they leave behind as they move,
 * and a pool of light underfoot. All but the stars and motes are drawn before attack warnings, so those always win.
 */
export class Shine {
  private stars: Pool
  private motes: Pool
  private haze: Pool
  private threads: Threads
  private pool: THREE.Mesh

  constructor(scene: THREE.Object3D, lit: Lit) {
    this.stars = new Pool(12, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){
        vec2 p=abs(vUv*2.-1.); float f=1.-(p.x+p.y)-9.*min(p.x,p.y);
        if(f<0.) discard; gl_FragColor=vec4(mix(uTint*1.5+.5,vec3(2.8),step(.3,f)),1.); }`, lit),
      `vLeft=clamp(1.-t/.42,0.,1.); float size=.42*sin(3.14*vLeft); ${FACING}`)
    /** They fade in and out, sway slowly and hardly rise. One in five is larger and paler. */
    this.motes = new Pool(90, new THREE.PlaneGeometry(1, 1), additive(`${HEAD} void main(){
        float r=length(vUv*2.-1.); if(r>1.) discard;
        gl_FragColor=vec4(mix(uTint*2.1,vec3(1.9),step(.8,vOwn)*.55),vLeft); }`, lit),
      `float life=2.2+own*1.6, k=clamp(t/life,0.,1.); vLeft=sin(3.14*k);
        at+=vec3(sin(t*1.1+own*50.),0.,cos(t*.9+own*80.))*.2*t/(1.+t)+vec3(0.,t*(.1+own*.16),0.)+drift*.35*(1.-exp(-t*2.5));
        float size=(own>.8?.085:.058)*step(.02,k); ${FACING}`)
    /** Soft and dim, with no edge or bright part, or it reads as flame. */
    this.haze = new Pool(44, new THREE.PlaneGeometry(2, 2), decal(`${HEAD} void main(){
        vec2 p=vUv*2.-1.; float f=smoothstep(1.,0.,length(p)), n=fbm(p*1.7+vOwn*60.+vec2(0.,-uTime*.25));
        gl_FragColor=vec4(uTint*.34+.03, min(.42,f*smoothstep(.25,.75,n))*vLeft); }`, lit),
      `float life=1.1+own*.5; vLeft=clamp(1.-t/life,0.,1.)*min(1.,t*6.);
        at+=uU*t*.1+drift*.1*(1.-exp(-t*3.)); float size=.2+.26*sqrt(max(0.,t)); ${FACING}`)
    this.threads = new Threads(lit)
    this.pool = new THREE.Mesh(new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), additive(`uniform vec3 uTint; uniform float uPool; void main(){
        float r=length(vP.xz)/1.9, a=atan(vP.x,vP.z);
        float rays=smoothstep(.35,.9,vn(vec2(a*3.2+uTime*.35,r*2.-uTime*.5)));
        gl_FragColor=vec4(uTint*1.1,(1.-r)*(.35+.65*rays)*uPool); }`, lit))

    // Attack warnings are at 0.
    for (const [m, order] of [[this.pool, -2], [this.haze.mesh, -1], [this.threads.mesh, -1], [this.motes.mesh, 4], [this.stars.mesh, 4]] as const) {
      m.frustumCulled = false
      m.renderOrder = order
      scene.add(m)
    }
  }

  /** `show` is how far down the hero's light has sunk, below 0, or how much is still to settle, above it. It is 0 but for `HeroView.exalt`. */
  update({ x, z, vx, vz }: { x: number; z: number; vx: number; vz: number }, joints: Joints | Omit<Joints, 'skirt' | 'move'>, frame: Frame, { motes, haze, threads, stars, pool }: (typeof TEMPER)[1], dt: number, show = 0) {
    const on = ([joint, ...at]: Place) => place(frame, joint, P.set(...at)).applyMatrix4(joints[joint].matrixWorld)
    this.pool.visible = pool > 0 || show > 0
    this.pool.position.set(x, 0.14, z)
    // Joints are asked for their place in the world, so what comes off them must not be lifted with the hero once more.
    const up = this.pool.parent!.position.y
    for (const { mesh } of [this.motes, this.haze, this.threads, this.stars]) mesh.position.y = -up
    const speed = Math.hypot(vx, vz)
    const spread = (by: number) => { P.x += (Math.random() - 0.5) * by; P.y += (Math.random() - 0.5) * by; P.z += (Math.random() - 0.5) * by }
    // In the show for the last temper they are drawn in from all round, and then thrown out in a ring.
    if (show) {
      this.motes.emit(show < 0 ? 70 : show > .8 ? 260 : 20, dt, () => {
        const a = Math.random() * Math.PI * 2, far = show < 0 ? 1.7 : .3
        P.set(x + Math.sin(a) * far, up + .2 + Math.random() * 1.7, z + Math.cos(a) * far)
        V.set(Math.sin(a), Math.random() - .3, Math.cos(a)).multiplyScalar(show < 0 ? -5 : 5)
      })
    } else this.motes.emit(motes, dt, () => {
      on(pick(Math.random() < 0.5 ? VENTS : PLATES)).addScaledVector(F, 0.3)
      spread(0.7)
      V.set(vx, 0, vz).clampLength(0, 3)
    })
    // By the metre, so it lies evenly along the way they came, and never gathers round someone who stands.
    this.haze.emit(haze * (speed > SLOW ? speed : 0), dt, () => {
      // Well behind, or it would lie over the legs of someone who runs up the screen.
      on(pick(CLOAK)).addScaledVector(F, 0.9)
      spread(0.3)
      V.set(vx, 0, vz).clampLength(0, 1.5)
    })
    this.threads.follow(threads, speed, dt, (at) => on(at).addScaledVector(F, 0.3))
    // Stars go where the hero goes, and stand in front of them.
    this.stars.mesh.position.set(x, -up, z)
    this.stars.emit(stars, dt, () => {
      on(pick(PLATES)).addScaledVector(F, -1.2)
      P.x -= x
      P.z -= z
    })
  }
}
