// Runs in the page. The Doorkeeper's looks close up and in the real game picture, and its attacks played against a scripted hero.
import * as THREE from 'three'
import { ATTACKS, Figure, LOOKS, outline } from '../src/render/boss'
import { blend, playTrack, STILL } from '../src/render/boss/figure'
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { HeroView } from '../src/render/hero'
import { DANGER } from '../src/render/materials'
import { Pipeline } from '../src/render/pipeline'
import { smooth } from '../src/render/rig'
import { Stage } from '../src/render/stage'
import { S } from '../src/render/view'
import { WORLDS } from '../src/render/worlds'
import { ARENAS } from '../src/sim/arenas'
import { newRun, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { film } from './mp4.js'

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

/** Each look from four sides with the hero next to it, without pixels. */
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
    views.forEach(({ angle, at = 'rest', tall = 5.4, pitch = 0.2, hero: hx = -2.3 }, row) => {
      if (at === 'rest') { Object.assign(boss.now, boss.look.rest) } else playTrack(boss.look.attacks[at[0]], at[1], boss.now)
      boss.place(0, 0, angle)
      const facing = angle * 0.5
      for (let n = 0; n < 200; n++) hero.pose({ x: hx, z: 1.2, vx: 0, vz: 0, facing, loadout: classesOf(DRESS.arms), safe: 0, action: { kind: 'free' } }, n / 120, 1 / 120, 2.7)
      camera.top = tall / 2; camera.bottom = -tall / 2; camera.right = (tall * W) / H / 2; camera.left = -camera.right
      camera.updateProjectionMatrix()
      camera.position.set(-0.3, 1.9 + Math.sin(pitch) * 12, Math.cos(pitch) * 12)
      camera.lookAt(-0.3, tall * 0.43, 0)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, i * W, row * H)
    })
    scene.remove(boss.root, boss.mesh)
  })
  renderer.dispose()
  return canvas.toDataURL()
}

/** One look at chosen moments, in the game's own picture. `shots` is [facing, attack or 'rest' or 'walk', seconds, hero place]. */
window.inPlay = (id, W, H, shots, zoom = 1) => {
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
    const [w, h] = [W / zoom, H / zoom]
    g.drawImage(game, Math.round(sx - w / 2), Math.round(sy - h * 0.74), w, h, i * W, 0, W, H)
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
void DANGER; void blend; void STILL; void smooth; void film
