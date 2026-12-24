// Runs in the page. Plays the sword's cuts and stances three ways side by side: now, A and B. Goes when the trial does.
import * as THREE from 'three'
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { ARENAS } from '../src/sim/arenas'
import { newRun, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { trial, WEAPONS } from '../src/sim/weapons'
import { Film } from './mp4.js'

const FEELS = ['now', 'a', 'b']
const NAMES = { now: 'NOW', a: 'A', b: 'B' }
const TUNE = defaultTune()
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
const K = Math.SQRT1_2
const FACING = { right: [K, -K], away: [-K, -K], left: [-K, K], near: [K, K], front: [1, 0.15], side: [0.15, -1] }
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

class Take {
  constructor(feel, [w, h] = [640, 360]) {
    this.feel = feel
    this.canvas = document.body.appendChild(Object.assign(document.createElement('canvas'), { style: `width:${w}px;height:${h}px` }))
    this.pipe = new Pipeline(this.canvas)
    this.stage = new Stage(this.pipe, 'crypt', () => {})
    this.size = [w, h]
  }
  begin({ set = 'leather', weapon = 'worn', gun = 'old', heads = 6.24, facing = 'right', foes = [], hp = 3, still = false, close = 0, ahead = 0, settle = 1.2 }) {
    trial.feel = this.feel
    Math.random = seeded(7)
    const { look } = outfit(set)
    const arms = { weapon, gun }
    const [dx, dz] = FACING[facing]
    Object.assign(this, { look, arms, heads, still, d: [dx, dz], close })
    const [x, z] = [2.7, 3.5]
    this.home = { x, z }
    this.run = newRun({ ...ARENAS.crypt }, 3, TUNE, classesOf(arms))
    this.run.groups[0].t = 1e9
    Object.assign(this.run.hero, { x, z, facing: Math.atan2(dx, dz), hp: 1e6 })
    this.foes = foes.map(([a, s, kind = 'husk'], i) => ({ id: 900 + i, group: 0, kind, x: x + dx * a - dz * s, z: z + dz * a + dx * s, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp, flash: 0, wait: 1e9, phase: i * 1.7, action: { kind: 'move', t: 0 } }))
    this.run.foes = this.foes.map((f) => ({ ...f }))
    this.view = { at: new THREE.Vector3(x + dx * ahead, close ? 1 : 0.8, z + dz * ahead), height: close || 13 }
    this.pipe.zoom(this.view.height)
    this.stage.focus.copy(this.view.at)
    // Out of the last take without a trace: the cloak hangs afresh and the pose settles.
    this.run.hero.x += 60
    this.draw(0.05)
    this.run.hero.x = x
    this.still = true
    this.play(settle, {}, 2)
    this.still = still
  }
  step(input = {}) {
    trial.feel = this.feel
    const { x, z } = this.run.hero
    step(this.run, { ...IDLE, aim: { x: x + this.d[0] * 90, z: z + this.d[1] * 90 }, ...input }, TUNE)
    if (this.still) this.run.foes.forEach((f, i) => { const { x, z, facing } = this.foes[i]; Object.assign(f, { x, z, facing }) })
    this.stage.show(this.run.events)
  }
  draw(dt) {
    trial.feel = this.feel
    this.stage.draw(this.run, dt, { x: 0, y: 0 }, { look: this.look, arms: this.arms, build: this.heads, warning: 1, shake: 1, reach: TUNE.reach, view: this.view })
  }
  play(seconds, input, every = 2) {
    for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) { this.step(input); if (i % every === every - 1) this.draw(STEP * every) }
  }
  get hero() { return this.stage.hero }
}
const takes = {}
const take = (feel) => (takes[feel] ??= new Take(feel))

const label = (g, text, x, y, size = 22) => {
  g.font = `bold ${size}px sans-serif`
  g.lineWidth = size / 5
  g.strokeStyle = '#000'
  g.strokeText(text, x, y)
  g.fillStyle = '#fff'
  g.fillText(text, x, y)
}
/** Copies the part of the picture round its middle, `scale` times as large. */
const copy = (g, t, x, y, w, h, scale, up = 0.5) => {
  const [W, H] = [t.canvas.width, t.canvas.height]
  const [sw, sh] = [w / scale, h / scale]
  g.imageSmoothingEnabled = false
  g.drawImage(t.canvas, Math.round(W / 2 - sw / 2), Math.round(H / 2 - sh * up), sw, sh, x, y, w, h)
}
const board = (w, h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
  const g = canvas.getContext('2d')
  g.fillStyle = '#0d0f14'
  g.fillRect(0, 0, w, h)
  return [canvas, g]
}

/** Rows of frames for judging: each row is a take, each column a frame `gap` seconds after the last. */
window.strip = (rows, { cols = 12, gap = 1 / 60, w = 200, h = 200, scale = 1, from = 0 }) => {
  const [canvas, g] = board(cols * w, rows.length * h)
  rows.forEach(({ feel, input = {}, ...how }, row) => {
    const t = take(feel)
    t.begin(how)
    const { attack = 0, ...rest } = input
    let left = attack
    const n = Math.round(gap / STEP)
    const press = () => {
      const a = t.run.hero.action
      if (left && (a.kind === 'free' || (a.kind === 'swing' && a.t > 0.5 && a.n < attack - 1))) return true
      return false
    }
    const go = (count) => { for (let i = 0; i < count; i++) { const was = t.run.hero.action; t.step({ ...rest, attack: press() }); if (t.run.hero.action !== was && t.run.hero.action.kind === 'swing') left--; if (i % 2 || count === 1) t.draw(STEP * Math.min(2, count)) } }
    go(Math.round(from / STEP))
    for (let c = 0; c < cols; c++) {
      go(n)
      copy(g, t, c * w, row * h, w, h, scale)
      const a = t.run.hero.action
      label(g, a.kind === 'swing' ? `${a.n + 1}: ${Math.round(a.t * WEAPONS[t.run.hero.loadout.weapon].swings[a.n].time * 1000)}${t.run.freeze > 0 ? ' HELD' : ''}` : a.kind, c * w + 5, row * h + 16, 13)
      if (!c) label(g, `${feel} ${how.set ?? ''} ${how.weapon ?? ''}`, 5, row * h + h - 8, 14)
    }
  })
  return canvas.toDataURL()
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion()
/** Where the blade is and what the body is doing, as numbers. */
window.measure = (feel, how, input, frames) => {
  const t = take(feel)
  t.begin(how)
  const out = []
  let left = input.attack ?? 0
  const L = t.hero.joints
  const long = classesOf(t.arms).weapon === 'heavy' ? 2.15 : 1.9
  const seg = (a, b, c, d) => { // the shortest way between two stretches of line, by looking along both
    let best = 9
    const p = new THREE.Vector3(), q = new THREE.Vector3()
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 8; j++) best = Math.min(best, p.lerpVectors(a, b, i / 24).distanceTo(q.lerpVectors(c, d, j / 8)))
    return best
  }
  for (let i = 0; i < frames; i++) {
    for (let k = 0; k < 2; k++) {
      const a = t.run.hero.action
      const attack = left > 0 && (a.kind === 'free' || (a.kind === 'swing' && a.t > 0.5))
      t.step({ ...input, attack })
      if (t.run.hero.action !== a && t.run.hero.action.kind === 'swing') left--
    }
    t.draw(STEP * 2)
    const hand = L.hand.position.clone(), dir = V.set(0, 0, 1).applyQuaternion(L.hand.getWorldQuaternion(Q).premultiply(t.hero.root.quaternion.clone().invert())).clone()
    const tip = hand.clone().addScaledVector(dir, long)
    const legs = ['L', 'R'].map((s) => {
      const hip = L[`thigh${s}`].position.clone(), knee = L[`shin${s}`].position.clone(), foot = L[`foot${s}`].position.clone()
      return Math.min(seg(hand, tip, hip, knee), seg(hand, tip, knee, foot))
    })
    const a = t.run.hero.action
    const p = t.hero.pose_
    out.push({ kind: a.kind, n: a.n, ms: a.kind === 'swing' ? Math.round(a.t * WEAPONS[t.run.hero.loadout.weapon].swings[a.n].time * 1000) : 0, held: t.run.freeze > 0, tip: tip.toArray(), hand: hand.toArray(), leg: Math.min(...legs), hips: p.hipYaw, chest: p.hipYaw + p.twist, hipY: p.hipY, slip: t.hero.slip, x: t.run.hero.x })
  }
  return out
}
window.Film = Film
Object.assign(window, { take, copy, label, board, FEELS, NAMES })
