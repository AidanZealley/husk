import * as THREE from 'three'
import type { Area } from '../sim/area'
import { HIGH } from '../sim/levels'
import { isAloft, lift } from '../sim/thrown'
import { drape, settle as fallTo } from './terrain'
import { isCamp, livingIn, peopleIn } from '../sim/camp'
import { ATTACKS, BOSSES, isBoss, specOf } from '../sim/foes'
import { bossIn, kindsIn } from '../sim/regions'
import { dist, type Vec } from '../sim/math'
import { type Aimed, type AttackId, type Blow, type BossKind, type Hero, isOver, type Run, stands, type RunEvent, type Shot } from '../sim/run'
import { inMire } from '../sim/space'
import type { Tune } from '../sim/tune'
import { type GunId, GUNS, type SignatureId, SIGNATURES } from '../sim/weapons'
import { type Arms, FIRST_ARMS, glowsOf, type Hand } from './arms'
import { SHOWN } from './boss'
import { BossView } from './boss/view'
import { Bench, type OnAnvil } from './bench'
import { ANVIL, rang } from './camp'
import { type Beating, Crowd, type CrowdMoment, type Moment, type Stirring } from './crowd'
import { Finds, FOUND, type Rank, type Taken } from './finds'
import { auraOf, glowOf, type Look, PLAIN, type Slot } from './gear'
import { HeroView } from './hero'
import { additive, decal, neon } from './materials'
import { motes, Sparks } from './particles'
import { type Fired, Flights } from './flights'
import { DUST, Dust } from './dust'
import type { Pipeline } from './pipeline'
import { sceneOf } from './forging'
import { Framing } from './framing'
import { mix, span } from './rig'
import { lit, newLit } from './temper'
import { FORMS, KNEELS, LIES, Passing } from './passing'
import { Reach } from './reach'
import { Sight } from './sight'
import { Signatures } from './signatures/view'
import { HUES } from './spells/looks'
import { Mark } from './spells/mark'
import { Spells } from './spells/view'
import { threatTo } from './threat'
import { F, R, U } from './view'
import { WORLDS } from './worlds'

type Struck = Extract<RunEvent, { type: 'hit' | 'kill' }>
type Fx = { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; life: number }
/** How long a plain bolt is. */
const BOLT = 0.8
/** How each gun's shot stretches the same plain bolt. */
const SHELL: Record<GunId, THREE.Vector3> = { pistol: new THREE.Vector3(1, 1, 1), piercer: new THREE.Vector3(0.9, 0.9, 2.4), mortar: new THREE.Vector3(3, 3, 0.55) }
const DEPTH = new THREE.Vector3(F.x, 0, F.z).normalize()
/** How far from the middle of the view something can be and still shake it. The corners are about this far away. */
const NEARBY = 14
/** How far past the edge of the screen bodies are still drawn, for their height, their shadows and the way a camera leans. */
const MARGIN = 4.5
const C = new THREE.Color()

/** From the middle of whatever part of a boss was struck to where the blow meets it. */
const SKIN = 1
/** Bright dust, for the marks a boss leaves. It must never be near the red of a warning. */
const BONE = '#ffe3ad'
/** How each signature leaves a body: in halves, batted away, blown apart, or up in the air. */
const KILLS: Record<SignatureId, Blow> = { line: 'cut', undertow: 'heave', wings: 'slam', upheaval: 'signature', millstone: 'heave', headsman: 'cut' }

/** How long ago a hero fell. */
const fell = ({ action }: Hero) => (action.kind === 'down' || action.kind === 'dead' ? action.t : 0)
/** The ring under every hero but the player's. Violet is no world's enemy colour, and far from the red of a warning. */
export const FRIEND = '#a45cf0'
/** What a hero wears and carries. */
export type Kit = { look: Look; arms: Arms }
/** What the stage has for each hero. */
type Player = {
  group: THREE.Group
  view: HeroView
  /** Where on the floor they were last drawn. */
  at: THREE.Vector3
  /** The colour of what they wear, or that of a friend. */
  color: THREE.IUniform<THREE.Color>
  /** A ring under a friend, so a glance finds them. */
  mark: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null
  /** A ring that fills round them while they are down. Full is when they get up. */
  rescue: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  kit: Kit
  /** The last signature they let go, for what it does to a body. */
  signature: SignatureId
  hilt: THREE.Vector3
  point: THREE.Vector3
}

/** Where the camera looks when it is not following the hero, and how much it sees from top to bottom. */
export type View = { at: THREE.Vector3; height: number }

/** The light over the anvil while something is shown on it. */
const WORKLIGHT = 14
/** The middle of the anvil's top, where there is one. */
export const anvilIn = (area: Area) => { const smith = livingIn(area).find(({ id }) => id === 'smith'); return smith ? new THREE.Vector3(smith.at.x, (area.terrain?.height(smith.at) ?? 0) + ANVIL.y, smith.at.z + ANVIL.z) : null }

const at = ({ x, z }: Vec) => ({ x, z })
/** Draws a run. Reads the run and its events, and never changes either. */
/** With less of their health than this, the red begins to close in. */
const FAINT = 0.38
/** How far it is in on someone who is down, between one beat and the next. */
const WAITS = 0.42
/** Whoever asked for less movement gets the red without its beat. */
const CALM = matchMedia('(prefers-reduced-motion: reduce)')

/** How far around it something heavy throws up the rubble that lies there, and how fast. */
function stirs(e: RunEvent): [size: number, speed: number] | null {
  if (e.type === 'blast') return [e.size * 1.3, 8]
  if (e.type === 'kill' && e.blow === 'burst' && specOf({ kind: e.foe }).blast) return [specOf({ kind: e.foe }).reach, 8]
  if (e.type === 'slam') return [e.size + 2, 6]
  if (e.type === 'part') return e.part === 'pull' || e.part === 'stop' ? null : [Math.max(3, e.size), 6]
  if (e.type === 'strike' && !isBoss({ kind: e.foe }) && specOf({ kind: e.foe }).give < 0.3) return [specOf({ kind: e.foe }).reach, 4.5]
  return null
}

export class Stage {
  readonly focus = new THREE.Vector3(3, 0, 3)
  private treads?: THREE.DataTexture
  private scene = new THREE.Scene()
  readonly me: number
  private world
  private built
  /** One for each hero, in the run's order. */
  private players: Player[]
  private mark = new Mark()
  private dust = new Dust()
  private crowd: Crowd
  private boss: BossView
  private framing = new Framing()
  private bolts: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private casts: THREE.InstancedMesh
  private orbs: THREE.InstancedMesh
  readonly finds: Finds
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
  private sight: Sight
  private reach: Reach
  private signatures: Signatures
  private spells = new Spells()
  private flights = new Flights()
  private passing = new Passing()
  /** Seconds since the player woke at home after a fall, or null once that is over. */
  private woken: number | null = null
  /** How long the player had been fallen in the last picture, and whether anyone was there to meet them. */
  private before = { fell: 0, met: true }
  private bench: Bench
  /** How strongly the effect being shown shakes the view: fully for what the player does or is near, and not at all for the rest. */
  private loud = 1

  /**
   * `me` is which of the run's `heroes` the player is: the one the camera follows and whose blows shake it.
   * With `later`, nothing is compiled or drawn yet, so that `ready` can do it without a pause.
   */
  constructor(private pipe: Pipeline, readonly id: Area['world'], private tell: (m: Moment | Taken) => void, { heroes = 1, me = 0, later = false } = {}) {
    this.me = me
    const w = (this.world = WORLDS[id])
    this.built = w.build(this.scene)
    this.scene.add(this.flash)
    this.crowd = new Crowd(this.scene, w.foe, kindsIn(id), (m) => this.moment(m), heroes)
    this.boss = new BossView(this.scene, bossIn(id), (m) => this.moment(m))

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
    this.bolts = many(new THREE.BoxGeometry(0.11, 0.11, BOLT), neon('#ffffff', 3), 40)
    this.bolts.setColorAt(0, new THREE.Color())
    this.casts = many(new THREE.IcosahedronGeometry(0.27, 1), neon(w.foe.glow, 2.8), 40 * heroes)
    this.orbs = many(new THREE.OctahedronGeometry(0.2), neon('#ff4a5a', 2.6), 20)
    const under = (radius: number, fragment: string) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2), additive(fragment, { c: { value: new THREE.Color() }, q: { value: 0 } }))
      m.renderOrder = 1
      return m
    }
    this.players = Array.from({ length: heroes }, (_, i) => {
      const group = new THREE.Group()
      // Tells a friend from the crowd, and which way they face. The player needs none: the bars and cards say the rest.
      const mark = i === me ? null : under(0.84, `uniform vec3 c; void main(){
        float r=length(vP.xz), a=abs(atan(vP.x,vP.z)); if(r<.6||r>.67+smoothstep(.5,.0,a)*.16) discard; gl_FragColor=vec4(c*2.,.9); }`)
      // What has been done to save whoever lies there is a disc that grows from the middle until it touches the ring.
      const rescue = under(1.7, `uniform vec3 c; uniform float q; void main(){
        float r=length(vP.xz)/1.7;
        if(r>.93){ gl_FragColor=vec4(vec3(1.7),1.); return; }
        float full=.86*sqrt(q); if(r>.86) discard;
        gl_FragColor=vec4(c*(r<full&&r>full-.07?2.6:1.1),r<full?(r>full-.07?1.:.45):.1); }`)
      // Nobody can save someone alone, so a stage for one leaves it out.
      for (const m of [mark, heroes > 1 && rescue]) if (m) group.add(m)
      this.scene.add(group)
      return { group, at: new THREE.Vector3(), color: { value: new THREE.Color() }, mark, rescue, view: new HeroView(group, i === me ? lit : newLit(3), i === me), kit: { look: PLAIN, arms: FIRST_ARMS }, signature: 'line', hilt: new THREE.Vector3(), point: new THREE.Vector3() }
    })
    this.bench = new Bench(this.scene, this.players[me].view)
    this.sight = new Sight(this.players[me].color)
    this.reach = new Reach(this.players[me].color)
    this.signatures = new Signatures(heroes)
    this.scene.add(this.sight.group, this.reach.group, this.sparks.mesh, this.signatures.group, this.spells.group, this.mark.group, this.dust.group, this.passing.group)
    if (w.motes) this.scene.add((this.motes = motes(w.motes.color, w.motes.rise)))
    this.finds = new Finds(this.scene, (at, item, first) => {
      this.burst(at.x, 0.12, at.z, 5, w.dust, 2.2, 0, 0, 0.14)
      if (first) this.tell({ type: 'falls', item, x: at.x, z: at.z })
    }, ({ hero, x, z }) => this.tell({ type: 'raised', hero, x, z }), (by, rank, first) => this.given(by, rank, first))
    if (w.surface) {
      // Body poses are rigid. Rings and other effects follow the surface under each vertex.
      for (const p of this.players) for (const m of [p.mark, heroes > 1 && p.rescue]) if (m) this.scene.add(m)
      this.treads = drape(w.surface, [
        ...this.players.flatMap(p => p.mark ? [p.mark, p.rescue] : [p.rescue]), ...[...this.rings, ...this.slashes, ...this.scars].map(f => f.m),
        this.sight.group, this.reach.group, this.sparks.mesh, this.signatures.group, this.spells.group, this.mark.group, this.dust.group, this.passing.group,
      ])
      if (this.treads) this.crowd.paint(w.surface, this.treads)
    }
    this.crowd.prepare()
    this.present()
    if (!later) this.first()
  }

  /** Reuse the scene and its compiled materials on the way back through a gate. */
  present() {
    this.pipe.setLook(this.world.look)
    this.pipe.open(this.scene, this.world.mirrorY, this.built.unmirrored)
  }

  /** One frame with one of everything in it makes every shader now, and not during the first fight. */
  private first() {
    this.pipe.render(this.focus, 0)
  }
  /** What `later` left out. Most shaders are made without holding up the page, and the frame makes the few for shadows, which only drawing can. */
  async ready() {
    await this.pipe.compile()
    this.first()
  }

  /** How many heroes this stage can show. */
  get heroes() {
    return this.players.length
  }

  /** Whom the camera and the ears are with. Whoever is down or dead watches whoever is left, and stays with them when they fall too. */
  seen({ heroes }: Run): Hero {
    const hero = heroes[this.me]
    return stands(hero) ? hero : heroes.find(stands) ?? heroes.reduce((a, b) => (fell(b) < fell(a) ? b : a))
  }

  /** Takes the shape of the area a new run is in. A no-op in worlds built for one arena. */
  enter(area: Area, hero: Hero) {
    this.pipe.surface = area.terrain ? area : undefined
    if (!this.built.shift) return
    this.built.shift.enter(area)
    this.pipe.setRays(this.world.look, area.deep)
    // Drawn even where there are none, so that no shader waits for the floor that has them.
    const { floor } = this.world.motes ?? {}
    this.motes?.geometry.setDrawRange(0, floor === undefined || floor === (area.floor ?? 0) ? Infinity : 0)
    this.focus.set(hero.x, area.terrain?.height(hero) ?? 0, hero.z)
    this.framing = new Framing()
    for (const pool of [this.slashes, this.scars, this.rings]) for (const f of pool) f.life = 0
    this.flights.clear()
    this.signatures.clear()
    this.dust.clear()
    this.spells.clear()
    this.finds.clear()
    this.woken = null
    this.before = { fell: 0, met: true }
  }
  /** The player wakes here after a fall. */
  wake(run: Run) {
    this.woken = 0
    this.tell({ type: 'wakes', ...at(run.heroes[this.me]) })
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
  private moment(m: CrowdMoment | Beating | Stirring) {
    this.tell(m)
    // Its light is its own, and so is how it gets up.
    if (m.type === 'beat' || m.type === 'stirs') return
    this.loud = this.nearby(m) ? 1 : 0
    const { foe, dust } = this.world
    if (m.type === 'step') {
      this.burst(m.x, 0.1, m.z, 5, dust, 2, 0, 0, 0.17)
      this.jolt(0.045)
    } else if (m.type === 'land') {
      this.burst(m.x, 0.12, m.z, 6 * this.room(), dust, 2.4, m.dx * 0.1, m.dz * 0.1, 0.17)
    } else if (m.type === 'seethe') this.burst(m.x, 2.6, m.z, 1, SHOWN[bossIn(this.id)].colors.glow, 1.6, 0, 0, 0.09)
    else this.blast(m.x, m.z, 4, m.dx, m.dz)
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

  /** Whether something is on the screen or just off it. */
  private nearby(p: Vec) {
    return dist(p, this.focus) < NEARBY
  }

  private light(x: number, z: number, color: string, power: number) {
    if (!this.loud) return
    this.flash.position.set(x, 1.4 + (this.pipe.surface?.terrain?.height({ x, z }) ?? 0), z)
    this.flash.color.set(color)
    this.flash.intensity = Math.max(this.flash.intensity, power)
  }

  show(events: RunEvent[]) {
    this.flights.hear(events)
    const { foe } = this.world
    for (const now of events) {
      // A boss is so big that whatever happens to its middle is out of sight, so blows show where they meet it.
      const e = 'blow' in now && now.type !== 'kill' && isBoss({ kind: now.foe }) ? { ...now, x: now.x - now.dx * SKIN, z: now.z - now.dz * SKIN } : now
      const who = 'hero' in e ? e.hero : undefined
      const stirred = stirs(e)
      if (stirred) this.built.shift?.stir?.(e, ...stirred)
      this.loud = who === undefined ? (this.nearby(e) ? 1 : 0) : who === this.me ? 1 : 0
      const kit = this.players[who ?? this.me].kit
      const { weapon: edge, gun: bolt } = glowsOf(kit.arms)
      // Whose blow just landed. A boss has a show of its own, in `pound`.
      const lands = e.type === 'strike' && !isBoss({ kind: e.foe }) ? specOf({ kind: e.foe }) : null
      if (e.type === 'block' || e.type === 'break') {
        // White sparks thrown back off the shield, on the side it was struck from.
        const [x, z] = [e.x - e.dx * 0.7, e.z - e.dz * 0.7]
        const open = e.type === 'break'
        if (!open) this.crowd.block(e.id, e.dx, e.dz)
        this.burst(x, 1, z, open ? 26 : 9, '#ffffff', open ? 6 : 4, -e.dx, -e.dz, 0.07)
        if (open) { this.ring(x, z, 2.6, '#ffffff'); this.jolt(0.3) }
        else this.slash(x, z, -e.dz, e.dx, 0.5, '#ffffff')
        this.shove(e.dx, e.dz, open ? 0.3 : -0.08)
      } else if (e.type === 'ward') {
        // It slides off, and nothing of the body behind answers.
        this.crowd.ward(e.id)
        this.burst(e.x - e.dx * 0.9, 1.1, e.z - e.dz * 0.9, 5, foe.glow, 3.4, -e.dx, -e.dz, 0.06)
        this.shove(e.dx, e.dz, -0.06)
      } else if (e.type === 'hit' || e.type === 'kill') {
        const kill = e.type === 'kill'
        if (kill) this.deaths++
        const k = kill ? this.room() : 1
        const blow = e.blow === 'signature' || e.blow === 'echo' ? KILLS[this.players[who ?? this.me].signature] : e.blow
        if (kill) this.crowd.kill(e.id, blow, e.dx, e.dz, e.held)
        else this.crowd.hit(e.id, blow, e.dx, e.dz)
        // One that stays where it fell has already had its end.
        const boss = isBoss({ kind: e.foe }) ? SHOWN[e.foe as BossKind] : null
        if (kill && boss) { if (!boss.stays) this.moment({ type: 'erupt', x: e.x, z: e.z, dx: 0, dz: 0 }); continue }
        // Where it really hurts: it all but goes out, and the light of it is thrown over the floor.
        if (e.rich && boss && e.blow !== 'burn') {
          this.burst(e.x, 2.2, e.z, 26, boss.colors.spark ?? boss.colors.glow, 7, -e.dx * 0.6, -e.dz * 0.6, 0.15)
          this.ring(e.x, e.z, 2.6, boss.colors.spark ?? boss.colors.glow)
          this.light(e.x, e.z, boss.colors.spark ?? boss.colors.glow, 44)
          this.jolt(0.22)
        }
        if (kill && e.blow === 'burst' && specOf({ kind: e.foe }).blast) this.blast(e.x, e.z, specOf({ kind: e.foe }).reach, 0, 0)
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
        } else if (e.blow === 'zap') {
          this.burst(e.x, 1.1, e.z, kill ? 14 * k : 7, HUES.lash, 5, e.dx * 0.8, e.dz * 0.8, 0.07)
          this.burst(e.x, 1, e.z, kill ? 12 * k : 4, foe.glow, 4.5, e.dx * 0.8, e.dz * 0.8, 0.1)
          this.shove(e.dx, e.dz, 0.05)
        } else if (e.blow === 'burn') this.burst(e.x, 0.5, e.z, kill ? 12 * k : 2, HUES.cinder, 2.4, 0, 0, 0.08)
        else if (e.blow === 'signature' || e.blow === 'echo') this.struck(e, blow, k, edge)
        else if (e.blow === 'heave') {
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
      } else if (e.type === 'signature') {
        this.players[e.hero].signature = e.signature
        this.signatures.begin(e.hero, e.x, e.z)
      } else if (e.type === 'part') this.part(e, edge)
      else if (e.type === 'spell') {
        const at = this.players[e.hero].view.palm(new THREE.Vector3())
        const color = HUES[e.spell]
        const [s, c] = [Math.sin(e.facing), Math.cos(e.facing)]
        // The ring they have stood in for so long flies outward, because all of it goes at once.
        this.ring(e.x, e.z, 3, color)
        this.burst(at.x, at.y, at.z, 30, color, 5, s * 0.7, c * 0.7, 0.1)
        this.burst(e.x, 0.12, e.z, 18, this.world.dust, 4, -s * 0.4, -c * 0.4, 0.18)
        this.next(this.slashes, at.x, at.y, at.z, 1.1, color, 0.3)
        this.light(at.x, at.z, color, 40)
        this.jolt(0.2)
        this.shove(-s, -c, 0.3)
      } else if (e.type === 'ready') {
        // Enough for one more heavy attack is a glint on the blade. Enough for a spell is all round them.
        const { point } = this.players[e.hero]
        if (e.spell) {
          const color = HUES[e.spell]
          this.ring(e.x, e.z, 1.7, color)
          this.burst(e.x, 0.3, e.z, 14, color, 2.8, 0, 0, 0.09)
          this.light(e.x, e.z, color, 22)
        } else this.next(this.slashes, point.x, point.y, point.z, 0.5, edge, 0.3)
      } else if (e.type === 'dust') {
        if (e.hero === this.me) this.dust.leave(e.hero, e.x, e.z, e.size)
      } else if (e.type === 'zap') {
        const [x, z] = [e.x - e.dx, e.z - e.dz]
        const { view, at: stood } = this.players[e.hero]
        // The first leaves the hand, wherever that is in this picture.
        const from = dist(stood, { x, z }) < 0.8 ? view.palm(new THREE.Vector3()) : new THREE.Vector3(x, 1.15, z)
        this.spells.arc(from, new THREE.Vector3(e.x, 1.1, e.z))
        this.next(this.slashes, e.x, 1.1, e.z, 0.5, HUES.lash, e.n * 1.3)
        this.light(e.x, e.z, HUES.lash, 13)
        // Every one is a beat of its own, and together they climb.
        this.jolt(0.09 + 0.012 * Math.min(8, e.n))
      }
      else if (e.type === 'slam') {
        const { size } = e
        this.next(this.scars, e.x, 0.12, e.z, 2.9 * size, edge, Math.random() * 6)
        this.ring(e.x, e.z, 3.6 * size, edge)
        this.burst(e.x, 0.15, e.z, Math.round(26 * size), this.world.dust, 6.5 * size, 0, 0, 0.2 * size)
        this.burst(e.x, 0.2, e.z, Math.round(16 * size), edge, 7 * size)
        this.light(e.x, e.z, edge, 34 / size)
        this.jolt(0.34 * size)
      } else if (e.type === 'blast' && e.spell) {
        const color = HUES[e.spell]
        const big = e.size / 2.9
        this.ring(e.x, e.z, e.size * 1.2, color)
        this.burst(e.x, 0.25, e.z, Math.round(26 * big), this.world.dust, 6.5, 0, 0, 0.22)
        this.burst(e.x, 0.5, e.z, Math.round(24 * big), color, 7.5, 0, 0, 0.12)
        this.light(e.x, e.z, color, 24 * big)
        this.jolt(0.34 * big)
        if (e.spell === 'cinder') {
          this.next(this.scars, e.x, 0.12, e.z, e.size, color, Math.random() * 6)
          this.spells.burst(e.x, e.z, e.size)
        } else this.ring(e.x, e.z, e.size * 0.6, '#ffffff')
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
      } else if (lands && lands.give < 0.3 && lands.arc >= Math.PI) {
        // Too heavy to be pushed, so the floor feels it.
        this.ring(e.x, e.z, lands.reach * 1.2, foe.glow)
        this.burst(e.x, 0.2, e.z, 26, this.world.dust, 6, 0, 0, 0.24)
        this.next(this.scars, e.x, 0.12, e.z, 3, foe.glow, Math.random() * 6)
        this.jolt(0.32)
      } else if (e.type === 'strike' && e.attack) this.pound(e, e.foe as BossKind, e.attack)
      else if (e.type === 'shock') {
        for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; this.burst(e.x + Math.sin(a) * e.from, 0.15, e.z + Math.cos(a) * e.from, 2, this.world.dust, 4, Math.sin(a), Math.cos(a), 0.18) }
        this.jolt(0.16)
      }
      else if (lands?.tether) {
        this.ring(e.x, e.z, lands.reach * 1.1, foe.glow)
        this.burst(e.x, 1.4, e.z, 18, foe.glow, 6)
        this.jolt(0.12)
      } else if (e.type === 'snap') {
        this.burst(e.x, 1.2, e.z, 7, foe.glow, 3.4)
      } else if (e.type === 'smash') {
        this.built.shift?.smash?.(e)
        if (e.material) {
          this.burst(e.x, 0.35, e.z, 10, this.world.dust, 3, e.dx, e.dz, 0.18)
          continue
        }
        for (const [y, n, size] of [[0.5, 12, 0.13], [0.9, 12, 0.08]]) this.burst(e.x, y, e.z, n, '#d8b48c', 7, e.dx, e.dz, size)
        this.burst(e.x, 0.4, e.z, 16, this.world.dust, 4, e.dx, e.dz, 0.3)
        this.jolt(0.45)
      } else if (e.type === 'fall') {
        this.burst(e.x, 0.15, e.z, 14, this.world.dust, 4, 0, 0, 0.2 * e.size + 0.06)
        this.ring(e.x, e.z, 1.1 + e.size, '#ffffff')
        this.jolt(0.2)
      } else if (e.type === 'crash') {
        this.burst(e.x, 0.8, e.z, 22, this.world.dust, 6, 0, 0, 0.22)
        this.ring(e.x, e.z, 2.4, '#ffffff')
        this.jolt(0.4)
      } else if (e.type === 'hurt' || e.type === 'down' || e.type === 'dead') {
        this.burst(e.x, 1.1, e.z, 22, '#ff3040', 5)
        this.light(e.x, e.z, '#ff3040', 40)
        this.jolt(e.type === 'hurt' ? 0.34 : 0.6)
        if (e.type === 'hurt') this.shove(e.dx, e.dz, 0.45)
      } else if (e.type === 'dash') {
        this.burst(e.x, 0.12, e.z, 12, this.world.dust, 3, 0, 0, 0.17)
        this.ring(e.x, e.z, 1.2, glowOf(kit.look.chest))
      } else if (e.type === 'up') {
        const color = who === this.me ? glowOf(kit.look.chest) : FRIEND
        this.burst(e.x, 0.6, e.z, 34, color, 7)
        this.burst(e.x, 0.2, e.z, 20, this.world.dust, 7, 0, 0, 0.2)
        this.ring(e.x, e.z, 3.6, color)
        this.light(e.x, e.z, color, 40)
        this.jolt(0.3)
      }
      else if (e.type === 'sprout') {
        this.burst(e.x, 0.2, e.z, 14, this.world.dust, 4, 0, 0, 0.16)
        this.ring(e.x, e.z, e.size, foe.glow)
      }
      else if (e.type === 'cast' || e.type === 'spark') this.burst(e.x, 1, e.z, 8, foe.glow, 3)
      else if (e.type === 'find') this.finds.take(e)
      else if (e.type === 'drop' && e.prize) {
        for (const size of [5.5, 3.4]) this.ring(e.x, e.z, size, FOUND)
        this.burst(e.x, 0.3, e.z, 40, FOUND, 8)
        this.light(e.x, e.z, FOUND, 60)
        this.jolt(0.3)
      } else if (e.type === 'drop') { this.burst(e.x, 1, e.z, 14, FOUND, 5); this.ring(e.x, e.z, 1.8, FOUND); this.light(e.x, e.z, FOUND, 20) }
      else if (e.type === 'heal') { this.burst(e.x, 1, e.z, 18, '#ff4a5a', 4); this.ring(e.x, e.z, 1.4, '#ff4a5a') }
    }
  }

  /** Something they picked up has flown into a hero: it is heard now, and they light up for a moment. The `first` piece of a pile speaks for all of it. */
  private given(e: Taken, rank: Rank, first: boolean) {
    const { view, at } = this.players[e.hero]
    const { x, z } = at
    this.loud = e.hero === this.me ? 1 : 0
    if (!first) return this.burst(x, 1.2, z, 3, FOUND, 2.4, 0, 0, 0.08)
    this.tell(e)
    if (rank === 'prize') {
      for (const size of [5.5, 3.4]) this.ring(x, z, size, FOUND)
      this.burst(x, 1.2, z, 44, FOUND, 8)
      this.light(x, z, FOUND, 60)
      this.jolt(0.3)
      view.glint(1.4)
      return
    }
    const k = { common: 0.45, gear: 1, rare: 1.3 }[rank]
    this.burst(x, 1.2, z, Math.round(12 * k), FOUND, 3.6, 0, 0, 0.09)
    if (rank !== 'common') this.ring(x, z, 1.5 * k, FOUND)
    this.light(x, z, FOUND, 18 * k)
    view.glint(0.75 * k)
  }

  /** A signature meets someone. `k` is how big a show this death may have. */
  private struck(e: Struck, blow: Blow, k: number, edge: string) {
    const { foe, dust } = this.world
    const kill = e.type === 'kill'
    if (blow === 'cut') {
      // Bright and thin, all along the way the blade went.
      this.burst(e.x, 1, e.z, kill ? 22 * k : 12, foe.glow, 7, e.dx * 0.9, e.dz * 0.9, 0.11)
      this.burst(e.x, 1, e.z, 6, edge, 5, e.dx * 0.6, e.dz * 0.6, 0.08)
      this.slash(e.x, e.z, e.dx, e.dz, 0.9 + 0.7 * k, edge)
    } else {
      const up = blow === 'signature'
      this.burst(e.x, up ? 0.3 : 0.9, e.z, kill ? 20 * k : 10, foe.glow, up ? 9 : 7, e.dx * (up ? 0.25 : 0.9), e.dz * (up ? 0.25 : 0.9), 0.13)
      this.slash(e.x, e.z, e.dx, e.dz, kill ? 1 + 0.4 * k : 0.9, edge)
      if (blow === 'heave') this.burst(e.x, 0.15, e.z, 6, dust, 4, e.dx, e.dz, 0.2)
    }
    this.light(e.x, e.z, kill ? foe.glow : edge, kill ? 26 * k : 14)
    this.jolt(0.12 + 0.1 * k)
    this.shove(e.dx, e.dz, 0.18)
  }

  /** What comes of a heavy attack once it has begun. What stays in the picture for a while is `signatures/view.ts`. */
  private part({ signature, part, x, z, n, size, facing }: Extract<RunEvent, { type: 'part' }>, edge: string) {
    const { dust } = this.world
    const [s, c] = [Math.sin(facing), Math.cos(facing)]
    // One that costs more is a bigger moment.
    const big = SIGNATURES[signature].costs < 0.5 ? 0.78 : 1
    if (part === 'stop') {
      this.burst(x, 0.12, z, 14, dust, 3.4, s, c, 0.18)
      this.jolt(0.08)
    } else if (part === 'open') {
      this.light(x, z, edge, 30 * big)
      this.jolt(Math.min(0.42, 0.22 + n * 0.03) * big)
      this.shove(-s, -c, 0.4 * big)
    } else if (part === 'pull') {
      this.signatures.whirl(x, z, size, false, edge)
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; this.burst(x + Math.sin(a) * size * 0.85, 0.15, z + Math.cos(a) * size * 0.85, 2, dust, 4.5, -Math.sin(a), -Math.cos(a), 0.18) }
      this.jolt(0.12 * big)
    } else if (part === 'rip') {
      this.signatures.whirl(x, z, size * 1.15, true, edge)
      this.ring(x, z, size * 1.2, edge)
      this.burst(x + s * 1.4, 0.6, z + c * 1.4, 26, edge, 8 * big, s * 0.4, c * 0.4, 0.12)
      this.burst(x, 0.15, z, 18, dust, 6, 0, 0, 0.2)
      this.light(x + s, z + c, edge, 46 * big)
      this.jolt(0.42 * big)
      this.shove(s, c, 0.45 * big)
    } else if (part === 'fly') {
      this.burst(x + s * 1.2, 1, z + c * 1.2, 20, edge, 5, s * 1.5, c * 1.5, 0.1)
      this.burst(x, 0.12, z, 14, dust, 4.5, -s * 0.5, -c * 0.5, 0.18)
      this.light(x + s * 1.5, z + c * 1.5, edge, 44 * big)
      this.jolt(0.2 * big)
      this.shove(-s, -c, 0.25 * big)
    } else if (part === 'turn') {
      // Wider and heavier each time round, and the last of it is thrown out over the floor.
      this.signatures.whirl(x, z, size * 1.12, true, edge)
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + n; this.burst(x + Math.sin(a) * size * 0.7, 0.15, z + Math.cos(a) * size * 0.7, 2, dust, 4.5, Math.cos(a), -Math.sin(a), 0.2) }
      this.light(x, z, edge, 22 + n * 8)
      this.jolt(0.16 + n * 0.08)
      if (n > 1) this.ring(x, z, size * 1.15, edge)
    } else if (part === 'land') {
      if (signature === 'headsman') this.signatures.ring(x + s * 1.3, z + c * 1.3, size + 0.2, edge)
      this.next(this.scars, x + s * 1.5, 0.12, z + c * 1.5, 2.6 * big, edge, Math.random() * 6)
      this.burst(x + s * 1.5, 0.2, z + c * 1.5, 24, dust, 6.5, 0, 0, 0.24)
      this.burst(x + s * 1.5, 0.2, z + c * 1.5, 14, edge, 7, s * 0.4, c * 0.4, 0.13)
      this.light(x + s * 1.5, z + c * 1.5, edge, 40 * big)
      this.jolt(0.5 * big)
      this.shove(s, c, 0.3 * big)
    } else if (part === 'ring') {
      this.signatures.ring(x, z, size, edge)
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; this.burst(x + Math.sin(a) * size * 0.8, 0.2, z + Math.cos(a) * size * 0.8, 3, dust, 4.5, Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.22) }
    } else if (part === 'after') {
      this.burst(x + s * 1.5, 0.2, z + c * 1.5, 14, dust, 5.5, s * 0.3, c * 0.3, 0.22)
      this.jolt(0.24 * big)
    } else if (part === 'back' || part === 'across') {
      this.burst(x, 0.9, z, 12, edge, 6, s, c, 0.1)
      this.light(x + s * 2, z + c * 2, edge, 24 * big)
      this.jolt(0.14 * big)
    } else if (part === 'tooth') {
      this.signatures.tooth(x, z, facing, size, n, edge)
      this.burst(x, 0.2, z, 9, dust, 5.5, s * 0.3, c * 0.3, 0.24)
      this.burst(x, 0.2, z, 4, edge, 6, s * 0.2, c * 0.2, 0.12)
      // Louder and louder to the last of them.
      this.jolt((0.16 + n * 0.04) * big)
    }
  }

  /** The flash of a shot, at the end of the barrel it leaves. This waits for the picture, because until then nobody knows where that is. */
  private flare(e: Fired, at: THREE.Vector3) {
    this.loud = e.hero === this.me ? 1 : 0
    const bolt = glowsOf(this.players[e.hero].kit.arms).gun
    const [dx, dz] = [Math.sin(e.facing), Math.cos(e.facing)]
    // Bigger guns flash wider, throw more out ahead and shove the view back.
    const size = { pistol: 0, piercer: 1, mortar: 2 }[e.gun]
    this.burst(at.x, at.y, at.z, 2 + size * size * 2, bolt, 2 + size, dx * size * 0.8, dz * size * 0.8, 0.1 + size * 0.02)
    if (size) this.next(this.slashes, at.x, at.y, at.z, 0.3 + size * 0.25, bolt, Math.atan2(-(dx + dz) * 0.55, dx - dz))
    if (size === 2) this.burst(e.x - dx * 2, 1.2, e.z - dz * 2, 10, this.world.dust, 3, -dx, -dz, 0.18)
    this.light(at.x, at.z, bolt, 12 + size * 7)
    this.jolt(0.03 + size * 0.05)
    this.shove(-dx, -dz, size * 0.12)
  }

  /** A boss's blow meets the floor. */
  private pound({ x, z, facing = 0 }: Vec & { facing?: number }, kind: BossKind, attack: AttackId) {
    const { dust } = this.world
    const { colors: { glow, glass }, lands } = SHOWN[kind]
    const [s, c] = [Math.sin(facing), Math.cos(facing)]
    const spec = ATTACKS[attack]
    // Everything it swings throws up dust along the way, as far as it reaches.
    if (spec.arc < Math.PI && !lands[attack]) {
      if (spec.warn === 'zone') for (let i = -3; i <= 3; i++) { const a = facing + (i / 3) * spec.arc; this.burst(x + Math.sin(a) * spec.reach * 0.8, 0.2, z + Math.cos(a) * spec.reach * 0.8, 4, dust, 3.6, Math.sin(a) * 0.6, Math.cos(a) * 0.6, 0.2) }
      this.jolt(0.2)
      return
    }
    const [ahead, size] = lands[attack] ?? [spec.ahead, 0.8]
    const [px, pz] = [x + s * ahead, z + c * ahead]
    this.next(this.scars, px, 0.12, pz, 3.6 * size, glow, 1)
    this.burst(px, 0.2, pz, 40 * size, dust, 7, 0, 0, 0.26)
    this.burst(px, 0.2, pz, 16 * size, BONE, 6, 0, 0, 0.12)
    this.light(px, pz, BONE, 50 * size)
    this.jolt(0.62 * size)
    if (spec.ahead || spec.warn === 'lane') { this.ring(px, pz, 2.4, BONE); return }
    // As far as it hurts, and no further.
    this.ring(x, z, spec.reach * 1.1, BONE)
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, r = spec.reach * 0.87; this.burst(x + Math.sin(a) * r, 0.15, z + Math.cos(a) * r, 4 * size, dust, 3.4, Math.sin(a), Math.cos(a), 0.22) }
    if (attack !== BOSSES[kind].breaks) return
    // What held it comes apart: pieces over everything, and what the roof had left to drop.
    this.burst(px, 1.4, pz, 46, glass ?? BONE, 9, 0, 0, 0.42)
    this.burst(px, 1.2, pz, 22, BONE, 8, 0, 0, 0.24)
    for (const r of [7.5, 4.6]) this.ring(px, pz, r, glow)
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 2.5 + (i % 5) * 1.7; this.burst(x + Math.sin(a) * r, 3.4 + (i % 3), z + Math.cos(a) * r, 3, dust, 0.6, 0, 0, 0.24) }
    this.light(px, pz, glow, 110)
    this.jolt(1.1)
  }

  /** The player's hero has something that reached the last temper. `then` is called as the light comes, which is a moment after. */
  exalt(then: () => void) {
    const { view, at, kit } = this.players[this.me]
    view.exalt(() => {
      const { x, z } = at
      const aura = auraOf(kit.look.chest)
      for (const size of [6.5, 4.2, 2.4]) this.ring(x, z, size, aura)
      this.burst(x, 1, z, 60, aura, 7)
      this.light(x, z, aura, 90)
      this.jolt(0.45)
      then()
    })
  }

  /** The smith strikes what is on the anvil. The last blow is the one that makes it. */
  strike(area: Area, last: boolean) {
    const at = anvilIn(area)
    if (!at) return
    // In front of the piece, which is drawn toward the eye.
    at.addScaledVector(F, -2.8)
    const { y } = at
    this.loud = 1
    this.burst(at.x, y + 0.3, at.z, last ? 30 : 14, '#ffb648', last ? 5 : 3.4, 0, 0, 0.05)
    this.next(this.slashes, at.x, y + 0.5, at.z, last ? 0.75 : 0.45, '#ffcf8a', 0.3)
    this.light(at.x + 0.4, at.z + 1.2, '#ffb648', last ? 40 : 22)
    this.jolt(last ? 0.14 : 0.07)
  }

  private shove(dx: number, dz: number, power: number) {
    this.kick.x += dx * power * this.loud
    this.kick.z += dz * power * this.loud
  }

  private jolt(power: number) {
    this.shake = Math.max(this.shake, power * this.loud)
  }

  /** `cursor` is in -1..1, and the camera leans toward it. */
  draw(run: Run, dt: number, cursor: { x: number; y: number }, opts: { /** In the run's order. */ kits: Kit[]; build: number; tune: Tune; view?: View; sight?: Vec | null; /** Where the player would send their spell. */ spell?: Aimed | null; anvil?: OnAnvil | null }) {
    // Scenery keeps its own clock, so fire and water move through hit-stops and pauses.
    this.time += dt
    this.deaths *= Math.exp(-dt * 1.6)
    const hero = run.heroes[this.me]
    const sunk = this.pass(run, hero, dt)
    this.players.forEach((p, i) => {
      const h = run.heroes[i]
      // The inventory, the smith and the trader show the player alone. Only the player carries a light, so hiding anyone else leaves the number of lights as it was.
      p.group.visible = !!h
      if (!h) { if (p.mark) p.mark.visible = false; p.rescue.visible = false; return }
      if (run.area.terrain) {
        p.group.position.y = h.action.kind === 'thrown' && isAloft(h.action) ? lift(h.action.t, HIGH) : fallTo(p.group.position.y, run.area.terrain.height(h), dt)
        p.group.updateWorldMatrix(true, false)
      }
      p.kit = opts.kits[i]
      const { look, arms } = p.kit
      const color = i === this.me ? glowOf(look.chest) : FRIEND
      p.at.set(h.x, 0, h.z)
      p.color.value.set(color)
      if (p.mark) {
        p.mark.position.set(h.x, 0.17, h.z)
        p.mark.rotation.y = h.facing
        p.mark.visible = stands(h)
        p.mark.material.uniforms.c.value.set(color)
      }
      p.rescue.position.set(h.x, 0.18, h.z)
      p.rescue.visible = h.action.kind === 'down' && !isOver(run)
      p.rescue.material.uniforms.c.value.set(color)
      if (h.action.kind === 'down') p.rescue.material.uniforms.q.value = Math.min(1, h.action.done / h.action.need)
      p.view.wear(look, arms, opts.build)
      const kneels = i === this.me && this.woken !== null && this.woken < KNEELS
      p.view.pose(kneels ? { ...h, action: { kind: 'down', t: 0.4, done: 0, need: 1 } } : h, this.time, h.held > 0 ? 0 : dt, opts.tune.reach, threatTo(h, run))
      if (i === this.me) p.view.root.position.y -= sunk
      p.view.blade(p.hilt, p.point)
      if (p.view.trod) this.tell({ type: 'tread', hero: i, x: h.x, z: h.z, mire: inMire(run.area, h) })
    })
    this.mark.draw(run, hero, opts.spell ?? null, opts.tune, dt)
    this.sight.draw(run, hero, !stands(hero) ? null : opts.sight ?? null)
    this.reach.draw(run.area, hero, dt)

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
    shift?.follow(run, this.focus, dt, this.pipe.view, this.tell)
    const [w, h] = this.pipe.extent
    this.crowd.draw(run, this.time, dt, opts.tune.warning, this.shows, (f) => {
      const [x, z] = [f.x - this.focus.x, f.z - this.focus.z]
      return Math.abs(x * R.x + z * R.z) < w / 2 + MARGIN && Math.abs(x * DEPTH.x + z * DEPTH.z) < h / 2 / -F.y + MARGIN
    })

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
    const { flights, fired } = this.flights.draw(run, dt, (i) => this.players[i].view.barrel(new THREE.Vector3()))
    for (const e of fired) this.flare(e, this.players[e.hero].view.barrel(new THREE.Vector3()))
    const ahead = new THREE.Vector3(0, 0, 1)
    const glow = (by: number) => glowsOf(this.players[by].kit.arms).gun
    fill(this.bolts, flights, ({ gun, by, at, way, long, hit, k }) => {
      q.setFromUnitVectors(ahead, way.clone().normalize())
      const shell = SHELL[gun].clone()
      if (k === undefined) shell.z = hit ? long / BOLT : Math.min(shell.z, long / BOLT)
      if (k !== undefined) {
        q.setFromAxisAngle(up, Math.atan2(way.x, way.z)).multiply(spin.setFromAxisAngle(right, k * 9))
        if (dt) this.burst(at.x, at.y, at.z, 1, glow(by), 0.6, 0, 0, 0.14)
      }
      if (run.area.terrain) at.y += run.area.terrain.height(at)
      m.compose(at, q, shell)
    })
    for (let i = 0; i < this.bolts.count; i++) this.bolts.setColorAt(i, C.set(glow(flights[i].by)))
    this.bolts.instanceColor!.needsUpdate = this.bolts.count > 0
    fill(this.casts, run.shots.filter((s) => s.from === 'foe'), (s) => { const k = 1 + Math.sin(this.time * 20 + s.id) * 0.15; m.makeScale(k, k, k).setPosition(s.x, 1 + (run.area.terrain?.height(s) ?? 0), s.z) })
    fill(this.orbs, run.orbs.filter(this.shows), (o) => m.compose(new THREE.Vector3(o.x, 0.6 + Math.sin(this.time * 4 + o.id) * 0.12, o.z), q.setFromAxisAngle(up, this.time * 3), one))

    this.signatures.draw(run, dt, this.players.map(({ hilt, point, kit, group }) => ({ hilt, point, up: group.position.y, color: glowsOf(kit.arms).weapon })), opts.tune)
    this.dust.draw(run, dt)
    this.spells.draw(run, dt, this.time)
    // The hero on show has left the floor behind.
    if (opts.view) this.finds.clear()
    this.finds.draw(run, this.time, dt, this.shows)

    this.boss.draw(run, this.time, dt, opts.tune.warning, this.shows)
    const { anvil = null } = opts
    this.built.tick(this.time, anvil && (anvil.made ? sceneOf(anvil.made.show).hammer : 0.25), this.woken)
    const smith = livingIn(run.area).find(({ id }) => id === 'smith')
    if (smith && !anvil && rang(this.time - dt, this.time)) this.tell({ type: 'smith', ...smith.at })
    const top = anvilIn(run.area)
    this.bench.draw(top ? anvil : null, this.players[this.me].kit, top ?? this.focus, this.time)
    // The only light of its own that it has is the one for flashes, so that the number of lights stays as it is.
    if (top && anvil && this.flash.intensity < WORKLIGHT) {
      this.flash.position.copy(top).addScaledVector(F, -3.4).addScaledVector(R, -1.4).addScaledVector(U, 1.6)
      this.flash.color.set('#fff1dc')
      this.flash.intensity = WORKLIGHT
    }

    // Leaning toward the cursor shows more of what the player is aiming at. In an arena the view also keeps toward its middle.
    const seen = this.seen(run)
    const lead = new THREE.Vector3(seen.x, 0, seen.z).multiplyScalar(shift ? 1 : 0.75).addScaledVector(R, cursor.x * 0.9).addScaledVector(DEPTH, cursor.y * 0.9 + 1)
    if (run.area.terrain) lead.y = run.area.terrain.height(seen) + 0.65
    const [wide, high] = this.pipe.extent
    const tall = opts.view?.height ?? this.framing.frame(run, hero, lead, wide / high, opts.tune.bossView, dt)
    const ease = 1 - Math.exp(-dt * 7)
    this.focus.lerp(opts.view?.at ?? lead, ease)
    const height = mix(this.pipe.view, tall, ease)
    if (height !== this.pipe.view) this.pipe.zoom(Math.abs(height - tall) < 0.01 ? tall : height)
    this.shake = Math.max(0, this.shake - dt * 1.1)
    const settle = Math.exp(-dt * 11)
    this.kick.x *= settle
    this.kick.z *= settle
    const view = this.focus.clone()
    view.x += this.kick.x * opts.tune.shake
    view.z += this.kick.z * opts.tune.shake
    view.addScaledVector(R, (Math.random() - 0.5) * this.shake * opts.tune.shake).addScaledVector(DEPTH, (Math.random() - 0.5) * this.shake * opts.tune.shake)
    this.fail(hero, opts.tune, view, dt, !!opts.view)
    this.pipe.render(view, this.time)
  }

  private motes?: THREE.Points
  private failing = { drain: 0, wane: 0, beats: 0 }
  /**
   * The world as someone sees it who is nearly gone: red closes in with their health, faster beating the less there is, and what is not them loses its colour once they fall.
   * While they lie there waiting for a friend it is both, and their heart is heard in the red: slow at first, and quicker the nearer they are to getting up.
   */
  private fail(hero: Hero, tune: Tune, view: THREE.Vector3, dt: number, posed: boolean) {
    const f = this.failing, { action } = hero
    const lies = !posed && action.kind === 'down' ? Math.min(1, action.done / action.need) : null
    const falls = posed || stands(hero) ? 0 : 1
    const wanes = posed || (falls && lies === null) ? 0 : lies !== null ? WAITS : 1 - span(hero.hp / tune.health, 0.05, FAINT)
    f.drain += Math.sign(falls - f.drain) * Math.min(Math.abs(falls - f.drain), dt * (falls ? 0.95 : 2.5))
    f.wane += (wanes - f.wane) * Math.min(1, dt * 5)
    if (f.wane < 0.004) f.wane = f.beats = 0
    f.beats += dt * (lies === null ? 1.1 + f.wane * 0.9 : 0.8 + lies * 0.8)
    // Two knocks and a rest.
    const k = f.beats % 1
    const beat = f.wane && !CALM.matches ? Math.exp(-k * 9) + (k > 0.24 ? 0.6 * Math.exp(-(k - 0.24) * 9) : 0) : 0
    this.pipe.fade(f.drain, f.wane + (lies === null ? 0 : beat * 0.45), beat, this.pipe.locate(hero.x, hero.z, view, 0.8))
  }

  /** Being taken apart after a fall, and put together at home, and the teacher's coming. Says how far under the floor the player is for it. */
  private pass(run: Run, hero: Hero, dt: number) {
    const { before } = this
    const gone = isOver(run) && hero.action.kind === 'dead' && hero.action.t >= LIES ? hero.action.t - LIES : null
    if (gone !== null && before.fell < LIES) this.tell({ type: 'unmade', ...at(hero) })
    before.fell = fell(hero)
    if (this.woken !== null) {
      // Nobody is kept on their knees who wants to go.
      this.woken += dt * (Math.hypot(hero.vx, hero.vz) > 0.5 ? 3 : 1)
      if (this.woken > Math.max(FORMS + 0.6, KNEELS)) this.woken = null
    }
    const [met] = isCamp(run.area) ? [] : peopleIn(run)
    if (met && !before.met) {
      this.ring(met.at.x, met.at.z, 2.6, DUST)
      this.burst(met.at.x, 1.1, met.at.z, 26, DUST, 4)
      this.tell({ type: 'comes', ...at(met.at) })
    }
    before.met = !!met
    return this.passing.draw(hero, gone, this.woken)
  }

  get fog() { return this.built.shift?.fog }
  /** Whether the player has seen this part of the floor. */
  shows = (p: { x: number; z: number }) => this.fog?.shows(p) ?? true

  /** Where something the player's hero wears or holds is. */
  spots = (place: Slot | Hand) => this.players[this.me].view.spots(place)

  /** How far the left hand has come off a weapon it should be holding, for tools/poses.mjs. */
  slip = () => this.players[this.me].view.slip

  dispose() {
    this.built.shift?.dispose?.()
    this.treads?.dispose()
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
        o.geometry.dispose()
        for (const m of [o.material].flat()) (m as THREE.Material).dispose()
      }
      if (o instanceof THREE.Light) o.dispose()
    })
  }
}
