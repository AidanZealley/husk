import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AIR } from '../sim/finds'
import type { Vec } from '../sim/math'
import type { Hero, Run, RunEvent } from '../sim/run'
import { worn } from './finish'
import { additive } from './materials'
import { clamp01, mix, smooth, span } from './rig'
import { type Shape, shapesOf } from './shape'
import { isStuff } from './stuff'
import { LYING, newLit, temper } from './temper'
import { F, R } from './view'

/** The one colour of anything to pick up. It is in every world's palette, and belongs to no enemy and no warning. */
export const FOUND = '#a6e22e'

export type Taken = Extract<RunEvent, { type: 'find' }>
/** How good something is, told from across the screen by how high its light stands, how much there is and whether it moves. */
export type Rank = 'common' | 'gear' | 'rare' | 'prize'
type Show = { /** Of the pool on the floor and of the shaft. */ wide: number; tall: number; light: number; /** How high it floats, and how fast it turns. */ hover: number; spin: number; size: number; /** How much of a trail it leaves. */ trail: number }
const SHOWS: Record<Rank, Show> = {
  common: { wide: 0.5, tall: 0, light: 0.4, hover: 0, spin: 0, size: 1, trail: 0.16 },
  gear: { wide: 1.15, tall: 0.7, light: 0.85, hover: 0, spin: 0, size: 1, trail: 0.34 },
  rare: { wide: 1.05, tall: 1.2, light: 1, hover: 0.55, spin: 1.7, size: 1, trail: 0.42 },
  prize: { wide: 2, tall: 2, light: 1.15, hover: 1, spin: 0.9, size: 1.45, trail: 0.7 },
}
const COMMON = ['ore', 'scrap']
export const rankOf = ({ item, prize }: { item: string; prize?: true }): Rank => (prize ? 'prize' : COMMON.includes(item) ? 'common' : isStuff(item) ? 'rare' : 'gear')
/** How many pieces a pile of materials comes in. A prize of them is a haul, and has to look like one. */
const piecesIn = (item: string, n = 1, prize?: true) => (!isStuff(item) ? 1 : !COMMON.includes(item) ? Math.min(3, n) : prize ? 9 : Math.min(5, 1 + Math.ceil(n / 3)))

/** How far something that floats has turned. Whatever has a face only sways, so that it always shows it. */
const turned = (item: string, time: number, spin: number) => (item === 'cores' ? time * spin : spin && Math.sin(time * spin) * 0.35)

/** How much of the way through the air it first touches the floor, and how high it goes before and after. */
const [TOUCHES, TOSS, BOUNCE] = [0.68, 1.7, 0.38]
/** The height of something thrown out of a body, `u` of the way from there to where it comes to rest. */
export function fall(u: number) {
  if (u >= 1) return 0
  if (u < TOUCHES) { const k = u / TOUCHES; return (1 - k) * 0.9 + 4 * k * (1 - k) * TOSS }
  const k = (u - TOUCHES) / (1 - TOUCHES)
  return 4 * k * (1 - k) * BOUNCE
}

/** Seconds a piece takes to rise and fly into the hero, how long after one the next sets off, and how long a prize is held up first. */
const [DART, NEXT, RAISED] = [0.36, 0.045, 1.5]
/** Nothing waits longer than this for its turn, however much there is. */
const QUEUE = 1.1
/** Something that comes from further off than this is only seen coming from here. */
const FAR = 11
/** Where on the hero it goes in, and where a prize is held up. */
const [HEART, ALOFT] = [1.15, 3.3]

/** One of the things a find is drawn as. */
type Piece = { shape: Shape; /** Where it lies in the pile. */ dx: number; dy: number; dz: number; lag: number; yaw: number; at: THREE.Vector3; tail: THREE.Vector3; from: THREE.Vector3; landed: boolean; in: boolean }
type Thing = {
  item: string
  rank: Rank
  pieces: Piece[]
  /** Where the simulation last had it, to tell when it is being drawn in, and how far it has risen for that. */
  x: number
  z: number
  lift: number
  /** The last picture it lay in. */
  seen: number
  /** It has been taken, and is on its way into whoever took it. `t` is below 0 until its turn comes. */
  going: { t: number; by: Taken } | null
}

const [MOST, LIGHTS] = [72, 32]
const [M, S, P, Q, TUMBLE, AXIS, UP, C] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Color()]
const [ALONG, ACROSS] = [new THREE.Vector3(), new THREE.Vector3()]
const [TALL, WIDE] = [4.2, 0.62]
/** Away from the camera, along the floor. */
const BEHIND = new THREE.Vector3(F.x, 0, F.z).normalize()
/** A number from 0 to 1 that is always the same for the same thing. */
const own = (id: string, n: number) => { let h = n * 7919 + 17; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return ((h ^ (h >>> 13)) >>> 0) % 997 / 997 }

/**
 * What lies on the floor to be picked up: the thing itself, from its own model, under a light that says how good it is. It draws what the
 * simulation says and keeps only what the simulation has no use for: how a thing tumbles, and its way into the hero after it was taken.
 * Everything is in three pools made with the stage, so that a drop never makes a shader. The things are painted as the hero is, for the same
 * dark outline, lit edge and true colours.
 */
export class Finds {
  private things = new Map<string, Thing>()
  private models: THREE.BatchedMesh & { material: THREE.Material }
  private lit = newLit(LYING)
  /** Which of the pool's geometries each shape is. */
  private known = new Map<Shape, number>()
  private light: THREE.InstancedMesh
  private trails: THREE.InstancedMesh
  /** How many corners fit in it, and how many are in it. */
  private room = 40_000
  private corners = 0
  private frame = 0
  /** How many lights there were in the last picture. */
  private heap = 0
  /** When the last piece in line for each hero sets off. */
  private line: number[] = []

  /** `land` is called where each piece first meets the floor, `raise` as a prize starts to be held up, and `arrive` as each piece goes into whoever took it. The `first` of a find speaks for all of it. */
  constructor(scene: THREE.Scene, private land: (at: THREE.Vector3, item: string, first: boolean) => void, private raise: (by: Taken) => void, private arrive: (by: Taken, rank: Rank, first: boolean) => void) {
    const { lit } = this
    temper(2, '#ffffff', FOUND, lit)
    // Dark leather on a dark floor would be nothing at all.
    lit.uBright.value = 1.35
    this.models = new THREE.BatchedMesh(MOST, this.room, 0, worn(lit)) as typeof this.models
    this.models.sortObjects = this.models.perObjectFrustumCulled = this.models.frustumCulled = false
    this.models.renderOrder = 2
    const first = this.use(shapesOf('ore')[0])
    for (let i = 0; i < MOST; i++) this.models.setVisibleAt(this.models.addInstance(first), i === 0)
    this.models.setMatrixAt(0, M.identity())

    // The shaft stands along the camera's own up, so it is a shaft and not a wall, and behind the thing, which it would wash out. Where `vP.y` is 0 it is the pool on the floor.
    const shaft = new THREE.PlaneGeometry(WIDE, TALL).translate(0, TALL / 2 + 0.01, 0).applyMatrix4(new THREE.Matrix4().makeBasis(R, UP, new THREE.Vector3(1, 0, 1).normalize())).translate(BEHIND.x * 0.85, 0, BEHIND.z * 0.85)
    const color = new THREE.Color(FOUND).toArray().map((n) => n.toFixed(3)).join()
    // `vI` is how bright it is, how much of it moves, and a number of its own.
    this.light = this.pool(scene, LIGHTS, [new THREE.CircleGeometry(0.9, 24).rotateX(-Math.PI / 2), shaft], `const vec3 G=vec3(${color}), W=vec3(2.6,2.8,2.);
      void main(){
        if(vP.y>.005){
          float x=1.-abs(vUv.x*2.-1.), y=vP.y/${TALL.toFixed(1)};
          // Sparks climb in it, more and faster the better the thing is.
          float lane=floor(vUv.x*7.), rise=fract(y*1.3-uTime*(.25+.45*vI.y)-h21(vec2(lane,vI.z*9.)));
          float spark=step(.93-.05*vI.y,rise)*step(.25,x)*step(.45,h21(vec2(lane*3.,vI.z)));
          gl_FragColor=vec4(mix(G*2.4,W,max(spark,.35*smoothstep(.7,1.,x))), vI.x*smoothstep(0.,.09,y)*(x*.85*(1.-y)*(1.-y)+spark*(1.-y)*.8)); return; }
        float r=length(vP.xz), beat=.05*sin(uTime*4.+vI.z*6.);
        float ring=step(abs(r-.74-beat),.05)*step(.5,vI.y+.3);
        // Another runs outward from what is rare.
        float out_=fract(uTime*.7+vI.z); ring=max(ring,step(abs(r-.2-out_*.68),.03)*(1.-out_)*step(.9,vI.y));
        gl_FragColor=vec4(mix(G*2.6,W,ring*.25), vI.x*(ring*.9+.2*smoothstep(.75,0.,r))); }`)
    this.trails = this.pool(scene, MOST, [new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0)], `void main(){
        float x=vUv.x, y=1.-abs(vUv.y*2.-1.); float w=y-(1.-x)*.9; if(w<0.) discard;
        gl_FragColor=vec4(mix(vec3(${color})*2.4,vec3(2.6,2.8,2.),smoothstep(.35,.8,w)), vI.x*x*x); }`)
    scene.add(this.models)
  }

  private pool(scene: THREE.Scene, n: number, parts: THREE.BufferGeometry[], fragment: string) {
    const mesh = new THREE.InstancedMesh(mergeGeometries(parts), additive(fragment), n)
    mesh.setColorAt(0, C.setRGB(0, 0, 0))
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }

  /** Puts a shape in the pool, which only sends its corners to the graphics chip. */
  private use(shape: Shape) {
    const had = this.known.get(shape)
    if (had !== undefined) return had
    const need = shape.geometry.attributes.position.count
    if ((this.corners += need) > this.room) this.models.setGeometrySize((this.room = this.corners * 2), 0)
    const n = this.models.addGeometry(shape.geometry)
    this.known.set(shape, n)
    return n
  }

  /** Another place, where none of this is. */
  clear() {
    this.things.clear()
    this.line = []
  }

  /** Something was taken. What was never drawn, or is only a word for a show, goes straight in. */
  take(by: Taken) {
    const thing = this.things.get(by.id)
    if (!thing) return this.arrive(by, rankOf(by), true)
    if (thing.going) return
    // One after another, and closer together when there are many.
    const ahead = this.line[by.hero] ?? 0
    const t = -Math.max(0, ahead)
    this.line[by.hero] = Math.min(QUEUE, Math.max(0, ahead) + (thing.rank === 'prize' ? RAISED : NEXT * (ahead > QUEUE / 2 ? 0.5 : 1)))
    thing.going = { t, by }
    for (const p of thing.pieces) p.from.copy(p.at)
  }

  private begin(id: string, item: string, n: number | undefined, prize: true | undefined, at: Vec): Thing {
    const rank = rankOf({ item, prize })
    const shapes = shapesOf(item)
    const many = piecesIn(item, n, prize)
    const apart = !COMMON.includes(item) ? 0.5 : prize ? 0.42 : 0.22
    const turn = own(id, 0) * 6.28
    const pieces = Array.from({ length: many }, (_, i): Piece => {
      // The last few of a haul lie on top of the others.
      const above = i > 5
      const [a, r] = [turn + i * 2.4, many === 1 || i === 8 ? 0 : apart * (above ? 0.5 : 0.5 + 0.5 * Math.sqrt(i / 2))]
      const p = () => new THREE.Vector3(at.x, 0, at.z)
      // Anything that has a front turns it to the camera, more or less.
      return { shape: shapes[i % shapes.length], dx: Math.sin(a) * r, dy: i === 8 ? 0.62 : above ? 0.36 : 0, dz: Math.cos(a) * r, lag: i * 0.035, yaw: COMMON.includes(item) ? a * 3 : Math.PI / 4 + (own(id, 1) - 0.5) * 0.3, at: p(), tail: p(), from: p(), landed: false, in: false }
    })
    return { item, rank, pieces, x: at.x, z: at.z, lift: 0, seen: 0, going: null }
  }

  draw(run: Run, time: number, dt: number, shows: (p: Vec) => boolean) {
    this.frame++
    for (let i = 0; i < this.line.length; i++) this.line[i] = Math.max(0, (this.line[i] ?? 0) - dt)
    let [n, lights, trails] = [0, 0, 0]
    // In a fight no warning may be hidden. With no depth of their own the red is drawn over them, and with a plain mark it is known for a warning there too.
    this.models.material.depthWrite = !run.fight
    this.lit.uMark.value = run.fight ? 1 : LYING
    // In a fight the warnings come first, so all of this sinks.
    // And a heap of lights is one light, not a hole burnt in the picture.
    const calm = (run.fight ? 0.55 : 1) * Math.min(1, Math.sqrt(4 / (this.heap || 1)))
    const put = (p: Piece, size: number, trail: number) => {
      if (n === MOST) return
      this.models.setGeometryIdAt(n, this.use(p.shape))
      this.models.setMatrixAt(n++, M.compose(p.at, Q, S.setScalar(size)))
      if (dt) p.tail.lerp(p.at, 1 - Math.exp(-dt * 13))
      ALONG.subVectors(p.at, p.tail)
      const long = ALONG.length()
      if (long < 0.12 || !trail) return
      ACROSS.crossVectors(ALONG, F).normalize().multiplyScalar(trail)
      this.trails.setMatrixAt(trails, M.makeBasis(ALONG, ACROSS, P.copy(F).negate()).setPosition(p.tail))
      this.trails.setColorAt(trails++, C.setRGB(clamp01(long * 0.9), 0, 0))
    }
    const glow = (thing: Thing, x: number, z: number, k: number, phase: number) => {
      const { wide, tall, light, spin } = SHOWS[thing.rank]
      if (k < 0.02 || lights === LIGHTS) return
      this.light.setMatrixAt(lights, M.makeScale(wide, tall, wide).setPosition(x, 0.14, z))
      this.light.setColorAt(lights++, C.setRGB(k * light * calm, tall ? (spin ? 1 : 0.3) : 0, phase))
    }

    for (const { id, now, item, n: much, prize } of run.finds) {
      // Its shape is made while the place is, and not in the fight that wins it.
      if (now.kind !== 'taken') for (const s of shapesOf(item)) this.use(s)
      if (now.kind !== 'lying' || now.t < 0 || !shows(now)) continue
      let thing = this.things.get(id)
      if (!thing) this.things.set(id, (thing = this.begin(id, item, much, prize, now)))
      if (thing.going) continue
      thing.seen = this.frame
      const drawn = now.t > AIR && Math.hypot(now.x - thing.x, now.z - thing.z) > 0.004
      thing.lift = clamp01(thing.lift + (drawn ? dt * 5 : -dt * 3))
      Object.assign(thing, { x: now.x, z: now.z })
      const { hover, spin, size } = SHOWS[thing.rank]
      const float = hover * smooth(span(now.t, AIR * 0.8, AIR + 0.45))
      const phase = own(id, 2)
      const turn = turned(item, time, spin)
      for (const [i, p] of thing.pieces.entries()) {
        const u = clamp01((now.t - p.lag) / AIR)
        const rest = p.shape.low * size
        // A prize comes up out of the floor where it was kept. Everything else is thrown.
        const y = prize ? mix(-rest, rest + hover, smooth(span(now.t, 0, AIR + 0.5))) : Math.max(fall(u), float) + rest
        p.at.set(now.x + p.dx * u, y + (hover ? Math.sin(time * 2.6 + phase * 6) * 0.07 * u : 0) + smooth(thing.lift) * 0.8 + p.dy, now.z + p.dz * u)
        if (!p.landed && u >= TOUCHES) { p.landed = true; if (now.t < 2 && !prize) this.land(p.at, item, !i) }
        Q.setFromAxisAngle(UP, p.yaw + turn + thing.lift * 2)
        // Over and over in the air, and the right way up as it settles.
        if (u < 1 && !prize) Q.premultiply(TUMBLE.setFromAxisAngle(AXIS.set(now.vz, 0, -now.vx).normalize(), (1 - u) * -9))
        put(p, size, SHOWS[thing.rank].trail * (now.t < AIR && thing.rank === 'common' ? 0.5 : 1))
      }
      glow(thing, now.x, now.z, prize ? span(now.t, 0, 0.5) : clamp01(now.t / AIR) ** 3 * (1 - thing.lift * 0.8), phase)
    }

    for (const [id, thing] of this.things) {
      const { going, rank } = thing
      if (!going) { if (thing.seen !== this.frame) this.things.delete(id); continue }
      const was = going.t
      going.t += dt
      const hero = run.heroes[going.by.hero]
      if (!hero) { this.things.delete(id); continue }
      const { size, trail, spin } = SHOWS[rank]
      const held = rank === 'prize' ? RAISED : 0
      if (held && was <= 0 && going.t > 0) this.raise(going.by)
      let left = 0
      thing.pieces.forEach((p, i) => {
        if (p.in) return
        const t = going.t - i * (held ? 0.015 : 0.03)
        const k = (t - held) / DART
        if (k >= 1) { p.in = true; this.arrive(going.by, rank, !i); return }
        left++
        this.onward(p, hero, t, held, k)
        Q.setFromAxisAngle(UP, p.yaw + turned(thing.item, time, spin) + Math.max(0, k) * 6)
        put(p, size * mix(1, 0.4, clamp01(k) ** 3), trail)
      })
      if (held && going.t < held + DART) glow(thing, hero.x, hero.z, span(going.t, 0, 0.3) * (1 - span(going.t, held, held + DART)), 0)
      if (!left) this.things.delete(id)
    }

    this.heap = lights
    for (let i = 0; i < MOST; i++) this.models.setVisibleAt(i, i < n)
    this.models.visible = n > 0
    for (const [m, count] of [[this.light, lights], [this.trails, trails]] as const) {
      m.count = count
      m.visible = count > 0
      m.instanceMatrix.needsUpdate = m.instanceColor!.needsUpdate = m.visible
    }
  }

  /** Moves a piece that was taken: up from where it lay, over and into the hero, wherever they are by now. A prize is held up over them first. */
  private onward(p: Piece, hero: Hero, t: number, held: number, k: number) {
    const from = P.copy(p.from)
    // From out of sight, only the end of the way.
    const far = Math.hypot(from.x - hero.x, from.z - hero.z)
    if (far > FAR) { from.x = hero.x + ((from.x - hero.x) * FAR) / far; from.z = hero.z + ((from.z - hero.z) * FAR) / far }
    if (held) {
      const up = smooth(span(t, 0, 0.45))
      from.set(mix(from.x, hero.x + p.dx, up), mix(from.y, ALOFT + p.dy + Math.sin(t * 5) * 0.06, up), mix(from.z, hero.z + p.dz, up))
    }
    // It waits its turn a little off the floor.
    else from.y += 0.25 * smooth(span(t, -0.3, 0))
    if (k <= 0) { p.at.copy(from); return }
    const e = k ** 1.7
    const top = held ? from.y + 0.5 : Math.max(from.y, HEART) + 1.1
    const [a, b, c] = [(1 - e) * (1 - e), 2 * e * (1 - e), e * e]
    // The top of the way is nearer where it lay, so it lifts before it flies.
    p.at.set(a * from.x + b * mix(from.x, hero.x, 0.25) + c * hero.x, a * from.y + b * top + c * HEART, a * from.z + b * mix(from.z, hero.z, 0.25) + c * hero.z)
  }

  /** The gear that lies near someone or is on its way into them, nearest first, for its name to stand over it. */
  gearNear(who: Vec, near: number) {
    const all: { item: string; x: number; z: number; /** How high its upper end is. */ top: number; far: number }[] = []
    for (const { rank, item, pieces: [p], going } of this.things.values()) {
      if (going ? rank === 'prize' : !p.landed) continue
      const far = Math.hypot(p.at.x - who.x, p.at.z - who.z)
      if (!isStuff(item) && far < near) all.push({ item, x: p.at.x, z: p.at.z, top: p.at.y + p.shape.low * SHOWS[rank].size, far })
    }
    return all.sort((a, b) => a.far - b.far)
  }
}
