import * as THREE from 'three'
import type { ArenaId } from '../sim/arenas'
import { type FoeKind, type Run, type RunEvent } from '../sim/run'
import { FoeView } from './foes'
import { HeroView } from './hero'
import { additive, decal, neon } from './materials'
import type { Pipeline } from './pipeline'
import { F, R } from './view'
import { WORLDS } from './worlds'

const SPARKS = 320
type Fx = { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; life: number }
const DEPTH = new THREE.Vector3(F.x, 0, F.z).normalize()

/** Draws a run. Reads the run and its events, and never changes either. */
export class Stage {
  readonly focus = new THREE.Vector3(3, 0, 3)
  private scene = new THREE.Scene()
  private world
  private built
  private hero: HeroView
  private foes = new Map<number, FoeView>()
  /** Views waiting to be reused. Filled at load so no shader compiles mid-fight. */
  private spare: FoeView[] = []
  private bolts: THREE.InstancedMesh
  private casts: THREE.InstancedMesh
  private orbs: THREE.InstancedMesh
  private sparkMesh: THREE.InstancedMesh
  private sparks = Array.from({ length: SPARKS }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }))
  private nextSpark = 0
  private motes: THREE.Points
  /** Fixed pools. Disposing a material also discards its shader, so making these on demand recompiles mid-fight. */
  private slashes: Fx[]
  private scars: Fx[]
  private rings: Fx[]
  private flash = new THREE.PointLight('#ffffff', 0, 8, 1.4)
  private shake = 0
  /** The camera is shoved along the blow and springs back. */
  private kick = { x: 0, z: 0 }
  private falling: { v: FoeView; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; big: boolean }[] = []
  private killed = new Map<number, { dx: number; dz: number; push: number }>()
  private time = 0

  constructor(private pipe: Pipeline, readonly id: ArenaId) {
    const w = (this.world = WORLDS[id])
    pipe.setLook(w.look)
    this.built = w.build(this.scene)
    this.hero = new HeroView(this.scene, w.kit)
    this.scene.add(this.flash)
    for (const [kind, n] of [['husk', 14], ['acolyte', 5], ['brute', 3]] as const)
      for (let i = 0; i < n; i++) this.retire(new FoeView(kind, w.foe.color, w.foe.glow))

    const pool = (n: number, g: THREE.BufferGeometry, fragment: string, make: typeof decal = additive): Fx[] => Array.from({ length: n }, () => {
      const m = new THREE.Mesh(g, make(fragment, { p: { value: 0 }, turn: { value: 0 }, c: { value: new THREE.Color(w.kit.glow) } }))
      m.frustumCulled = false
      this.scene.add(m)
      return { m, life: 0 }
    })
    this.rings = pool(12, new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), 'uniform float p; uniform vec3 c; void main(){ float r=length(vP.xz); if(r>p||r<p-.22*(1.-p)) discard; gl_FragColor=vec4(c*2.2,1.-p); }')

    // A thin star of light along the line of the cut, for a few frames only.
    this.slashes = pool(10, new THREE.PlaneGeometry(4.4, 4.4), `uniform float p,turn; uniform vec3 c; void main(){
        vec2 q=vUv*2.-1.; q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*q;
        float w=(1.-p)*(1.-p); float along=max(0.,1.-abs(q.x)); float cross_=max(0.,1.-abs(q.y)*2.4);
        float f=max(along*along*.15*w-abs(q.y), cross_*cross_*.07*w-abs(q.x));
        if(f<0.) discard; gl_FragColor=vec4(f>.022?vec3(2.4):c*2.4,1.); }`, (f, u) => additive(f, u, true))
    this.scars = pool(4, new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), `uniform float p,turn; uniform vec3 c; void main(){
        float r=length(vP.xz), a=atan(vP.x,vP.z)+turn; if(r>1.) discard;
        float lane=a*1.75+(vn(vec2(r*5.,a*3.+turn))-.5)*1.3; float crack=abs(fract(lane)-.5);
        float w=.17*(1.-r)*(.4+.6*h21(vec2(floor(lane),turn)));
        if(crack>w && r>.16) discard;
        gl_FragColor=vec4(mix(c*2.6,vec3(.012,.01,.02),smoothstep(0.,.45,p)), 1.-smoothstep(.65,1.,p)); }`, decal)

    const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const im = new THREE.InstancedMesh(g, m, n)
      im.frustumCulled = false
      this.scene.add(im)
      return im
    }
    this.bolts = many(new THREE.BoxGeometry(0.11, 0.11, 0.8), neon(w.kit.glow, 3), 40)
    this.casts = many(new THREE.IcosahedronGeometry(0.27, 1), neon(w.foe.glow, 2.8), 40)
    this.orbs = many(new THREE.OctahedronGeometry(0.2), neon('#ff4a5a', 2.6), 20)
    this.sparkMesh = many(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), SPARKS)
    for (let i = 0; i < SPARKS; i++) this.sparkMesh.setColorAt(i, new THREE.Color())

    const p = new Float32Array(170 * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 9 : (Math.random() - 0.5) * 30))
    this.motes = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)),
      new THREE.PointsMaterial({ color: new THREE.Color(w.motes.color).multiplyScalar(1.6), size: 1, sizeAttenuation: false }),
    )
    this.motes.frustumCulled = false
    this.scene.add(this.motes)
    // One frame with everything visible compiles every shader now, not during the first fight.
    for (const v of this.spare) v.prepare()
    pipe.render(this.scene, this.focus, 0, w.mirrorY, this.built.unmirrored)
    for (const v of this.spare) v.root.visible = false
  }

  private retire(v: FoeView) {
    v.root.visible = false
    if (!v.root.parent) this.scene.add(v.root)
    this.spare.push(v)
  }

  private viewFor(id: number, kind: FoeKind) {
    let v = this.foes.get(id)
    if (v) return v
    const i = this.spare.findIndex((s) => s.kind === kind)
    v = i >= 0 ? this.spare.splice(i, 1)[0] : new FoeView(kind, this.world.foe.color, this.world.foe.glow)
    v.root.visible = true
    if (!v.root.parent) this.scene.add(v.root)
    this.foes.set(id, v)
    return v
  }

  private burst(x: number, y: number, z: number, n: number, color: string, power: number, dx = 0, dz = 0, size = 0.1) {
    const c = new THREE.Color(color).multiplyScalar(2.2)
    const white = new THREE.Color(2.4, 2.4, 2.4)
    for (let i = 0; i < n; i++) {
      const k = this.nextSpark++ % SPARKS
      const a = Math.random() * 6.28
      const v = power * (0.3 + Math.random())
      this.sparks[k] = { x, y, z, vx: Math.cos(a) * v + dx * power, vy: 1 + Math.random() * power, vz: Math.sin(a) * v + dz * power, life: 0.3 + Math.random() * 0.45, size: size * (0.5 + Math.random()) }
      this.sparkMesh.setColorAt(k, size < 0.2 && Math.random() < 0.3 ? white : c)
    }
    this.sparkMesh.instanceColor!.needsUpdate = true
  }

  private ring(x: number, z: number, size: number, color: string) {
    const r = this.rings.reduce((a, b) => (b.life < a.life ? b : a))
    r.life = 1
    r.m.position.set(x, 0.16, z)
    r.m.scale.setScalar(size)
    r.m.material.uniforms.c.value.set(color)
  }

  private next(pool: Fx[], x: number, y: number, z: number) {
    const f = pool.reduce((a, b) => (b.life < a.life ? b : a))
    f.life = 1
    f.m.position.set(x, y, z)
    return f.m
  }

  private slash(x: number, z: number, dx: number, dz: number, size: number, color: string) {
    const m = this.next(this.slashes, x, 1.1, z)
    // Screen angle of the blow, tilted so repeated hits do not stack into one line.
    m.material.uniforms.turn.value = Math.atan2(-(dx + dz) * 0.55, dx - dz) + (Math.random() - 0.5) * 0.9
    m.material.uniforms.c.value.set(color)
    m.scale.setScalar(size)
    m.geometry.computeBoundingSphere()
  }

  private shatter(v: FoeView, x: number, z: number, vx: number, vz: number) {
    const { foe } = this.world
    const big = v.kind === 'brute'
    this.burst(x, 0.7, z, big ? 44 : 15, foe.color, big ? 7 : 4.5, vx * 0.07, vz * 0.07, big ? 0.46 : 0.3)
    this.burst(x, 0.8, z, big ? 50 : 16, foe.glow, big ? 8 : 5, vx * 0.05, vz * 0.05)
    this.ring(x, z, big ? 4.4 : 1.7, foe.glow)
    this.light(x, z, foe.glow, big ? 80 : 24)
    this.jolt(big ? 0.5 : 0.1)
    this.retire(v)
  }

  private light(x: number, z: number, color: string, power: number) {
    this.flash.position.set(x, 1.4, z)
    this.flash.color.set(color)
    this.flash.intensity = Math.max(this.flash.intensity, power)
  }

  show(events: RunEvent[]) {
    const { kit, foe } = this.world
    for (const e of events) {
      if (e.type === 'hit' || e.type === 'kill') {
        const heavy = e.type === 'kill' || e.heavy
        this.burst(e.x, 1.1, e.z, heavy ? 20 : 11, foe.glow, heavy ? 7 : 5, e.dx, e.dz)
        this.slash(e.x, e.z, e.dx, e.dz, heavy ? 1.15 : 0.75, kit.glow)
        this.light(e.x, e.z, kit.glow, heavy ? 34 : 14)
        this.jolt(heavy ? 0.16 : 0.06)
        this.shove(e.dx, e.dz, heavy ? 0.34 : 0.15)
        if (e.type === 'kill') this.killed.set(e.id, e)
      } else if (e.type === 'slam') {
        const m = this.next(this.scars, e.x, 0.12, e.z)
        m.scale.setScalar(2.9)
        m.material.uniforms.turn.value = Math.random() * 6
        m.material.uniforms.c.value.set(kit.glow)
        this.ring(e.x, e.z, 3.6, kit.glow)
        this.burst(e.x, 0.15, e.z, 26, this.world.dust, 6.5, 0, 0, 0.2)
        this.burst(e.x, 0.2, e.z, 16, kit.glow, 7)
        this.light(e.x, e.z, kit.glow, 60)
        this.jolt(0.34)
      } else if (e.type === 'strike' && e.foe === 'brute') {
        this.ring(e.x, e.z, 3.6, foe.glow)
        this.burst(e.x, 0.2, e.z, 26, this.world.dust, 6, 0, 0, 0.24)
        const m = this.next(this.scars, e.x, 0.12, e.z)
        m.scale.setScalar(3)
        m.material.uniforms.turn.value = Math.random() * 6
        m.material.uniforms.c.value.set(foe.glow)
        this.jolt(0.32)
      } else if (e.type === 'hurt' || e.type === 'dead') {
        this.burst(e.x, 1.1, e.z, 22, '#ff3040', 5)
        this.light(e.x, e.z, '#ff3040', 40)
        this.jolt(e.type === 'dead' ? 0.6 : 0.34)
        if (e.type === 'hurt') this.shove(e.dx, e.dz, 0.45)
      } else if (e.type === 'dash') {
        this.burst(e.x, 0.12, e.z, 12, this.world.dust, 3, 0, 0, 0.17)
        this.ring(e.x, e.z, 1.2, kit.glow)
      }
      else if (e.type === 'shot') {
        this.burst(e.x, 0.95, e.z, 2, kit.glow, 2)
        this.light(e.x, e.z, kit.glow, 12)
        this.jolt(0.03)
      } else if (e.type === 'cast' || e.type === 'spark') this.burst(e.x, 1, e.z, 8, foe.glow, 3)
      else if (e.type === 'heal') { this.burst(e.x, 1, e.z, 18, '#ff4a5a', 4); this.ring(e.x, e.z, 1.4, '#ff4a5a') }
    }
  }

  private shove(dx: number, dz: number, power: number) {
    this.kick.x += dx * power
    this.kick.z += dz * power
  }

  private jolt(power: number) {
    this.shake = Math.max(this.shake, power)
  }

  /** `look` is the cursor in -1..1, which the camera leans toward. */
  draw(run: Run, dt: number, look: { x: number; y: number }, opts: { warning: number; shake: number; reach: number }) {
    // Scenery keeps its own clock, so fire and water move through hit-stops and pauses.
    this.time += dt
    const { hero } = run
    this.hero.pose(hero, this.time, run.freeze > 0 ? 0 : dt, opts.reach)

    for (const [pool, rate] of [[this.slashes, 7], [this.scars, 0.45]] as const)
      for (const f of pool) {
        f.life -= dt * rate
        f.m.visible = f.life > 0
        f.m.material.uniforms.p.value = 1 - Math.max(0, f.life)
      }
    for (const r of this.rings) {
      r.life -= dt * 3.2
      r.m.visible = r.life > 0
      r.m.material.uniforms.p.value = 1 - Math.max(0, r.life) ** 2
    }
    this.flash.intensity *= Math.exp(-dt * 16)

    const alive = new Set(run.foes.map((f) => f.id))
    for (const [id, v] of this.foes)
      if (!alive.has(id)) {
        this.foes.delete(id)
        const k = this.killed.get(id)
        if (!k) { this.retire(v); continue }
        const big = v.kind === 'brute'
        const throwBy = big ? 1.5 : 5 + k.push * 0.45
        const { x, z } = v.root.position
        this.falling.push({ v, x, z, y: 0, vx: k.dx * throwBy, vz: k.dz * throwBy, vy: big ? 2.6 : 4 + k.push * 0.12, t: 0, big })
      }
    this.killed.clear()
    if (run.freeze <= 0)
      this.falling = this.falling.filter((f) => {
        f.t += dt
        f.vy -= 17 * dt
        f.x += f.vx * dt
        f.y += f.vy * dt
        f.z += f.vz * dt
        const l = Math.hypot(f.vx, f.vz) || 1
        f.v.tumble(f.x, Math.max(0, f.y), f.z, f.vx / l, f.vz / l, f.t * (f.big ? 1.6 : 5.5))
        if (f.y > -0.2 && f.t < 0.9) return true
        this.shatter(f.v, f.x, f.z, f.vx, f.vz)
        return false
      })
    for (const f of run.foes) this.viewFor(f.id, f.kind).pose(f, this.time, opts.warning)

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const one = new THREE.Vector3(1, 1, 1)
    const up = new THREE.Vector3(0, 1, 0)
    const fill = <T>(im: THREE.InstancedMesh, list: T[], place: (o: T) => void) => {
      im.count = Math.min(im.instanceMatrix.count, list.length)
      for (let i = 0; i < im.count; i++) { place(list[i]); im.setMatrixAt(i, m) }
      im.instanceMatrix.needsUpdate = true
    }
    fill(this.bolts, run.shots.filter((s) => s.from === 'hero'), (s) => m.compose(new THREE.Vector3(s.x, 0.95, s.z), q.setFromAxisAngle(up, Math.atan2(s.vx, s.vz)), one))
    fill(this.casts, run.shots.filter((s) => s.from === 'foe'), (s) => { const k = 1 + Math.sin(this.time * 20 + s.id) * 0.15; m.makeScale(k, k, k).setPosition(s.x, 1, s.z) })
    fill(this.orbs, run.orbs, (o) => m.compose(new THREE.Vector3(o.x, 0.6 + Math.sin(this.time * 4 + o.id) * 0.12, o.z), q.setFromAxisAngle(up, this.time * 3), one))

    this.sparks.forEach((s, i) => {
      s.life -= dt
      if (s.life > 0) {
        s.vy -= 14 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.z += s.vz * dt
        if (s.y < 0.05) { s.y = 0.05; s.vy *= -0.4; s.vx *= 0.7; s.vz *= 0.7 }
      }
      const k = s.life > 0 ? s.size * Math.min(1, s.life * 5) : 0
      this.sparkMesh.setMatrixAt(i, m.makeScale(k, k, k).setPosition(s.x, s.y, s.z))
    })
    this.sparkMesh.instanceMatrix.needsUpdate = true

    const mp = this.motes.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < mp.count; i++) {
      const y = mp.getY(i) + this.world.motes.rise * dt * (0.6 + (i % 7) * 0.12)
      mp.setY(i, y > 9 ? 0 : y < 0 ? 9 : y)
      mp.setX(i, mp.getX(i) + Math.sin(this.time * 0.7 + i) * 0.24 * dt)
    }
    mp.needsUpdate = true
    this.built.tick(this.time)

    // Leaning toward the cursor shows more of what the player is aiming at.
    const lead = new THREE.Vector3(hero.x, 0, hero.z).multiplyScalar(0.75).addScaledVector(R, look.x * 0.9).addScaledVector(DEPTH, look.y * 0.9 + 1)
    this.focus.lerp(lead, 1 - Math.exp(-dt * 7))
    this.shake = Math.max(0, this.shake - dt * 1.1)
    const settle = Math.exp(-dt * 11)
    this.kick.x *= settle
    this.kick.z *= settle
    const view = this.focus.clone()
    view.x += this.kick.x * opts.shake
    view.z += this.kick.z * opts.shake
    view.addScaledVector(R, (Math.random() - 0.5) * this.shake * opts.shake).addScaledVector(DEPTH, (Math.random() - 0.5) * this.shake * opts.shake)
    this.pipe.render(this.scene, view, this.time, this.world.mirrorY, this.built.unmirrored)
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose()
        for (const m of [o.material].flat()) (m as THREE.Material).dispose()
      }
      if (o instanceof THREE.Light) o.dispose()
    })
  }
}
