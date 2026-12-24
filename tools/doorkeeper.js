// Runs in the page. The Doorkeeper's looks close up and in the real game picture, and its attacks played against a scripted hero.
import * as THREE from 'three'
import { ATTACKS, Figure, LOOKS, outline } from '../src/render/boss'
import { playTrack, STILL } from '../src/render/boss/figure'
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { HeroView } from '../src/render/hero'
import { Pipeline } from '../src/render/pipeline'
import { clamp01, smooth } from '../src/render/rig'
import { Stage } from '../src/render/stage'
import { S } from '../src/render/view'
import { WORLDS } from '../src/render/worlds'
import { ARENAS } from '../src/sim/arenas'
import { newRun, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { Film } from './mp4.js'

const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
const DRESS = outfit('hound')
const TUNE = { ...defaultTune(), hitstop: 0.055 }
const HEADS = 6.24

/** The Crypt's own hall, with its fire moved to the back wall so there is room for a fight. Its ordinary enemies stay away. */
class Hall {
  constructor(canvas) {
    this.pipe = new Pipeline(canvas)
    this.pipe.setRows(540)
    outline(this.pipe)
    this.stage = new Stage(this.pipe, 'crypt', () => {})
    const { scene } = this.stage
    const [bx, bz] = S(0, 7.4)
    const M = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0)
    for (const o of scene.children) {
      const near = Math.hypot(o.position.x, o.position.z) < 0.01
      if (o instanceof THREE.InstancedMesh && o.geometry.type === 'BoxGeometry' && o.count > 100)
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, M)
          const [x, y, z] = M.elements.slice(12)
          if (Math.hypot(x, z) < 3.3 && y > 0.12) o.setMatrixAt(i, none)
          o.instanceMatrix.needsUpdate = true
        }
      if (near && (o instanceof THREE.PointLight || o.geometry?.type === 'PlaneGeometry') && o.position.y > 1) o.position.set(bx, o.position.y + (o.isLight ? 0.6 : -1.7), bz)
    }
    // Warnings go through the game's own, so they look exactly as they do in play.
    const { crowd } = this.stage
    const flush = crowd.flush.bind(crowd)
    crowd.flush = () => { this.warn?.(crowd); flush() }
    this.time = 0
  }

  /** Puts one look in the hall, or takes it out. */
  enter(look) {
    const { scene } = this.stage
    if (this.boss) scene.remove(this.boss.root, this.boss.mesh)
    this.boss = look && new Figure(look).addTo(scene)
    this.pipe.open(scene, WORLDS.crypt.mirrorY, this.stage.built.unmirrored)
    this.at = { x: 0, z: 0, facing: 0, cycle: 0, amount: 0 }
    this.warn = null
    const area = { ...ARENAS.crypt, groups: [], shape: { ...ARENAS.crypt.shape, blockers: ARENAS.crypt.shape.blockers.slice(1) } }
    this.run = newRun(area, 3, TUNE, classesOf(DRESS.arms))
  }

  step(input) {
    step(this.run, { ...IDLE, ...input }, TUNE)
    this.stage.show(this.run.events)
  }
  draw(dt, view) {
    this.time += dt
    this.stage.draw(this.run, dt, { x: 0, y: 0 }, { ...DRESS, build: HEADS, warning: 1, shake: 1, reach: TUNE.reach, view })
  }
  spot(x, z) { return this.pipe.locate(x, z, this.stage.focus) }
}

let hall
window.open_ = () => { hall = new Hall(document.querySelector('canvas')) }

/** Each look from a few sides with the hero next to it, without pixels. */
window.close = (ids, W, H, views) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: W * ids.length, height: H * views.length })
  const g = canvas.getContext('2d')
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(W, H)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40)
  const hero = new HeroView(scene)
  hero.wear(DRESS.look, DRESS.arms, HEADS)
  ids.forEach((id, i) => {
    const boss = new Figure(LOOKS[id]).addTo(scene)
    views.forEach(({ angle, at = 'rest', tall = 7, pitch = 0.2, hero: hx = -2.75 }, row) => {
      if (at === 'rest') { Object.assign(boss.now, boss.look.rest) } else playTrack(boss.look.attacks[at[0]], at[1], boss.now)
      boss.place(0, 0, angle)
      const facing = angle * 0.5
      for (let n = 0; n < 200; n++) hero.pose({ x: hx, z: 1.2, vx: 0, vz: 0, facing, loadout: classesOf(DRESS.arms), safe: 0, action: { kind: 'free' } }, n / 120, 1 / 120, 2.7)
      camera.top = tall / 2; camera.bottom = -tall / 2; camera.right = (tall * W) / H / 2; camera.left = -camera.right
      camera.updateProjectionMatrix()
      camera.position.set(-0.3, tall * 0.43 + Math.sin(pitch) * 12, Math.cos(pitch) * 12)
      camera.lookAt(-0.3, tall * 0.43, 0)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, i * W, row * H)
    })
    scene.remove(boss.root, boss.mesh)
  })
  renderer.dispose()
  return canvas.toDataURL()
}

/** One look at chosen moments, in the game's own picture. Each shot says which way it faces, what it does ('rest', 'walk' or an attack) and how far in, in seconds. */
window.inPlay = (id, W, H, shots) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: W * shots.length, height: H })
  const g = canvas.getContext('2d')
  g.imageSmoothingEnabled = false
  const game = document.querySelector('canvas')
  hall.enter(LOOKS[id])
  shots.forEach(({ facing, does = 'rest', t = 0, hero = [-2.6, -1], at = [0, -1], look = Math.PI / 4, warn = true }, i) => {
    const { boss, run } = hall
    const [x, z] = S(...at)
    const [hx, hz] = S(at[0] + hero[0], at[1] + hero[1])
    Object.assign(run.hero, { x: hx, z: hz, facing: look })
    Object.assign(boss.now, boss.look.rest)
    if (does === 'walk') boss.look.walk(boss.now, { time: 0, cycle: t, amount: 1 })
    else if (does !== 'rest') playTrack(boss.look.attacks[does], t, boss.now)
    boss.place(x, z, facing)
    hall.warn = does in ATTACKS && warn ? warning(does, x, z, facing, t) : null
    const aim = { x: hx + Math.sin(look) * 9, z: hz + Math.cos(look) * 9 }
    const view = { at: new THREE.Vector3(x, 0.6, z), height: 13 }
    hall.stage.focus.copy(view.at)
    for (let n = 0; n < 70; n++) { hall.step({ aim }); run.hero.x = hx; run.hero.z = hz; hall.draw(STEP, view) }
    const [sx, sy] = hall.spot(x, z)
    g.drawImage(game, Math.round(sx - W / 2), Math.round(sy - H * 0.83), W, H, i * W, 0, W, H)
  })
  return canvas.toDataURL()
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0)
/** The game's own red, in the shape of an attack. */
function warning(id, x, z, facing, t) {
  const { hits, warn } = ATTACKS[id]
  const wind = t / hits
  if (wind >= 1) return null
  const at = (a, w, l) => M.compose(new THREE.Vector3(x + Math.sin(facing) * a, 0.13, z + Math.cos(facing) * a), Q.setFromAxisAngle(UP, facing), new THREE.Vector3(w, 1, l))
  return (crowd) => warn.shape === 'lane' ? crowd.warn(crowd.lanes, at(0, warn.width, warn.length), wind, 1, warn.length)
    : crowd.warn(crowd.zones, at(warn.ahead, warn.reach, warn.reach), wind, 0, Math.PI)
}

// ---------------------------------------------------------------- the fights

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const dir = (r, d) => { const [x, z] = S(r, d); const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l } }
const BONE = '#ffe3ad'

/**
 * A boss that does what it is told, one thing after another, against a hero who presses real buttons in the real simulation.
 * The simulation knows nothing of the boss, so here its body is a round obstacle that is moved along, and blows on it are only shown.
 */
class Bout {
  constructor({ boss, hero, plan, play }) {
    hall.enter(LOOKS.A)
    const [x, z] = S(...boss), [hx, hz] = S(...hero)
    const face = Math.atan2(hx - x, hz - z)
    Object.assign(this, { x, z, facing: face, plan, play, at: 0, t: 0, i: 0, cycle: 0.2, want: { ...STILL }, carry: null, fade: 0, flash: 0, slid: 0 })
    Object.assign(hall.run.hero, { x: hx, z: hz, facing: face + Math.PI })
    this.solid = [0, 1, 2].map(() => ({ x: 0, z: 0, r: 0.01 }))
    hall.run.area.shape.blockers.push(...this.solid)
    hall.warn = (crowd) => { if (this.doing in ATTACKS) warning(this.doing, this.x, this.z, this.facing, this.t)?.(crowd) }
    this.stand()
    const f = hall.stage.focus
    f.set(hx * 0.75, 0, hz * 0.75)
    Object.assign(hall.boss.now, hall.boss.look.rest)
    for (let n = 0; n < 60; n++) { hall.boss.place(this.x, this.z, this.facing); hall.draw(1 / 60) }
  }
  get doing() { return this.plan[this.i][0] }
  get hero() { return hall.run.hero }
  ahead(a, side = 0) { return { x: this.x + Math.sin(this.facing) * a + Math.cos(this.facing) * side, z: this.z + Math.cos(this.facing) * a - Math.sin(this.facing) * side } }
  stand() {
    const stuck = this.doing === 'wedge' && this.t > 1.36 && this.t < 3.6
    Object.assign(this.solid[0], { x: this.x, z: this.z, r: 1.25 })
    for (const i of [1, 2]) Object.assign(this.solid[i], this.ahead(stuck ? 1.4 + i * 1.5 : 0), { r: stuck ? 0.55 : 0.01 })
  }
  turn(rate, dt) {
    const off = wrap(Math.atan2(this.hero.x - this.x, this.hero.z - this.z) - this.facing)
    this.facing += Math.max(-rate * dt, Math.min(rate * dt, off))
  }
  go(speed, dt) { this.x += Math.sin(this.facing) * speed * dt; this.z += Math.cos(this.facing) * speed * dt; this.cycle += (speed * dt) / (hall.boss.look.stride * 1.16) }

  tick(dt) {
    const { boss, run } = hall
    this.at += dt
    const input = this.play(this)
    hall.step({ aim: { x: this.x, z: this.z }, ...input })
    for (const e of run.events) if (e.type === 'sweep') this.struck()
    // Whatever freezes the hero on a hit freezes the boss as well.
    if (run.freeze > 0) return
    const was = this.t
    this.t += dt
    let [doing, lasts] = this.plan[this.i]
    lasts ??= ATTACKS[doing].lasts
    if (this.t >= lasts && this.i < this.plan.length - 1) {
      this.carry = { ...boss.now }
      this.fade = 0.25
      this.i++
      this.t = 0
      doing = this.doing
    }
    const { t, want } = this
    const { look } = boss
    if (doing === 'stand' || doing === 'walk') {
      Object.assign(want, look.rest)
      this.turn(this.i ? Math.min(2.4, t * 2) : 2.4, dt)
      if (doing === 'walk') this.go(2.1, dt)
      look.walk(want, { time: this.at, cycle: this.cycle, amount: doing === 'walk' ? 1 : 0 })
    } else {
      playTrack(look.attacks[doing], t, want)
      this[doing](t, was, dt)
    }
    // The head stays on the hero for as long as the body can bear it.
    const off = wrap(Math.atan2(this.hero.x - this.x, this.hero.z - this.z) - this.facing)
    want.look += Math.max(-0.7, Math.min(0.7, off)) * (doing === 'wedge' && t > 1.3 ? 0.2 : 0.8)
    // What was left over from the last thing it did fades out, as it does for every enemy.
    this.fade = Math.max(0, this.fade - dt)
    if (t === 0 && this.carry) for (const k in this.carry) this.carry[k] -= want[k]
    const left = this.carry ? smooth(this.fade / 0.25) : 0
    for (const k in want) boss.now[k] = want[k] + (left ? this.carry[k] * left : 0)
    this.stand()
  }
  knock(t, was, dt) {
    if (t < 0.7) this.turn(2, dt)
    if (was < 1.2 && t >= 1.2) {
      const p = this.ahead(1.9)
      this.thud(p.x, p.z, 1)
      hall.stage.ring(this.x, this.z, 5.4, BONE)
      hall.stage.ring(this.x, this.z, 4.4, hall.boss.look.colors.glow)
      for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; hall.stage.burst(this.x + Math.sin(a) * 4, 0.15, this.z + Math.cos(a) * 4, 4, '#7a5648', 3.4, Math.sin(a), Math.cos(a), 0.22) }
    }
  }
  charge(t, was, dt) {
    const { want } = this
    if (t < 0.84) this.turn(3, dt)
    for (const at of [0.58, 0.84]) if (was < at && t >= at) { const p = this.ahead(-0.8, -0.75); hall.stage.burst(p.x, 0.1, p.z, 10, '#7a5648', 3, -Math.sin(this.facing) * 1.4, -Math.cos(this.facing) * 1.4, 0.2) }
    const run = t - 1.14
    if (run > 0 && run < 1.0) {
      const speed = run < 0.7 ? 9.9 : 9.9 * (1 - (run - 0.7) / 0.3) ** 2
      const before = Math.floor(this.cycle * 2)
      this.go(speed, dt)
      this.cycle -= (speed * dt) / (hall.boss.look.stride * 1.16) * 0.12
      if (run < 0.8) {
        // Long bounding strides under the leaning door.
        for (const [f, off] of [['fr', 0], ['fl', 0.5]]) {
          const u = (this.cycle + off) % 1, down = u < 0.42, k = down ? u / 0.42 : (u - 0.42) / 0.58, w = 1 - clamp01((run - 0.68) / 0.12)
          want[`${f}z`] += (down ? 0.85 - 1.9 * k : -1.05 + 1.9 * smooth(k)) * w
          want[`${f}y`] += down ? 0 : Math.sin(Math.PI * k) * 0.5 * w
        }
        const c = this.cycle * Math.PI * 4
        want.hipY += Math.sin(c) * 0.09; want.lean += Math.sin(c + 1) * 0.05; want.dy += Math.sin(c + 0.6) * 0.07 + 0.08
        want.roll += Math.sin(c / 2) * 0.07
        if (Math.floor(this.cycle * 2) !== before) { hall.stage.burst(this.x, 0.1, this.z, 12, '#7a5648', 3.2, -Math.sin(this.facing), -Math.cos(this.facing), 0.22); hall.stage.jolt(0.14) }
      } else hall.stage.burst(this.ahead(1.6).x, 0.1, this.ahead(1.6).z, 2, '#7a5648', 2.6, Math.sin(this.facing), Math.cos(this.facing), 0.2)
    }
  }
  wedge(t, was, dt) {
    if (t < 0.8) {
      this.turn(3.4, dt)
      // It shuffles in or out, so that the mark stays on the hero until it stops.
      const gap = far(this, this.hero) - ATTACKS.wedge.warn.ahead
      this.go(Math.max(-2.4, Math.min(2.4, gap * 6)), dt)
    }
    if (was < 1.36 && t >= 1.36) {
      const p = this.ahead(4.4)
      this.thud(p.x, p.z, 0.8)
      const q = this.ahead(3)
      hall.stage.next(hall.stage.scars, q.x, 0.12, q.z, 2, hall.boss.look.colors.glow, 2)
    }
    for (const at of [1.95, 2.65, 3.35]) if (was < at && t >= at) { const p = this.ahead(4.6); hall.stage.burst(p.x, 0.2, p.z, 9, '#7a5648', 2.6, 0, 0, 0.18); hall.stage.jolt(0.05) }
  }
  thud(x, z, size) {
    const { stage } = hall
    stage.next(stage.scars, x, 0.12, z, 3.6 * size, hall.boss.look.colors.glow, 1)
    stage.ring(x, z, 3 * size, BONE)
    stage.burst(x, 0.2, z, 40 * size, '#7a5648', 7, 0, 0, 0.26)
    stage.burst(x, 0.2, z, 16 * size, BONE, 6, 0, 0, 0.12)
    stage.light(x, z, BONE, 50 * size)
    stage.jolt(0.62 * size)
  }
  /** The hero's blade came through. From the front the door takes it. */
  struck() {
    const { hero } = this
    const [dx, dz] = [this.x - hero.x, this.z - hero.z]
    const far = Math.hypot(dx, dz)
    if (far > 4.1) return
    const off = Math.abs(wrap(Math.atan2(-dx, -dz) - this.facing))
    const open = (this.doing === 'wedge' && this.t > 1.36) || (this.doing === 'knock' && this.t > 1.2) || off > 1.25
    const on = { x: this.x - (dx / far) * 1.05, z: this.z - (dz / far) * 1.05, dx: dx / far, dz: dz / far, id: -1, foe: 'brute', blow: hero.action.n === 1 ? 'back' : 'cut' }
    if (!open) return hall.stage.show([{ type: 'block', ...on, x: this.x - (dx / far) * 1.9, z: this.z - (dz / far) * 1.9 }])
    hall.stage.show([{ type: 'hit', ...on }])
    this.flash = 1
    hall.run.freeze = 0.055
  }
  draw(dt) {
    const { boss } = hall
    this.flash *= Math.exp(-dt * 12)
    boss.place(this.x + Math.sin(this.at * 120) * 0.05 * this.flash, this.z, this.facing)
    boss.lights.uBright.value = 0.95 + this.flash * 1.6
    hall.draw(dt)
  }
}

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const to = (a, b) => { const l = far(a, b) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l } }
/** Goes round the boss to one of its flanks, then strikes for as long as it is told to. */
const punish = (b, side, along = -0.2) => {
  const spot = b.ahead(along, side * 2.5)
  return far(b.hero, spot) > 0.5 && far(b.hero, b) > 2.75 ? { move: to(b.hero, spot) } : { attack: true }
}

const BOUTS = {
  // Two blows ring off the door. Then it lifts the door, and the hero dashes out of the ring and comes back in.
  knock: { boss: [1.4, 0.4], hero: [-1.6, -0.9], long: 5.2, plan: [['stand', 0.95], ['knock'], ['stand', 9]], play(b) {
    if (b.doing === 'stand' && b.i === 0) return { attack: b.at > 0.12 && b.at < 0.5 }
    if (b.doing !== 'knock') return b.t < 0.7 ? { move: dir(-0.2, -1) } : {}
    if (b.t < 0.72) return {}
    if (b.t < 1.02) return { move: dir(0.12, -1), dash: b.t < 0.76 }
    if (b.t < 1.22) return {}
    if (b.t > 2.12) return {}
    return punish(b, 1, -0.9)
  } },
  // It squares up behind the door from across the hall. The hero steps out of the lane, lets it pass, and catches it from behind.
  charge: { boss: [-6.4, -0.4], hero: [2.2, -1.2], long: 5, plan: [['walk', 0.7], ['charge'], ['stand', 9]], play(b) {
    if (b.doing === 'walk') return {}
    if (b.doing === 'charge') {
      if (b.t < 0.72) return {}
      if (b.t < 1.24) return { move: dir(-0.12, -1) }
      if (b.t < 1.62) return {}
      return far(b.hero, b) > 2.7 ? { move: to(b.hero, b.ahead(-1)) } : { attack: b.t < 3 }
    }
    return b.t < 0.7 ? { move: dir(-0.8, -0.6) } : {}
  } },
  // The mark follows the hero and stops. One step out of it, and the door is stuck in the floor.
  wedge: { boss: [-3.6, 0.6], hero: [0.4, 0.2], long: 6, plan: [['stand', 0.4], ['wedge'], ['stand', 9]], play(b) {
    if (b.doing === 'stand') return b.i ? (b.t < 0.5 ? { move: dir(0.6, -0.8) } : {}) : {}
    if (b.t > 0.1 && b.t < 0.62) return { move: { x: dir(-0.1, -1).x * 0.55, z: dir(-0.1, -1).z * 0.55 } }
    if (b.t < 0.9) return {}
    if (b.t < 1.36) return { move: dir(0.35, -1) }
    if (b.t < 3.55) return punish(b, -1)
    return { move: dir(0.5, -1), dash: b.t < 3.62 }
  } },
}

window.clip = async (id, fps = 60) => {
  const { long, ...rest } = BOUTS[id]
  const bout = new Bout(rest)
  const game = document.querySelector('canvas')
  const film = new Film(game.width, game.height, fps)
  for (let n = 0; n < long * fps; n++) {
    for (let k = 0; k < 120 / fps; k++) bout.tick(STEP)
    bout.draw(1 / fps)
    await film.add(game)
  }
  return film.done()
}
/** The same fight as a sheet of moments, to judge its poses by. */
window.strip = (id, times, cols, W, H) => {
  let slip = [0]
  const canvas = Object.assign(document.createElement('canvas'), { width: W * cols, height: H * Math.ceil(times.length / cols) })
  const g = canvas.getContext('2d')
  const game = document.querySelector('canvas')
  const bout = new Bout(BOUTS[id])
  g.font = '16px monospace'
  g.fillStyle = '#fff'
  let n = 0
  times.forEach((time, i) => {
    for (; n < time * 60; n++) { bout.tick(STEP); bout.tick(STEP); bout.draw(1 / 60)
      for (const k of ['foreL', 'foreR']) {
        const at = hall.boss.joint('door').worldToLocal(hall.boss.spot(k, 0, 0, 1.02))
        const off = Math.abs(at.z + 0.27)
        if (off > slip[0] && (k === 'foreL' || hall.boss.now.grip > 0.98)) slip = [off, k, bout.doing, bout.t.toFixed(2)]
      }
    }
    const [x, y] = hall.spot((bout.x + bout.hero.x) / 2, (bout.z + bout.hero.z) / 2)
    const [cx, cy] = [(i % cols) * W, Math.floor(i / cols) * H]
    g.drawImage(game, Math.round(x - W / 2), Math.round(y - H * 0.66), W, H, cx, cy, W, H)
    g.fillText(`${time.toFixed(2)}  ${bout.doing} ${bout.t.toFixed(2)}`, cx + 8, cy + 18)
  })
  console.log(`${id}: a hand comes off the door by at most ${slip[0].toFixed(2)} m, ${slip.slice(1).join(' ')}`)
  return canvas.toDataURL()
}

/** The page Aidan chooses from: a column for each look, close up and then in play. */
window.page_ = async (big, play, W, CLOSE, PLAY) => {
  const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i }
  const [gap, name] = [4, 46]
  const canvas = Object.assign(document.createElement('canvas'), { width: W * 3 + gap * 2, height: name + (CLOSE + gap) * 2 + (PLAY + gap) * 3 })
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, canvas.width, canvas.height)
  const near = await load(big)
  g.fillStyle = '#e4c588'
  g.font = '26px monospace'
  for (const [i, id] of ['A', 'B', 'C'].entries()) {
    const x = i * (W + gap)
    g.fillText(`${id}   ${LOOKS[id].name.toUpperCase()}`, x + 16, 32)
    for (const row of [0, 1]) g.drawImage(near, i * W, row * CLOSE, W, CLOSE, x, name + row * (CLOSE + gap), W, CLOSE)
    const shots = await load(play[i])
    for (const row of [0, 1, 2]) g.drawImage(shots, row * W, 0, W, PLAY, x, name + 2 * (CLOSE + gap) + row * (PLAY + gap), W, PLAY)
  }
  return canvas.toDataURL()
}
