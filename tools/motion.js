// Runs in the page. Plays the ways the hero can move side by side: now, A and B. Goes when the trial does.
import * as THREE from 'three'
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { motion } from '../src/render/motions'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { newRun, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { OPEN } from '../test/open.ts'
import { Film } from './mp4.js'

const WAYS = ['now', 'a', 'b']
const NAMES = { now: 'NOW', a: 'A', b: 'B' }
const TUNE = defaultTune()
const K = Math.SQRT1_2
/** What each way on the screen is on the ground, as the player steers. */
const TO = { right: [K, -K], left: [-K, K], up: [-K, -K], down: [K, K], none: [0, 0] }
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

class Take {
  constructor(way, [w, h] = [640, 360]) {
    this.way = way
    this.canvas = document.body.appendChild(Object.assign(document.createElement('canvas'), { style: `width:${w}px;height:${h}px` }))
    this.pipe = new Pipeline(this.canvas)
    this.stage = new Stage(this.pipe, OPEN.world, () => {})
  }
  /** Puts the hero down, standing. `from` is where, along the screen and up it, and `foes` are placed from the hero, ahead and to the side. */
  begin({ set = 'leather', weapon = 'worn', gun = 'old', heads = 6.24, face = 'right', from = [0, 0], foes = [], hp = 40, sight, height = 13, wait = 1.2 }) {
    Math.random = seeded(7)
    Object.assign(this, { sight, look: outfit(set).look, arms: { weapon, gun }, heads, aim: face })
    this.run = newRun({ ...OPEN }, 3, TUNE, classesOf(this.arms))
    this.run.groups[0].t = 1e9
    const [r, u, d] = [TO.right, TO.up, TO[face]]
    const [x, z] = [r[0] * from[0] + u[0] * from[1], r[1] * from[0] + u[1] * from[1]]
    Object.assign(this.run.heroes[0], { x, z, vx: 0, vz: 0, facing: Math.atan2(...d), hp: 1e6, safe: 0 })
    this.run.foes = foes.map(([a, s, kind = 'husk'], i) => ({ id: 900 + i, group: 0, kind, x: x + d[0] * a - d[1] * s, z: z + d[1] * a + d[0] * s, vx: 0, vz: 0, facing: Math.atan2(-d[0], -d[1]), hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i * 1.7, action: { kind: 'move', t: 0 } }))
    this.still = this.run.foes.map((f) => ({ ...f }))
    motion.way = this.way
    this.stage.enter(this.run.area, this.run.heroes[0])
    this.watch(height)
    // Out of the last take without a trace: the cloak hangs afresh and the pose settles.
    this.run.heroes[0].x += 60
    this.draw(0.05)
    this.run.heroes[0].x = x
    this.play({}, wait)
  }
  /** One step of play. `move` and `aim` are ways on the screen. */
  step({ move = 'none', aim, ...input } = {}) {
    motion.way = this.way
    const h = this.run.heroes[0]
    if (aim) this.aim = aim
    else if (move !== 'none') this.aim = move
    const [x, z] = TO[this.aim]
    h.ammo = 8
    step(this.run, [{ goto: null, attack: false, shoot: false, dash: false, ...input, move: { x: TO[move][0], z: TO[move][1] }, aim: { x: h.x + x * 90, z: h.z + z * 90 } }], TUNE)
    // Enemies here are only something to hit: they stand where they are, and give way to the hero.
    for (const f of this.run.foes) {
      const s = this.still.find((o) => o.id === f.id)
      const gap = Math.hypot(s.x - h.x, s.z - h.z)
      if (gap < 1.7) Object.assign(s, { x: h.x + ((s.x - h.x) / gap) * 1.7, z: h.z + ((s.z - h.z) / gap) * 1.7 })
      Object.assign(f, { action: { kind: 'move', t: 0 }, x: s.x, z: s.z, facing: s.facing })
    }
    this.stage.show(this.run.events)
  }
  draw(dt) {
    motion.way = this.way
    this.stage.draw(this.run, dt, { x: 0, y: 0 }, { kits: [{ look: this.look, arms: this.arms }], build: this.heads, tune: { ...TUNE, warning: 1, shake: this.shake ?? 0 }, view: this.view, sight: this.sight ? { x: this.run.heroes[0].x + TO[this.aim][0] * this.sight, z: this.run.heroes[0].z + TO[this.aim][1] * this.sight } : null })
  }
  play(input, seconds) {
    for (let i = 1, n = Math.round(seconds / STEP); i <= n; i++) { this.step(input); if (i % 4 === 0) this.draw(STEP * 4) }
  }
  /** Looks at a place, `height` world units from top to bottom: the hero, unless told where. */
  watch(height, up = 0.95, at = this.run.heroes[0]) {
    this.view = { at: new THREE.Vector3(at.x, up, at.z), height }
    this.pipe.zoom(height)
    this.stage.focus.copy(this.view.at)
  }
  get busy() { return this.run.heroes[0].action.kind === 'swing' }
}
const takes = {}
const take = (way) => (takes[way] ??= new Take(way))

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
/** What the player does at a moment of a list of [seconds, input]. */
const at = (acts, s) => { for (const [long, input] of acts) if ((s -= long) < -1e-6) return input; return {} }

/** Rows of frames for judging. `acts` is what the player does, and frames start `skip` seconds in and are `gap` apart. */
window.rows = (list) => {
  const { cols = 12, w = 220, h = 220 } = list[0]
  const [canvas, g] = board(cols * w, list.length * h)
  list.forEach(({ way, acts, skip = 0, gap = 1 / 15, close = 4.2, scale = 1, up, note = '', ...how }, row) => {
    const t = take(way)
    t.begin(how)
    let n = 0
    for (let c = 0; c < cols; c++) {
      for (const end = Math.round((skip + c * gap) / STEP); n <= end; n++) { t.step(at(acts, n * STEP)); if (n % 2) t.draw(STEP * 2) }
      t.watch(close, up)
      t.draw(0)
      copy(g, t, c * w, row * h, w, h, scale, 0.53)
      const a = t.run.heroes[0].action
      label(g, `${c ? '' : `${NAMES[way]} ${note} `}${a.kind === 'swing' ? `${a.n + 1}:${a.t.toFixed(2)}` : ''}${t.run.heroes[0].held > 0 ? ' HELD' : ''}`, c * w + 5, row * h + 18, 14)
    }
  })
  return canvas.toDataURL()
}

/** A third of the film is half as high as a screen, so half of what the game shows is as large as it is there. */
const GAME = 6.5
/** The film: everything at the size it has on a full screen of the game first, then close up. `acts` is what the player does, and `slow` how many times slower it is shown. */
const SCENES = [
  { title: 'Run, turn, turn back, stop', height: GAME, acts: [[1, {}], [1.1, { move: 'right' }], [0.7, { move: 'down' }], [1, { move: 'left' }], [1.2, {}]] },
  { title: 'Three hits, standing', height: GAME, foes: [[2.5, 0]], acts: [[0.7, {}], [1.65, { attack: true }], [1, {}]] },
  { title: 'Three hits out of a run', height: GAME, foes: [[8, 0]], acts: [[0.3, {}], [0.85, { move: 'right' }], [1.65, { attack: true }], [1, {}]] },
  { title: 'Sideways and backwards, shooting', height: GAME, face: 'down', acts: [[0.3, { shoot: true }], [1.1, { shoot: true, move: 'right' }], [1.1, { shoot: true, move: 'left' }], [1.1, { shoot: true, move: 'up' }], [0.6, {}]] },
  { title: 'At rest', height: 3.9, acts: [[3.6, {}]] },
  { title: 'At rest, with an enemy near', height: 3.9, face: 'down', foes: [[5, 0]], acts: [[3, {}]] },
  { title: 'Start, run, stop', height: 3.9, acts: [[0.4, {}], [1.5, { move: 'right' }], [1.1, {}]] },
  { title: 'Start, run, stop, at a third of the speed', height: 3.9, slow: 3, acts: [[0.1, {}], [0.9, { move: 'right' }], [0.6, {}]] },
  { title: 'Three hits', height: 5, acts: [[0.4, {}], [1.65, { attack: true }], [0.9, {}]] },
  { title: 'Three hits, at a third of the speed', height: 5, slow: 3, acts: [[0.1, {}], [1.65, { attack: true }], [0.6, {}]] },
  { title: 'One hit out of a run, at a third of the speed', height: 5, slow: 3, acts: [[0.3, { move: 'right' }], [0.03, { move: 'right', attack: true }], [0.8, { move: 'right' }]] },
  { title: 'Sideways, at half speed', height: 5, face: 'down', slow: 2, acts: [[0.2, { shoot: true }], [1.1, { shoot: true, move: 'right' }]] },
]
window.film = async (from = 0, to = SCENES.length) => {
  const [W, H, FPS] = [1080, 540, 60]
  const film = new Film(W, H * 3, FPS, 6e6)
  const [canvas, g] = board(W, H * 3)
  const all = WAYS.map((way) => new Take(way, [W, H]))
  for (const { title, acts, height, slow = 1, ...how } of SCENES.slice(from, to)) {
    const long = acts.reduce((n, [s]) => n + s, 0)
    const steps = 1 / FPS / STEP / slow
    for (const t of all) t.begin({ ...how, height })
    // The simulation goes in whole steps, so slowed down it holds some frames and the drawing goes on in between.
    for (let f = 0, n = 0; f < long * FPS * slow; f++) {
      const due = Math.floor((f + 1) * steps + 1e-6)
      all.forEach((t, i) => {
        for (let k = n; k < due; k++) t.step(at(acts, k * STEP))
        t.watch(height)
        t.draw((due - n) * STEP)
        copy(g, t, 0, i * H, W, H, t.canvas.width / W)
        label(g, NAMES[t.way], 24, i * H + 52, 40)
      })
      n = due
      label(g, title, 130, 48, 28)
      await film.add(canvas)
    }
  }
  return film.done()
}

/** The same in still frames, now, A and B under each other. */
window.sheet = () => {
  const run = { move: 'right' }
  const kinds = [
    ['at rest', { acts: [[9, {}]], gap: 0.32 }],
    ['starting', { acts: [[0.2, {}], [9, run]], skip: 0.19, gap: 0.035 }],
    ['one stride', { acts: [[9, run]], skip: 1, gap: 0.054 }],
    ['stopping', { acts: [[1, run], [9, {}]], skip: 0.97, gap: 0.045 }],
    ['three hits', { acts: [[0.2, {}], [9, { attack: true }]], skip: 0.23, gap: 0.075, close: 4.4 }],
    ['a hit out of a run', { acts: [[0.7, run], [0.03, { ...run, attack: true }], [9, run]], skip: 0.69, gap: 0.045, close: 4.4 }],
  ]
  return window.rows(kinds.flatMap(([note, how]) => WAYS.map((way) => ({ way, note, close: 3.7, cols: 12, w: 220, h: 215, ...how }))))
}
