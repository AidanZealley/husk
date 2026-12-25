import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { wrap } from '../sim/math'
import { type Hero, stands } from '../sim/run'
import { type SpellId, spellOf } from '../sim/spells'
import { GATHER as HOLDING, GUNS, powerAt, SIGNATURES, WEAPONS } from '../sim/weapons'
import { type Arms, barrelOf, FIRST_ARMS, glowsOf, wield } from './arms'
import { Cape, tailor } from './cape'
import { type Dye, fit, worn } from './finish'
import { BUILD, frameOf, grade, measure, type Measures, place } from './frame'
import { type Body, dress, type Drive, JOINTS, type Joints, type Look, type Motion, MOVERS, PLAIN, SHIN, THIGH } from './gear'
import { additive } from './materials'
import { lift, skeleton, skin } from './parts'
import { Shine } from './shine'
import { SHOWS } from './signatures/moves'
import { CASTS } from './spells/moves'
import { exalted, GATHER, type Lit, newLit, SETTLED, temper, TEMPER } from './temper'
import { motionOf } from './motions'
import { aim, clamp01, mix, reach, smooth, span } from './rig'
import { type Act, AIM, beatAt, type Channel, CHANNELS, HILT, isArms, isGunArm, liftAt, type Pose, type Ready, RECOIL, REST, type Stance, STANCES, strike, timeAt, type Trail } from './swings'
import { HASTE, type Legs, type Place, STEP, Stride } from './stride'
import type { Way } from './strides'
import type { Threat } from './threat'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const SCALE = 1.16
const STRIDE = 3.63
const PLANTED = .34
const KNEE = v(0, 0.25, 1)
const ACROSS = v(1, 0, 0)
const P = v()
const TURN = new THREE.Quaternion()
const E = new THREE.Euler()
/** How far the ball of the foot is ahead of the ankle, and the heel behind it. */
const [BALL, HEEL] = [.13, .07]
/** A leg in the units the hips are posed in. */
const LEG = THIGH + SHIN
/** The most the hips give for a foot that is far off. */
const LOWEST = .22
/** How deep a blow may drive the point into the floor. */
const BITE = .07
const Q = new THREE.Quaternion()
const SLACK = Object.fromEntries(CHANNELS.filter(isArms).map((c) => [c, REST[c]])) as Partial<Pose>
/** All a trail needs to know about a swing. */
const PATH: Channel[] = ['az', 'el', 'turn']
const FEET: Channel[] = ['step', 'spread']
const TRAIL = 40
/** Which leg the weight is on, from 1 for the left to -1 for the right, through one sway. It rests on each and passes between them without a hurry. */
const weight = (u: number) => Math.tanh(1.7 * Math.sin(u * Math.PI * 2)) / Math.tanh(1.7)
/** How far behind the hips each part follows, as a share of a sway. The arms come last. */
const LAG: Partial<Record<Channel, number>> = { roll: .05, lean: .05, twist: .08, look: .12, nod: .12 }
const lagOf = (c: Channel) => (isArms(c) ? .13 : LAG[c] ?? 0)
/** What is done with the other hand, while the legs walk and the sword waits. */
const USES_OTHER = new Set<Hero['action']['kind']>(['shoot', 'aim', 'cast'])
/** A blow being drawn, whether it is one of a chain or a signature: `t` is the share of its `time` that has gone by. */
type Blow = { move: Act; active: readonly [number, number]; t: number; time: number; trails: (Trail & { reach: number })[]; legs: Legs }
const SAFE: Threat = { near: 0, at: null }
const GHOSTS = 4
/** About where a sword ends, from the hand. */
const LONG = 1.85

/** Additive, and leaves the outline mask alone, like `additive`. */
const ghostly = () => new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
})

/** Where the gun waits while both hands are busy: hanging at the left hip. */
const HOLSTER = { at: v(0.27, -0.04, -0.04), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0, 0)) }

const [AHEAD, WAY, TOP, SIDE] = [v(), v(), v(), v()]
const BASIS = new THREE.Matrix4()
/**
 * Which way up a gun is, held in the hand at the end of a forearm. It points where the forearm does, and its top is up, or ahead when it
 * points at the floor. An arm behind the body would have to roll it over for that, so there the wrist lets it hang instead.
 */
function carried(forearm: THREE.Quaternion, chest: THREE.Object3D, to: THREE.Quaternion) {
  // Measured from the way the chest is turned, because an arm is hardly ever behind that.
  AHEAD.set(0, 0, 1).applyQuaternion(chest.quaternion).setY(0).normalize()
  WAY.set(0, 0, 1).applyQuaternion(forearm)
  const back = Math.min(0, WAY.dot(AHEAD))
  WAY.addScaledVector(AHEAD, -back)
  WAY.y += back * .5
  WAY.normalize()
  // Straight up from the barrel, tipped back or ahead with it. The two are never in line while it points ahead of the chest.
  TOP.set(0, Math.sqrt(1 - Math.min(1, WAY.y ** 2)), 0).addScaledVector(AHEAD, -WAY.y)
  SIDE.crossVectors(TOP, WAY).normalize()
  return to.setFromRotationMatrix(BASIS.makeBasis(SIDE, TOP.crossVectors(WAY, SIDE), WAY))
}

export class HeroView {
  private root = new THREE.Group()
  private joints = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Group()])) as Record<(typeof JOINTS)[number], THREE.Group>
  private skirt: THREE.Group[] = []
  /** Places that move by themselves, taken up in turn by whatever gear asks for one. */
  private movers = Array.from({ length: MOVERS }, () => new THREE.Group())
  private drives: Drive[] = []
  private motion: Motion = { t: 0, dt: 0, run: 0, stride: 0, ahead: 0, side: 0 }
  private body: Body = { size: 1, broad: 1 }
  /** Every joint a piece of gear can hang from. Fixed, so changing gear only swaps the geometry. Movers come last, so that spare ones can be left out. */
  private bones: THREE.Object3D[]
  private worn = ''
  private size: Measures = measure(frameOf(BUILD.base))
  private shoulders = 0
  private cape = new Cape()
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private light: THREE.PointLight
  private shine: Shine
  /** The end of the gun's barrel, in the gun's own space. */
  private mouth = v()
  /** What the hero's temper gives them. */
  private finery = TEMPER[1]
  private show: { t: number; burst: () => void } | null = null
  /** The whole hero in one mesh. The groups above are only its joints. */
  private figure: THREE.SkinnedMesh
  /** A flat copy that shows wherever scenery or a crowd covers the hero, but not through the floor. */
  private outline: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private bounds = new THREE.Sphere(undefined, 2.6)
  private ghosts: { mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; bones: THREE.Bone[]; life: number }[]
  private pose_: Pose = { ...REST }
  /** The pose with the stride on top of it, which is what is drawn. Nothing eases it, so the body keeps exact time with the feet. */
  private shown: Pose = { ...REST }
  private stride = new Stride()
  /** How far the hips are lowered so that the feet on the floor stay in reach. */
  private low = 0
  /** How far a turn has left the blade behind. */
  private drag = 0
  private sample: Pose = { ...REST }
  private phase = 0
  /** Whether a foot came down as they ran, when they were last posed. */
  trod = false
  private heading = 0
  private bank = 0
  private speed = 0
  /** How hard the hero is speeding up (1) or braking (-1). */
  private rush = 0
  /** How far the left hand is from where it should be holding on, for tools/poses.mjs. */
  slip = 0
  private ghostWait = 0
  /** How much on guard the hero is, easing after the threat, and the way to it that they have turned to watch. */
  private tense = 0
  private gaze = 0
  /** How far through a sway, and for how long they have been free to stand. */
  private sway = 0
  private rested = 1
  /** The swing being drawn, and the pose it set off from. */
  private from: { act: Hero['action'] | null; pose: Pose } = { act: null, pose: { ...REST } }

  /** `own` holds what this hero's temper sets. `lamp` is whether they carry a light: only one hero may, because the number of lights has to stay the same. */
  constructor(scene: THREE.Object3D, private own: Lit = newLit(3), lamp = true) {
    scene.add(this.root)
    for (const n of JOINTS) Object.assign(this.joints[n].userData, { part: n, limb: /^(thigh|shin|upper|fore)/.test(n) })
    for (const [x, z, yaw] of [[0, 0.17, 0], [0.21, 0, Math.PI / 2], [-0.21, 0, -Math.PI / 2], [0, -0.17, Math.PI]] as const) {
      const flap = new THREE.Group()
      flap.rotation.y = yaw
      flap.userData.at = [x, 0.06, z]
      flap.add(new THREE.Group())
      flap.children[0].userData.part = 'skirt'
      this.joints.hips.add(flap)
      this.skirt.push(flap.children[0] as THREE.Group)
    }
    this.root.add(...Object.values(this.joints))
    this.bones = [...Object.values(this.joints), ...this.skirt, ...this.cape.bones, ...this.movers]

    // The ghosts reuse these same offsets, which `wear` sets.
    const bones = skeleton(this.bones)
    const add = <M extends THREE.Material>(material: M, s = bones) => {
      // Sized for every bone now, because fewer are used once dressed.
      if (!s.boneTexture) s.computeBoneTexture()
      const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material)
      m.bind(s, new THREE.Matrix4())
      m.boundingSphere = this.bounds
      scene.add(m)
      return m
    }
    this.figure = add(worn(own))
    this.figure.castShadow = this.figure.receiveShadow = true
    this.figure.renderOrder = 2
    this.outline = add(new THREE.MeshBasicMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [new THREE.Plane(v(0, 1, 0), 0)] }))
    this.outline.renderOrder = 1
    this.ghosts = Array.from({ length: GHOSTS }, () => {
      const copies = this.bones.map(() => new THREE.Bone())
      return { mesh: add(ghostly(), skeleton(copies, bones.boneInverses)), bones: copies, life: 0 }
    })

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: TRAIL }, (_, i) => [i / (TRAIL - 1), 0, i / (TRAIL - 1), 1]).flat()), 2))
    g.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    this.trail = new THREE.Mesh(g, additive(`uniform vec3 c; uniform float a, lance; void main(){
        float k=vUv.x; float inner=mix(.95,.12,pow(k,.6)); float r=lance>.5?1.-abs(vUv.y*2.-1.):vUv.y;
        if(r<inner) discard;
        float edge=(r-inner)/(1.-inner);
        float hot=step(.8-.35*k,edge)*step(.25,k);
        gl_FragColor=vec4(mix(c*(.5+edge*.9),vec3(1.9),hot), a*k*(.35+.65*edge)); }`, { c: { value: new THREE.Color() }, a: { value: 0 }, lance: { value: 0 } }))
    this.trail.frustumCulled = false
    this.root.add(this.trail)

    this.light = new THREE.PointLight('#ffffff', 1.8, 5, 1.5)
    this.light.position.set(0.4, 1.5, 1.2)
    if (lamp) this.root.add(this.light)
    this.shine = new Shine(scene, own)
    this.wear(PLAIN, FIRST_ARMS)
  }

  /**
   * The show when something reaches the last temper: the hero's light sinks while motes are drawn in, and then all of it comes at once and
   * settles. `burst` is called as it comes. Only what is drawn waits for it.
   */
  exalt(burst: () => void) {
    this.show = { t: 0, burst }
  }
  /**
   * Scales the light `temper` set, for the show and for a signature. Gathering draws it in and lets it build, with a flash as it is full,
   * and letting go throws it out again. Nothing compiles, and it always ends where it began. Below 0 light is drawn in, and above it thrown out.
   */
  private swell(act: Hero['action'], dt: number) {
    const { show, finery, own } = this
    let sunk = 0
    let lit = 0
    let drawn = 0
    if (act.kind === 'charge') {
      const power = powerAt(act.t)
      drawn = power
      lit = .16 * power + (act.t >= HOLDING.full ? .5 * Math.exp((HOLDING.full - act.t) * 9) + .12 : 0)
    } else if (act.kind === 'signature') lit = act.power * Math.max(0, .85 - act.t / SIGNATURES[act.signature].time)
    if (show) {
      const before = show.t
      show.t += dt
      if (before < GATHER && show.t >= GATHER) show.burst()
      sunk = span(show.t, 0, GATHER) * (show.t < GATHER ? 1 : 0)
      if (sunk) drawn = sunk
      lit = show.t < GATHER ? 0 : 1 - span(show.t, GATHER, SETTLED)
      if (show.t > SETTLED) this.show = null
    }
    own.uBright.value = finery.bright * (1 - .55 * sunk + 1.5 * lit ** 4)
    own.uGlow.value = finery.glow * (1 - .4 * sunk + lit)
    own.uSpill.value = finery.spill * (1 - sunk) + 1.9 * lit ** 2
    own.uBurn.value = finery.burn * (1 - sunk) + 1.2 * lit
    own.uPool.value = finery.pool * (1 - sunk) + .5 * lit
    this.light.intensity = finery.lamp * (1 - .6 * sunk + 2.2 * lit ** 2)
    return drawn ? -drawn : lit
  }

  /** Dresses the hero. Only shapes and colours change, so it never compiles a shader. */
  wear(look: Look, arms: Arms, build = BUILD.base, spell: SpellId | null = null) {
    const key = JSON.stringify([look, arms, build, spell, exalted.way])
    if (key === this.worn) return
    this.worn = key
    for (const g of this.movers) {
      g.removeFromParent()
      g.position.set(0, 0, 0)
      g.rotation.set(0, 0, 0)
      g.scale.setScalar(1)
    }
    this.drives = []
    const size = (this.size = measure(frameOf(build)))
    for (const j of [...Object.values(this.joints), ...this.skirt]) j.userData.line = size.f.line
    for (const { parent: flap } of this.skirt) place(size.f, 'hips', flap!.position.set(...(flap!.userData.at as [number, number, number])))
    // Bind each flexible pair in one local frame.
    const inverse = (j: THREE.Group) => this.figure.skeleton.boneInverses[this.bones.indexOf(j)]
    inverse(this.joints.hips).makeTranslation(0, size.chest, 0)
    for (const k of ['L', 'R'] as const) {
      inverse(this.joints[`shin${k}`]).makeTranslation(0, 0, -size.thigh)
      inverse(this.joints[`fore${k}`]).makeTranslation(0, 0, -size.upper)
    }
    const move: Joints['move'] = (parent, drive) => {
      const g = this.movers[this.drives.length]
      if (!g) throw new Error(`Gear asks for more than ${MOVERS} moving parts`)
      Object.assign(g.userData, { limb: parent.userData.limb, part: parent.userData.part, line: parent.userData.line })
      this.drives.push(drive)
      parent.add(g)
      return g
    }
    const joints = { ...this.joints, skirt: this.skirt, move }
    const colors = dress(joints, look)
    wield(joints, arms, spell)
    place(size.f, 'gun', this.mouth.copy(barrelOf(arms, spell)))
    this.body = colors.body
    this.root.scale.setScalar(SCALE * this.body.size * size.scale)
    const cloak = { ...colors.cloak, width: colors.cloak.width * size.f.wide, length: colors.cloak.length * mix(size.f.leg, size.f.torso, .4) * size.scale }
    const cloth = tailor(cloak, colors.dye, this.bones.indexOf(this.cape.bones[0]))
    let own = 0
    const pieces = Object.values(this.joints).flatMap((j) => lift(j, (piece, m) => fit(piece, (m as Dye).userData, (own += 0.618) % 1)))
    for (const piece of pieces) grade(size.f, piece)
    const geometry = mergeGeometries([skin(pieces, this.bones, this.figure.skeleton.boneInverses), cloth])
    // Every bone costs script time in every pass, so movers no one asked for are left out.
    const used = this.bones.length - MOVERS + this.drives.length
    this.figure.skeleton.bones = this.bones.slice(0, used) as THREE.Bone[]
    for (const g of this.ghosts) g.mesh.skeleton.bones = g.bones.slice(0, used)
    this.figure.geometry.dispose()
    for (const m of [this.figure, this.outline, ...this.ghosts.map((g) => g.mesh)]) m.geometry = geometry
    this.outline.material.color.set(colors.tint).multiplyScalar(0.55)
    for (const g of this.ghosts) g.mesh.material.color.set(colors.tint)
    this.trail.material.uniforms.c.value.set(glowsOf(arms).weapon)
    this.finery = temper(look.level, colors.tint, colors.aura, this.own)
    this.light.color.copy(this.own.uTint.value)
    this.light.intensity = this.finery.lamp
    this.cape.wear(cloak)
    this.shoulders = cloak.width
  }

  /** The end of the gun's barrel in the world, or of what a spell is cast with, as last posed. */
  barrel(to: THREE.Vector3) {
    this.joints.gun.updateMatrix()
    return to.copy(this.mouth).applyMatrix4(this.joints.gun.matrix).applyMatrix4(this.root.matrix)
  }
  /** The hilt and the point of the weapon in the world, as last posed. */
  blade(hilt: THREE.Vector3, point: THREE.Vector3) {
    this.joints.hand.updateMatrix()
    for (const [to, z] of [[hilt, .25], [point, LONG]] as const) to.set(0, 0, z).applyMatrix4(this.joints.hand.matrix).applyMatrix4(this.root.matrix)
  }
  /** How far the gun is up to fire. */
  get drawn() { return this.pose_.draw }

  private leaveGhost() {
    const g = this.ghosts.reduce((a, b) => (b.life < a.life ? b : a))
    g.life = 1
    this.root.updateMatrixWorld()
    g.mesh.skeleton.bones.forEach((b, i) => b.matrixWorld.copy(this.figure.skeleton.bones[i].matrixWorld))
  }

  /** Standing ready at this moment: between at ease and on guard, with the weight wherever it has got to. */
  private stand({ calm, tense, shift, beat, reach, breath, spare }: Ready, threat: Threat, hero: Hero, t: number, dt: number) {
    const busy = USES_OTHER.has(hero.action.kind)
    this.tense = mix(this.tense, threat.near, 1 - Math.exp(-dt * 3.5))
    const off = threat.at && !busy ? wrap(Math.atan2(threat.at.x - hero.x, threat.at.z - hero.z) - hero.facing) : 0
    // Nobody can look straight behind them, so past the shoulder they face ahead again.
    this.gaze = mix(this.gaze, THREE.MathUtils.clamp(off, -1.1, 1.1) * threat.near * (1 - span(Math.abs(off), 2, 2.8)), 1 - Math.exp(-dt * 7))
    this.sway = (this.sway + dt / mix(beat[0], beat[1], this.tense)) % 1
    const far = mix(reach[0], reach[1], this.tense)
    const out = { ...REST }
    for (const c of CHANNELS) out[c] = mix(calm[c] ?? REST[c], tense[c] ?? REST[c], this.tense) + (shift[c] ? shift[c]! * far * weight(this.sway - lagOf(c)) : 0)
    if (breath) for (const c in breath[1]) out[c as Channel] += breath[1][c as Channel]! * Math.sin((t / breath[0]) * Math.PI * 2)
    out.look += this.gaze * .6
    out.twist += this.gaze * .3
    out.hipYaw += this.gaze * .15
    out.az += this.gaze * .4
    if (busy && spare) for (const c of CHANNELS) if (isArms(c)) out[c] = spare[c] ?? REST[c]
    return out
  }

  /** Someone `gone` is not to be seen. Only the figure goes, because the light they carry has to stay. */
  pose(hero: Hero, t: number, dt: number, reachTo: number, threat = SAFE, gone = false) {
    const act = hero.action
    const { weapon } = hero.loadout
    const set = motionOf()
    const stance = (set?.stances ?? STANCES)[weapon]
    const speed = Math.hypot(hero.vx, hero.vz)
    const other = USES_OTHER.has(act.kind)
    const run = act.kind === 'free' || act.kind === 'swing' || act.kind === 'charge' || other ? clamp01(speed / 6) : 0
    // Velocity in the hero's own space, so feet step the way the body is really moving.
    const s = Math.sin(hero.facing)
    const c = Math.cos(hero.facing)
    const side = speed > 0.1 ? (hero.vx * c - hero.vz * s) / speed : 0
    const ahead = speed > 0.1 ? (hero.vx * s + hero.vz * c) / speed : 1
    const was = this.phase
    this.phase = (this.phase + (speed * dt) / (STRIDE * this.size.f.leg * this.size.scale)) % 1
    const turned = Math.atan2(Math.sin(hero.facing - this.heading), Math.cos(hero.facing - this.heading))
    this.heading = hero.facing
    if (dt > 0) this.bank = mix(this.bank, THREE.MathUtils.clamp((turned / dt) * 0.035, -0.4, 0.4) * run, 1 - Math.exp(-dt * 10))

    if (dt > 0) this.rush = mix(this.rush, THREE.MathUtils.clamp((speed - this.speed) / dt / 45, -1, 1), 1 - Math.exp(-dt * 22))
    this.speed = speed

    const still = 1 - run
    const free = act.kind === 'free' || other
    this.rested = free ? this.rested + dt : 0
    const ready = stance.ready && this.stand(stance.ready, threat, hero, t, dt)
    // Blows are built on the plain way of standing, so they look the same whatever the hero was doing.
    const idle: Partial<Pose> = ready && free ? ready : stance.idle
    const want: Pose = { ...REST }
    const carry = (other && stance.ready?.spare) || stance.carry
    const going = set ? { ...carry, hipY: this.stride.tall, spread: .088 } : stance.run
    for (const c of CHANNELS) want[c] = mix(idle[c] ?? REST[c], going[c] ?? REST[c], run)
    const { bearing } = this.body
    for (const c in bearing) want[c as Channel] += bearing[c as Channel]!
    let ease = 16
    let arms = stance.heft
    if (ready && free) {
      // Settles out of a blow without a hurry, unless there is somewhere to be.
      const k = mix(.4, 1, Math.max(run, span(this.rested, 0, .35)))
      ease *= k
      arms *= k
    }
    const breath = Math.sin(t * 1.68)
    const drift = Math.sin(t * 0.8)
    want.hipY += still * breath * .0008
    want.hipX += still * drift * .003
    want.lean += still * breath * .005
    want.roll += still * drift * .003
    want.twist += still * drift * .009
    want.look += still * Math.sin(t * .55) * .025
    want.nod -= still * breath * .004
    want.az += still * drift * .009 * stance.sway
    want.el += still * breath * .003 * stance.sway
    want.offY += still * breath * .004
    if (!set) this.oldRun(want, stance, run, ahead, side)

    // Every other action says for itself what the arms do.
    if (!free) Object.assign(want, SLACK)
    let trail = 0
    /** For the gun arm, where that has something of its own to do. */
    let gunArm: number | undefined
    const blow = this.blow(hero, stance, reachTo)
    if (blow) {
      const { move, active, t: at } = blow
      ease = arms = at < active[0] * 0.8 ? 26 : 60
      strike(move, active, at, want)
      want.hipY += liftAt(move, active, at)
      if (act !== this.from.act) this.from = { act, pose: { ...this.pose_ } }
      if (act.kind === 'signature' && weapon === 'heavy') Object.assign(want, HILT)
      if (move.exact) {
        const k = 1 - (1 - span(beatAt(at, active), 0, move.exact)) ** 2
        for (const c of CHANNELS) this.pose_[c] = want[c] = mix(this.from.pose[c], want[c], k)
      }
      const last = act.kind === 'swing' ? active[1] : timeAt(this.streak(blow).to, active)
      trail = 1 - span(at, last, Math.min(1, last + (act.kind === 'swing' ? 0.3 : 0.14)))
      // Too fast to be seen, but for what is left behind.
      if (act.kind === 'signature' && speed > 20 && (this.ghostWait -= dt) <= 0) { this.leaveGhost(); this.ghostWait = 0.03 }
    } else if (act.kind === 'charge') {
      const power = powerAt(act.t)
      ;[ease, arms] = [12, Math.min(13, stance.heft)]
      Object.assign(want, SHOWS[hero.loadout.signature].gather, weapon === 'heavy' && HILT)
      // Winds tighter the whole time, and then can hardly hold it.
      want.hipY -= .06 * power
      want.twist *= .85 + .2 * power
      if (act.t >= HOLDING.full) {
        want.px += Math.sin(t * 71) * .012
        want.el += Math.sin(t * 83) * .014
        want.roll += Math.sin(t * 64) * .008
      }
    } else if (act.kind === 'dash') {
      ease = arms = 45
      Object.assign(want, stance.dash)
      if ((this.ghostWait -= dt) <= 0) { this.leaveGhost(); this.ghostWait = 0.035 }
    } else if (act.kind === 'hurt') {
      ease = arms = 40
      Object.assign(want, stance.hurt)
    } else if (act.kind === 'down' || act.kind === 'dead') {
      // Down to the knees, a pause, then over.
      ease = arms = 9
      const kneel = smooth(span(act.t, 0, 0.35))
      Object.assign(want, { hipY: mix(0.94, 0.5, kneel), lean: 0.35, nod: 0.6, az: -0.5, el: -0.5, step: 0.1, fall: smooth(span(act.t, 0.55, 1)) })
    } else if (act.kind === 'shoot') {
      const { gun } = act
      const { fires } = GUNS[gun]
      const { pitch, kick, fade } = RECOIL[gun]
      const fired = act.live && act.t >= fires
      // A pistol goes off at once, so the arm has to be up in the same picture. The other brings its weapon home in its own time.
      ;[ease, gunArm] = fired ? [60, 120] : [34, 34]
      Object.assign(want, AIM, { pitch, lean: want.lean * 0.5 })
      // Snaps to the full kick, then settles.
      const k = fired ? 1 - span(act.t, fires, fires + fade) : 0
      for (const c in kick) want[c as Channel] += kick[c as Channel]! * k
    } else if (act.kind === 'aim') {
      ;[ease, gunArm] = [20, 24]
      Object.assign(want, CASTS[act.spell].aim)
      // It strains in the hand, as if it wanted to go.
      want.offY += Math.sin(t * 37) * .008
      want.offX += Math.sin(t * 29) * .008
    } else if (act.kind === 'cast') {
      const { move, active } = CASTS[act.spell]
      const at = Math.min(1, act.t / spellOf(act.spell).time)
      ;[ease, gunArm] = at < active[1] ? [55, 70] : [22, 26]
      strike(move, active, at, want)
    }
    if (act.kind !== 'dash' && act.kind !== 'signature') this.ghostWait = 0

    const p = this.pose_
    // A turn only matters to the nearest whole one, so a spin never has to be undone.
    p.turn -= Math.round((p.turn - want.turn) / (Math.PI * 2)) * Math.PI * 2
    const k = 1 - Math.exp(-dt * ease)
    const kArms = 1 - Math.exp(-dt * arms)
    const kGun = gunArm ? 1 - Math.exp(-dt * gunArm) : kArms
    for (const c of CHANNELS) p[c] = mix(p[c], want[c], isGunArm(c) ? kGun : isArms(c) ? kArms : k)
    if (set) {
      const leaping = blow && liftAt(blow.move, blow.active, blow.t) > 0
      // Free, the legs walk by themselves. In a cut they step to where it puts them, and in the air they simply go with the body.
      const legs = free || act.kind === 'charge' ? 'walk' : blow && !leaping ? blow.legs : 'pose'
      // A foot takes a moment to get there, so it goes where the cut is about to need it.
      const feet = this.sample
      Object.assign(feet, { step: p.step, spread: p.spread })
      if (blow && legs === 'step') strike(blow.move, blow.active, Math.min(1, blow.t + STEP / HASTE / blow.time), feet, FEET)
      this.walk(hero, set.stride, legs, feet, turned, stance.swing, dt)
      this.solve(hero, this.shown, run, ahead, side, stance.point, this.stride, dt)
    } else this.solve(hero, p, run, ahead, side, stance.point)
    // Shuffling on the spot is too soft to hear.
    this.trod = speed > 1.5 && (set ? this.stride.landed : act.kind === 'free' && Math.floor(this.phase * 2) !== Math.floor(was * 2))
    const m = this.motion
    Object.assign(m, { t, dt, run, stride: set ? this.stride.phase : this.phase, ahead: (ahead * speed) / 6, side: (side * speed) / 6 })
    this.drives.forEach((drive, i) => drive(this.movers[i], m))
    if (blow && !this.drawTrail(blow)) trail = 0

    this.trail.material.uniforms.a.value = trail
    this.trail.visible = trail > 0
    for (const g of this.ghosts) {
      g.life -= dt * 4.5
      g.mesh.visible = g.life > 0
      g.mesh.material.opacity = Math.max(0, g.life) * 0.15
    }
    // Blink while protected, so the safe window is readable.
    // Only the figure: hiding a light changes the light count, which recompiles every material.
    this.figure.visible = this.outline.visible = !gone && (!stands(hero) || hero.safe <= 0 || Math.sin(t * 45) > -0.4)
    this.shine.update(hero, this.joints, this.size.f, !stands(hero) ? TEMPER[1] : this.finery, dt, this.swell(act, dt))
    this.root.updateMatrix()
    this.joints.chest.updateMatrix()
    const anchor = (x: number) => v(x, 0.5 * this.size.f.torso, -0.2 * this.size.f.deep).applyMatrix4(this.joints.chest.matrix).applyMatrix4(this.root.matrix)
    this.cape.update(anchor(this.shoulders), anchor(-this.shoulders), v(-Math.sin(hero.facing + p.turn), 0, -Math.cos(hero.facing + p.turn)), dt, t)
  }

  /** The blow in hand, if there is one. */
  private blow({ action: act, loadout }: Hero, stance: Stance, reachTo: number): Blow | null {
    if (act.kind === 'swing') {
      const { active, time, reach } = WEAPONS[loadout.weapon].swings[act.n]
      const move = stance.moves[act.n]
      return { move, active, time, t: act.t, trails: [{ ...move.trail, reach: reach * reachTo }], legs: 'step' }
    }
    if (act.kind !== 'signature') return null
    const { time } = SIGNATURES[act.signature]
    return { ...SHOWS[act.signature], time, t: Math.min(1, act.t / time) }
  }
  /** The latest streak of light that has begun, or the first. */
  private streak = ({ trails, active, t }: Blow) => trails.findLast(({ from }) => t >= timeAt(from, active)) ?? trails[0]

  /** The run there was, as waves on top of the pose. Goes once Aidan has picked another way to move. */
  private oldRun(want: Pose, { run: going, sway }: Stance, run: number, ahead: number, side: number) {
    const c1 = this.phase * Math.PI * 2
    // Lowest as a foot takes the weight, highest between steps.
    const beat = -Math.cos((this.phase - 0.17) * Math.PI * 4)
    want.hipY += run * beat * .055
    want.hipX += Math.sin(c1) * 0.03 * run
    want.hipYaw -= Math.cos(c1) * 0.24 * run
    want.lean += run * (beat * 0.05 * ahead + (going.lean ?? 0) * (ahead - 1)) + this.rush * 0.34
    want.roll += Math.sin(c1) * 0.06 * run - run * side * 0.22 - this.bank
    want.twist += Math.cos(c1) * 0.5 * run * sway
    want.step -= this.rush * 0.3
    want.az += Math.cos(c1) * 0.14 * run * sway
    want.el -= beat * 0.09 * run * sway
    want.offZ -= Math.cos(c1) * 0.42 * run
    want.offY -= Math.cos(c1) * 0.14 * run
  }

  /** Puts the stride on top of the pose. */
  private walk(hero: Hero, way: Way, legs: Legs, { step, spread }: Pose, turned: number, swing: number, dt: number) {
    const { pose_: p, shown: q, stride, size: { f, thigh, shin } } = this
    const scale = this.root.scale.x
    const air = Math.max(0, p.hipY - 1.045) * f.leg
    const place = (sign: 1 | -1): Place => {
      const heel = Math.max(0, p.heel * sign)
      const yaw = sign * .145
      return { x: sign * spread * this.body.broad * f.knee + Math.sin(yaw) * BALL * f.foot, y: air * .85, z: sign * step * .95 * f.leg + Math.cos(yaw) * BALL * f.foot, yaw, heel: heel + air * .7 }
    }
    stride.update(hero, way, { yaw: hero.facing + p.turn, scale, leg: (thigh + shin) * scale, apart: .075 * this.body.broad * f.knee * scale, places: [place(1), place(-1)] }, legs, dt)
    const { body: b, thrown } = stride
    // While aiming, the legs keep running and the shoulders hold still.
    const loose = 1 - .65 * p.draw
    Object.assign(q, p)
    q.hipY += b.hipY * LEG - thrown.bend * .26
    q.hipX += b.hipX * LEG + thrown.side * .08
    q.hipZ += thrown.ahead * .08
    q.hipYaw += b.hipYaw + stride.way * .6
    q.twist += b.chestYaw * loose - b.hipYaw - stride.way * .52
    q.lean += b.lean + thrown.ahead
    q.roll += b.chestRoll * loose - thrown.side
    q.tilt += b.tilt - b.chestRoll * loose * .5
    // The eyes stay on where they are going.
    q.nod -= thrown.ahead * .3 + b.lean * .45
    q.look -= b.chestYaw * loose * .25
    // The arm swings from the shoulder and the blade goes with it, a moment late.
    if (dt > 0) this.drag = mix(this.drag, THREE.MathUtils.clamp(-turned / dt * .02, -.25, .25), 1 - Math.exp(-dt * 12))
    const pump = b.pump * swing
    q.pz += pump * .72
    q.py += pump * pump * .5
    // It leans with the body too, or a sharp turn would bend the wrist instead.
    q.el += b.trail * swing - thrown.ahead * .9 * loose
    q.az += (legs === 'walk' ? this.drag : 0) + b.chestYaw * .3 * swing
  }

  /** Where the ankle is, with the ball of the foot in its place. Leaves the way the foot is turned in TURN. */
  private ankle({ x, y, z, yaw, heel }: Place) {
    const { f, ankle } = this.size
    TURN.setFromEuler(E.set(heel, yaw, 0, 'YXZ'))
    return v(0, ankle, -BALL * f.foot).applyQuaternion(TURN).add(P.set(x, y + Math.max(0, -Math.sin(heel)) * (BALL + HEEL) * f.foot, z))
  }
  private hip = (i: number) => v((i ? -1 : 1) * .098 * this.body.broad * this.size.f.hip, -.02, 0).applyMatrix4(this.joints.hips.matrix)

  /** Lowers the hips until the feet on the floor are in reach, as a long step does. One in the air only trails behind. */
  private sink(stride: Stride, dt: number) {
    const { hips } = this.joints
    const long = this.size.thigh + this.size.shin - .004
    const need = Math.max(0, ...stride.places.map((place, i) => {
      if (!place.planted) return 0
      const at = this.ankle(place)
      const hip = this.hip(i)
      return hip.y - at.y - Math.sqrt(Math.max(0, long * long - (hip.x - at.x) ** 2 - (hip.z - at.z) ** 2))
    }))
    this.low = mix(this.low, Math.min(LOWEST, need), 1 - Math.exp(-dt * 90))
    hips.position.y -= this.low
    hips.updateMatrix()
  }

  private legs(stride: Stride) {
    const { footL, footR, thighL, thighR, shinL, shinR } = this.joints
    const { thigh: a, shin: b, ankle } = this.size
    const knee = v(Math.sin(stride.way * .8), .25, Math.cos(stride.way * .8))
    for (const [i, foot, thigh, shin] of [[0, footL, thighL, shinL], [1, footR, thighR, shinR]] as const) {
      const end = reach(thigh, shin, this.hip(i), this.ankle(stride.places[i]), a, b, knee, .001)
      foot.quaternion.copy(TURN)
      foot.position.copy(end).sub(P.set(0, ankle, 0).applyQuaternion(TURN))
    }
  }

  private solve(hero: Hero, p: Pose, run: number, ahead: number, side: number, point?: number, stride?: Stride, dt = 0) {
    const L = this.joints
    const { broad } = this.body
    const m = this.size
    const { f } = m
    this.root.position.set(hero.x, 0, hero.z)
    this.bounds.center.set(hero.x, 1, hero.z)
    this.root.rotation.set(p.fall * 1.45, hero.facing + p.turn, 0, 'YXZ')
    this.joints.hips.position.set(p.hipX, m.hips(p.hipY), p.hipZ)
    this.joints.hips.rotation.set(p.lean * 0.3, p.hipYaw, p.roll * 0.5 + p.tilt, 'YXZ')
    this.joints.hips.updateMatrix()
    if (stride) this.sink(stride, dt)
    this.joints.chest.position.set(0, m.chest, 0).applyMatrix4(this.joints.hips.matrix)
    this.joints.chest.rotation.set(p.lean, p.hipYaw + p.twist, p.roll, 'YXZ')
    this.joints.chest.updateMatrix()
    this.joints.head.position.set(0, m.neck, 0.013 * f.deep).applyMatrix4(this.joints.chest.matrix)
    // The head stays on the target while the body winds up around it.
    this.joints.head.rotation.set(p.lean * 0.45 + p.nod, (p.hipYaw + p.twist) * 0.25 + p.look, p.roll * 0.3, 'YXZ')
    this.skirt.forEach((f, i) => { f.rotation.x = -(0.12 + run * [0.25, 0.3, 0.3, 0.75][i] + Math.abs(p.step) * 0.5) })

    if (stride) this.legs(stride)
    // Feet: planted for a third of the cycle, moving back exactly as fast as the ground, then swung through.
    else for (const [i, foot, thigh, shin] of [[0, L.footL, L.thighL, L.shinL], [1, L.footR, L.thighR, L.shinR]] as const) {
      const sign = i ? -1 : 1
      const u = (this.phase + i * 0.5) % 1
      const down = u < PLANTED
      const k = down ? u / PLANTED : (u - PLANTED) / (1 - PLANTED)
      const step = STRIDE * f.leg * m.scale * PLANTED / this.root.scale.x
      const travel = (down ? .5 - k : smooth(k) - .5 - .14 * Math.sin(Math.PI * 2 * k)) * step * run
      // The heel kicks up behind first, then the knee drives through.
      const lift = down ? 0 : Math.sin(Math.PI * k ** 0.7) * 0.39 * f.leg * run
      const air = Math.max(0, p.hipY - 1.045) * f.leg
      const heel = Math.max(0, p.heel * sign) * (1 - run)
      const at = v(sign * p.spread * broad * f.knee + travel * side, m.ankle + lift + air * 0.85 + Math.sin(heel) * .13 * f.foot, travel * ahead + sign * p.step * 0.95 * f.leg * (1 - run * 0.6))
      const hip = v(sign * 0.098 * broad * f.hip, -0.02, 0).applyMatrix4(this.joints.hips.matrix)
      const end = reach(thigh, shin, hip, at, m.thigh, m.shin, KNEE, .001)
      foot.position.set(end.x, end.y - m.ankle, end.z)
      foot.rotation.set((down ? 0 : (1.25 - k * 1.7) * run + air * 0.7) + heel, sign * .145 * (1 - run), 0)
    }

    const { gun, hand, chest } = L
    // The weapon leads and the arms follow it, so every swing is a clean arc.
    const dir = (az: number, el: number) => v(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const blade = dir(p.az, p.el)
    const held = v((-0.12 * (1 - p.both) + p.px) * f.wide, (0.36 + p.py) * f.torso, (0.04 + p.pz) * f.arm).applyMatrix4(chest.matrix).addScaledVector(dir(p.az * 0.72, p.el * 0.7), p.grip * f.arm)
    held.addScaledVector(blade, p.right - p.hold)
    const right = reach(L.upperR, L.foreR, v(-0.224 * broad * f.wide, 0.46 * f.torso, 0).applyMatrix4(chest.matrix), held, m.upper, m.fore, v(-.22, -.56, -.94))
    // The weapon stays in the right hand even when that cannot quite reach.
    const origin = right.clone().addScaledVector(blade, -p.right)
    // A sword held low rests its point on the floor, however short the hero is.
    const floor = stride && (hero.action.kind === 'swing' || hero.action.kind === 'signature') ? -BITE : .012
    if ((stride || hero.action.kind === 'free') && point && origin.y + point * blade.y < floor) {
      const el = -Math.asin(Math.min(1, (origin.y - floor) / point))
      blade.copy(dir(p.az, el))
    }
    aim(hand, origin, origin.clone().add(blade), dir(p.az, p.el + Math.PI / 2))
    if (p.edge) hand.rotateZ(p.edge)

    const both = p.both * (1 - p.draw)
    const grip = origin.addScaledVector(blade, p.left)
    const free = v(p.offX * f.wide, L.hips.position.y + (p.offY - 0.94) * f.arm, p.offZ * f.arm)
    if (stride) {
      const { handX, handY, handZ } = stride.body
      const arm = m.upper + m.fore
      free.lerp(P.set(0.224 * broad * f.wide + handX * arm, 0.46 * f.torso + handY * arm, handZ * arm).applyMatrix4(chest.matrix), stride.weight * (1 - p.draw))
    }
    free.lerp(grip, both)
    const left = reach(L.upperL, L.foreL, v(0.224 * broad * f.wide, 0.46 * f.torso, 0).applyMatrix4(chest.matrix), free, m.upper, m.fore, v(.23, -.56, -.94))
    this.slip = both > 0.99 ? left.distanceTo(free) : 0
    // The gun is in the left hand, or at the hip while that hand is on the weapon.
    gun.position.copy(left).lerp(place(f, 'hips', P.copy(HOLSTER.at)).applyMatrix4(L.hips.matrix), both)
    carried(L.foreL.quaternion, chest, gun.quaternion).slerp(Q.copy(L.hips.quaternion).multiply(HOLSTER.turn), both).slerp(Q.setFromAxisAngle(ACROSS, -p.pitch), p.draw)
  }

  /** The trail is evaluated from the swing itself instead of sampled per frame, so it stays smooth at any frame rate. */
  private drawTrail(blow: Blow) {
    const { move, active, t } = blow
    const trail = this.streak(blow)
    const from = timeAt(trail.from, active)
    const to = timeAt(trail.to, active)
    if (t < from) return false
    const head = Math.min(t, to + 0.02)
    const tail = Math.max(from, head - (to - from) * 1.1)
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute
    const outer = trail.reach / this.root.scale.x
    const p = this.sample
    this.trail.material.uniforms.lance.value = trail.lance ? 1 : 0
    if (trail.lance) {
      // A spike of light lying along the shaft itself, widest behind the point and running on past it.
      const { position: o, quaternion } = this.joints.hand
      const d = v(0, 0, 1).applyQuaternion(quaternion)
      const out = v(1, 0, 0).applyQuaternion(quaternion)
      const tip = mix(1.2, 2.5, 1 - (1 - span(t, from, to)) ** 3)
      for (let i = 0; i < TRAIL; i++) {
        const k = i / (TRAIL - 1)
        const along = mix(trail.inner, tip, k)
        const w = 0.3 * Math.min(k ** 0.8, (1 - k) * 5)
        const [x, y, z] = [o.x + d.x * along, o.y + d.y * along, o.z + d.z * along]
        pos.setXYZ(i * 2, x + out.x * w, y + out.y * w, z + out.z * w)
        pos.setXYZ(i * 2 + 1, x - out.x * w, y - out.y * w, z - out.z * w)
      }
      pos.needsUpdate = true
      return true
    }
    for (let i = 0; i < TRAIL; i++) {
      const at = mix(tail, head, i / (TRAIL - 1))
      strike(move, active, at, p, PATH)
      const az = p.az + p.turn - this.pose_.turn
      const x = Math.sin(az) * Math.cos(p.el)
      const y = Math.sin(p.el)
      const z = Math.cos(az) * Math.cos(p.el)
      const base = 1.2 + liftAt(move, active, at) * 0.6
      pos.setXYZ(i * 2, x * trail.inner, Math.max(0.12, base + y * trail.inner), z * trail.inner)
      pos.setXYZ(i * 2 + 1, x * outer, Math.max(0.12, base + y * outer * trail.rise), z * outer)
    }
    pos.needsUpdate = true
    return true
  }
}
