import * as THREE from 'three'
import { cut } from './gear/forge'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Hero } from '../sim/run'
import { gunOf, type Loadout, STARTER, WEAPONS } from '../sim/weapons'
import { Cape, tailor } from './cape'
import { type Dye, fit, worn } from './finish'
import { BUILD, frameOf, grade, measure, type Measures, place } from './frame'
import { type Body, dress, type Drive, JOINTS, type Joints, type Look, type Motion, MOVERS, PLAIN } from './gear'
import { additive } from './materials'
import { lift, skeleton, skin } from './parts'
import { Shine } from './shine'
import { lit, temper, TEMPER } from './temper'
import { aim, clamp01, mix, reach, smooth, span } from './rig'
import { type Channel, CHANNELS, HOLDS, isArms, liftAt, type Pose, REST, type Slot, STANCES, strike, timeAt } from './swings'

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const SCALE = 1.16
const STRIDE = 3.63
const PLANTED = .34
const KNEE = v(0, 0.25, 1)
const LEVEL = new THREE.Quaternion()
const ACROSS = v(1, 0, 0)
const P = v()
const Q = new THREE.Quaternion()
/** Hangs something on the back, flat against it. */
function hang(o: THREE.Object3D, { at, to }: Slot, chest: THREE.Object3D, m: Measures) {
  place(m.f, 'chest', P.set(...at))
  aim(o, P, P.clone().add(v(...to)), v(1, 0, 0))
  o.position.applyMatrix4(chest.matrix)
  o.quaternion.premultiply(chest.quaternion)
}
const SLACK = Object.fromEntries(CHANNELS.filter(isArms).map((c) => [c, REST[c]])) as Partial<Pose>
/** All a trail needs to know about a swing. */
const PATH: Channel[] = ['az', 'el', 'turn']
const TRAIL = 26
const GHOSTS = 4

/** Additive, and leaves the outline mask alone, like `additive`. */
const ghostly = () => new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
})

/** Where a small gun waits while both hands are busy: hanging at the left hip. */
const HOLSTER = { at: v(0.27, -0.04, -0.04), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0, 0)) }

/** Where a catalyst floats while both hands are busy: off the left shoulder. */
const PERCH = v(0.62, 0.62, -0.1)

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
  /** What the hero's temper gives them. */
  private finery = TEMPER[1]
  /** The whole hero in one mesh. The groups above are only its joints. */
  private figure: THREE.SkinnedMesh
  /** A flat copy that shows wherever scenery or a crowd covers the hero, but not through the floor. */
  private outline: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
  private bounds = new THREE.Sphere(undefined, 2.6)
  private ghosts: { mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; bones: THREE.Bone[]; life: number }[]
  private pose_: Pose = { ...REST }
  private sample: Pose = { ...REST }
  private phase = 0
  private heading = 0
  private bank = 0
  private speed = 0
  /** How hard the hero is speeding up (1) or braking (-1). */
  private rush = 0
  /** How far the left hand is from where it should be holding on, for tools/poses.mjs. */
  slip = 0
  private ghostWait = 0

  constructor(scene: THREE.Scene) {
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
    this.figure = add(worn())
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
    this.root.add(this.light)
    this.shine = new Shine(scene)
    this.wear(PLAIN, STARTER)
  }

  /** Dresses the hero. Only shapes and colours change, so it never compiles a shader. */
  wear(look: Look, loadout: Loadout, build = BUILD.base) {
    const key = JSON.stringify([look, loadout, build, cut.sides])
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
    const colors = dress({ ...this.joints, skirt: this.skirt, move }, look, loadout)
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
    this.trail.material.uniforms.c.value.set(colors.weapon)
    this.finery = temper(look.level, colors.tint, colors.aura)
    this.light.color.copy(lit.uTint.value)
    this.light.intensity = this.finery.lamp
    this.cape.wear(cloak)
    this.shoulders = cloak.width
  }

  private leaveGhost() {
    const g = this.ghosts.reduce((a, b) => (b.life < a.life ? b : a))
    g.life = 1
    this.root.updateMatrixWorld()
    g.mesh.skeleton.bones.forEach((b, i) => b.matrixWorld.copy(this.figure.skeleton.bones[i].matrixWorld))
  }

  pose(hero: Hero, t: number, dt: number, reachTo: number) {
    const act = hero.action
    const { weapon } = hero.loadout
    const stance = STANCES[weapon]
    const speed = Math.hypot(hero.vx, hero.vz)
    const run = act.kind === 'free' || act.kind === 'swing' || act.kind === 'shoot' ? clamp01(speed / 6) : 0
    // Velocity in the hero's own space, so feet step the way the body is really moving.
    const s = Math.sin(hero.facing)
    const c = Math.cos(hero.facing)
    const side = speed > 0.1 ? (hero.vx * c - hero.vz * s) / speed : 0
    const ahead = speed > 0.1 ? (hero.vx * s + hero.vz * c) / speed : 1
    this.phase = (this.phase + (speed * dt) / (STRIDE * this.size.f.leg * this.size.scale)) % 1
    const turned = Math.atan2(Math.sin(hero.facing - this.heading), Math.cos(hero.facing - this.heading))
    this.heading = hero.facing
    if (dt > 0) this.bank = mix(this.bank, THREE.MathUtils.clamp((turned / dt) * 0.035, -0.4, 0.4) * run, 1 - Math.exp(-dt * 10))

    if (dt > 0) this.rush = mix(this.rush, THREE.MathUtils.clamp((speed - this.speed) / dt / 45, -1, 1), 1 - Math.exp(-dt * 22))
    this.speed = speed

    const still = 1 - run
    const { idle, run: going, sway } = stance
    const want: Pose = { ...REST }
    for (const c of CHANNELS) want[c] = mix(idle[c] ?? REST[c], going[c] ?? REST[c], run)
    const { bearing } = this.body
    for (const c in bearing) want[c as Channel] += bearing[c as Channel]!
    let ease = 16
    let arms = stance.heft
    const c1 = this.phase * Math.PI * 2
    // Lowest as a foot takes the weight, highest between steps.
    const beat = -Math.cos((this.phase - 0.17) * Math.PI * 4)
    const breath = Math.sin(t * 1.68)
    const drift = Math.sin(t * 0.8)
    want.hipY += still * breath * .0008 + run * beat * .055
    want.hipX += still * drift * .003 + Math.sin(c1) * 0.03 * run
    want.hipYaw -= Math.cos(c1) * 0.24 * run
    want.lean += still * breath * .005 + run * (beat * 0.05 * ahead + (going.lean ?? 0) * (ahead - 1)) + this.rush * 0.34
    want.roll += still * drift * .003 - run * side * 0.22 - this.bank + Math.sin(c1) * 0.06 * run
    want.twist += still * drift * .009 + Math.cos(c1) * 0.5 * run * sway
    want.look += still * Math.sin(t * .55) * .025
    want.nod -= still * breath * .004
    want.step -= this.rush * 0.3
    want.az += (still * drift * .009 + Math.cos(c1) * 0.14 * run) * sway
    want.el += (still * breath * .003 - beat * 0.09 * run) * sway
    want.offZ -= Math.cos(c1) * 0.42 * run
    want.offY += still * breath * .004 - Math.cos(c1) * 0.14 * run

    // Every other action says for itself what the arms do.
    if (act.kind !== 'free' && act.kind !== 'shoot') Object.assign(want, SLACK)
    let trail = 0
    if (act.kind === 'swing') {
      const [from, to] = WEAPONS[weapon].swings[act.n].active
      ease = arms = act.t < from * 0.8 ? 26 : 60
      strike(weapon, act.n, act.t, want)
      want.hipY += liftAt(weapon, act.n, act.t)
      trail = 1 - span(act.t, to, Math.min(1, to + 0.3))
    } else if (act.kind === 'dash') {
      ease = arms = 45
      Object.assign(want, stance.dash)
      if ((this.ghostWait -= dt) <= 0) { this.leaveGhost(); this.ghostWait = 0.035 }
    } else if (act.kind === 'hurt') {
      ease = arms = 40
      Object.assign(want, stance.hurt)
    } else if (act.kind === 'dead') {
      // Down to the knees, a pause, then over.
      ease = arms = 9
      const kneel = smooth(span(act.t, 0, 0.35))
      Object.assign(want, { hipY: mix(0.94, 0.5, kneel), lean: 0.35, nod: 0.6, az: -0.5, el: -0.5, step: 0.1, fall: smooth(span(act.t, 0.55, 1)) })
    } else if (act.kind === 'shoot') {
      const fires = gunOf(hero.loadout)?.fires ?? 0
      const hold = HOLDS[hero.loadout.offhand]
      const fired = act.live && act.t >= fires
      ease = arms = fired ? 60 : 34
      Object.assign(want, hold.aim, { lean: (hold.aim.lean ?? 0) + want.lean * 0.5 })
      // Snaps to the full kick, then settles.
      const k = fired ? 1 - span(act.t, fires, fires + hold.fade) : 0
      for (const c in hold.kick) want[c as Channel] += hold.kick[c as Channel]! * k
    }
    if (act.kind !== 'dash') this.ghostWait = 0

    const p = this.pose_
    // A turn only matters to the nearest whole one, so a spin never has to be undone.
    p.turn -= Math.round((p.turn - want.turn) / (Math.PI * 2)) * Math.PI * 2
    const k = 1 - Math.exp(-dt * ease)
    const kArms = 1 - Math.exp(-dt * arms)
    for (const c of CHANNELS) p[c] = mix(p[c], want[c], isArms(c) ? kArms : k)
    this.solve(hero, p, run, ahead, side)
    const m = this.motion
    Object.assign(m, { t, dt, run, stride: this.phase, ahead: (ahead * speed) / 6, side: (side * speed) / 6 })
    this.drives.forEach((drive, i) => drive(this.movers[i], m))
    if (act.kind === 'swing' && !this.drawTrail(hero, act.n, act.t, reachTo)) trail = 0

    this.trail.material.uniforms.a.value = trail
    this.trail.visible = trail > 0
    for (const g of this.ghosts) {
      g.life -= dt * 4.5
      g.mesh.visible = g.life > 0
      g.mesh.material.opacity = Math.max(0, g.life) * 0.15
    }
    // Blink while protected, so the safe window is readable.
    // Only the figure: hiding a light changes the light count, which recompiles every material.
    this.figure.visible = this.outline.visible = act.kind === 'dead' || hero.safe <= 0 || Math.sin(t * 45) > -0.4
    this.shine.update(hero, this.joints, this.size.f, act.kind === 'dead' ? TEMPER[1] : this.finery, dt)
    this.root.updateMatrix()
    this.joints.chest.updateMatrix()
    const anchor = (x: number) => v(x, 0.5 * this.size.f.torso, -0.2 * this.size.f.deep).applyMatrix4(this.joints.chest.matrix).applyMatrix4(this.root.matrix)
    this.cape.update(anchor(this.shoulders), anchor(-this.shoulders), v(-Math.sin(hero.facing + p.turn), 0, -Math.cos(hero.facing + p.turn)), dt, t)
  }

  private solve(hero: Hero, p: Pose, run: number, ahead: number, side: number) {
    const L = this.joints
    const { broad } = this.body
    const m = this.size
    const { f } = m
    this.root.position.set(hero.x, 0, hero.z)
    this.bounds.center.set(hero.x, 1, hero.z)
    this.root.rotation.set(p.fall * 1.45, hero.facing + p.turn, 0, 'YXZ')
    this.joints.hips.position.set(p.hipX, m.hips(p.hipY), p.hipZ)
    this.joints.hips.rotation.set(p.lean * 0.3, p.hipYaw, p.roll * 0.5, 'YXZ')
    this.joints.hips.updateMatrix()
    this.joints.chest.position.set(0, m.chest, 0).applyMatrix4(this.joints.hips.matrix)
    this.joints.chest.rotation.set(p.lean, p.hipYaw + p.twist, p.roll, 'YXZ')
    this.joints.chest.updateMatrix()
    this.joints.head.position.set(0, m.neck, 0.013 * f.deep).applyMatrix4(this.joints.chest.matrix)
    // The head stays on the target while the body winds up around it.
    this.joints.head.rotation.set(p.lean * 0.45 + p.nod, (p.hipYaw + p.twist) * 0.25 + p.look, p.roll * 0.3, 'YXZ')
    this.skirt.forEach((f, i) => { f.rotation.x = -(0.12 + run * [0.25, 0.3, 0.3, 0.75][i] + Math.abs(p.step) * 0.5) })

    // Feet: planted for a third of the cycle, moving back exactly as fast as the ground, then swung through.
    for (const [i, foot, thigh, shin] of [[0, L.footL, L.thighL, L.shinL], [1, L.footR, L.thighR, L.shinR]] as const) {
      const sign = i ? -1 : 1
      const u = (this.phase + i * 0.5) % 1
      const down = u < PLANTED
      const k = down ? u / PLANTED : (u - PLANTED) / (1 - PLANTED)
      const step = STRIDE * f.leg * m.scale * PLANTED / this.root.scale.x
      const travel = (down ? .5 - k : smooth(k) - .5 - .14 * Math.sin(Math.PI * 2 * k)) * step * run
      // The heel kicks up behind first, then the knee drives through.
      const lift = down ? 0 : Math.sin(Math.PI * k ** 0.7) * 0.39 * f.leg * run
      const air = Math.max(0, p.hipY - 1.045) * f.leg
      const at = v(sign * p.spread * broad * f.knee + travel * side, m.ankle + lift + air * 0.85, travel * ahead + sign * p.step * 0.95 * f.leg * (1 - run * 0.6))
      const hip = v(sign * 0.098 * broad * f.hip, -0.02, 0).applyMatrix4(this.joints.hips.matrix)
      const end = reach(thigh, shin, hip, at, m.thigh, m.shin, KNEE, .001)
      foot.position.set(end.x, end.y - m.ankle, end.z)
      foot.rotation.set(down ? 0 : (1.25 - k * 1.7) * run + air * 0.7, sign * .145 * (1 - run), 0)
    }

    const { gun, hand, chest } = L
    const hold = HOLDS[hero.loadout.offhand]
    const stance = STANCES[hero.loadout.weapon]
    // A gun held in both hands trades places with the weapon: one is on the back whenever the other is in use.
    const swap = hold.both ? p.draw : 0
    if (hold.both) {
      hang(gun, hold.both.stow, chest, m)
      gun.position.lerp(P.set(p.gunX * f.wide, m.hips(p.hipY) + (p.gunY - 0.8) * f.torso, p.gunZ * f.arm + p.hipZ), swap)
      gun.quaternion.slerp(Q.setFromAxisAngle(ACROSS, -p.pitch), swap)
    }

    // The weapon leads and the arms follow it, so every swing is a clean arc.
    const dir = (az: number, el: number) => v(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const blade = dir(p.az, p.el)
    const held = v((-0.12 * (1 - p.both) + p.px) * f.wide, (0.36 + p.py) * f.torso, (0.04 + p.pz) * f.arm).applyMatrix4(chest.matrix).addScaledVector(dir(p.az * 0.72, p.el * 0.7), p.grip * f.arm)
    held.addScaledVector(blade, p.right - p.hold).lerp(gun.position, swap)
    const right = reach(L.upperR, L.foreR, v(-0.224 * broad * f.wide, 0.46 * f.torso, 0).applyMatrix4(chest.matrix), held, m.upper, m.fore, v(-.22, -.56, -.94))
    // The weapon stays in the right hand even when that cannot quite reach.
    const origin = right.clone().addScaledVector(blade, -p.right)
    // A sword held low rests its point on the floor, however short the hero is.
    if (hero.action.kind === 'free' && hero.loadout.weapon === 'blade' && origin.y + 1.9 * blade.y < 0.012) {
      const el = -Math.asin(Math.min(1, (origin.y - 0.012) / 1.9))
      blade.copy(dir(p.az, el))
    }
    aim(hand, origin, origin.clone().add(blade), dir(p.az, p.el + Math.PI / 2))
    if (p.edge) hand.rotateZ(p.edge)

    const both = p.both * (1 - p.draw)
    const grip = origin.addScaledVector(blade, p.left)
    const free = v(p.offX * f.wide, m.hips(p.hipY) + (p.offY - 0.94) * f.arm, p.offZ * f.arm).lerp(grip, both)
    if (hold.both) free.lerp(v(0, 0, hold.both.left).applyQuaternion(gun.quaternion).add(gun.position), swap)
    const left = reach(L.upperL, L.foreL, v(0.224 * broad * f.wide, 0.46 * f.torso, 0).applyMatrix4(chest.matrix), free, m.upper, m.fore, v(.23, -.56, -.94))
    this.slip = both > 0.99 || swap > 0.99 ? left.distanceTo(free) : 0
    if (swap) {
      const [at, turn] = [hand.position.clone(), hand.quaternion.clone()]
      hang(hand, stance.stow, chest, m)
      hand.position.lerp(at, 1 - swap)
      hand.quaternion.slerp(turn, 1 - swap)
    }
    if (hold.both) return
    if (hold.hover) {
      // It needs no hand: it floats over the palm, and beside the shoulder while the hand is busy.
      gun.position.copy(left).add(P.set(0, hold.hover, 0)).lerp(place(f, 'chest', PERCH.clone()).applyMatrix4(chest.matrix), both)
      gun.quaternion.identity()
      return
    }
    if (stance.twoHanded) {
      gun.position.copy(place(f, 'hips', HOLSTER.at.clone())).applyMatrix4(L.hips.matrix).lerp(left, p.draw)
      gun.quaternion.copy(L.hips.quaternion).multiply(HOLSTER.turn)
    } else {
      gun.position.copy(left)
      gun.quaternion.copy(L.foreL.quaternion)
    }
    gun.quaternion.slerp(LEVEL, p.draw)
  }

  /** The trail is evaluated from the swing itself instead of sampled per frame, so it stays smooth at any frame rate. */
  private drawTrail(hero: Hero, n: number, t: number, reachTo: number) {
    const { weapon } = hero.loadout
    const { active, reach } = WEAPONS[weapon].swings[n]
    const { trail } = STANCES[weapon].moves[n]
    const from = timeAt(trail.from, active)
    const to = timeAt(trail.to, active)
    if (t < from) return false
    const head = Math.min(t, to + 0.02)
    const tail = Math.max(from, head - (to - from) * 1.1)
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute
    const outer = (reachTo * reach) / this.root.scale.x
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
      strike(weapon, n, at, p, PATH)
      const az = p.az + p.turn - this.pose_.turn
      const x = Math.sin(az) * Math.cos(p.el)
      const y = Math.sin(p.el)
      const z = Math.cos(az) * Math.cos(p.el)
      const base = 1.2 + liftAt(weapon, n, at) * 0.6
      pos.setXYZ(i * 2, x * trail.inner, Math.max(0.12, base + y * trail.inner), z * trail.inner)
      pos.setXYZ(i * 2 + 1, x * outer, Math.max(0.12, base + y * outer * trail.rise), z * outer)
    }
    pos.needsUpdate = true
    return true
  }
}
