import * as THREE from 'three'
import type { Hero } from '../sim/run'
import { type Loadout, STARTER, WEAPONS, type WeaponId } from '../sim/weapons'
import { dress, FORE, JOINTS, type Look, PLAIN, SHIN, THIGH, UPPER } from './gear'
import { additive, toon } from './materials'
import { lift, painted, skeleton, skin } from './parts'
import { aim, clamp01, mix, reach, smooth, span } from './rig'
import { bladeAt } from './swings'

type V = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

const SCALE = 1.16
const UP = v(0, 1, 0)
const KNEE = v(0, 0.25, 1)
const TRAIL = 26
const GHOSTS = 4

/** Additive, and leaves the outline mask alone, like `additive`. */
const ghostly = () => new THREE.MeshBasicMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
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
  private joints = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Group()])) as Record<(typeof JOINTS)[number], THREE.Group>
  private skirt: THREE.Group[] = []
  /** Every joint a piece of gear can hang from. Fixed, so changing gear only swaps the geometry. */
  private bones: THREE.Group[]
  private worn = ''
  private cape: Cape
  private trail: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private light: THREE.PointLight
  /** The whole hero in one mesh. The groups above are only its joints. */
  private figure: THREE.SkinnedMesh
  /** A flat copy that shows wherever scenery or a crowd covers the hero. */
  private outline: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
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

  constructor(scene: THREE.Scene) {
    this.root.scale.setScalar(SCALE)
    scene.add(this.root)
    for (const [x, z, yaw] of [[0, 0.17, 0], [0.21, 0, Math.PI / 2], [-0.21, 0, -Math.PI / 2], [0, -0.17, Math.PI]] as const) {
      const flap = new THREE.Group()
      flap.position.set(x, 0.06, z)
      flap.rotation.y = yaw
      flap.add(new THREE.Group())
      this.joints.hips.add(flap)
      this.skirt.push(flap.children[0] as THREE.Group)
    }
    this.root.add(...Object.values(this.joints))
    this.bones = [...Object.values(this.joints), ...this.skirt]

    const bones = skeleton(this.bones)
    const add = <M extends THREE.Material>(material: M, s = bones) => {
      const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), material)
      m.bind(s, new THREE.Matrix4())
      m.boundingSphere = this.bounds
      scene.add(m)
      return m
    }
    this.figure = add(painted(0.12))
    this.figure.castShadow = this.figure.receiveShadow = true
    this.figure.renderOrder = 2
    this.outline = add(new THREE.MeshBasicMaterial({ depthFunc: THREE.GreaterDepth, depthWrite: false, side: THREE.DoubleSide }))
    this.outline.renderOrder = 1
    this.ghosts = Array.from({ length: GHOSTS }, () => ({ mesh: add(ghostly(), skeleton(this.bones.map(() => new THREE.Bone()))), life: 0 }))

    this.cape = new Cape(scene)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: TRAIL }, (_, i) => [i / (TRAIL - 1), 0, i / (TRAIL - 1), 1]).flat()), 2))
    g.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    this.trail = new THREE.Mesh(g, additive(`uniform vec3 c; uniform float a; void main(){
        float k=vUv.x; float inner=mix(.95,.12,pow(k,.6)); float r=vUv.y;
        if(r<inner) discard;
        float edge=(r-inner)/(1.-inner);
        float hot=step(.8-.35*k,edge)*step(.25,k);
        gl_FragColor=vec4(mix(c*(.5+edge*.9),vec3(1.9),hot), a*k*(.35+.65*edge)); }`, { c: { value: new THREE.Color() }, a: { value: 0 } }))
    this.trail.frustumCulled = false
    this.root.add(this.trail)

    this.light = new THREE.PointLight('#ffffff', 1.8, 5, 1.5)
    this.light.position.set(0.4, 1.5, 1.2)
    this.root.add(this.light)
    this.wear(PLAIN, STARTER)
  }

  /** Dresses the hero. Only shapes and colours change, so it never compiles a shader. */
  wear(look: Look, loadout: Loadout) {
    const key = JSON.stringify([look, loadout])
    if (key === this.worn) return
    this.worn = key
    const colors = dress({ ...this.joints, skirt: this.skirt }, look, loadout)
    const { geometry } = skin(Object.values(this.joints).flatMap(lift), this.bones)
    this.figure.geometry.dispose()
    for (const m of [this.figure, this.outline, ...this.ghosts.map((g) => g.mesh)]) m.geometry = geometry
    this.outline.material.color.set(colors.body).multiplyScalar(0.55)
    for (const g of this.ghosts) g.mesh.material.color.set(colors.body)
    this.trail.material.uniforms.c.value.set(colors.weapon)
    this.light.color.set(colors.body)
    this.cape.material.color.set(colors.cloak)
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
    const { swings } = WEAPONS[weapon]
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
      const b = bladeAt(weapon, act.n, act.t)
      const [from, to] = swings[act.n].active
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
      this.drawTrail(weapon, act.n, act.t, reachTo * WEAPONS[weapon].reach)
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
    this.joints.chest.updateMatrix()
    const anchor = (x: number) => v(x, 0.5, -0.2).applyMatrix4(this.joints.chest.matrix).applyMatrix4(this.root.matrix)
    this.cape.update(anchor(0.27), anchor(-0.27), v(-s, 0, -c), dt, t)
  }

  private solve(hero: Hero, p: Pose, run: number, ahead: number, side: number, aiming: boolean) {
    const L = this.joints
    this.root.position.set(hero.x, 0, hero.z)
    this.bounds.center.set(hero.x, 1, hero.z)
    this.root.rotation.set(p.fall * 1.45, hero.facing, 0, 'YXZ')
    this.joints.hips.position.set(p.hipX, p.hipY, p.hipZ)
    this.joints.hips.rotation.set(p.lean * 0.3, p.hipYaw, p.roll * 0.5, 'YXZ')
    this.joints.hips.updateMatrix()
    this.joints.chest.position.set(0, 0.12, 0).applyMatrix4(this.joints.hips.matrix)
    this.joints.chest.rotation.set(p.lean, p.hipYaw + p.twist, p.roll, 'YXZ')
    this.joints.chest.updateMatrix()
    this.joints.head.position.set(0, 0.74, 0.02).applyMatrix4(this.joints.chest.matrix)
    // The head stays on the target while the body winds up around it.
    this.joints.head.rotation.set(p.lean * 0.45 + p.nod, (p.hipYaw + p.twist) * 0.25 + p.look, p.roll * 0.3, 'YXZ')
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
      const hip = v(sign * 0.12, -0.02, 0).applyMatrix4(this.joints.hips.matrix)
      const end = reach(thigh, shin, hip, at, THIGH, SHIN, KNEE)
      foot.position.set(end.x, end.y - 0.1, end.z)
      foot.rotation.set(down ? 0 : (1.25 - k * 1.7) * run + air * 0.7, 0, 0)
    }

    // The sword leads and the arm follows it, so every swing is a clean arc.
    const dir = (az: number, el: number) => v(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const blade = dir(p.az, p.el)
    const centre = v(-0.12 * (1 - p.both), 0.36, 0.04).applyMatrix4(this.joints.chest.matrix)
    const hold = centre.clone().addScaledVector(dir(p.az * 0.72, p.el * 0.7), p.grip)
    const right = reach(L.upperR, L.foreR, v(-0.33, 0.46, 0).applyMatrix4(this.joints.chest.matrix), hold, UPPER, FORE, v(-0.7, -0.6, -0.5))
    aim(this.joints.hand, right, right.clone().add(blade), Math.abs(blade.y) > 0.9 ? v(0, 0, -1) : UP)
    const free = v(p.offX, p.offY + (p.hipY - 0.94), p.offZ)
    free.lerp(right.clone().addScaledVector(blade, -0.2), p.both)
    const left = reach(L.upperL, L.foreL, v(0.33, 0.46, 0).applyMatrix4(this.joints.chest.matrix), free, UPPER, FORE, v(0.7, -0.6, -0.4))
    this.joints.gun.position.copy(left)
    if (aiming) this.joints.gun.rotation.set(0, 0, 0)
    else this.joints.gun.quaternion.copy(L.foreL.quaternion)
  }

  /** The trail is evaluated from the swing itself instead of sampled per frame, so it stays smooth at any frame rate. */
  private drawTrail(weapon: WeaponId, n: 0 | 1 | 2, t: number, reachTo: number) {
    const [from, to] = WEAPONS[weapon].swings[n].active
    const head = Math.min(t, to + 0.02)
    const tail = Math.max(from, head - (to - from) * 1.1)
    const pos = this.trail.geometry.attributes.position as THREE.BufferAttribute
    const outer = reachTo / SCALE
    for (let i = 0; i < TRAIL; i++) {
      const b = bladeAt(weapon, n, mix(tail, head, i / (TRAIL - 1)))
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
  readonly material = toon({ double: true })
  private mesh: THREE.Mesh
  private now: V[][] = [0, 1, 2].map(() => Array.from({ length: ROWS }, () => v()))
  private old: V[][] = this.now.map((c) => c.map((p) => p.clone()))
  private ready = false

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 2, ROWS - 1), this.material)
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
