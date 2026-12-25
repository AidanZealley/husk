// Runs in the page. Plays the ways the hero can move side by side: now, A and B, or how B rests from every side and what each sword does there. Goes when the trial does.
import * as THREE from 'three'
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { motion } from '../src/render/motions'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { ARENAS } from '../src/sim/arenas'
import { begin, enter } from '../src/sim/dive'
import { newRun, STEP } from '../src/sim/run'
import { open } from '../src/sim/space'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { OPEN } from '../test/open.ts'
import { Film } from './mp4.js'

const WAYS = ['now', 'a', 'b']
const NAMES = { now: 'NOW', a: 'A', b: 'B', b15: '15°', b25: '25°', b35: '35°' }
/** Sets the page to one of them. The number is how far down the blade points at rest. */
const choose = (id) => Object.assign(motion, id[0] === 'b' ? { way: 'b', low: Number(id.slice(1) || 25) } : { way: id })
const AREAS = { open: OPEN, crypt: ARENAS.crypt }
const TUNE = defaultTune()
const K = Math.SQRT1_2
/** What each way on the screen is on the ground, as the player steers. */
const TO = { right: [K, -K], left: [-K, K], up: [-K, -K], down: [K, K], upright: [0, -1], upleft: [-1, 0], downleft: [0, 1], downright: [1, 0], none: [0, 0] }
const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

class Take {
  constructor(way, [w, h] = [640, 360], place = 'open') {
    Object.assign(this, { way, area: AREAS[place] })
    this.canvas = document.body.appendChild(Object.assign(document.createElement('canvas'), { style: `width:${w}px;height:${h}px` }))
    this.pipe = new Pipeline(this.canvas)
    this.stage = new Stage(this.pipe, this.area.world, () => {})
  }
  /** Puts the hero down, standing. `from` is where, along the screen and up it, and `foes` are placed from the hero, ahead and to the side. */
  begin({ set = 'leather', weapon = 'worn', gun = 'old', heads = 6.24, face = 'right', from = [0, 0], foes = [], hp = 40, sight, height = 13, wait = 1.2, come = 0, loose = false, off, sig }) {
    Math.random = seeded(7)
    Object.assign(this, { come, loose, sight, look: outfit(set).look, arms: { weapon, gun }, heads, aim: face })
    this.run = newRun({ ...this.area }, 3, TUNE, { ...classesOf(this.arms), ...(off && { off: { kind: 'spell', spell: off[0], level: off[1] } }), ...(sig && { signature: sig }) })
    this.run.groups = this.run.groups.map((_, i) => (i ? { kind: 'clear' } : { kind: 'lull', wave: 1, t: 1e9 }))
    const [r, u, d] = [TO.right, TO.up, TO[face]]
    const [x, z] = [r[0] * from[0] + u[0] * from[1], r[1] * from[0] + u[1] * from[1]]
    Object.assign(this.run.heroes[0], { x, z, vx: 0, vz: 0, facing: Math.atan2(...d), hp: 1e6, safe: 0 })
    this.run.foes = foes.map(([a, s, kind = 'husk'], i) => ({ id: 900 + i, group: 0, kind, x: x + d[0] * a - d[1] * s, z: z + d[1] * a + d[0] * s, vx: 0, vz: 0, facing: Math.atan2(-d[0], -d[1]), hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i * 1.7, action: { kind: 'move', t: 0 } }))
    this.still = this.run.foes.map((f) => ({ ...f }))
    choose(this.way)
    this.stage.enter(this.run.area, this.run.heroes[0])
    this.watch(height)
    // Out of the last take without a trace: the cloak hangs afresh and the pose settles.
    this.run.heroes[0].x += 60
    this.draw(0.05)
    this.run.heroes[0].x = x
    this.play({}, wait)
  }
  /** One step of play. `move` and `aim` are ways on the screen. */
  step({ move = 'none', aim, hurt, far, ...input } = {}) {
    choose(this.way)
    const h = this.run.heroes[0]
    if (aim) this.aim = aim
    else if (move !== 'none') this.aim = move
    const [x, z] = TO[this.aim]
    h.ammo = 8
    if (hurt) h.action = { kind: 'hurt', t: 0 }
    step(this.run, [{ goto: null, attack: false, shoot: false, dash: false, ...input, move: { x: TO[move][0], z: TO[move][1] }, aim: { x: h.x + x * (far ?? 90), z: h.z + z * (far ?? 90) } }], TUNE)
    // Enemies here are only something to hit: they stand where they are, and give way to the hero.
    if (!this.loose) for (const f of this.run.foes) {
      const s = this.still.find((o) => o.id === f.id)
      const gap = Math.hypot(s.x - h.x, s.z - h.z)
      if (gap > 4.2) Object.assign(s, { x: s.x + ((h.x - s.x) / gap) * this.come * STEP, z: s.z + ((h.z - s.z) / gap) * this.come * STEP })
      if (gap < 1.7) Object.assign(s, { x: h.x + ((s.x - h.x) / gap) * 1.7, z: h.z + ((s.z - h.z) / gap) * 1.7 })
      Object.assign(f, { action: { kind: 'move', t: 0 }, x: s.x, z: s.z, facing: s.facing })
    }
    this.stage.show(this.run.events)
  }
  draw(dt) {
    choose(this.way)
    this.stage.draw(this.run, dt, { x: 0, y: 0 }, { kits: [{ look: this.look, arms: this.arms }], build: this.heads, tune: { ...TUNE, ...(!this.loose && { warning: 1 }), shake: this.shake ?? 0 }, view: this.view, sight: this.sight ? { x: this.run.heroes[0].x + TO[this.aim][0] * this.sight, z: this.run.heroes[0].z + TO[this.aim][1] * this.sight } : null })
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
  }
const takes = {}
const take = (way, place = 'open') => (takes[way + place] ??= new Take(way, undefined, place))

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
  list.forEach(({ way, acts, skip = 0, gap = 1 / 15, close = 4.2, scale = 1, up, note = '', place, ...how }, row) => {
    const t = take(way, place)
    t.begin(how)
    let n = 0
    for (let c = 0; c < cols; c++) {
      for (const end = Math.round((skip + c * gap) / STEP); n <= end; n++) { t.step(at(acts, n * STEP)); if (n % 2) t.draw(STEP * 2) }
      t.watch(close, up)
      t.draw(0)
      copy(g, t, c * w, row * h, w, h, scale, 0.53)
      const a = t.run.heroes[0].action
      label(g, `${c ? '' : `${NAMES[way]} ${note} `}${a.kind === 'swing' ? `${a.n + 1}:${a.t.toFixed(2)}` : a.t !== undefined && a.kind !== 'dead' ? `${a.kind} ${a.t.toFixed(2)}` : ''}${t.run.heroes[0].held > 0 ? ' HELD' : ''}`, c * w + 5, row * h + 18, 14)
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
/** The eight ways to face, in the order they lie on the screen, with the middle left for an enemy coming near. */
const ROUND = ['upleft', 'up', 'upright', 'left', null, 'right', 'downleft', 'down', 'downright']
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
/**
 * At rest in the Crypt from every side, then the three angles beside each other through what comes next. A ninth of the film is a third as
 * high as a screen, so a third of what the game shows is as large as it is there, and its pixels are too.
 */
const [NINTH, CLOSE] = [13 / 3, 3.3]
const near = { note: 'an enemy comes near', face: 'left', from: [2.4, -5.2], foes: [[10.5, 0]], come: 3.2 }
const SETS = [['leather', 'Leather', 'worn'], ['wyrm', 'Wyrm', 'hookfang']]
/** Films scenes of up to nine panels: a title, how long it is, the panels, how much each shows from top to bottom, and how many times slower it is. */
async function nine(scenes) {
  const [W, H, FPS] = [640, 360, 30]
  const film = new Film(W * 3, H * 3, FPS, 10e6)
  const [canvas, g] = board(W * 3, H * 3)
  const takes = ROUND.map(() => new Take('b', [W, H], 'crypt'))
  for (const [title, long, panels, height, slow = 1] of scenes) {
    panels.forEach(({ way = 'b', note, acts, ...how }, i) => {
      takes[i].way = way
      takes[i].pipe.setRows(height === NINTH ? 120 : 360)
      takes[i].begin({ from: [0, -5.2], wait: .5, ...how, height })
    })
    const steps = 4 / slow
    for (let f = 0; f < long * FPS * slow; f++) {
      panels.forEach(({ acts = [], note }, i) => {
        const t = takes[i]
        for (let k = 0; k < steps; k++) t.step(at(acts, (f * steps + k) * STEP))
        t.watch(height)
        t.draw(STEP * steps)
        copy(g, t, (i % 3) * W, Math.floor(i / 3) * H, W, H, t.canvas.width / W)
        if (note) label(g, note, (i % 3) * W + 16, Math.floor(i / 3) * H + H - 18, 22)
      })
      label(g, title, 16, 34, 24)
      await film.add(canvas)
    }
  }
  return film.done()
}
const sides = (name, dressed, seconds) => [['as large as in the game', NINTH], ['close up', CLOSE]].map(([size, height]) =>
  [`${name}, ${size}`, seconds, ROUND.map((face) => ({ ...dressed, ...(face ? { face } : near) })), height])
window.rest = (seconds = 4) => nine(SETS.flatMap(([set, name, weapon]) => {
  const rows = [
    ['at rest', { face: 'downleft' }],
    ['setting off and stopping', { face: 'right', from: [-3, -5.2], acts: [[.3, {}], [.8, { move: 'right' }], [9, {}]] }],
    ['the first cut', { face: 'left', foes: [[2.6, 0]], acts: [[.8, {}], [.05, { attack: true }], [9, {}]] }],
  ]
  return [
    ...sides(name, { set, weapon }, seconds),
    [`${name}, how far down the sword points`, 3, rows.flatMap(([what, how]) => ['b15', 'b25', 'b35'].map((way) => ({ set, weapon, ...how, way, note: `${NAMES[way]}, ${what}` }))), NINTH],
  ]
}))
window.heavy = (seconds = 4) => nine(SETS.flatMap(([set, name, sword]) => {
  const dressed = { set, weapon: 'houndstooth' }
  const run = { move: 'right' }
  const does = [
    ['three blows', { face: 'left', foes: [[2.8, 0]], hp: 1e4, acts: [[.4, {}], [2.3, { attack: true }], [9, {}]] }],
    ['three blows', { face: 'down', from: [0, -4.4], foes: [[2.8, 0]], hp: 1e4, acts: [[.4, {}], [2.3, { attack: true }], [9, {}]] }],
    ['a blow out of a run', { face: 'right', from: [-3, -5.2], acts: [[.3, {}], [.6, run], [.05, { ...run, attack: true }], [1.3, run], [9, {}]] }],
    ['setting off and stopping', { face: 'right', from: [-3, -5.2], acts: [[.4, {}], [.8, run], [1, {}], [.8, { move: 'left' }], [9, {}]] }],
    ['a dash', { face: 'right', from: [-2, -5.2], acts: [[.4, {}], [.05, { ...run, dash: true }], [1, {}], [.15, { move: 'left' }], [.05, { move: 'left', dash: true }], [.15, { move: 'left' }], [9, {}]] }],
    ['a wound, standing and running', { face: 'left', from: [2.4, -5.2], acts: [[.4, {}], [.02, { hurt: true }], [1.2, {}], [.35, { move: 'left' }], [.02, { move: 'left', hurt: true }], [.55, { move: 'left' }], [9, {}]] }],
    ['the gun, and a shot out of a blow', { face: 'down', from: [0, -4.4], acts: [[.4, {}], [.5, { shoot: true }], [.7, {}], [.05, { attack: true }], [.6, {}], [.5, { shoot: true }], [9, {}]] }],
    ['the gun, and a shot out of a blow', { face: 'right', acts: [[.4, {}], [.5, { shoot: true }], [.7, {}], [.05, { attack: true }], [.6, {}], [.5, { shoot: true }], [9, {}]] }],
    ['the same with the everyday sword', { weapon: sword, face: 'right', acts: [[.4, {}], [.5, { shoot: true }], [.7, {}], [.05, { attack: true }], [.35, {}], [.5, { shoot: true }], [9, {}]] }],
  ].map(([note, how]) => ({ ...dressed, ...how, note }))
  const blows = ['left', 'down', 'upright'].map((face) => ({ ...dressed, face, note: 'three blows, at half speed', acts: [[.2, {}], [2.3, { attack: true }], [9, {}]] }))
  const others = [does[4], does[5], does[7], does[2], does[3], does[8]].map((p) => ({ ...p, note: `${p.note}, at half speed` }))
  return [...sides(`${name}, the heavy sword`, dressed, seconds), [`${name}, as large as in the game`, 3.8, does, NINTH], [`${name}, close up`, 3.6, [...blows, ...others], 4.2, 2]]
}))

/**
 * One sword's held attack: against a crowd just as the game shows it, let go early and then in full, and close up at a third of the speed.
 * Its enemies come at the hero by themselves, with one that is about to strike.
 */
const PRESS = [STEP, { attack: true, hold: true }]
const hold = (s) => [PRESS, [s, { hold: true }]]
const HELD = {
  line: { weapon: 'worn', set: 'leather', full: 1.05, foes: [[3.4, 0], [4.6, -.8], [5.4, .9], [6.6, .1], [7.6, -.9], [8.4, .7], [5.8, 3.6], [6.2, -3.8]] },
  undertow: { weapon: 'hookfang', set: 'drake', full: 1.05, foes: [[4.4, .4], [3.2, 3.6], [.4, 4.8], [-3.4, 3], [-4.6, -.4], [-2.6, -3.8], [1.2, -4.6], [4, -2.6], [5.4, 1.6, 'bloat']] },
  wings: { weapon: 'oathbreaker', set: 'wyrm', full: 1.05, foes: [[4.4, 0], [5.4, -1.2], [5.8, 1.4], [6.8, .2], [7.6, -2], [7.9, 1.8], [9.2, 0, 'choir']] },
  upheaval: { weapon: 'houndstooth', set: 'hound', full: 1.45, hp: 9, foes: [[3.6, .4, 'brute'], [4.2, -1.4], [5, 1.6], [5.8, -.4], [6.6, 1.2], [7.2, -1.4], [8, .3], [3.8, 2.6], [2.8, -2.4]] },
}
window.held = async (id) => {
  const [W, H, FPS] = [1280, 720, 60]
  const { full, foes, ...dressed } = HELD[id]
  const film = new Film(W, H, FPS, 8e6)
  const [canvas, g] = board(W, H)
  const t = new Take('b', [W, H], 'crypt')
  const like = { hp: 3, ...dressed, foes, loose: true, from: [-4.5, -4.6], wait: .4 }
  for (const [title, acts, close, slow] of [
    ['Let go in full', [[.5, {}], ...hold(full), [2.2, {}]]],
    ['Walking, turning, held at full', [[.3, {}], [.3, { move: 'right' }], PRESS, [.7, { hold: true, move: 'up' }], [.9, { hold: true, move: 'down', aim: 'right' }], [2.2, { aim: 'right' }]]],
    ['Let go early', [[.5, {}], ...hold(full - .4), [1.6, {}]]],
    ['Close up, at a third of the speed', [[.1, {}], ...hold(full), [1.5, {}]], 6.4, 3],
  ]) {
    t.shake = 1
    t.begin({ ...like, height: close ?? 13 })
    const long = acts.reduce((n, [s]) => n + s, 0)
    const steps = 1 / FPS / STEP / (slow ?? 1)
    if (!close) t.view = undefined
    for (let f = 0, n = 0; f < long * FPS * (slow ?? 1); f++) {
      const due = Math.floor((f + 1) * steps + 1e-6)
      for (let k = n; k < due; k++) t.step(at(acts, k * STEP))
      if (close) t.view.at.lerp(new THREE.Vector3(t.run.heroes[0].x + 1.2, 1, t.run.heroes[0].z - 1.2), .06)
      t.draw((due - n) * STEP)
      n = due
      copy(g, t, 0, 0, W, H, W / t.canvas.width)
      label(g, title, 24, 44, 28)
      await film.add(canvas)
    }
  }
  return film.done()
}

/**
 * One spell at the first level and then at the last, among the creatures of the Works, just as the game shows it. A Gyre is followed by a
 * charge. `sheet` gives frames of it instead of a film.
 */
const at4 = { far: 4.6 }
const aimed = (s, more = at4) => [[STEP, { ...more, cast: true, shoot: true }], [s, { ...more, shoot: true }], [STEP, more]]
const cuts = [1, 2, 3].flatMap(() => [[STEP, { ...at4, attack: true }], [.42, at4]])
const SPELL = {
  lash: { acts: [[.35, at4], ...aimed(.55), [.9, at4], ...cuts, [.3, at4]], more: [[.35, at4], ...aimed(.55), [1.4, at4], ...cuts, [.5, at4]] },
  gyre: { acts: [[.3, at4], ...aimed(.5), [.35, at4], [STEP, { ...at4, attack: true, hold: true }], [1.38, { ...at4, hold: true }], [1, at4]], more: [[.3, at4], ...aimed(.5), [1.1, at4], [STEP, { ...at4, attack: true, hold: true }], [1.38, { ...at4, hold: true }], [1.1, at4]] },
  cinder: { acts: [[.3, at4], ...aimed(.5), [1.1, at4], ...cuts, [.1, at4]], more: [[.3, at4], ...aimed(.5), [1.6, at4], ...cuts, [.7, at4]] },
}
const PACK = [[4.4, -.2, 'briarling'], [5.8, -1.7, 'briarling'], [6.2, 1.5, 'boar'], [7.4, .2, 'briarling'], [8, -2.6, 'hound'], [5.2, 3.2, 'briarling'], [8.6, 1.9, 'briarling'], [9.6, -.6, 'toad'], [7, 3.9, 'briarling'], [4.4, -3.6, 'briarling']]
window.spell = async (id, sheet = 0) => {
  const [W, H, FPS] = [960, 540, 60]
  const film = !sheet && new Film(W, H, FPS, 4.5e6)
  const cols = 6
  const [canvas, g] = sheet ? board(cols * 480, Math.ceil((2 * sheet) / cols) * 270) : board(W, H)
  const works = enter(begin('delve', 6, TUNE, 'low', 'works'), TUNE)
  // The most open place there is, with the way it is filmed in clear.
  const room = (p) => { let r = 1; while (r < 12 && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => open(works.area, { x: p.x + Math.sin(i * .785) * r, z: p.z + Math.cos(i * .785) * r }))) r += .5; return r }
  const middle = works.area.groups.map((o) => o.at).sort((a, b) => room(b) - room(a))[0]
  AREAS.works = works.area
  const t = new Take('b', [W, H], 'works')
  for (const [n, [level, acts]] of [[1, SPELL[id].acts], [5, SPELL[id].more]].entries()) {
    t.shake = 1
    t.begin({ set: 'hound', weapon: 'houndstooth', gun: 'scent', off: [id, level], face: 'right', loose: true, hp: 6, foes: PACK, wait: .2, from: [(middle.x - middle.z) / 2 / K - 4.5, -(middle.x + middle.z) / 2 / K] })
    t.run.foes.forEach((f, i) => { f.wait = 1.9 + (i % 5) * .6 })
    t.view = undefined
    const long = acts.reduce((n, [s]) => n + s, 0)
    let shot = 0
    for (let f = 0; f < long * FPS; f++) {
      for (let k = 0; k < 2; k++) { t.step(at(acts, (f * 2 + k) * STEP)); t.run.heroes[0].hp = 100 }
      t.draw(1 / FPS)
      if (sheet) { if (f >= (shot * long * FPS) / sheet) { const i = n * sheet + shot++; copy(g, t, (i % cols) * 480, Math.floor(i / cols) * 270, 480, 270, 480 / t.canvas.width) } continue }
      copy(g, t, 0, 0, W, H, W / t.canvas.width)
      label(g, `Level ${level}`, 20, 36, 24)
      await film.add(canvas)
    }
  }
  return film ? film.done() : canvas.toDataURL()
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
