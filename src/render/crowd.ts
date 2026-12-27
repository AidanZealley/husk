import type { DoorStyle } from './doors'
import { HIGH } from '../sim/levels'
import { isAloft, lift } from '../sim/thrown'
import { Paint, settle } from './terrain'
import * as THREE from 'three'
import { isBoss, isGreat, isLit, laneOf, middleOf, specOf } from '../sim/foes'
import { landed, leavesOf } from '../sim/patches'
import { BAND, rolls, waveOf } from '../sim/shocks'
import { asleep } from '../sim/horde'
import type { Area } from '../sim/area'
import { dist, type Vec } from '../sim/math'
import { linksOf, WIDE } from '../sim/trios'
import type { Blow, BossKind, BodyKind, Foe, Run } from '../sim/run'
import { buildModels, DESIGNS } from './foes'
import type { Body, Model } from './foes/kit'
import { Growth } from './foes/works/growth'
import { additive, DANGER, decal, marked, neon, toon } from './materials'
import { impact, newBody, pose } from './moves'
import { UNREFLECTED } from './pipeline'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { F, R, U } from './view'
import type { World } from './worlds'
import { PUPPET_STATE, Puppets } from './puppets'
import { MARK, tierOf, tiers } from './tiers'

/** The most of each drawn at once, for each hero in the run, because more heroes bring more monsters. ROOM is for bodies of one kind, living and dead. */
const ROOM = 72
const WARNINGS = 48
/** How many times as many where a warning may lie on several heights at once. */
const LAYERS = 4
const BEAMS = 24
/** Tells the shader of a warning that this one has landed and stays. Those still coming run from 0 to 1. */
const LINGERS = 2
/** Small health bars at once. Only the wounded have one. */
const BARS = 64
const CROWNS = 12
const SHELLS = 12
const LINKS = 12
const UP = new THREE.Vector3(0, 1, 0)
const AHEAD = new THREE.Vector3(0, 0, 1)

/** Something an enemy's body did that deserves an effect. The stage decides what each looks like. A boss `seethe`s all through its second stage, is `felled` when its last fall begins, and `loosed` when it gets free of what it was stuck in. */
export type CrowdMoment = { type: 'step' | 'land' | 'erupt' | 'felled' | 'loosed' | 'seethe'; /** Only a boss says which it is. */ foe?: BossKind; x: number; z: number; dx: number; dz: number }
/** One blow of a heart: the one under the Works, or a boss's own, which can lie `bare`. */
export type Beating = { type: 'beat'; power: number; bare?: true; x: number; z: number }
/** A boss wakes. */
export type Stirring = { type: 'stirs'; foe: BossKind; x: number; z: number }
/** Anything that can be heard and is not the simulation's to say. A hero treads each time a foot comes down, in `mire` or on dry ground, `smith` is the hammer on the anvil, a door `opens` to whoever comes up to it, a find `falls` to the floor and a prize is `raised` over whoever took it, and the heart under the Works `beat`s. */
export type Moment = CrowdMoment | Beating | Stirring | { type: 'tread'; hero: number; x: number; z: number; mire: boolean } | { type: 'smith'; x: number; z: number } | { type: 'opens'; style: DoorStyle; x: number; z: number } | { type: 'falls'; item: string; x: number; z: number } | { type: 'raised'; hero: number; x: number; z: number } | Passage
/** A hero who fell is taken apart, or wakes at home, or somebody comes to meet them. */
export type Passage = { type: 'unmade' | 'wakes' | 'comes'; x: number; z: number }

/** A piece of a killed enemy: several parts tumbling together until they hit the floor and come apart. */
type Wreck = {
  parts: { part: number; at: THREE.Matrix4 }[]
  pos: THREE.Vector3
  vel: THREE.Vector3
  turn: THREE.Quaternion
  axis: THREE.Vector3
  spin: number
  /** Height of the centre when lying on the floor. */
  low: number
  t: number
  landed: number
  heat: number
}
/** Everything left of one killed enemy. */
type Corpse = { kind: BodyKind; tier: number; wrecks: Wreck[]; held: number }
/** `held` is what is left of the hit pause it died in. */
type Dying = { held: number; body: Body; blow: Blow; dx: number; dz: number; t: number }

const M = new THREE.Matrix4()
const N = new THREE.Matrix4()
const Q = new THREE.Quaternion()
const V = new THREE.Vector3()
const S = new THREE.Vector3()
const ONE = new THREE.Vector3(1, 1, 1)
/** Flat to the locked camera. */
const FACING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F.clone().negate()))
/** What a kind's blows bring up out of the floor. */
const growsOf = ({ kind }: { kind: Foe['kind'] }) => (kind === 'stag' ? 'roots' : kind === 'doorkeeper' ? undefined : DESIGNS[kind].grows)
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** Draws every enemy, living and dead, with one draw call for each kind and one for each shape of warning. */
export class Crowd {
  private models: Record<BodyKind, Model>
  private puppets: Record<BodyKind, Puppets>
  /** The run all bodies below belong to. Another run may use the same ids for other enemies. */
  private run: Run | null = null
  private bodies = new Map<number, Body>()
  private dying: Dying[] = []
  private corpses: Corpse[] = []
  private zones: THREE.InstancedMesh
  private lanes: THREE.InstancedMesh
  private shocks: THREE.InstancedMesh
  private beams: THREE.InstancedMesh
  /** Between the three of a trio. */
  private links: THREE.InstancedMesh
  private crowns: THREE.InstancedMesh
  private shells: THREE.InstancedMesh
  private bars: THREE.InstancedMesh
  /** What comes up out of the floor, or lands on it. */
  private growth: Growth | null
  /** Whether those who protect others here do it with roots. */
  private readonly caged: boolean
  private ground?: Paint

  constructor(scene: THREE.Scene, look: World['foe'], private readonly kinds: BodyKind[], private tell: (m: CrowdMoment) => void, heroes = 1) {
    const glsl = (c: THREE.Color) => `vec3(${c.toArray().map((n) => n.toFixed(3)).join(',')})`
    const own = new THREE.Color(look.color)
    const shared = glsl(own.multiplyScalar(1 / (own.r * 0.3 + own.g * 0.6 + own.b * 0.1)))
    const ember = glsl(new THREE.Color(look.glow).multiplyScalar(2.6))
    const rim = glsl(new THREE.Color(look.glow).lerp(new THREE.Color('#ffffff'), 0.25).multiplyScalar(0.55))
    // Each part carries flash (turns it white), heat (drives its lights), burn (above zero once dead, and eats it away) and its tier.
    const skin = (hue: string) => toon({
      grime: 0.25,
      outline: MARK,
      vertexHead: 'varying vec4 vState; varying vec3 vObj;',
      vertex: `vState = ${PUPPET_STATE}; vObj = position;`,
      fragmentHead: 'varying vec4 vState; varying vec3 vObj;',
      // Lamps decide how bright an enemy is but only partly what colour, so it keeps its own hue on any floor.
      // Nor can they make it brighter than a lit floor, so a crowd standing in a bright pool stays dark against it.
      // A rim in the world's glow separates them from a floor lit by the same lamps.
      // Anything still under the floor is cut away, or mirrored floors would show it.
      after: `if(vW.y<0.) discard;
        float lum=dot(o,vec3(.3,.6,.1)); o*=min(1.,mix(lum,.3,smoothstep(.2,.7,lum))/max(lum,.001));
        o=mix(o,${hue}*dot(o,vec3(.3,.6,.1)),.7);
        o+=${rim}*pow(1.-abs(normalize(vNormal).z),2.5)*(.35+.65*max(0.,normalize(vNormal).y+.3));
        ${tiers(ember)}
        if(max(vColor.r,max(vColor.g,vColor.b))>1.) o=vColor.rgb*vState.y;
        if(vState.z>0.){ o*=.62; float n=vn(vW.xz*8.+vW.y*6.)-vState.z*1.25+.2; if(n<0.) discard; if(n<.16) o=${ember}; }
        // A struck enemy flares but keeps its shading. Solid white on a whole crowd would hide the hero.
        o=mix(o,vec3(.7)+o*.9,vState.x*.45)+${rim}*vState.x*pow(1.-abs(normalize(vNormal).z),1.5);`,
    })
    // Made once each and only if somebody here needs it, because every one is a shader more.
    const [plain, painted] = [false, true].map((painted) => {
      if (!kinds.some((k) => !!DESIGNS[k].painted === painted)) return null
      const m = skin(painted ? '(vColor.rgb/max(dot(vColor.rgb,vec3(.3,.6,.1)),.001))' : shared)
      m.vertexColors = true
      return m
    })
    this.models = buildModels(look, kinds)
    this.puppets = Object.fromEntries(kinds.map((k) => [k, new Puppets(this.models[k].parts.map((p) => p.geometry), (DESIGNS[k].painted ? painted : plain)!, ROOM * heroes).addTo(scene)])) as Record<BodyKind, Puppets>
    this.caged = kinds.some((k) => specOf({ kind: k }).tether > 0 && DESIGNS[k].grows === 'roots')
    this.growth = kinds.some((k) => DESIGNS[k].grows) ? new Growth(scene, painted!, heroes) : null
    const warnings = (g: THREE.BufferGeometry, fragment: string) => {
      const mesh = new THREE.InstancedMesh(g.rotateX(-Math.PI / 2), marked(decal(`uniform vec3 col; void main(){ ${fragment} }`, { col: { value: new THREE.Color(DANGER) } }), 'warning'), WARNINGS * LAYERS * heroes)
      mesh.setColorAt(0, new THREE.Color())
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    }
    // Both are one unit in size and scaled to the numbers the simulation uses to land the hit.
    this.zones = warnings(new THREE.CircleGeometry(1, 40), `float p=vI.x, rise=vI.y, arc=vI.z; float r=length(vP.xz), a=abs(atan(vP.x,vP.z));
      if(rise>.0){ if(r>.32||r<.25*rise) discard; gl_FragColor=vec4(col*1.6,.8); return; }
      float hole=max(0.,-rise);
      if(r>1.||a>arc||r<hole) discard;
      // What lies there and goes on hurting keeps its edge, and lets the floor and whoever stands on it show through what is inside.
      if(p>1.5){ bool edge=r>1.-max(.05,2.*fwidth(r)); float n=vn(vP.xz*4.5+vI.x)*.65+vn(vP.xz*11.)*.35;
        gl_FragColor=edge?vec4(col*1.9,.95):vec4(col*.5,.14+.3*smoothstep(.46,.6,n)+.24*smoothstep(.7,1.,r)); return; }
      float px=max(.045,1.5*fwidth(r)); bool rim=r>1.-px || (hole>0.&&r<hole+px) || (arc<3. && (arc-a)*r<.03);
      gl_FragColor=vec4(col*(rim?1.9:1.2), rim?.95:(r<mix(hole,1.,p)?.66:.24));`)
    this.lanes = warnings(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), `float p=vI.x, x=abs(vUv.x*2.-1.), along=1.-vUv.y;
      // A charge fills its lane like any other danger area, with arrows running ahead of it. A line of aim only narrows.
      if(vI.y>.5){ float edge=max(.05,2.*fwidth(vUv.x)); bool rim=x>1.-edge||along>1.-edge*.25;
        bool arrow=fract(along*vI.z*.55+x*.45-uTime*2.2)<.3;
        gl_FragColor=vec4(col*(rim?1.9:1.2), rim?.95:(along<p?.66:.22)+(arrow?.2:0.)); return; }
      // Under a burning link the floor glows as far as it hurts, with a torn edge and cracks that run along it.
      if(vI.y<-.5){ float z=along*vI.z, n=vn(vec2(z*3.1+uTime*.7,vUv.x*3.))*.6+vn(vec2(z*8.-uTime,vUv.x*7.))*.4, ends=min(1.,min(z,vI.z-z)*1.4);
        float f=.62+.38*ends-x-n*.42; if(f<0.) discard; bool crack=abs(n-.5)<.055; gl_FragColor=vec4(col*(f<.12?2.1:crack?1.9:1.),f<.12||crack?.95:.4); return; }
      if(x>.9-.55*p) discard;
      gl_FragColor=vec4(col*1.5, vUv.y*(.25+.6*p)*step(.35,fract((1.-vUv.y)*9.-uTime*3.)));`)
    // A shockwave: a band with a hard bright front and gaps in it. Its size is where the front has come to.
    this.shocks = warnings(new THREE.CircleGeometry(1, 72), `float r=length(vP.xz), a=atan(vP.x,vP.z), every=6.28318/vI.y;
      float off=abs(mod(a+every*.5,every)-every*.5)-vI.z; if(r<vI.x||off<0.) discard;
      float k=(r-vI.x)/(1.-vI.x), px=1.5*fwidth(r)/(1.-vI.x); bool rim=k>.78||k<px||off*r<.018;
      gl_FragColor=vec4(col*(k>.78?2.3:rim?1.7:1.2), rim?1.:.5+.3*k);`)
    this.shocks.renderOrder = 1
    const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const mesh = new THREE.InstancedMesh(g, m, n)
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    }
    // A choir's song, running along the beam toward whoever it holds. One unit long and scaled to fit.
    this.beams = many(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), additive(`uniform vec3 col; void main(){
      float beat=fract(vP.z*2.-uTime*1.6); gl_FragColor=vec4(col*1.6, .22+.6*smoothstep(.75,1.,beat)); }`, { col: { value: new THREE.Color(look.glow) } }), BEAMS * heroes)
    // Between three that belong together, one unit long, over everything so that a crowd cannot hide who they are. Those who share have three threads of light winding
    // round each other, which swell as what one was dealt goes out to the others. A burning one is lightning in a skin of fire, and it never lies where it lay a moment
    // ago. Both are drawn to a point at either end. `vI` is how struck they are, whether it burns, and its length.
    const link = additive(`float sat(float x){ return clamp(x,0.,1.); }
      float bolt(float z,float seed,float hz){ float s=floor(uTime*hz)*7.3+seed; return (vn(vec2(z*1.7,s))-.5)*1.05+(vn(vec2(z*5.,s+3.))-.5)*.5+(vn(vec2(z*13.,s+5.))-.5)*.16; }
      void main(){ float x=vUv.x*2.-1., z=vUv.y*vI.z, t=uTime, ends=sat(z*.9)*sat((vI.z-z)*.9), hit=vI.x; vec3 o=vec3(0.); float a=0.;
        if(vI.y<.5){
          for(int i=0;i<3;i++){ float n=float(i), turn=z*2.1-t*3.1+n*2.094, wide=(.42+.2*vn(vec2(z*.8-t,n))+.25*hit)*ends;
            float run=pow(.5+.5*sin(z*1.7+t*(n>1.5?-6.:6.)+n*2.),10.), d=abs(x-sin(turn)*wide), front=.5+.5*cos(turn), w=.045+.05*front+.09*run+.1*hit;
            float body=step(d,w), glow=max(0.,1.-d/(w+.3)); glow*=glow;
            vec3 c=mix(vec3(1.35,.66,.08),vec3(2.5,1.9,.9),max(hit,max(run,front*.35)));
            float k=max(body*(.55+.45*front),glow*(.28+.3*run+.4*hit)); if(k>a){ a=k; o=c; } }
          vec2 q=vec2(x*3.,z*3.-t*2.2), cell=floor(q); float h=h21(cell); if(h>.86&&max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))<.16&&ends>.5){ a=max(a,.8); o=vec3(2.2,1.6,.6); }
          if(a<.05) discard; gl_FragColor=vec4(o,min(1.,a)); return; }
        float sway=.24*sin(z*1.4-t*2.3)*ends;
        float lick=vn(vec2(z*2.6-t*2.4,x*1.6+t*3.))*.65+vn(vec2(z*7.+t*4.,x*4.-t*5.))*.4, fire=.7*(.4+.6*ends)-abs(x-sway)-lick*.62;
        if(fire>0.){ a=min(1.,fire*3.+.3); o=fire>.42?vec3(1.5,.55,.04):fire>.2?vec3(1.05,.2,.01):vec3(.55,.045,.02); }
        for(int i=0;i<3;i++){ float n=float(i), on=step(n<.5?-1.:.45,vn(vec2(floor(t*11.)+n*9.,n))), d=abs(x-bolt(z,n*31.,n<.5?15.:n<1.5?11.:19.)*ends*(n<.5?.85:1.35)), w=(n<.5?.075:.04)+.05*hit;
          float glow=max(0.,1.-d/(w+.2)); glow*=glow; if(on*glow*.7>a){ a=on*glow*.7; o=vec3(1.7,.4,.05); } if(on>.5&&d<w){ a=1.; o=n<.5?vec3(2.6,2.2,1.5):vec3(2.2,1.2,.35); } }
        vec2 q=vec2(x*3.4-t*.6,z*3.4+t*5.*(h21(vec2(floor(x*3.),3.))-.5)); if(h21(floor(q))>.9&&max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))<.2){ a=max(a,.95); o=vec3(2.,.9,.15); }
        if(a<.05) discard; gl_FragColor=vec4(o,a); }`)
    link.depthTest = false
    this.links = many(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), link, LINKS * heroes)
    this.links.setColorAt(0, new THREE.Color())
    this.links.renderOrder = 9
    // Round whoever a choir gives its whole song: only the edge and a rising wave of it show, so the body stays readable. Struck, all of it does.
    this.shells = many(new THREE.IcosahedronGeometry(1, 2), additive(`uniform vec3 col,uR,uU; void main(){
      float edge=pow(1.-abs(dot(normalize(vP),cross(uR,uU))),2.); float wave=smoothstep(.75,1.,fract(vP.y*1.5-uTime*.9));
      gl_FragColor=vec4(mix(col,vec3(1.),.2+.6*vI.y)*1.5, vI.x*(edge*(.75+.5*wave)+wave*.14)+vI.y*(.18+edge)); }`, { col: { value: new THREE.Color(look.glow) } }), SHELLS * heroes)
    this.shells.setColorAt(0, new THREE.Color())
    // White-gold in every world, so an elite is never mistaken for the world's own lights.
    this.crowns = many(mergeGeometries([
      new THREE.TorusGeometry(0.3, 0.035, 4, 10).rotateX(Math.PI / 2),
      ...Array.from({ length: 5 }, (_, i) => new THREE.ConeGeometry(0.07, i % 2 ? 0.3 : 0.42, 4).translate(0, 0.17, 0.3).rotateY((i / 5) * Math.PI * 2)),
    ]), neon('#fff0cc', 1.9), CROWNS * heroes)
    // Over everything, because a crowd would hide its own bars. The gold of an elite's bar, because red is only ever a warning.
    const bar = decal(`void main(){ vec2 edge=1.1*fwidth(vUv); bool rim=vUv.x<edge.x||vUv.x>1.-edge.x||vUv.y<edge.y||vUv.y>1.-edge.y;
      gl_FragColor=vec4(!rim&&vUv.x<vI.x?vec3(1.,.85,.54):vec3(.043,.031,.078),-1.); }`, {})
    Object.assign(bar, { depthTest: false, blending: THREE.NoBlending })
    this.bars = many(new THREE.PlaneGeometry(1, 1), bar, BARS)
    this.bars.setColorAt(0, new THREE.Color())
    this.bars.renderOrder = 10
    this.bars.layers.set(UNREFLECTED)
  }

  /** Has every warning lie on the ground of an area that is not flat. */
  paint(area: Area, map: THREE.Texture) {
    this.ground = new Paint(area, map, [this.zones, this.lanes, this.shocks].map((mesh) => mesh.material as THREE.Material))
  }

  /** Puts one of everything in view, so the warm-up frame compiles every shader. */
  prepare() {
    this.clear()
    M.makeTranslation(3, 0, 3)
    for (const kind of this.kinds) {
      const body = this.puppets[kind].add()
      for (const i of this.models[kind].parts.keys()) this.puppets[kind].set(body, i, M, 0, 1, 0)
    }
    this.growth?.prepare(M)
    this.warn(this.zones, M, 0.5, 0, Math.PI)
    this.warn(this.lanes, M, 0.5, 0, 0)
    this.warn(this.shocks, M, 0.5, 3, 0.4)
    this.beams.setMatrixAt(this.beams.count++, M)
    this.links.setMatrixAt(this.links.count++, M)
    this.crowns.setMatrixAt(this.crowns.count++, M)
    this.shells.setMatrixAt(this.shells.count++, M)
    this.bars.setMatrixAt(this.bars.count++, M)
    this.flush()
  }

  hit(id: number, blow: Blow, dx: number, dz: number) {
    const b = this.bodies.get(id)
    if (b) impact(b, blow, dx, dz)
  }

  /** A shield took it: the body behind barely gives. */
  block(id: number, dx: number, dz: number) {
    const b = this.bodies.get(id)
    if (b) impact(b, 'bolt', dx * 0.7, dz * 0.7)
  }

  /** Nothing got through to it, so only the shell around it answers. */
  ward(id: number) {
    const b = this.bodies.get(id)
    if (b) b.shell.hit = 1
  }

  /** `held` is how long the body hangs where it was struck before it falls. */
  kill(id: number, blow: Blow, dx: number, dz: number, held: number) {
    const b = this.bodies.get(id)
    if (!b) return
    this.bodies.delete(id)
    if (DESIGNS[b.kind].throes) {
      impact(b, blow, dx, dz)
      this.dying.push({ held, body: b, blow, dx, dz, t: 0 })
    } else this.wreck(b, blow, dx, dz, held)
  }

  /** `shows` leaves out whoever stands where the player has not looked yet, and `near` the bodies of those too far off to be on the screen. */
  draw(run: Run, time: number, dt: number, warning: number, shows: (f: Foe) => boolean, near: (f: Foe) => boolean) {
    this.clear()
    if (run !== this.run) {
      this.run = run
      this.bodies.clear()
      this.dying = []
      this.corpses = []
    }
    for (const s of run.shocks) if (rolls(s)) {
      const { gaps, gap } = waveOf(s)
      this.warn(this.shocks, M.compose(V.set(s.x, 0.15, s.z), Q.setFromAxisAngle(UP, s.turned), S.set(s.r, 1, s.r)), Math.max(s.from, s.r - BAND) / s.r, gaps, gap)
      if (growsOf(s) === 'roots') this.growth!.wave(s)
    }
    for (const p of run.patches) {
      const { size } = leavesOf(p)
      this.warn(this.zones, M.compose(V.set(p.x, 0.13, p.z), Q.identity(), S.set(size, 1, size)), landed(p) < 1 ? landed(p) : LINGERS, 0, Math.PI)
      const grows = growsOf(p)
      if (grows) this.growth!.patch(p, grows, time)
    }
    const alive = new Set<number>()
    const sung = new Set(run.foes.flatMap((f) => f.holds ?? []))
    for (const f of run.foes) {
      if (!shows(f)) continue
      this.warnFor(f, warning)
      // A boss has a body of its own, in `boss/view.ts`.
      if (isBoss(f)) {
        const { kind, t } = f.action
        const spec = specOf(f)
        if (spec.lanes.length > 1 && (kind === 'strike' || kind === 'recover')) this.growth!.lines(f, spec, kind === 'strike' ? t : spec.strike + t)
        continue
      }
      const kind = f.kind as BodyKind
      // A song is heard from off the screen.
      if (!near(f) && !f.holds?.length) continue
      alive.add(f.id)
      let b = this.bodies.get(f.id)
      // Online, a guess of who comes next can turn out to be somebody else.
      if (b?.kind !== kind) this.bodies.set(f.id, (b = newBody(f, kind, this.models[kind].parts.length, tierOf(f, run.area))))
      const foot = pose(b, f, this.models[kind], time, f.held > 0 ? 0 : dt, warning, 0, (b.y = isAloft(f.action) ? lift(f.action.t, HIGH) : settle(b.y, run.area.terrain?.height(f) ?? 0, dt)))
      if (foot) this.tell({ type: 'step', x: f.x + foot.x, z: f.z + foot.z, dx: 0, dz: 0 })
      const white = f.flash > 0.03 || (isLit(f) && this.fuse(f.action.t / (specOf(f).windup * warning)))
      // Whatever was struck shudders while it is held.
      if (f.held > 0 && f.flash > 0) this.shudder(b, time)
      this.drawBody(b, white ? 1 : 0, asleep(run, f) ? 0.12 : 1)
      if (f.elite) this.crown(b, time)
      else if (f.hp > 0 && f.hp < f.full) this.bar(b, f)
      this.shell(b, isGreat(f) && sung.has(f.id), dt)
    }
    for (const f of run.foes) for (const id of f.holds ?? []) {
      const [from, to] = [this.bodies.get(f.id), this.bodies.get(id)]
      if (growsOf(f) !== 'roots') this.beam(from, to)
      else if (from && to) this.growth!.tether(from, to, specOf({ kind: to.kind }).size * to.grown, isGreat(run.foes.find((o) => o.id === id)!) ? to.shell.on : 0.7, time)
    }
    for (const [a, b] of linksOf(run)) this.link(a, b, this.bodies.get(a.id), this.bodies.get(b.id))
    for (const id of this.bodies.keys()) if (!alive.has(id)) this.bodies.delete(id)

    this.dying = this.dying.filter((d) => {
      const held = d.held > 0
      if (held) d.held -= dt
      else d.t += dt
      const { body } = d
      const { time: long } = DESIGNS[body.kind].throes!
      const k = d.t / (d.blow === 'slam' || d.blow === 'heave' || d.blow === 'signature' || d.blow === 'blast' ? long * 0.7 : long)
      if (k >= 1) {
        this.wreck(body, d.blow, d.dx, d.dz)
        this.tell({ type: 'erupt', x: body.x, z: body.z, dx: d.dx, dz: d.dz })
        return false
      }
      pose(body, null, this.models[body.kind], time, held ? 0 : dt, warning, k)
      this.shudder(body, time, held ? 1 : k)
      this.drawBody(body, held || this.fuse(k) ? 1 : 0)
      return true
    })
    for (const c of this.corpses) {
      if (c.held > 0) c.held -= dt
      else c.wrecks = c.wrecks.flatMap((w) => this.fly(c.kind, w, dt))
    }
    this.corpses = this.corpses.filter((c) => c.wrecks.length)
    // The living are already in. If room runs out, the longest dead go first.
    for (const { kind, tier, wrecks } of this.corpses.toReversed()) {
      const body = this.puppets[kind].add()
      if (body < 0) continue
      for (const w of wrecks) {
        M.compose(w.pos, w.turn, ONE)
        const burn = w.parts.length > 1 ? 0 : Math.max(0, w.landed - 0.12) / 0.55
        for (const p of w.parts) this.puppets[kind].set(body, p.part, N.multiplyMatrices(M, p.at), w.t === 0 ? 1 : 0, w.heat, burn + 0.001, tier)
      }
    }
    this.flush()
  }

  /** Whatever is about to blow flickers white faster and faster. */
  private fuse(k: number) {
    return Math.sin(k * k * 34) > 0.75
  }

  private beam(from?: Body, to?: Body) {
    if (!from || !to || this.beams.count >= this.beams.instanceMatrix.count) return
    V.setFromMatrixPosition(from.shown[0])
    S.setFromMatrixPosition(to.shown[0]).sub(V)
    const long = S.length()
    M.compose(V, Q.setFromUnitVectors(AHEAD, S.normalize()), S.set(0.045, 0.045, long))
    this.beams.setMatrixAt(this.beams.count++, M)
  }

  /** Flat to the eye at the height of their middles, and for one that burns, what it burns on the floor under it. */
  private link(a: Foe, b: Foe, from?: Body, to?: Body) {
    if (!from || !to || this.links.count >= this.links.instanceMatrix.count) return
    const burns = a.tie!.bond === 'burning'
    if (burns) {
      const way = Math.atan2(b.x - a.x, b.z - a.z)
      this.warn(this.lanes, M.compose(V.set(a.x, 0.13, a.z), Q.setFromAxisAngle(UP, way), S.set(WIDE * 2.6, 1, dist(a, b))), 1, -1, dist(a, b))
    }
    V.set(a.x, 0.95 + (from.y ?? 0), a.z)
    const along = S.set(b.x - a.x, (to.y ?? 0) - (from.y ?? 0), b.z - a.z)
    const [r, u] = [along.dot(R), along.dot(U)]
    const l = Math.hypot(r, u) || 1
    const side = new THREE.Vector3().addScaledVector(R, u / l).addScaledVector(U, -r / l).multiplyScalar(burns ? 1.7 : 1.05)
    M.makeBasis(side, along, F).setPosition(V)
    this.links.setMatrixAt(this.links.count, M)
    this.links.instanceColor!.setXYZ(this.links.count++, Math.max(a.flash, b.flash) / 0.09, burns ? 1 : 0, dist(a, b))
  }

  private shell({ kind, grown, shell, x, y = 0, z }: Body, on: boolean, dt: number) {
    shell.on += ((on ? 1 : 0) - shell.on) * Math.min(1, dt * 9)
    shell.hit = Math.max(0, shell.hit - dt * 5)
    if (shell.on < 0.02 || this.shells.count >= this.shells.instanceMatrix.count) return
    const size = DESIGNS[kind].size * grown
    // Where roots close round them, those say it, and the glass only shows when it is struck.
    this.shells.instanceColor!.setXYZ(this.shells.count, shell.on * (this.caged ? 0.22 : 1), shell.hit, 0)
    // It closes in from outside as it forms, and bulges where it is struck.
    M.compose(V.set(x, y + size * 0.95, z), Q.identity(), S.set(1, 1.15, 1).multiplyScalar(size * (1.5 - 0.35 * shell.on + 0.06 * shell.hit)))
    this.shells.setMatrixAt(this.shells.count++, M)
  }

  private crown(b: Body, time: number) {
    if (this.crowns.count >= this.crowns.instanceMatrix.count) return
    const { head } = DESIGNS[b.kind]
    V.copy(this.models[b.kind].parts[head].top).applyMatrix4(b.shown[head])
    V.y += 0.3 + Math.sin(time * 2.4 + b.seed) * 0.05
    M.compose(V, Q.setFromAxisAngle(UP, time * 1.4), S.setScalar(1.25))
    this.crowns.setMatrixAt(this.crowns.count++, M)
  }

  /** How much is left of someone who has been hurt. An elite's is at the top of the screen instead. */
  private bar(b: Body, f: Foe) {
    if (this.bars.count >= BARS) return
    const { size } = specOf(f)
    const { head } = DESIGNS[b.kind]
    V.copy(this.models[b.kind].parts[head].top).applyMatrix4(b.shown[head]).addScaledVector(U, 0.36)
    this.bars.instanceColor!.setX(this.bars.count, f.hp / f.full)
    this.bars.setMatrixAt(this.bars.count++, M.compose(V, FACING, S.set(0.6 + size, 0.25, 1)))
  }

  private shudder(b: Body, time: number, k = 1) {
    const by = Math.sin(time * 120) * 0.055 * k
    for (const m of b.shown) { m.elements[12] += by; m.elements[14] -= by }
  }

  /** `lit` dims its lights, which are out until it wakes. */
  private drawBody(b: Body, flash: number, lit = 1) {
    const body = this.puppets[b.kind].add()
    if (body >= 0) for (let i = 0; i < b.shown.length; i++) this.puppets[b.kind].set(body, i, b.shown[i], flash, b.now.heat * lit, 0, b.tier)
  }

  // ---------------------------------------------------------------- the dead

  /** Each blow kills in its own way: cuts halve, a slam or an explosion scatters, a bolt or lightning knocks the whole body flat, fire lets it fall, a heave bats it away, a thrust drives it back, and the floor coming up throws it into the air. */
  private wreck(b: Body, blow: Blow, dx: number, dz: number, held = 0) {
    const { parts } = this.models[b.kind]
    const { throes, brittle, core } = DESIGNS[b.kind]
    const all = parts.map((_, i) => i).filter((i) => blow !== 'burst' || i !== core)
    const one = (which: number[], vx: number, vy: number, vz: number, axis: THREE.Vector3, spin: number) => this.launch(b, which, vx, vy, vz, axis, spin)
    let wrecks: Wreck[]
    if (throes) wrecks = all.map((i) => one([i], rand(-3.5, 3.5) + dx * 2, rand(3.5, 8), rand(-3.5, 3.5) + dz * 2, V.randomDirection(), rand(4, 9)))
    else if (blow === 'slam' || blow === 'blast' || blow === 'burst' || brittle) wrecks = all.map((i) => one([i], dx * rand(2, 6.5) + rand(-3, 3), rand(4, 9), dz * rand(2, 6.5) + rand(-3, 3), V.randomDirection(), rand(7, 15)))
    else if (blow === 'burn') wrecks = [one(all, 0.4, 1.4, 0.4, V.set(1, 0, 0), 2.6)]
    // Stiff as a board, and off its feet.
    else if (blow === 'zap') wrecks = [one(all, dx * 4, 5, dz * 4, V.set(dz, 0, -dx), 6.5)]
    else if (blow === 'bolt') wrecks = [one(all, dx * 5.5, 2, dz * 5.5, V.set(dz, 0, -dx), 5.2)]
    // Driven straight back off the point.
    else if (blow === 'thrust') wrecks = [one(all, dx * 11, 2.4, dz * 11, V.set(dz, 0, -dx), 4)]
    // Up, turning over slowly, and it breaks where it comes down again.
    else if (blow === 'signature') wrecks = [one(all, dx * rand(1.5, 3.5), rand(9, 12.5), dz * rand(1.5, 3.5), V.set(dz, rand(-0.4, 0.4), -dx).normalize(), rand(5, 9))]
    // Batted away whole, end over end.
    else if (blow === 'heave') wrecks = [one(all, dx * rand(9, 12), rand(4.5, 6.5), dz * rand(9, 12), V.set(dz, 0, -dx), rand(9, 13))]
    else {
      // The top half leaves along the cut while the legs are still standing.
      const way = blow === 'cut' ? 1 : -1
      const [tx, tz] = [dz * way, -dx * way]
      wrecks = [
        one(all.filter((i) => parts[i].upper), dx * 4.6 + tx * 3.2, 5.2, dz * 4.6 + tz * 3.2, V.set(dz * 0.6 + tz * 0.3, -way, -dx * 0.6 - tx * 0.3).normalize(), 9.5),
        one(all.filter((i) => !parts[i].upper), dx * 2.4, 1.2, dz * 2.4, V.set(dz, 0, -dx), 3.6),
      ]
    }
    this.corpses.push({ kind: b.kind, tier: b.tier, wrecks, held })
  }

  private launch(b: Body, which: number[], vx: number, vy: number, vz: number, axis: THREE.Vector3, spin: number): Wreck {
    const { parts } = this.models[b.kind]
    // `axis` is often the shared scratch vector, so it is copied before anything here reuses it.
    const about = axis.clone()
    const pos = new THREE.Vector3()
    for (const i of which) pos.add(V.copy(parts[i].centre).applyMatrix4(b.shown[i]))
    pos.divideScalar(which.length)
    return {
      parts: which.map((i) => ({ part: i, at: new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z).multiply(b.shown[i]) })),
      pos, vel: new THREE.Vector3(vx, vy, vz), turn: new THREE.Quaternion(), axis: about, spin,
      low: which.length > 1 ? 0.34 : parts[which[0]].low, t: 0, landed: 0, heat: b.now.heat,
    }
  }

  /** Moves a wreck. Returns what it has become: itself, the parts it broke into, or nothing once it has burned away. */
  private fly(kind: BodyKind, w: Wreck, dt: number): Wreck[] {
    if (!dt) return [w]
    w.t += dt
    w.vel.y -= 21 * dt
    w.pos.addScaledVector(w.vel, dt)
    w.turn.premultiply(Q.setFromAxisAngle(w.axis, w.spin * dt))
    w.heat *= Math.exp(-dt * 1.6)
    if (w.landed) w.landed += dt
    if (w.pos.y <= w.low && w.vel.y < 0) {
      if (w.parts.length > 1) {
        this.tell({ type: 'land', x: w.pos.x, z: w.pos.z, dx: w.vel.x, dz: w.vel.z })
        M.compose(w.pos, w.turn, ONE)
        return w.parts.map(({ part, at }) => {
          const { centre, low } = this.models[kind].parts[part]
          const world = new THREE.Matrix4().multiplyMatrices(M, at)
          const pos = centre.clone().applyMatrix4(world)
          world.elements[12] -= pos.x
          world.elements[13] -= pos.y
          world.elements[14] -= pos.z
          const out = V.subVectors(pos, w.pos).multiplyScalar(3.2)
          return {
            parts: [{ part, at: world }], pos, turn: new THREE.Quaternion(), axis: new THREE.Vector3().randomDirection(), spin: rand(4, 10),
            vel: new THREE.Vector3(w.vel.x * 0.55 + out.x + rand(-0.8, 0.8), rand(1.4, 3.6), w.vel.z * 0.55 + out.z + rand(-0.8, 0.8)),
            low, t: w.t, landed: 0, heat: w.heat,
          }
        })
      }
      w.pos.y = w.low
      w.landed ||= dt
      const hard = w.vel.y < -2.2
      w.vel.set(w.vel.x * 0.55, hard ? w.vel.y * -0.34 : 0, w.vel.z * 0.55)
      w.spin *= hard ? 0.5 : 0
    }
    return w.landed < 0.72 ? [w] : []
  }

  // ---------------------------------------------------------------- warnings

  /** Shows where its blow will land, from the numbers that land it. */
  private warnFor(f: Foe, warning: number) {
    const spec = specOf(f)
    const { kind, t } = f.action
    const wind = kind === 'windup' ? Math.min(1, t / (spec.windup * warning)) : 0
    const rise = kind === 'rise' ? 1 - Math.min(1, Math.max(0, t / 0.9)) : 0
    // One that lobs shows where it lands instead.
    if (!rise && !(wind && (spec.reach || spec.warn === 'aim'))) return
    const lane = laneOf(spec)
    const at = middleOf(f, spec)
    const place = (x: number, z: number, way = f.facing, off = 0) => M.compose(V.set(at.x + Math.sin(way) * off, 0.13, at.z + Math.cos(way) * off), Q.setFromAxisAngle(UP, way), S.set(x, 1, z))
    if (wind && spec.warn === 'aim') this.warn(this.lanes, place(0.7, 9), wind, 0, 0)
    else if (wind && spec.warn === 'lane') for (const way of spec.lanes) this.warn(this.lanes, place(lane.width, lane.length - spec.hole, f.facing + way, spec.hole), wind, 1, lane.length - spec.hole, f)
    else { const r = spec.reach || 2; this.warn(this.zones, place(r, r), wind, rise || -spec.hole / r, spec.arc, spec.blast && !rise ? undefined : f) }
  }

  /** `from` is where a blow is struck, if it does not reach across a drop. `rise` is how much of whoever is coming up out of the floor is still under it, or, below zero, how much of the middle is safe. */
  private warn(mesh: THREE.InstancedMesh, at: THREE.Matrix4, wind: number, rise: number, arc: number, from?: Vec) {
    const { elements: e } = at
    // A lane goes from where it is put, and a circle lies round it, so either way this is as far as it comes.
    const heights = this.ground?.under({ x: e[12], z: e[14] }, Math.max(Math.hypot(e[0], e[2]), Math.hypot(e[8], e[10])), from) ?? [0]
    const flat = e[13]
    for (const h of heights) {
      if (mesh.count >= mesh.instanceMatrix.count) break
      e[13] = flat + h
      mesh.setMatrixAt(mesh.count, at)
      mesh.instanceColor!.setXYZ(mesh.count++, wind, rise, arc)
    }
    e[13] = flat
  }

  private clear() {
    this.zones.count = this.lanes.count = this.shocks.count = this.beams.count = this.links.count = this.crowns.count = this.shells.count = this.bars.count = 0
    for (const k of this.kinds) this.puppets[k].clear()
    this.growth?.clear()
  }

  private flush() {
    for (const k of this.kinds) this.puppets[k].flush()
    this.growth?.flush()
    for (const mesh of [this.zones, this.lanes, this.shocks]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = mesh.visible
    }
    this.bars.instanceColor!.needsUpdate = this.bars.count > 0
    this.shells.instanceColor!.needsUpdate = this.shells.count > 0
    this.links.instanceColor!.needsUpdate = this.links.count > 0
    for (const mesh of [this.beams, this.links, this.crowns, this.shells, this.bars]) mesh.instanceMatrix.needsUpdate = mesh.visible = mesh.count > 0
  }
}
