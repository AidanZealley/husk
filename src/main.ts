import * as THREE from 'three'
import { foeView, HeroView, WEAPONS } from './actors'
import { Game, type Intent } from './game'
import { additive, neon } from './materials'
import { Pipeline } from './pipeline'
import { F, R } from './view'
import { WORLDS, type WorldId } from './worlds'

const canvas = document.querySelector('canvas')!
const pipe = new Pipeline(canvas)
const query = new URLSearchParams(location.search)

type Scheme = 'wasd' | 'click'
const keys = new Set<string>()
const mouse = { x: innerWidth / 2, y: innerHeight / 2 + 60, left: false, right: false }
const settings = { scheme: 'wasd' as Scheme, rows: 360 }
let dashQueued = false
let attackQueued = false

// ---------------------------------------------------------------- stage: one world, its game and its views
class Stage {
  scene = new THREE.Scene()
  game: Game
  focus = new THREE.Vector3()
  private hero: HeroView
  private foes: THREE.Group[]
  private flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 1.15, 1.15) })
  private built
  private bolts: THREE.InstancedMesh
  private sparks: THREE.InstancedMesh
  private spark = Array.from({ length: 260 }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }))
  private nextSpark = 0
  private motes: THREE.Points
  private drops: THREE.Group[] = []
  private ghosts: { m: THREE.Mesh; life: number }[] = []
  private shake = 0
  private goto: { x: number; z: number } | null = null

  constructor(readonly id: WorldId) {
    const w = WORLDS[id]
    this.game = new Game(w)
    this.built = w.build(this.scene)
    this.hero = new HeroView(w.kit)
    this.scene.add(this.hero.root)
    this.foes = this.game.foes.map(() => foeView(w.foe.kind, w.foe.color, w.foe.glow))
    this.scene.add(...this.foes)
    for (const g of this.foes) g.traverse((o) => { if (o instanceof THREE.Mesh) o.userData.mat = o.material })
    this.bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 0.75), neon(w.kit.glow, 3), 40)
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), this.spark.length)
    for (let i = 0; i < this.spark.length; i++) this.sparks.setColorAt(i, new THREE.Color())
    this.bolts.frustumCulled = this.sparks.frustumCulled = false
    this.scene.add(this.bolts, this.sparks)

    const n = 170
    const p = new Float32Array(n * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 9 : (Math.random() - 0.5) * 30))
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const m = new THREE.PointsMaterial({ color: new THREE.Color(w.motes.color).multiplyScalar(1.6), size: 1, sizeAttenuation: false })
    this.motes = new THREE.Points(g, m)
    this.motes.frustumCulled = false
    this.scene.add(this.motes)
    this.focus.set(this.game.hero.x, 0, this.game.hero.z)
  }

  private intent(): Intent {
    const aim = pipe.ground(mouse.x, mouse.y, this.focus, new THREE.Vector3())
    const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    const u = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    const k = Math.SQRT1_2
    let move = { x: (r - u) * k, z: (-r - u) * k }
    let attack = mouse.left || attackQueued
    let shoot = mouse.right || keys.has('KeyQ')
    let dash = dashQueued

    if (settings.scheme === 'click') {
      move = { x: 0, z: 0 }
      const stand = keys.has('ShiftLeft')
      const foe = this.game.foes.find((f) => !f.dead && Math.hypot(f.x - aim.x, f.z - aim.z) < 1.1)
      attack = false
      if (mouse.left || attackQueued) {
        const near = foe && Math.hypot(foe.x - this.game.hero.x, foe.z - this.game.hero.z) < 2.4
        if (stand || near) { attack = true; this.goto = null }
        else this.goto = { x: aim.x, z: aim.z }
      }
    } else this.goto = null

    const pad = navigator.getGamepads?.().find((p) => p?.connected)
    if (pad) {
      const [x, y] = pad.axes
      if (Math.hypot(x, y) > 0.2) move = { x: (x + y) * k, z: (-x + y) * k }
      const [ax, ay] = [pad.axes[2] ?? 0, pad.axes[3] ?? 0]
      const aiming = Math.hypot(ax, ay) > 0.3
      const h = this.game.hero
      const pressed = (i: number) => pad.buttons[i]?.pressed
      if (aiming || pressed(2) || pressed(7) || pressed(0) || Math.hypot(x, y) > 0.2) {
        const dx = aiming ? (ax + ay) * k : Math.sin(h.facing)
        const dz = aiming ? (-ax + ay) * k : Math.cos(h.facing)
        aim.set(h.x + dx * 4, 0, h.z + dz * 4)
      }
      attack ||= !!pressed(2)
      shoot ||= !!pressed(7)
      dash ||= !!pressed(0)
    }
    return { move, goto: this.goto, aim, attack, shoot, dash }
  }

  private burst(x: number, y: number, z: number, n: number, color: string, power: number, dx = 0, dz = 0, size = 0.1) {
    const c = new THREE.Color(color).multiplyScalar(2.4)
    for (let i = 0; i < n; i++) {
      const k = this.nextSpark++ % this.spark.length
      const a = Math.random() * 6.28
      const v = power * (0.3 + Math.random())
      Object.assign(this.spark[k], { x, y, z, vx: Math.cos(a) * v + dx * power, vy: 1 + Math.random() * power, vz: Math.sin(a) * v + dz * power, life: 0.3 + Math.random() * 0.45, size: size * (0.5 + Math.random()) })
      this.sparks.setColorAt(k, Math.random() < 0.3 ? new THREE.Color(3, 3, 3) : c)
    }
    this.sparks.instanceColor!.needsUpdate = true
  }

  private drain() {
    const w = WORLDS[this.id]
    for (const e of this.game.events) {
      if (e.type === 'hit') {
        this.burst(e.x, 1, e.z, e.kill ? 34 : 10, w.foe.glow, e.kill ? 6 : 4, e.dx, e.dz)
        if (e.kill) this.burst(e.x, 0.9, e.z, 16, w.foe.color, 4, e.dx, e.dz, 0.28)
        this.shake = Math.max(this.shake, e.kill ? 0.24 : 0.09)
      } else if (e.type === 'dash') {
        this.burst(e.x, 0.2, e.z, 10, w.kit.glow, 2)
      } else if (e.type === 'shot') {
        this.burst(e.x, 0.85, e.z, 2, w.kit.glow, 2)
        this.shake = Math.max(this.shake, 0.035)
      } else if (e.type === 'equip') {
        this.hero.equip(e.weapon, e.color)
        this.burst(e.x, 1, e.z, 50, e.color, 7)
        this.shake = 0.15
      }
    }
    this.game.events.length = 0
  }

  private syncDrops() {
    const list = this.game.drops
    while (this.drops.length > list.length) this.scene.remove(this.drops.pop()!)
    list.forEach((d, i) => {
      let g = this.drops[i]
      if (!g || g.userData.drop !== d) {
        if (g) this.scene.remove(g)
        g = new THREE.Group()
        g.userData.drop = d
        const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 7).translate(0, 3.5, 0), additive(
          'uniform vec3 c; void main(){ float x=abs(vUv.x*2.-1.); gl_FragColor=vec4(c*(x<.35?2.6:1.1), pow(1.-vUv.y,1.6)*(.8+.2*sin(uTime*6.))); }',
          { c: { value: new THREE.Color(d.color) } }, true))
        beam.frustumCulled = false
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), neon(d.color, 2.4))
        gem.name = 'gem'
        const l = new THREE.PointLight(d.color, 16, 6, 1.5)
        l.position.y = 1
        g.add(beam, gem, l)
        this.scene.add(g)
        this.drops[i] = g
      }
      g.position.set(d.x, 0, d.z)
      const gem = g.getObjectByName('gem')!
      gem.position.y = 0.8 + Math.sin(d.t * 3) * 0.12 + Math.max(0, 0.4 - d.t) * 3
      gem.rotation.y = d.t * 3
    })
  }

  frame(dt: number, draw = true) {
    const steps = Math.max(1, Math.round(dt * 120))
    const intent = this.intent()
    for (let i = 0; i < steps; i++) {
      this.game.step(dt / steps, intent)
      intent.dash = false
    }
    dashQueued = attackQueued = false
    this.drain()
    const { hero, foes, bolts, time } = this.game
    this.hero.pose(hero, time)

    if (hero.dash > 0.5) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.7, 6).translate(0, 0.9, 0), additive('uniform vec3 c; uniform float a; void main(){ gl_FragColor=vec4(c,a); }', { c: { value: new THREE.Color(WORLDS[this.id].kit.glow) }, a: { value: 0.3 } }))
      m.position.set(hero.x, 0, hero.z)
      this.scene.add(m)
      this.ghosts.push({ m, life: 0.2 })
    }
    this.ghosts = this.ghosts.filter((g) => {
      g.life -= dt
      ;(g.m.material as THREE.ShaderMaterial).uniforms.a.value = Math.max(0, g.life) * 1.3
      if (g.life > 0) return true
      this.scene.remove(g.m)
      g.m.geometry.dispose()
      ;(g.m.material as THREE.Material).dispose()
      return false
    })

    foes.forEach((f, i) => {
      const g = this.foes[i]
      g.visible = f.dead <= 0
      g.position.set(f.x, WORLDS[this.id].foe.kind === 'crawler' ? 0 : Math.sin(time * 2.4 + f.phase) * 0.12 + 0.1, f.z)
      g.rotation.y = f.facing
      g.scale.setScalar(f.flash > 0 ? 1.16 : 1)
      g.traverse((o) => { if (o instanceof THREE.Mesh) o.material = f.flash > 0.03 ? this.flashMat : o.userData.mat })
    })

    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    this.bolts.count = Math.min(40, bolts.length)
    bolts.slice(0, 40).forEach((b, i) => this.bolts.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, 0.85, b.z), q.setFromAxisAngle(up, Math.atan2(b.vx, b.vz)), new THREE.Vector3(1, 1, 1))))
    this.bolts.instanceMatrix.needsUpdate = true

    this.spark.forEach((s, i) => {
      s.life -= dt
      if (s.life > 0) {
        s.vy -= 14 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        s.z += s.vz * dt
        if (s.y < 0.05) { s.y = 0.05; s.vy *= -0.4; s.vx *= 0.7; s.vz *= 0.7 }
      }
      const k = s.life > 0 ? s.size * Math.min(1, s.life * 5) : 0
      this.sparks.setMatrixAt(i, m.makeScale(k, k, k).setPosition(s.x, s.y, s.z))
    })
    this.sparks.instanceMatrix.needsUpdate = true

    const mp = this.motes.geometry.attributes.position as THREE.BufferAttribute
    const rise = WORLDS[this.id].motes.rise
    for (let i = 0; i < mp.count; i++) {
      let y = mp.getY(i) + rise * dt * (0.6 + (i % 7) * 0.12)
      if (y > 9) y = 0
      if (y < 0) y = 9
      mp.setY(i, y)
      mp.setX(i, mp.getX(i) + Math.sin(time * 0.7 + i) * 0.004)
    }
    mp.needsUpdate = true

    this.syncDrops()
    this.built.tick(time)

    // Camera leads slightly toward the cursor, so you see what you are aiming at.
    const lead = new THREE.Vector3(hero.x, 0, hero.z).multiplyScalar(0.72)
      .addScaledVector(R, (mouse.x / innerWidth - 0.5) * 1.6)
      .addScaledVector(new THREE.Vector3(F.x, 0, F.z).normalize(), (0.5 - mouse.y / innerHeight) * 1.6 + 1.3)
    this.focus.lerp(lead, 1 - Math.exp(-dt * 7))
    this.shake = Math.max(0, this.shake - dt * 0.9)
    const view = this.focus.clone()
    view.x += (Math.random() - 0.5) * this.shake
    view.z += (Math.random() - 0.5) * this.shake
    if (draw) pipe.render(this.scene, view, time, WORLDS[this.id].mirrorY, this.built.unmirrored)
  }

  debugEquip(i: number) {
    this.hero.equip(WEAPONS[i], WORLDS[this.id].loot[i])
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

// ---------------------------------------------------------------- page
let stage: Stage
const NAMES: Record<WorldId, [string, string]> = {
  A: ['Neon Reliquary', 'Gothic cathedral on a dead megacity'],
  B: ['Ember Crypt', 'Classic dark dungeon, firelight and stone'],
  C: ['Titan Wilds', 'Overgrown ruins of giant machines'],
}
function show(id: WorldId) {
  stage?.dispose()
  stage = new Stage(id)
  pipe.setLook(WORLDS[id].look)
  document.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.world === id)))
  document.querySelector('#name')!.textContent = NAMES[id][0]
  document.querySelector('#desc')!.textContent = NAMES[id][1]
  history.replaceState(null, '', `?world=${id}`)
}
function scheme(s: Scheme) {
  settings.scheme = s
  document.querySelectorAll<HTMLButtonElement>('[data-scheme]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scheme === s)))
  document.querySelector('#help')!.innerHTML = s === 'wasd'
    ? '<b>WASD</b> move <b>Left click</b> attack <b>Right click</b> shoot <b>Space</b> dash'
    : '<b>Left click</b> move or attack <b>Right click</b> shoot <b>Space</b> dash to cursor <b>Shift</b> attack in place'
}
function rows(n: number) {
  settings.rows = n
  pipe.setRows(n)
  document.querySelectorAll<HTMLButtonElement>('[data-rows]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.rows) === n)))
}
document.querySelector('nav')!.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  if (b.dataset.world) show(b.dataset.world as WorldId)
  if (b.dataset.scheme) scheme(b.dataset.scheme as Scheme)
  if (b.dataset.rows) rows(Number(b.dataset.rows))
  b.blur()
})
addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault()
  if (e.repeat) return
  keys.add(e.code)
  if (e.code === 'Space') dashQueued = true
  if (e.code === 'Digit1') show('A')
  if (e.code === 'Digit2') show('B')
  if (e.code === 'Digit3') show('C')
  if (e.code === 'KeyH') document.body.classList.toggle('bare')
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => { keys.clear(); mouse.left = mouse.right = false })
addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY })
canvas.addEventListener('pointerdown', (e) => {
  mouse.x = e.clientX
  mouse.y = e.clientY
  if (e.button === 0) { mouse.left = true; attackQueued = true }
  if (e.button === 2) mouse.right = true
})
addEventListener('pointerup', (e) => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false })
addEventListener('contextmenu', (e) => e.preventDefault())

const first = query.get('world')
show(first === 'B' || first === 'C' ? first : 'A')
scheme('wasd')
rows(Number(query.get('rows')) || 360)

let last = performance.now()
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (dt > 0) stage.frame(dt)
  requestAnimationFrame(loop)
}
if (query.has('manual')) Object.assign(window, { frame: (dt: number, draw?: boolean) => stage.frame(dt, draw), stage: () => stage, equip: (i: number) => stage.debugEquip(i) })
else requestAnimationFrame(loop)
