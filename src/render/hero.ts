import * as THREE from 'three'
import type { Hero } from '../sim/run'
import { SWINGS } from '../sim/step'
import { additive, neon, toon } from './materials'
import { box, cyl, lift, painted, part, skeleton, skin } from './parts'
import { aim, clamp01, mix, reach, smooth, span } from './rig'
import { bladeAt } from './swings'

export type Kit = { body: string; trim: string; cloth: string; skin: string; glow: string; helm: 'visor' | 'crown' | 'hood' }
export type WeaponKind = 'blade' | 'hammer' | 'glaive'
type V = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const SCALE = 1.16
const [THIGH, SHIN, UPPER, FORE] = [0.5, 0.52, 0.36, 0.36]
const UP = v(0, 1, 0)
const KNEE = v(0, 0.25, 1)
const TRAIL = 26
const GHOSTS = 4

/** Weapons point along +Z from the hand. */
function weapon(kind: WeaponKind, kit: Kit, glow: string) {
  const g = new THREE.Group()
  const steel = toon({ color: kit.trim })
  const dark = toon({ color: kit.body })
  const hot = neon(glow, 2.6)
  if (kind === 'blade') {
    part(g, box(0.07, 0.08, 0.5), dark, 0, 0, -0.06)
    part(g, box(0.12, 0.12, 0.12), hot, 0, 0, -0.34)
    part(g, box(0.09, 0.52, 0.1), steel, 0, 0, 0.22)
    part(g, box(0.055, 0.24, 1.25), steel, 0, 0.03, 0.88)
    part(g, new THREE.ConeGeometry(0.15, 0.42, 4).rotateX(Math.PI / 2).scale(0.3, 1, 1), steel, 0, 0.02, 1.7)
    part(g, box(0.075, 0.07, 1.4), hot, 0, -0.09, 0.95)
  } else if (kind === 'hammer') {
    part(g, box(0.09, 0.09, 1.5), dark, 0, 0, 0.45)
    part(g, box(0.48, 0.85, 0.48), steel, 0, 0, 1.25)
    for (const s of [1, -1]) part(g, box(0.56, 0.16, 0.56), hot, 0, s * 0.24, 1.25)
  } else {
    part(g, box(0.075, 0.075, 2), dark, 0, 0, 0.1)
    for (const s of [1, -1]) {
      part(g, box(0.05, 0.34, 0.72), steel, 0, 0, s * 1.25 + 0.05)
      part(g, box(0.08, 0.1, 0.95), hot, 0, s * 0.17, s * 1.33 + 0.05)
    }
  }
  return g
}

/** Additive, and leaves the outline mask alone, like `additive`. */
const ghostly = (color: string) => new THREE.MeshBasicMaterial({
  color, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
})

/** Everything the skeleton is solved from. Each value eases toward its target, which is what blends one move into the next. */
const REST = {
  hipY: 0.94, hipX: 0, hipZ: 0, hipYaw: 0, lean: 0, roll: 0, twist: 0, nod: 0, look: 0,
  az: -0.75, el: -0.95, grip: 0.42, both: 0,
  offX: 0.42, offY: 0.92, offZ: 0.12,
  step: 0, spread: 0.13, fall: 0,
}
type Pose = typeof REST

export class HeroView {
  private root = new THREE.Group()
  private hips = new THREE.Group()
  private chest = new THREE.Group()
  private head = new THREE.Group()
  private limbs: Record<'thighL' | 'thighR' | 'shinL' | 'shinR' | 'upperL' | 'upperR' | 'foreL' | 'foreR' | 'footL' | 'footR', THREE.Group>
  private hand = new THREE.Group()
  private gun = new THREE.Group()
  private skirt: THREE.Group[] = []
  private cape: Cape
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private light: THREE.PointLight
  /** The whole hero in one mesh. The groups above are only its joints. */
  private figure: THREE.SkinnedMesh
  /** A flat copy that shows wherever scenery or a crowd covers the hero. */
  private outline: THREE.SkinnedMesh
  private bounds = new THREE.Sphere(undefined, 2.6)
  private ghosts: { mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; life: number }[]
  private pose_: Pose = { ...REST }
  private phase = 0
  private heading = 0
  private bank = 0
  private speed = 0
  /** How hard the hero is speeding up (1) or braking (-1). */
  private rush = 0
  private ghostWait = 0

  constructor(scene: THREE.Scene, kit: Kit) {
    const body = toon({ color: kit.body, grime: 0.15 })
    const trim = toon({ color: kit.trim, grime: 0.1 })
    const cloth = toon({ color: kit.cloth, double: true })
    const hot = neon(kit.glow, 2.4)
    this.root.scale.setScalar(SCALE)
    scene.add(this.root)

    // Torso: a narrow waist under broad shoulders reads as a figure even at forty pixels tall.
    part(this.hips, cyl(0.2, 0.23, 0.2, 7), body, 0, 0.02, 0)
    part(this.hips, box(0.42, 0.08, 0.3), trim, 0, 0.1, 0)
    part(this.hips, box(0.11, 0.11, 0.06), hot, 0, 0.1, 0.16)
    for (const [x, z, yaw] of [[0, 0.17, 0], [0.21, 0, Math.PI / 2], [-0.21, 0, -Math.PI / 2], [0, -0.17, Math.PI]] as const) {
      const flap = new THREE.Group()
      flap.position.set(x, 0.06, z)
      flap.rotation.y = yaw
      const inner = new THREE.Group()
      part(inner, box(0.27, 0.44, 0.045), cloth, 0, -0.22, 0)
      part(inner, box(0.13, 0.3, 0.06), trim, 0, -0.16, 0.012)
      flap.add(inner)
      this.hips.add(flap)
      this.skirt.push(inner)
    }
    part(this.chest, cyl(0.31, 0.17, 0.5, 8).scale(1, 1, 0.68), body, 0, 0.26, 0)
    part(this.chest, cyl(0.3, 0.2, 0.3, 6).scale(1, 1, 0.5), trim, 0, 0.35, 0.09, [-0.08, 0, 0])
    part(this.chest, new THREE.OctahedronGeometry(0.075), hot, 0, 0.36, 0.25)
    part(this.chest, box(0.05, 0.4, 0.05), hot, 0, 0.27, -0.22, [0.15, 0, 0])
    part(this.chest, cyl(0.1, 0.13, 0.12, 6), body, 0, 0.55, 0)
    // One heavy shoulder and one light one, so facing is readable from any side.
    part(this.chest, new THREE.IcosahedronGeometry(0.22, 1).scale(1.05, 0.8, 1), trim, 0.38, 0.5, 0, [0, 0, -0.35])
    part(this.chest, box(0.09, 0.26, 0.3), trim, 0.44, 0.66, 0, [0, 0, -0.5])
    part(this.chest, box(0.3, 0.045, 0.06), hot, 0.39, 0.62, 0.15, [0, 0, -0.4])
    part(this.chest, new THREE.IcosahedronGeometry(0.15, 1).scale(1.1, 0.8, 1), trim, -0.35, 0.5, 0, [0, 0, 0.35])

    if (kit.helm === 'visor') {
      part(this.head, new THREE.IcosahedronGeometry(0.17, 1).scale(0.92, 1.12, 1), body)
      part(this.head, box(0.25, 0.055, 0.12), hot, 0, 0.02, 0.12)
      part(this.head, box(0.035, 0.2, 0.32), trim, 0, 0.17, -0.06, [-0.45, 0, 0])
      for (const s of [-1, 1]) part(this.head, box(0.03, 0.26, 0.06), trim, s * 0.17, 0.12, -0.05, [-0.6, 0, 0])
    } else if (kit.helm === 'crown') {
      part(this.head, cyl(0.16, 0.18, 0.32, 8), trim)
      part(this.head, box(0.21, 0.045, 0.08), hot, 0, 0.02, 0.15)
      part(this.head, box(0.035, 0.24, 0.05), body, 0, -0.03, 0.17)
      for (const s of [-1, 1]) {
        part(this.head, new THREE.ConeGeometry(0.05, 0.26, 5), trim, s * 0.21, 0.13, 0, [0, 0, -s * 0.95])
        part(this.head, new THREE.ConeGeometry(0.042, 0.3, 5), trim, s * 0.31, 0.3, -0.02, [0, 0, s * 0.12])
      }
    } else {
      part(this.head, new THREE.IcosahedronGeometry(0.14, 1), toon({ color: kit.skin }), 0, 0, 0.03)
      part(this.head, new THREE.ConeGeometry(0.22, 0.46, 8), cloth, 0, 0.07, -0.05, [-0.4, 0, 0])
      part(this.head, box(0.16, 0.035, 0.04), hot, 0, 0, 0.165)
    }

    const limb = (length: number, a: number, b: number, extra?: (g: THREE.Group) => void) => {
      const g = new THREE.Group()
      part(g, cyl(b, a, length, 6).rotateX(Math.PI / 2), body, 0, 0, length / 2)
      extra?.(g)
      return g
    }
    // Lower limbs carry the armour, which puts visual weight at the ends where motion shows.
    const shin = () => limb(SHIN, 0.075, 0.055, (g) => {
      part(g, cyl(0.075, 0.11, 0.36, 6).rotateX(Math.PI / 2), trim, 0, 0, 0.24)
      part(g, box(0.1, 0.14, 0.1), trim, 0, 0.07, 0.02)
    })
    const fore = () => limb(FORE, 0.06, 0.05, (g) => {
      part(g, cyl(0.065, 0.095, 0.24, 6).rotateX(Math.PI / 2), trim, 0, 0, 0.18)
      part(g, box(0.1, 0.1, 0.1), body, 0, 0, FORE)
    })
    const foot = () => {
      const g = new THREE.Group()
      part(g, box(0.13, 0.1, 0.32), body, 0, 0.05, 0.07)
      return g
    }
    this.limbs = {
      thighL: limb(THIGH, 0.115, 0.08), thighR: limb(THIGH, 0.115, 0.08), shinL: shin(), shinR: shin(),
      upperL: limb(UPPER, 0.08, 0.06), upperR: limb(UPPER, 0.08, 0.06), foreL: fore(), foreR: fore(), footL: foot(), footR: foot(),
    }
    part(this.gun, box(0.1, 0.17, 0.5), trim, 0, 0.02, 0.16)
    part(this.gun, box(0.06, 0.06, 0.46), hot, 0, 0.09, 0.24)
    part(this.gun, box(0.14, 0.12, 0.14), body, 0, 0, 0.42)
    this.root.add(this.hips, this.chest, this.head, this.hand, this.gun, ...Object.values(this.limbs))
    this.hand.add(weapon('blade', kit, kit.glow))
    const { geometry, joints } = skin(lift(this.root))
    const bones = skeleton(joints)
    const add = <M extends THREE.Material>(material: M, s = bones) => {
      const m = new THREE.SkinnedMesh(geometry, material)
      m.bind(s, new THREE.Matrix4())
      m.boundingSphere = this.bounds
      scene.add(m)
      return m
    }
    this.figure = add(painted(0.12))
    this.figure.castShadow = this.figure.receiveShadow = true
    this.figure.renderOrder = 2
    this.outline = add(new THREE.MeshBasicMaterial({ color: new THREE.Color(kit.glow).multiplyScalar(0.55), depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide }))
    this.outline.renderOrder = 1
    this.ghosts = Array.from({ length: GHOSTS }, () => ({ mesh: add(ghostly(kit.glow), skeleton(joints.map(() => new THREE.Bone()))), life: 0 }))

    this.cape = new Cape(scene, cloth)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: TRAIL }, (_, i) => [i / (TRAIL - 1), 0, i / (TRAIL - 1), 1]).flat()), 2))
    g.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    this.trail = new THREE.Mesh(g, additive(`uniform vec3 c; uniform float a; void main(){
        float k=vUv.x; float inner=mix(.95,.12,pow(k,.6)); float r=vUv.y;
        if(r<inner) discard;
        float edge=(r-inner)/(1.-inner);
        float hot=step(.8-.35*k,edge)*step(.25,k);
        gl_FragColor=vec4(mix(c*(.5+edge*.9),vec3(1.9),hot), a*k*(.35+.65*edge)); }`, { c: { value: new THREE.Color(kit.glow) }, a: { value: 0 } }))
    this.trail.frustumCulled = false
    this.root.add(this.trail)

    this.light = new THREE.PointLight(kit.glow, 1.8, 5, 1.5)
    this.light.position.set(0.4, 1.5, 1.2)
    this.root.add(this.light)
  }

  private leaveGhost() {
    const g = this.ghosts.reduce((a, b) => (b.life < a.life ? b : a))
    g.life = 1
    this.root.updateMatrixWorld()
    g.mesh.skeleton.bones.forEach((b, i) => b.matrixWorld.copy(this.figure.skeleton.bones[i].matrixWorld))
  }

  pose(hero: Hero, t: number, dt: number, reachTo: number) {
    const act = hero.action
    const speed = Math.hypot(hero.vx, hero.vz)
    const run = act.kind === 'free' || act.kind === 'swing' ? clamp01(speed / 6) : 0
    // Velocity in the hero's own space, so feet step the way the body is really moving.
    const s = Math.sin(hero.facing)
    const c = Math.cos(hero.facing)
    const side = speed > 0.1 ? (hero.vx * c - hero.vz * s) / speed : 0
    const ahead = speed > 0.1 ? (hero.vx * s + hero.vz * c) / speed : 1
    this.phase = (this.phase + (speed * dt) / 3.1) % 1
    const turned = Math.atan2(Math.sin(hero.facing - this.heading), Math.cos(hero.facing - this.heading))
    this.heading = hero.facing
    if (dt > 0) this.bank = mix(this.bank, THREE.MathUtils.clamp((turned / dt) * 0.035, -0.4, 0.4) * run, 1 - Math.exp(-dt * 10))

    if (dt > 0) this.rush = mix(this.rush, THREE.MathUtils.clamp((speed - this.speed) / dt / 45, -1, 1), 1 - Math.exp(-dt * 22))
    this.speed = speed

    const want: Pose = { ...REST }
    let ease = 16
    const still = 1 - run
    const c1 = this.phase * Math.PI * 2
    // Lowest as a foot takes the weight, highest between steps.
    const beat = -Math.cos((this.phase - 0.17) * Math.PI * 4)
    const breath = Math.sin(t * 2.1)
    // At rest the weight sits on the back leg, side on to the danger, and drifts from hip to hip.
    const drift = Math.sin(t * 0.8)
    want.hipY += breath * 0.018 - still * 0.07 - run * 0.09 + beat * 0.075 * run
    want.hipX = still * (-0.05 + drift * 0.035) + Math.sin(c1) * 0.03 * run
    want.hipYaw = still * -0.42 - Math.cos(c1) * 0.24 * run
    want.lean = still * (0.1 + breath * 0.03) + run * (0.42 + beat * 0.05) * ahead + this.rush * 0.34
    want.roll = still * (0.05 + drift * 0.03) - run * side * 0.22 - this.bank + Math.sin(c1) * 0.06 * run
    want.twist = still * (-0.12 + drift * 0.05) + Math.cos(c1) * 0.5 * run
    want.look = still * (0.12 + Math.sin(t * 0.55) * 0.22)
    want.nod = still * breath * -0.02 - run * 0.24
    want.step = still * 0.17 - this.rush * 0.3
    want.az = mix(REST.az - 0.1 + drift * 0.05, -2.2 + Math.cos(c1) * 0.14, run)
    want.el = mix(REST.el + breath * 0.035, -0.3, run) - beat * 0.09 * run
    want.offX = mix(0.44, 0.36, run)
    want.offZ = mix(0.2, 0.04 - Math.cos(c1) * 0.42, run)
    want.offY = mix(0.98 + breath * 0.02, 1.08 - Math.cos(c1) * 0.14, run)
    want.spread = mix(0.19, 0.08, run)

    let trail = 0
    if (act.kind === 'swing') {
      const b = bladeAt(act.n, act.t)
      const [from, to] = SWINGS[act.n].active
      const hit = span(act.t, from, to)
      ease = act.t < from ? 26 : 60
      want.az = b.az
      want.el = b.el
      want.grip = 0.56
      want.hipY = 0.94 + b.lift - (act.t > from ? 0.2 * (1 - span(act.t, to, 1) * 0.7) : 0.06)
      want.nod = -0.1
      if (act.n === 2) {
        want.both = 1
        want.lean = act.t < from ? -0.38 : 0.75 - span(act.t, to, 1) * 0.35
        want.twist = 0
        want.step = act.t < from ? 0.1 : 0.42
      } else {
        const way = act.n === 0 ? 1 : -1
        // The hips lead, the shoulders whip past them, and only then does the body unwind.
        const settle = smooth(span(act.t, to, 1))
        want.hipYaw = mix(-0.5, 0.5, clamp01(hit * 1.5)) * way * (1 - settle * 0.35)
        want.twist = mix(-0.75, 0.85, hit) * way * (1 - settle * 0.3)
        want.lean = mix(-0.04, 0.42, hit) - settle * 0.14
        want.roll = way * mix(0.2, -0.24, hit) * (1 - settle * 0.5)
        want.look = -(want.hipYaw + want.twist) * 0.2
        want.step = way * mix(-0.12, 0.55, hit)
        want.spread = 0.2
        want.hipZ = mix(-0.08, 0.14, hit)
        want.offX = 0.5
        want.offY = 1.2
        want.offZ = mix(0.35, -0.3, hit)
      }
      trail = act.t < from ? 0 : 1 - span(act.t, to, Math.min(1, to + 0.3))
      this.drawTrail(act.n, act.t, reachTo)
    } else if (act.kind === 'dash') {
      ease = 45
      Object.assign(want, { hipY: 0.74, lean: 0.95, nod: -0.75, az: -2.7, el: 0.1, step: 0.5, twist: 0.35, offX: 0.4, offY: 0.8, offZ: -0.4 })
      if ((this.ghostWait -= dt) <= 0) { this.leaveGhost(); this.ghostWait = 0.035 }
    } else if (act.kind === 'hurt') {
      ease = 40
      Object.assign(want, { hipY: 0.84, lean: -0.5, nod: 0.4, az: -1.7, el: 0.7, step: -0.3, offX: 0.7, offY: 1.35, offZ: 0.2 })
    } else if (act.kind === 'dead') {
      // Down to the knees, a pause, then over.
      ease = 9
      const kneel = smooth(span(act.t, 0, 0.35))
      Object.assign(want, { hipY: mix(0.94, 0.5, kneel), lean: 0.35, nod: 0.6, az: -0.5, el: -0.5, step: 0.1, fall: smooth(span(act.t, 0.55, 1)) })
    } else if (hero.shotWait > 0) {
      ease = 34
      const kick = clamp01(hero.shotWait / 0.15)
      Object.assign(want, { twist: -0.35, offX: 0.12, offY: 1.36 + kick * 0.05, offZ: 0.68 - kick * 0.2, nod: 0, lean: want.lean * 0.5 - kick * 0.08 })
    }
    if (act.kind !== 'dash') this.ghostWait = 0

    const p = this.pose_
    const k = 1 - Math.exp(-dt * ease)
    for (const key of Object.keys(p) as (keyof Pose)[]) p[key] = mix(p[key], want[key], k)
    this.solve(hero, p, run, ahead, side, act.kind === 'free' && hero.shotWait > 0)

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
    this.root.updateMatrix()
    this.chest.updateMatrix()
    const anchor = (x: number) => v(x, 0.5, -0.2).applyMatrix4(this.chest.matrix).applyMatrix4(this.root.matrix)
    this.cape.update(anchor(0.27), anchor(-0.27), v(-s, 0, -c), dt, t)
  }

  private solve(hero: Hero, p: Pose, run: number, ahead: number, side: number, aiming: boolean) {
    const L = this.limbs
    this.root.position.set(hero.x, 0, hero.z)
    this.bounds.center.set(hero.x, 1, hero.z)
    this.root.rotation.set(p.fall * 1.45, hero.facing, 0, 'YXZ')
    this.hips.position.set(p.hipX, p.hipY, p.hipZ)
    this.hips.rotation.set(p.lean * 0.3, p.hipYaw, p.roll * 0.5, 'YXZ')
    this.hips.updateMatrix()
    this.chest.position.set(0, 0.12, 0).applyMatrix4(this.hips.matrix)
    this.chest.rotation.set(p.lean, p.hipYaw + p.twist, p.roll, 'YXZ')
    this.chest.updateMatrix()
    this.head.position.set(0, 0.74, 0.02).applyMatrix4(this.chest.matrix)
    // The head stays on the target while the body winds up around it.
    this.head.rotation.set(p.lean * 0.45 + p.nod, (p.hipYaw + p.twist) * 0.25 + p.look, p.roll * 0.3, 'YXZ')
    this.skirt.forEach((f, i) => { f.rotation.x = -(0.12 + run * [0.25, 0.3, 0.3, 0.75][i] + Math.abs(p.step) * 0.5) })

    // Feet: planted for a third of the cycle, moving back exactly as fast as the ground, then swung through.
    for (const [i, foot, thigh, shin] of [[0, L.footL, L.thighL, L.shinL], [1, L.footR, L.thighR, L.shinR]] as const) {
      const sign = i ? -1 : 1
      const u = (this.phase + i * 0.5) % 1
      const down = u < 0.34
      const k = down ? u / 0.34 : (u - 0.34) / 0.66
      const travel = (down ? mix(0.5, -0.5, k) : mix(-0.5, 0.5, smooth(k))) * run
      // The heel kicks up behind first, then the knee drives through.
      const lift = down ? 0 : Math.sin(Math.PI * k ** 0.7) * 0.46 * run
      const air = Math.max(0, p.hipY - 0.96)
      const at = v(sign * p.spread + travel * side, 0.1 + lift + air * 0.85, travel * ahead + sign * p.step * 0.95 * (1 - run * 0.6))
      const hip = v(sign * 0.12, -0.02, 0).applyMatrix4(this.hips.matrix)
      const end = reach(thigh, shin, hip, at, THIGH, SHIN, KNEE)
      foot.position.set(end.x, end.y - 0.1, end.z)
      foot.rotation.set(down ? 0 : (1.25 - k * 1.7) * run + air * 0.7, 0, 0)
    }

    // The sword leads and the arm follows it, so every swing is a clean arc.
    const dir = (az: number, el: number) => v(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const blade = dir(p.az, p.el)
    const centre = v(-0.12 * (1 - p.both), 0.36, 0.04).applyMatrix4(this.chest.matrix)
    const hold = centre.clone().addScaledVector(dir(p.az * 0.72, p.el * 0.7), p.grip)
    const right = reach(L.upperR, L.foreR, v(-0.33, 0.46, 0).applyMatrix4(this.chest.matrix), hold, UPPER, FORE, v(-0.7, -0.6, -0.5))
    aim(this.hand, right, right.clone().add(blade), Math.abs(blade.y) > 0.9 ? v(0, 0, -1) : UP)
    const free = v(p.offX, p.offY + (p.hipY - 0.94), p.offZ)
    free.lerp(right.clone().addScaledVector(blade, -0.2), p.both)
    const left = reach(L.upperL, L.foreL, v(0.33, 0.46, 0).applyMatrix4(this.chest.matrix), free, UPPER, FORE, v(0.7, -0.6, -0.4))
    this.gun.position.copy(left)
    if (aiming) this.gun.rotation.set(0, 0, 0)
    else this.gun.quaternion.copy(L.foreL.quaternion)
  }

  /** The trail is evaluated from the swing itself instead of sampled per frame, so it stays smooth at any frame rate. */
  private drawTrail(n: 0 | 1 | 2, t: number, reachTo: number) {
    const [from, to] = SWINGS[n].active
    const head = Math.min(t, to + 0.02)
    const tail = Math.max(from, head - (to - from) * 1.1)
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute
    const outer = reachTo / SCALE
    for (let i = 0; i < TRAIL; i++) {
      const b = bladeAt(n, mix(tail, head, i / (TRAIL - 1)))
      const x = Math.sin(b.az) * Math.cos(b.el)
      const y = Math.sin(b.el)
      const z = Math.cos(b.az) * Math.cos(b.el)
      const base = 1.2 + b.lift * 0.6
      pos.setXYZ(i * 2, x * 0.7, Math.max(0.12, base + y * 0.7), z * 0.7)
      pos.setXYZ(i * 2 + 1, x * outer, Math.max(0.12, base + y * (n === 2 ? outer * 0.85 : outer * 0.55)), z * outer)
    }
    pos.needsUpdate = true
  }
}

const ROWS = 8
const LINK = 0.185
/** A cloak that hangs in world space, so it lags, swings through and settles by itself. */
class Cape {
  private mesh: THREE.Mesh
  private now: V[][] = [0, 1, 2].map(() => Array.from({ length: ROWS }, () => v()))
  private old: V[][] = this.now.map((c) => c.map((p) => p.clone()))
  private ready = false

  constructor(scene: THREE.Scene, material: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 2, ROWS - 1), material)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 2
    scene.add(this.mesh)
  }

  update(a: V, b: V, back: V, dt: number, t: number) {
    const tops = [a, a.clone().lerp(b, 0.5).addScaledVector(back, 0.03), b]
    const out = a.clone().sub(b).setY(0).normalize()
    if (!this.ready || this.now[1][0].distanceTo(tops[1]) > 3) {
      this.now.forEach((c, i) => c.forEach((p, r) => { p.copy(tops[i]).addScaledVector(back, r * 0.03); p.y -= r * LINK; this.old[i][r].copy(p) }))
      this.ready = true
    }
    const steps = Math.min(4, Math.max(dt > 0 ? 1 : 0, Math.round(dt * 120)))
    for (let n = 0; n < steps; n++)
      this.now.forEach((c, i) => {
        c[0].copy(tops[i])
        for (let r = 1; r < ROWS; r++) {
          const p = c[r]
          const o = this.old[i][r]
          const vel = p.clone().sub(o).multiplyScalar(0.965).clampLength(0, 0.14)
          o.copy(p)
          p.add(vel)
          p.y -= 0.0017
          p.addScaledVector(back, 0.00035 + 0.00022 * Math.sin(t * 2.6 + r * 0.7 + i))
        }
        for (let pass = 0; pass < 4; pass++) {
          for (let r = 1; r < ROWS; r++) {
            const p = c[r]
            const d = p.clone().sub(c[r - 1])
            p.copy(c[r - 1]).addScaledVector(d.normalize(), LINK)
            // Keep it behind the body and off the floor, flaring toward the hem.
            const lie = p.clone().sub(tops[i]).dot(back)
            const min = 0.02 + r * 0.016
            if (lie < min) p.addScaledVector(back, min - lie)
            if (p.y < 0.07) p.y = 0.07
          }
        }
      })
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute
    for (let r = 0; r < ROWS; r++)
      for (let i = 0; i < 3; i++) {
        const p = this.now[i][r]
        const flare = (1 - i) * r * 0.022
        pos.setXYZ(r * 3 + i, p.x + out.x * flare, p.y, p.z + out.z * flare)
      }
    pos.needsUpdate = true
    this.mesh.geometry.computeVertexNormals()
  }
}
