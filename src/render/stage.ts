import * as THREE from 'three'
import type { Area } from '../sim/area'
import { FOES } from '../sim/foes'
import type { Vec } from '../sim/math'
import type { Hero, Run, RunEvent } from '../sim/run'
import { type GunId, GUNS } from '../sim/weapons'
import { type Arms, FIRST_ARMS, glowsOf } from './arms'
import { Crowd, type Moment } from './crowd'
import { Finds, FOUND } from './finds'
import { glowOf, type Look, PLAIN } from './gear'
import { HeroView } from './hero'
import { additive, decal, neon } from './materials'
import { motes, Sparks } from './particles'
import { type Pipeline, PLAY_HEIGHT, UNREFLECTED } from './pipeline'
import { mix } from './rig'
import { MUZZLE } from './swings'
import { F, R } from './view'
import { WORLDS } from './worlds'

type Fx = { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; life: number }
/** How each gun's shot stretches the same plain bolt. */
const SHELL: Record<GunId, THREE.Vector3> = { pistol: new THREE.Vector3(1, 1, 1), piercer: new THREE.Vector3(0.9, 0.9, 2.4), mortar: new THREE.Vector3(3, 3, 0.55) }
const DEPTH = new THREE.Vector3(F.x, 0, F.z).normalize()

/** Where the camera looks when it is not following the hero, and how much it sees from top to bottom. */
export type View = { at: THREE.Vector3; height: number }

/** Draws a run. Reads the run and its events, and never changes either. */
export class Stage {
  readonly focus = new THREE.Vector3(3, 0, 3)
  private scene = new THREE.Scene()
  private world
  private built
  private hero: HeroView
  private crowd: Crowd
  private bolts: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private casts: THREE.InstancedMesh
  private orbs: THREE.InstancedMesh
  private finds: Finds
  private sparks = new Sparks()
  /** Fixed pools. Disposing a material also discards its shader, so making these on demand recompiles mid-fight. */
  private slashes: Fx[]
  private scars: Fx[]
  private rings: Fx[]
  private flash = new THREE.PointLight('#ffffff', 0, 8, 1.4)
  private shake = 0
  /** The camera is shoved along the blow and springs back. */
  private kick = { x: 0, z: 0 }
  private time = 0
  /**
   * How many deaths are still fresh. What matters most on screen is the hero and attack warnings, then living enemies,
   * then the dead, so each further death gets a smaller show.
   */
  private deaths = 0
  /** A ring under the hero, over everything else on the floor, so a glance always finds them. */
  private mark: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  /** Where a controller is aiming. */
  private sight: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private look = PLAIN
  private arms = FIRST_ARMS

  /** With `later`, nothing is compiled or drawn yet, so that `pipe.compile` can do it without a pause. */
  constructor(private pipe: Pipeline, readonly id: Area['world'], private tell: (m: Moment) => void, later = false) {
    const w = (this.world = WORLDS[id])
    pipe.setLook(w.look)
    this.built = w.build(this.scene)
    this.hero = new HeroView(this.scene)
    this.scene.add(this.flash)
    this.crowd = new Crowd(this.scene, w.foe, (m) => this.moment(m))

    const pool = (n: number, g: THREE.BufferGeometry, fragment: string, make: typeof decal = additive): Fx[] => Array.from({ length: n }, () => {
      const m = new THREE.Mesh(g, make(fragment, { p: { value: 0 }, turn: { value: 0 }, c: { value: new THREE.Color() } }))
      m.frustumCulled = m.matrixAutoUpdate = false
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

    const many = <M extends THREE.Material>(g: THREE.BufferGeometry, m: M, n: number) => {
      const im = new THREE.InstancedMesh(g, m, n)
      im.frustumCulled = false
      this.scene.add(im)
      return im
    }
    this.bolts = many(new THREE.BoxGeometry(0.11, 0.11, 0.8), neon('#ffffff', 3), 40)
    this.casts = many(new THREE.IcosahedronGeometry(0.27, 1), neon(w.foe.glow, 2.8), 40)
    this.orbs = many(new THREE.OctahedronGeometry(0.2), neon('#ff4a5a', 2.6), 20)
    this.mark = new THREE.Mesh(new THREE.CircleGeometry(0.85, 32).rotateX(-Math.PI / 2), additive(`uniform vec3 c; void main(){
        float r=length(vP.xz), a=abs(atan(vP.x,vP.z)); float tip=smoothstep(.5,.0,a)*.16;
        if(r<.6||r>.67+tip) discard; gl_FragColor=vec4(c*2.,.9); }`, { c: { value: new THREE.Color() } }))
    this.mark.renderOrder = 1
    // A lance of light: a spearhead by the hero, thinning to a thread, with pulses running out along it.
    this.sight = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 6.6).rotateX(-Math.PI / 2).translate(0, 0, 4.3), decal(`uniform vec3 c; void main(){
        float x=abs(vP.x), k=clamp((vP.z-1.)/6.6,0.,1.);
        float pulse=pow(max(0.,1.-abs(fract(vP.z*.3-uTime*1.5)-.5)*5.),2.);
        float head=vP.z<2.3?.27*sin((vP.z-1.)*2.+.2):0.;
        float edge=max(head,(.05+.07*pulse)*(1.-k*.6))-x;
        float glow=max(0.,1.-x/(.42*(1.-k*.7)+.12*pulse)), fade=1.-smoothstep(.45,1.,k);
        vec4 o=vec4(c*(1.1+pulse),glow*glow*.6*fade);
        if(edge>0.) o=vec4(c*1.6+.6,fade); else if(edge>-.06) o=vec4(mix(vec3(.01,.01,.03),o.rgb,o.a*.5),max(o.a,fade*.85));
        if(o.a<.03) discard; gl_FragColor=o; }`, { c: this.mark.material.uniforms.c }))
    // Over grass and crowds alike, because aim matters most when it is busy.
    this.sight.material.depthTest = false
    this.sight.renderOrder = 2
    this.sight.layers.set(UNREFLECTED)
    this.scene.add(this.mark, this.sight, this.sparks.mesh)
    if (w.motes) this.scene.add(motes(w.motes.color, w.motes.rise))
    this.finds = new Finds(this.scene)
    // One frame with everything visible compiles every shader now, not during the first fight.
    this.crowd.prepare()
    pipe.open(this.scene, w.mirrorY, this.built.unmirrored)
    if (!later) pipe.render(this.focus, 0)
  }

  /** Takes the shape of the area a new run is in. A no-op in worlds built for one arena. */
  enter(area: Area, hero: Hero) {
    if (!this.built.shift) return
    this.built.shift.enter(area)
    this.focus.set(hero.x, 0, hero.z)
    for (const pool of [this.slashes, this.scars, this.rings]) for (const f of pool) f.life = 0
  }

  private burst(x: number, y: number, z: number, n: number, color: string, power: number, dx = 0, dz = 0, size = 0.1) {
    this.sparks.burst(x, y, z, n, color, power, dx, dz, size)
  }

  private ring(x: number, z: number, size: number, color: string) {
    this.next(this.rings, x, 0.16, z, size, color)
  }

  /** Restarts the oldest effect in a pool. Its matrix is only worked out here, because it never moves. */
  private next(pool: Fx[], x: number, y: number, z: number, size: number, color: string, turn = 0) {
    const f = pool.reduce((a, b) => (b.life < a.life ? b : a))
    f.life = 1
    f.m.position.set(x, y, z)
    f.m.scale.setScalar(size)
    f.m.updateMatrix()
    f.m.material.uniforms.c.value.set(color)
    f.m.material.uniforms.turn.value = turn
  }

  private slash(x: number, z: number, dx: number, dz: number, size: number, color: string) {
    // Screen angle of the blow, tilted so repeated hits do not stack into one line.
    this.next(this.slashes, x, 1.1, z, size, color, Math.atan2(-(dx + dz) * 0.55, dx - dz) + (Math.random() - 0.5) * 0.9)
  }

  /** Effects for what enemies' bodies do on their own, between the simulation's events. */
  private moment(m: Moment) {
    this.tell(m)
    const { foe, dust } = this.world
    if (m.type === 'step') {
      this.burst(m.x, 0.1, m.z, 5, dust, 2, 0, 0, 0.17)
      this.jolt(0.045)
    } else if (m.type === 'land') {
      this.burst(m.x, 0.12, m.z, 6 * this.room(), dust, 2.4, m.dx * 0.1, m.dz * 0.1, 0.17)
    } else this.blast(m.x, m.z, 4, m.dx, m.dz)
  }

  /** Something bursting open. `size` is how far it reaches. */
  private blast(x: number, z: number, size: number, dx: number, dz: number) {
    const { foe, dust } = this.world
    const k = this.room()
    this.burst(x, 1.3, z, 34 * k, foe.glow, 8, dx * 0.3, dz * 0.3, 0.13)
    this.burst(x, 0.3, z, 18 * k, dust, 6, 0, 0, 0.2)
    this.ring(x, z, size, foe.glow)
    this.next(this.scars, x, 0.12, z, size * (0.5 + 0.3 * k), foe.glow, Math.random() * 6)
    this.light(x, z, foe.glow, 48 * k)
    this.jolt(0.55)
  }

  /** How big a show the next death may have: 1 on its own, less for each one just before it. */
  private room() {
    return 1 / (1 + 0.7 * Math.max(0, this.deaths - 1))
  }

  private light(x: number, z: number, color: string, power: number) {
    this.flash.position.set(x, 1.4, z)
    this.flash.color.set(color)
    this.flash.intensity = Math.max(this.flash.intensity, power)
  }

  show(events: RunEvent[]) {
    const { foe } = this.world
    const { weapon: edge, gun: bolt } = glowsOf(this.arms)
    for (const e of events) {
      if (e.type === 'block' || e.type === 'break') {
        // White sparks thrown back off the shield, on the side it was struck from.
        const [x, z] = [e.x - e.dx * 0.7, e.z - e.dz * 0.7]
        const open = e.type === 'break'
        if (!open) this.crowd.block(e.id, e.dx, e.dz)
        this.burst(x, 1, z, open ? 26 : 9, '#ffffff', open ? 6 : 4, -e.dx, -e.dz, 0.07)
        if (open) { this.ring(x, z, 2.6, '#ffffff'); this.jolt(0.3) }
        else this.slash(x, z, -e.dz, e.dx, 0.5, '#ffffff')
        this.shove(e.dx, e.dz, open ? 0.3 : -0.08)
      } else if (e.type === 'hit' || e.type === 'kill') {
        const kill = e.type === 'kill'
        if (kill) this.deaths++
        const k = kill ? this.room() : 1
        this.crowd[e.type](e.id, e.blow, e.dx, e.dz)
        if (kill && e.blow === 'burst' && FOES[e.foe].blast) this.blast(e.x, e.z, FOES[e.foe].reach, 0, 0)
        else if (e.blow === 'bolt') {
          // Small and sharp: a puncture that sprays out of the far side.
          this.burst(e.x + e.dx * 0.3, 1.05, e.z + e.dz * 0.3, kill ? 14 * k : 6, foe.glow, kill ? 4 : 3, e.dx * 1.6, e.dz * 1.6, 0.08)
          this.light(e.x, e.z, bolt, kill ? 16 * k : 8)
          this.shove(e.dx, e.dz, kill ? 0.14 : 0.04)
        } else if (e.blow === 'thrust') {
          // In one side and out of the other, in a line.
          this.burst(e.x + e.dx * 0.4, 1.1, e.z + e.dz * 0.4, kill ? 20 * k : 9, foe.glow, kill ? 5 : 3.6, e.dx * 1.9, e.dz * 1.9, 0.1)
          this.next(this.slashes, e.x, 1.1, e.z, kill ? 1.2 : 0.8, edge, Math.atan2(-(e.dx + e.dz) * 0.55, e.dx - e.dz))
          this.light(e.x, e.z, kill ? foe.glow : edge, kill ? 20 * k : 10)
          this.jolt(kill ? 0.14 : 0.06)
          this.shove(e.dx, e.dz, kill ? 0.4 : 0.2)
        } else if (e.blow === 'heave') {
          // A dull burst out of the far side, and the whole view goes with it.
          this.burst(e.x + e.dx * 0.3, 1, e.z + e.dz * 0.3, kill ? 20 * k : 10, foe.glow, kill ? 7 : 5, e.dx * 1.3, e.dz * 1.3, 0.14)
          this.burst(e.x, 0.15, e.z, 7, this.world.dust, 4, e.dx, e.dz, 0.2)
          this.slash(e.x, e.z, e.dx, e.dz, kill ? 1.5 : 1, edge)
          this.light(e.x, e.z, edge, kill ? 24 * k : 14)
          this.jolt(kill ? 0.26 : 0.18)
          this.shove(e.dx, e.dz, kill ? 0.55 : 0.35)
        } else if (e.blow === 'slam' || e.blow === 'blast') {
          this.burst(e.x, 0.6, e.z, kill ? 18 * k : 10, foe.glow, 8, e.dx * 0.5, e.dz * 0.5, 0.13)
          this.slash(e.x, e.z, e.dx, e.dz, 1.1, edge)
          this.jolt(0.2)
          this.shove(e.dx, e.dz, 0.3)
        } else {
          // Sparks follow the edge of the blade, not the line from the hero.
          const way = e.blow === 'cut' ? 1 : -1
          const [sx, sz] = [e.dx * 0.5 + e.dz * way, e.dz * 0.5 - e.dx * way]
          this.burst(e.x, 1.1, e.z, kill ? 20 * k : 9, foe.glow, kill ? 6.5 : 4.5, sx, sz)
          this.slash(e.x, e.z, sx, sz, kill ? 0.7 + 0.6 * k : 0.7, edge)
          this.light(e.x, e.z, kill ? foe.glow : edge, kill ? 24 * k : 12)
          this.jolt(kill ? 0.16 : 0.06)
          this.shove(e.dx, e.dz, kill ? 0.34 : 0.15)
        }
      } else if (e.type === 'slam') {
        const { size } = e
        this.next(this.scars, e.x, 0.12, e.z, 2.9 * size, edge, Math.random() * 6)
        this.ring(e.x, e.z, 3.6 * size, edge)
        this.burst(e.x, 0.15, e.z, Math.round(26 * size), this.world.dust, 6.5 * size, 0, 0, 0.2 * size)
        this.burst(e.x, 0.2, e.z, Math.round(16 * size), edge, 7 * size)
        this.light(e.x, e.z, edge, 34 / size)
        this.jolt(0.34 * size)
      } else if (e.type === 'blast') {
        this.next(this.scars, e.x, 0.12, e.z, e.size, bolt, Math.random() * 6)
        this.ring(e.x, e.z, e.size * 1.25, bolt)
        this.burst(e.x, 0.4, e.z, 24, bolt, 7, 0, 0, 0.13)
        this.burst(e.x, 0.2, e.z, 18, this.world.dust, 5, 0, 0, 0.22)
        this.light(e.x, e.z, bolt, 36)
        this.jolt(0.3)
      } else if (e.type === 'sweep' && e.weapon === 'heavy') {
        // The point is close enough to the floor to drag the dust along.
        this.burst(e.x + Math.sin(e.facing) * 1.6, 0.12, e.z + Math.cos(e.facing) * 1.6, 12, this.world.dust, 3.4, Math.sin(e.facing) * 0.5, Math.cos(e.facing) * 0.5, 0.18)
      } else if (e.type === 'strike' && e.foe === 'brute') {
        this.ring(e.x, e.z, 3.6, foe.glow)
        this.burst(e.x, 0.2, e.z, 26, this.world.dust, 6, 0, 0, 0.24)
        this.next(this.scars, e.x, 0.12, e.z, 3, foe.glow, Math.random() * 6)
        this.jolt(0.32)
      } else if (e.type === 'strike' && e.foe === 'choir') {
        this.ring(e.x, e.z, 3.2, foe.glow)
        this.burst(e.x, 1.4, e.z, 18, foe.glow, 6)
        this.jolt(0.12)
      } else if (e.type === 'snap') {
        this.burst(e.x, 1.2, e.z, 7, foe.glow, 3.4)
      } else if (e.type === 'crash') {
        this.burst(e.x, 0.8, e.z, 22, this.world.dust, 6, 0, 0, 0.22)
        this.ring(e.x, e.z, 2.4, '#ffffff')
        this.jolt(0.4)
      } else if (e.type === 'hurt' || e.type === 'dead') {
        this.burst(e.x, 1.1, e.z, 22, '#ff3040', 5)
        this.light(e.x, e.z, '#ff3040', 40)
        this.jolt(e.type === 'dead' ? 0.6 : 0.34)
        if (e.type === 'hurt') this.shove(e.dx, e.dz, 0.45)
      } else if (e.type === 'dash') {
        this.burst(e.x, 0.12, e.z, 12, this.world.dust, 3, 0, 0, 0.17)
        this.ring(e.x, e.z, 1.2, glowOf(this.look.chest))
      }
      else if (e.type === 'shot') {
        const [dx, dz] = [Math.sin(e.facing), Math.cos(e.facing)]
        // Bigger guns flash wider, throw more out ahead and shove the view back.
        const size = { pistol: 0, piercer: 1, mortar: 2 }[e.gun]
        this.burst(e.x, MUZZLE, e.z, 2 + size * size * 2, bolt, 2 + size, dx * size * 0.8, dz * size * 0.8, 0.1 + size * 0.02)
        if (size) this.next(this.slashes, e.x, MUZZLE, e.z, 0.3 + size * 0.25, bolt, Math.atan2(-(dx + dz) * 0.55, dx - dz))
        if (size === 2) this.burst(e.x - dx * 2, 1.2, e.z - dz * 2, 10, this.world.dust, 3, -dx, -dz, 0.18)
        this.light(e.x, e.z, bolt, 12 + size * 7)
        this.jolt(0.03 + size * 0.05)
        this.shove(-dx, -dz, size * 0.12)
      } else if (e.type === 'cast' || e.type === 'spark') this.burst(e.x, 1, e.z, 8, foe.glow, 3)
      else if (e.type === 'drop') { this.burst(e.x, 1, e.z, 14, FOUND, 5); this.ring(e.x, e.z, 1.8, FOUND); this.light(e.x, e.z, FOUND, 20) }
      else if (e.type === 'find') { this.burst(e.x, 1.1, e.z, 16, FOUND, 3.4); this.ring(e.x, e.z, 1.3, FOUND); this.light(e.x, e.z, FOUND, 16) }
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

  /** `cursor` is in -1..1, and the camera leans toward it. */
  draw(run: Run, dt: number, cursor: { x: number; y: number }, opts: { look: Look; arms: Arms; build: number; warning: number; shake: number; reach: number; view?: View; sight?: Vec | null }) {
    // Scenery keeps its own clock, so fire and water move through hit-stops and pauses.
    this.time += dt
    this.deaths *= Math.exp(-dt * 1.6)
    const { hero } = run
    this.mark.position.set(hero.x, 0.17, hero.z)
    this.mark.rotation.y = hero.facing
    this.mark.visible = hero.action.kind !== 'dead'
    // At the height shots fly, so on screen they run along it.
    this.sight.position.set(hero.x, MUZZLE, hero.z)
    this.sight.visible = this.mark.visible && !!opts.sight
    if (opts.sight) this.sight.rotation.y = Math.atan2(opts.sight.x - hero.x, opts.sight.z - hero.z)
    this.mark.material.uniforms.c.value.set(glowOf(opts.look.chest))
    this.look = opts.look
    this.arms = opts.arms
    const bolt = glowsOf(opts.arms).gun
    this.hero.wear(opts.look, opts.arms, opts.build)
    this.bolts.material.color.set(bolt).multiplyScalar(3)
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

    const { shift } = this.built
    shift?.follow(run, this.focus, dt)
    this.crowd.draw(run, this.time, dt, opts.warning, shift?.shows)

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const one = new THREE.Vector3(1, 1, 1)
    const up = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3(1, 0, 0)
    const spin = new THREE.Quaternion()
    const fill = <T>(im: THREE.InstancedMesh, list: T[], place: (o: T) => void) => {
      im.count = Math.min(im.instanceMatrix.count, list.length)
      for (let i = 0; i < im.count; i++) { place(list[i]); im.setMatrixAt(i, m) }
      im.visible = im.instanceMatrix.needsUpdate = im.count > 0
    }
    fill(this.bolts, run.shots.filter((s) => s.from !== 'foe'), (s) => {
      const gun = s.from as GunId
      const at = new THREE.Vector3(s.x, MUZZLE, s.z)
      q.setFromAxisAngle(up, Math.atan2(s.vx, s.vz))
      if (GUNS[gun].blast) {
        // A lob always lands as its time runs out, so the arc can be read from what is left.
        const k = 1 - s.life / GUNS[gun].life
        at.y = MUZZLE * (1 - k) + 7 * k * (1 - k)
        q.multiply(spin.setFromAxisAngle(right, k * 9))
        if (dt) this.burst(at.x, at.y, at.z, 1, bolt, 0.6, 0, 0, 0.14)
      }
      m.compose(at, q, SHELL[gun])
    })
    fill(this.casts, run.shots.filter((s) => s.from === 'foe'), (s) => { const k = 1 + Math.sin(this.time * 20 + s.id) * 0.15; m.makeScale(k, k, k).setPosition(s.x, 1, s.z) })
    fill(this.orbs, shift ? run.orbs.filter(shift.shows) : run.orbs, (o) => m.compose(new THREE.Vector3(o.x, 0.6 + Math.sin(this.time * 4 + o.id) * 0.12, o.z), q.setFromAxisAngle(up, this.time * 3), one))

    this.finds.draw(run, this.time, this.shows)

    this.built.tick(this.time)

    // Leaning toward the cursor shows more of what the player is aiming at. In an arena the view also keeps toward its middle.
    const lead = new THREE.Vector3(hero.x, 0, hero.z).multiplyScalar(shift ? 1 : 0.75).addScaledVector(R, cursor.x * 0.9).addScaledVector(DEPTH, cursor.y * 0.9 + 1)
    const ease = 1 - Math.exp(-dt * 7)
    this.focus.lerp(opts.view?.at ?? lead, ease)
    const height = mix(this.pipe.view, opts.view?.height ?? PLAY_HEIGHT, ease)
    if (height !== this.pipe.view) this.pipe.zoom(Math.abs(height - (opts.view?.height ?? PLAY_HEIGHT)) < 0.01 ? (opts.view?.height ?? PLAY_HEIGHT) : height)
    this.shake = Math.max(0, this.shake - dt * 1.1)
    const settle = Math.exp(-dt * 11)
    this.kick.x *= settle
    this.kick.z *= settle
    const view = this.focus.clone()
    view.x += this.kick.x * opts.shake
    view.z += this.kick.z * opts.shake
    view.addScaledVector(R, (Math.random() - 0.5) * this.shake * opts.shake).addScaledVector(DEPTH, (Math.random() - 0.5) * this.shake * opts.shake)
    this.pipe.render(view, this.time)
  }

  /** Whether the player has seen this part of the floor. */
  shows = (p: { x: number; z: number }) => this.built.shift?.shows(p) ?? true

  /** How far the left hand has come off a weapon it should be holding, for tools/poses.mjs. */
  slip = () => this.hero.slip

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
