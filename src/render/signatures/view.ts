import * as THREE from 'three'
import { sentOf, widthAt } from '../../sim/signatures'
import { type Foe, type Run, stands, type Strike } from '../../sim/run'
import { canPay } from '../../sim/dust'
import type { Tune } from '../../sim/tune'
import { SIGNATURES } from '../../sim/weapons'
import { clamp01, mix, smooth, span } from '../rig'
import { additive, toon } from '../materials'
import { F, R, U } from '../view'

/** What each hero's hands and colours are at this moment, as the stage has just drawn them. */
/** `up` is how high whoever holds it stands, which the two ends of the blade leave out. */
type Holder = { hilt: THREE.Vector3; point: THREE.Vector3; up: number; color: string }
/** One thing that is shown for a while and then free again. `t` is its age in seconds, and it is over at `long`. */
type Shown = { t: number; long: number }
type Streak = Shown & { of: string; from: THREE.Vector3; to: THREE.Vector3; /** Its cuts have opened, or it has come to its end, so it goes. */ open: boolean; color: THREE.Color }
type Whirl = Shown & { at: THREE.Vector3; size: number; out: boolean; color: THREE.Color }
type Tooth = Shown & { at: THREE.Vector3; turn: THREE.Quaternion; size: THREE.Vector3; color: THREE.Color }
type Wing = { x: number; z: number; facing: number; t: number; gone: number; wide: number; fade: number; of: string; color: THREE.Color }

const [M, Q, V, W, S] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const UP = new THREE.Vector3(0, 1, 0)
const NONE = new THREE.Matrix4().makeScale(0, 0, 0)
/** How long a tooth stands, and how long it takes to come up and to sink again. */
const [STANDS, RISES, SINKS] = [0.95, 0.07, 0.35]
/** How high above the floor a blade cuts. */
const WAIST = 0.95
type Sent = Extract<Strike, { kind: 'front' }>
/** Which one it is. An online friend is sent the run afresh many times a second, so it can't be told by the object. */
const nameOf = (s: Sent) => `${s.by} ${s.as} ${s.x.toFixed(1)} ${s.z.toFixed(1)}`
/** One from the same spot that has gone much further is an earlier one. */
const isIt = (o: { of: string; gone: number }, s: Sent) => o.of === nameOf(s) && Math.abs(o.gone - s.gone) < 4
/** Everything going out along the floor for one of the heavy attacks, once it has set off. */
const sentBy = (run: Run, signature: Sent['signature']) => run.strikes.filter((s): s is Sent => s.kind === 'front' && s.signature === signature && s.gone > 0)
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }

/**
 * What signatures look like away from the body: the light on a blade that has dust enough for one, the line of a Clean Line with the cuts
 * that hang on everyone it passed, the pull of an Undertow, Oathwings and the teeth of an Upheaval. All of it is made once, with the stage, and
 * is only moved, coloured and hidden after that. It reads the run and the stage's events, and nothing else reads it.
 */
export class Signatures {
  readonly group = new THREE.Group()
  private gleams: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]
  private lines: THREE.InstancedMesh
  private cuts: THREE.InstancedMesh
  private whirls: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]
  private wings: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[]
  private stones: THREE.InstancedMesh
  private seams: THREE.InstancedMesh
  private streaks: Streak[] = []
  private turns: Whirl[] = []
  private flights: Wing[] = []
  private teeth: Tooth[] = []
  /** Where each hero began, which is where their line starts. */
  private starts: THREE.Vector3[]

  constructor(heroes: number) {
    this.starts = Array.from({ length: heroes }, () => new THREE.Vector3())
    const add = <T extends THREE.Mesh>(m: T, order = 5) => { m.frustumCulled = m.matrixAutoUpdate = false; m.renderOrder = order; this.group.add(m); return m }
    const colored = () => ({ c: { value: new THREE.Color() }, p: { value: 0 }, q: { value: 0 } })

    // Light that runs up the blade and stands off it in tongues, wider and whiter the more there is. `p` is how much, `q` the flash as it fills.
    const quad = new THREE.PlaneGeometry(1, 1)
    this.gleams = Array.from({ length: heroes }, () => add(new THREE.Mesh(quad, additive(`uniform vec3 c; uniform float p,q; void main(){
        float along=vUv.y, off=abs(vUv.x*2.-1.); float run=vn(vec2(along*5.-uTime*9.,off*2.+uTime))*.6+vn(vec2(along*13.-uTime*17.,4.))*.4;
        float wide=(.1+.42*p*run+.4*q)*smoothstep(0.,.1,along)*(1.-.75*smoothstep(.45,1.,along))*smoothstep(1.,.95,along);
        float f=1.-off/max(.001,wide); if(f<0.) discard;
        gl_FragColor=vec4(mix(c*(1.2+p),vec3(2.6),smoothstep(.6,1.,f+q*.6)),(.2+.6*f+.4*q)*min(1.,p*1.4+q)); }`, colored()))))
    for (const m of this.gleams) m.userData.carried = true

    // A hair of light at the height of the cut, and a wider one on the floor under it. `vI.x` is what is left of it, and `vI.y` how open.
    this.lines = this.many(quad, additive(`void main(){ float off=abs(vUv.x*2.-1.), f=1.-off/(.12+.88*vI.y); if(f<0.||vI.x<=0.) discard;
        gl_FragColor=vec4(mix(vec3(1.7,1.35,.85),vec3(2.8),step(.5,f)),vI.x*(.3+.7*f)*smoothstep(0.,.12,vUv.y)); }`), 14 * heroes, 5, true)
    // A slit across everyone it passed. It trembles as it hangs, and then gapes.
    this.cuts = this.many(quad, additive(`void main(){ vec2 q=vUv*2.-1.; float w=(1.-q.x*q.x)*(.07+.5*vI.y); float f=1.-abs(q.y)/max(.001,w);
        if(f<0.||vI.x<=0.) discard; gl_FragColor=vec4(mix(vec3(2.,1.5,.9),vec3(2.9),step(.3,f)),vI.x); }`), 48, 6, true)

    // Arms of light round the hero. Drawn in they tighten toward the middle, and thrown out they open.
    this.whirls = Array.from({ length: 4 * heroes }, () => add(new THREE.Mesh(new THREE.RingGeometry(0.12, 1, 48, 1).rotateX(-Math.PI / 2), additive(`uniform vec3 c; uniform float p,q; void main(){
        float r=length(vP.xz), a=atan(vP.x,vP.z); float edge=q>.5?.35+.65*p:1.02-.86*p;
        float lane=fract((a+(q>.5?-1.:1.)*(r*2.6)-p*5.)*.955); float arm=smoothstep(.62,.95,lane);
        float band=smoothstep(edge+.02,edge-.04,r)*smoothstep(edge-(q>.5?.34:.6),edge-.02,r);
        float rim=smoothstep(.05,.0,abs(r-edge)); float f=max(arm*band,rim*.8)*(1.-p*p); if(f<.05) discard;
        gl_FragColor=vec4(mix(c*1.7,vec3(2.2),step(.82,f)),f); }`, colored()))))

    // Two wings seen from above, flying forward: a bright bone along the front, and two rows of feathers swept back from it.
    const wing = new THREE.PlaneGeometry(2, 1.5, 24, 6).rotateX(-Math.PI / 2)
    const at = wing.attributes.position
    for (let i = 0; i < at.count; i++) at.setY(i, Math.abs(at.getX(i)) ** 1.6 * 0.34)
    this.wings = Array.from({ length: 7 * heroes }, () => add(new THREE.Mesh(wing, additive(`uniform vec3 c; uniform float p,q; void main(){
        float u=abs(vP.x), z=vP.z;
        float front=u<.42?mix(.1,.62,sin(u/.42*1.5708)):mix(.62,-.28,pow((u-.42)/.58,1.5));
        // Each feather is widest near its end and comes to a point, and the long ones are out by the hand.
        float slant=u+(front-z)*.22, n=fract(slant*7.), side=abs(n-.5)*2.;
        float reach=mix(.5,.98,smoothstep(.05,.5,u))*(1.-smoothstep(.6,1.05,u)*.75);
        float deep=(front-z)/(reach*(1.-.3*side*side)); if(deep<0.||deep>1.) discard;
        float quill=smoothstep(.16,.0,side), gap=smoothstep(1.,.8,side), under=step(deep,.42)*smoothstep(.3,.42,deep);
        float shimmer=.8+.4*vn(vec2(u*9.,z*5.+uTime*8.));
        float hot=max(smoothstep(.11,.03,deep),max(quill*(1.-deep)*.7,under*gap*.5));
        gl_FragColor=vec4(mix(c*(1.25-.75*deep)*shimmer,vec3(2.7,2.45,1.9),hot),max(hot,(.35+.6*gap)*(1.-.6*deep))*q); }`, colored()))))

    // Iron-dark stone, with the heat it was broken by still at its foot.
    const stone = new THREE.ConeGeometry(0.5, 1, 5, 3).translate(0, 0.5, 0)
    const p = stone.attributes.position
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const own = 0.85 + 0.35 * hash(Math.round(x * 40) + Math.round(z * 40) * 7 + Math.round(y * 6) * 31)
      // It leans the way it was thrown, and no edge of it is straight.
      p.setXYZ(i, x * own, y, z * own + y * y * 0.42)
    }
    const jagged = stone.toNonIndexed()
    jagged.computeVertexNormals()
    this.stones = this.many(jagged, toon({ color: '#4a4742', grime: 0.9, vertexHead: 'varying float vHigh;', vertex: 'vHigh = position.y;', fragmentHead: 'varying float vHigh;', after: 'o += vec3(1.9,.95,.3) * smoothstep(.34,.0,vHigh) * .55; o += vec3(.16,.15,.14) * smoothstep(.55,1.,vHigh);' }), 180, 2)
    this.seams = this.many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), additive(`void main(){ vec2 q=vP.xz; float r=length(q); if(r>1.||vI.x<=0.) discard;
        float a=atan(q.x,q.y); float crack=abs(fract(a*1.27+(vn(q*4.)-.5)*.9)-.5); float f=step(crack,.13*(1.-r))+smoothstep(.55,.0,r)*.35;
        if(f<=0.) discard; gl_FragColor=vec4(vec3(2.3,1.25,.42)*(.6+f),min(1.,f)*vI.x); }`), 46, 1, true)
  }

  private many(g: THREE.BufferGeometry, m: THREE.Material, n: number, order: number, numbers = false) {
    const im = new THREE.InstancedMesh(g, m, n)
    im.frustumCulled = false
    im.renderOrder = order
    if (numbers) im.setColorAt(0, new THREE.Color(0, 0, 0))
    for (let i = 0; i < n; i++) im.setMatrixAt(i, NONE)
    this.group.add(im)
    return im
  }

  clear() {
    this.streaks = []
    this.turns = []
    this.flights = []
    this.teeth = []
  }

  /** One begins. */
  begin(by: number, x: number, z: number) {
    this.starts[by].set(x, 0, z)
  }
  /** Arms of light drawn in to the hero, or thrown `out` from them. */
  whirl(x: number, z: number, size: number, out: boolean, color: string) {
    this.turns.push({ at: new THREE.Vector3(x, out ? 0.7 : 0.35, z), size, out, color: new THREE.Color(color), t: 0, long: out ? 0.34 : 0.46 })
  }
  /** A row of stones across the way, the tallest in the middle. */
  tooth(x: number, z: number, facing: number, wide: number, n: number, color: string) {
    const [s, c] = [Math.sin(facing), Math.cos(facing)]
    const many = 3 + Math.min(4, Math.floor(wide * 1.7))
    for (let i = 0; i < many; i++) {
      const own = hash(n * 13 + i * 7 + x)
      const side = (((i + 0.5) / many) * 2 - 1) * (wide - 0.2) + (own - 0.5) * 0.35
      const middle = 1 - (side / wide) ** 2
      const ahead = (hash(i + n * 3) - 0.5) * 0.7
      const high = (0.75 + 1.15 * middle + 0.4 * own) * (0.85 + n * 0.05)
      Q.setFromAxisAngle(UP, facing + (side / wide) * 0.6 + (own - 0.5) * 0.7)
      this.teeth.push({ at: new THREE.Vector3(x + s * ahead + c * side, 0, z + c * ahead - s * side), turn: Q.clone(), size: new THREE.Vector3(0.42 + 0.2 * own + middle * 0.18, high, 0.5 + middle * 0.2), color: new THREE.Color(color), t: -own * 0.05, long: STANDS + own * 0.2 })
    }
    this.teeth = this.teeth.slice(-this.stones.instanceMatrix.count)
  }
  /** Low stones all round, leaning outward. They are gone sooner, because they stand between the hero and whoever watches. */
  ring(x: number, z: number, size: number, color: string) {
    const many = 17
    for (let i = 0; i < many; i++) {
      const own = hash(i * 7 + x)
      const [a, r] = [((i + own * 0.5) / many) * 6.283, size - 0.75 - own * 0.5]
      this.teeth.push({ at: new THREE.Vector3(x + Math.sin(a) * r, 0, z + Math.cos(a) * r), turn: new THREE.Quaternion().setFromAxisAngle(UP, a), size: new THREE.Vector3(0.5 + 0.2 * own, 0.75 + 0.45 * own, 0.6), color: new THREE.Color(color), t: -own * 0.04, long: 0.62 + own * 0.15 })
    }
  }

  draw(run: Run, dt: number, holders: Holder[], tune: Tune) {
    for (const list of [this.streaks, this.turns, this.teeth] as Shown[][]) for (const o of list) o.t += dt
    this.turns = this.turns.filter((o) => o.t < o.long)
    this.teeth = this.teeth.filter((o) => o.t < o.long)
    this.light(run, holders, tune)
    this.line(run, holders)
    this.pull()
    this.fly(run, dt, holders)
    this.rise()
  }

  /** What is on each blade: a little while there is dust enough, half while one is being aimed, all of it as a heavy attack begins, and less and less once it has landed. */
  private light(run: Run, holders: Holder[], tune: Tune) {
    this.gleams.forEach((m, i) => {
      const h = run.heroes[i]
      const act = h?.action
      const id = act?.kind === 'signature' ? act.signature : h?.loadout.signature.id ?? 'line'
      const { at, time } = SIGNATURES[id]
      const rest = h && stands(h) && canPay(h, tune[`${id}Cost`]) ? (h.readies ? 0.5 : 0.16) : 0
      const much = act?.kind === 'signature' ? (act.t < at ? mix(0.5, 1, act.t / at) : Math.max(rest, 1 - span(act.t, at, time))) : rest
      m.visible = much > 0.01
      if (!m.visible) return
      const { hilt, point, up, color } = holders[i]
      const { c, p, q } = m.material.uniforms
      c.value.set(color)
      p.value = much
      q.value = act?.kind === 'signature' ? 0.8 * Math.exp(-act.t * 14) : 0
      // Along the blade, and turned to face the camera.
      V.subVectors(point, hilt)
      const long = V.length() * 1.12
      V.normalize()
      W.crossVectors(V, F).normalize()
      M.makeBasis(W, V, S.crossVectors(W, V)).scale(S.set(0.95, long, 1)).setPosition(W.addVectors(hilt, point).multiplyScalar(0.5).addScaledVector(F, -0.35).addScaledVector(UP, up))
      m.matrix.copy(M)
      m.matrixWorldNeedsUpdate = true
    })
  }

  private line(run: Run, holders: Holder[]) {
    const now = new Set<string>()
    const reach = (of: string, by: number, from: THREE.Vector3, x: number, z: number) => {
      now.add(of)
      let mine = this.streaks.find((o) => o.of === of && !o.open)
      if (!mine) this.streaks.push((mine = { of, from: from.clone(), to: new THREE.Vector3(), open: false, color: new THREE.Color(holders[by].color), t: 0, long: 9 }))
      mine.to.set(x, 0, z)
    }
    for (const s of run.strikes) if (s.kind === 'cuts') reach(`${s.by}`, s.by, this.starts[s.by], s.x, s.z)
    // What runs back through them, and what cuts across.
    for (const s of sentBy(run, 'line')) reach(nameOf(s), s.by, V.set(s.x, 0, s.z), s.x + Math.sin(s.facing) * s.gone, s.z + Math.cos(s.facing) * s.gone)
    for (const o of this.streaks) if (!o.open && !now.has(o.of)) Object.assign(o, { open: true, t: 0, long: 0.3 })
    this.streaks = this.streaks.filter((o) => o.t < o.long)
    let n = 0
    for (const o of this.streaks) for (const floor of [false, true]) {
      if (n >= this.lines.instanceMatrix.count) break
      V.subVectors(o.to, o.from)
      const long = V.length()
      if (long < 0.2) continue
      V.divideScalar(long)
      W.crossVectors(V, floor ? UP : F).normalize()
      const wide = floor ? 1 : 0.42
      M.makeBasis(W, V, S.crossVectors(W, V)).scale(S.set(wide, long, 1)).setPosition(W.addVectors(o.from, o.to).multiplyScalar(0.5).setY(floor ? 0.14 : WAIST))
      const left = o.open ? 1 - o.t / o.long : 1
      // Bright as they pass, a hair while it hangs, and wide open at the end.
      this.numbers(this.lines, n++, M, left * (floor ? 0.4 : 1), o.open ? 1 - left ** 3 : Math.max(0, 0.7 - o.t * 5))
    }
    this.count(this.lines, n)
    n = 0
    const slit = (f: Foe, much: number, wide: number) => {
      if (n >= this.cuts.instanceMatrix.count) return
      const tilt = (hash(f.id) - 0.5) * 0.9
      V.copy(R).multiplyScalar(Math.cos(tilt)).addScaledVector(U, Math.sin(tilt))
      W.crossVectors(F, V).normalize()
      M.makeBasis(V, W, S.crossVectors(V, W)).scale(S.set(1.75, 0.5, 1)).setPosition(W.set(f.x, WAIST + 0.1, f.z).addScaledVector(F, -1))
      this.numbers(this.cuts, n++, M, much, wide)
    }
    for (const s of run.strikes) if (s.kind === 'cuts') for (const f of run.foes) if (s.hit.includes(f.id)) slit(f, 1, 0.1 + 0.08 * Math.sin(run.time * 70 + f.id))
    this.count(this.cuts, n)
  }

  private pull() {
    this.whirls.forEach((m, i) => {
      const o = this.turns[i]
      m.visible = !!o
      if (!o) return
      const { c, p, q } = m.material.uniforms
      c.value.copy(o.color)
      p.value = o.t / o.long
      q.value = o.out ? 1 : 0
      m.matrix.makeScale(o.size, 1, o.size).setPosition(o.at)
      m.matrixWorldNeedsUpdate = true
    })
  }

  private fly(run: Run, dt: number, holders: Holder[]) {
    const now = sentBy(run, 'wings')
    for (const s of now) {
      let w = this.flights.find((o) => isIt(o, s))
      if (!w) this.flights.push((w = { of: nameOf(s), x: s.x, z: s.z, facing: s.facing, t: 0, gone: s.gone, wide: 1, fade: 1, color: new THREE.Color(holders[s.by].color) }))
      w.gone = s.gone
      w.wide = widthAt(sentOf(s), s.gone)
    }
    this.flights = this.flights.filter((w) => {
      w.t += dt
      // They go on a little way after they have stopped hurting, and dissolve.
      if (!now.some((s) => isIt(w, s))) { w.fade -= dt * 6; w.gone += dt * 9; w.wide += dt * 2.5 }
      return w.fade > 0
    })
    this.wings.forEach((m, i) => {
      const w = this.flights[i]
      m.visible = !!w
      if (!w) return
      const { c, q } = m.material.uniforms
      c.value.copy(w.color)
      q.value = w.fade * Math.min(1, 0.4 + w.t * 9)
      // Folded as they leave the blade, then one beat.
      const open = smooth(clamp01(w.t / 0.16))
      const beat = 0.8 + 1.2 * Math.sin(w.t * 11 + 0.6)
      const wide = (w.wide + 0.45) * (0.45 + 0.55 * open)
      M.compose(V.set(w.x + Math.sin(w.facing) * w.gone, 0.75, w.z + Math.cos(w.facing) * w.gone), Q.setFromAxisAngle(UP, w.facing), S.set(wide, wide * 0.5 * beat, wide * (1.15 - 0.2 * open)))
      m.matrix.copy(M)
      m.matrixWorldNeedsUpdate = true
    })
  }

  private rise() {
    this.teeth.forEach((o, i) => {
      const up = o.t < 0 ? 0 : o.t < RISES ? 1.12 * (o.t / RISES) : 1 + 0.12 * Math.max(0, 1 - (o.t - RISES) / 0.09)
      const left = 1 - smooth(span(o.t, o.long - SINKS, o.long))
      this.stones.setMatrixAt(i, M.compose(V.copy(o.at).setY(-0.05 - (1 - left) * o.size.y), o.turn, S.set(o.size.x, Math.max(0.001, o.size.y * up), o.size.z)))
    })
    this.count(this.stones, this.teeth.length)
    let n = 0
    // One crack for every other stone is plenty.
    for (let i = 0; i < this.teeth.length && n < this.seams.instanceMatrix.count; i += 4) {
      const o = this.teeth[i]
      const left = clamp01(1 - o.t / (o.long * 0.8))
      this.numbers(this.seams, n++, M.compose(V.copy(o.at).setY(0.13), o.turn, S.setScalar(1.25)), o.t < 0 ? 0 : left, 0)
    }
    this.count(this.seams, n)
  }

  private numbers(im: THREE.InstancedMesh, i: number, m: THREE.Matrix4, a: number, b: number) {
    im.setMatrixAt(i, m)
    im.instanceColor!.setXYZ(i, a, b, 0)
    im.instanceColor!.needsUpdate = true
  }
  private count(im: THREE.InstancedMesh, n: number) {
    im.count = n
    im.visible = n > 0
    if (n) im.instanceMatrix.needsUpdate = true
  }
}
