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
    Object.assign(this.run.heroes[0], { x, z, facing: Math.atan2(dx, dz), hp: 1e6 })
    this.foes = foes.map(([a, s, kind = 'husk'], i) => ({ id: 900 + i, group: 0, kind, x: x + dx * a - dz * s, z: z + dz * a + dx * s, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i * 1.7, action: { kind: 'move', t: 0 } }))
    this.run.foes = this.foes.map((f) => ({ ...f }))
    this.view = { at: new THREE.Vector3(x + dx * ahead, close ? 1 : 0.8, z + dz * ahead), height: close || 13 }
    this.pipe.zoom(this.view.height)
    this.stage.focus.copy(this.view.at)
    // Out of the last take without a trace: the cloak hangs afresh and the pose settles.
    this.run.heroes[0].x += 60
    this.draw(0.05)
    this.run.heroes[0].x = x
    this.still = true
    this.play(settle, {}, 4)
    this.still = still
  }
  step(input = {}) {
    trial.feel = this.feel
    const { x, z } = this.run.heroes[0]
    step(this.run, [{ ...IDLE, aim: { x: x + this.d[0] * 90, z: z + this.d[1] * 90 }, ...input }], TUNE)
    if (this.still) this.run.foes.forEach((f, i) => { const { x, z, facing } = this.foes[i]; Object.assign(f, { x, z, facing }) })
    this.stage.show(this.run.events)
  }
  draw(dt) {
    trial.feel = this.feel
    this.stage.draw(this.run, dt, { x: 0, y: 0 }, { kits: [{ look: this.look, arms: this.arms }], build: this.heads, tune: { ...TUNE, warning: 1, shake: 1 }, view: this.view })
  }
  play(seconds, input, every = 2) {
    for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) { this.step(input); if (i % every === every - 1) this.draw(STEP * every) }
  }
  get hero() { return this.stage.players[0].view }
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

/** What the player does over a take, as [input, seconds] one after another, from standing. `d` in an input is a way to move, ahead being 1. */
const script = (t, acts) => (at) => {
  for (const [input, seconds] of acts) { if ((at -= seconds) < 0) { const { d, ...rest } = input; return d ? { ...rest, move: { x: t.d[0] * d, z: t.d[1] * d } } : rest } }
  return {}
}
/** Rows of frames for judging: each row is a take, each column a frame `gap` seconds after the last. */
window.strip = (rows, { cols = 12, gap = 1 / 60, w = 200, h = 200, scale = 1, from = 0 }) => {
  const [canvas, g] = board(cols * w, rows.length * h)
  rows.forEach(({ feel, input = {}, acts, ...how }, row) => {
    const t = take(feel)
    t.begin(how)
    const { attack = 0, ...rest } = input
    const play = acts && script(t, acts)
    let at = 0
    let left = attack
    const n = Math.round(gap / STEP)
    const press = () => {
      const a = t.run.heroes[0].action
      if (left && (a.kind === 'free' || (a.kind === 'swing' && a.t > 0.5 && a.n < attack - 1))) return true
      return false
    }
    const go = (count) => { for (let i = 0; i < count; i++) { const was = t.run.heroes[0].action; t.step(play ? play(at) : { ...rest, attack: press() }); at += STEP; if (t.run.heroes[0].action !== was && t.run.heroes[0].action.kind === 'swing') left--; if (i % 2 || count === 1) t.draw(STEP * Math.min(2, count)) } }
    go(Math.round(from / STEP))
    for (let c = 0; c < cols; c++) {
      go(n)
      copy(g, t, c * w, row * h, w, h, scale)
      const a = t.run.heroes[0].action
      label(g, a.kind === 'swing' ? `${a.n + 1}: ${Math.round(a.t * WEAPONS[t.run.heroes[0].loadout.weapon].swings[a.n].time * 1000)}${t.run.heroes[0].held > 0 ? ' HELD' : ''}` : a.kind, c * w + 5, row * h + 16, 13)
      if (!c) label(g, `${feel} ${how.set ?? ''} ${how.weapon ?? ''}`, 5, row * h + h - 8, 14)
    }
  })
  return canvas.toDataURL()
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion()
/** The shortest way between two stretches of line, by looking along both. */
const apart = (a, b, c, d) => {
  let best = 9
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  for (let i = 0; i <= 24; i++) for (let j = 0; j <= 8; j++) best = Math.min(best, p.lerpVectors(a, b, i / 24).distanceTo(q.lerpVectors(c, d, j / 8)))
  return best
}
/** Where the blade is and what the body is doing, as numbers. */
const read = (t) => {
  const L = t.hero.joints
  const p = t.hero.pose_
  const hand = L.hand.position.clone()
  const tip = hand.clone().addScaledVector(V.set(0, 0, 1).applyQuaternion(L.hand.quaternion), classesOf(t.arms).weapon === 'heavy' ? 2.15 : 1.9)
  const leg = Math.min(...['L', 'R'].map((s) => {
    const [hip, knee, foot] = [L[`thigh${s}`], L[`shin${s}`], L[`foot${s}`]].map((j) => j.position)
    return Math.min(apart(hand, tip, hip, knee), apart(hand, tip, knee, foot))
  }))
  return { tip: tip.toArray(), leg, head: apart(hand, tip, L.head.position, L.head.position), hips: p.hipYaw, chest: p.hipYaw + p.twist, hipY: p.hipY, slip: t.hero.slip }
}
/** The cuts, frame by frame. */
window.measure = (feel, how, input, frames) => {
  const t = take(feel)
  t.begin(how)
  const out = []
  let left = input.attack ?? 0
  for (let i = 0; i < frames; i++) {
    for (let k = 0; k < 2; k++) {
      const a = t.run.heroes[0].action
      const attack = left > 0 && (a.kind === 'free' || (a.kind === 'swing' && a.t > 0.5))
      t.step({ ...input, attack })
      if (t.run.heroes[0].action !== a && t.run.heroes[0].action.kind === 'swing') left--
    }
    t.draw(STEP * 2)
    const a = t.run.heroes[0].action
    out.push({ kind: a.kind, n: a.n, ms: a.kind === 'swing' ? Math.round(a.t * WEAPONS[t.run.heroes[0].loadout.weapon].swings[a.n].time * 1000) : 0, held: t.run.heroes[0].held > 0, ...read(t) })
  }
  return out
}
/** Standing, through more than a whole sway. Only the body is worked out and nothing is drawn, so every case takes a moment. */
window.standing = (feel, cases) => {
  const t = take(feel)
  trial.feel = feel
  return cases.map(({ weapon, heads, near, side = 0, set = 'leather' }) => {
    t.arms = { weapon, gun: 'old' }
    t.hero.wear(outfit(set).look, t.arms, heads)
    const hero = { x: 0, z: 0, vx: 0, vz: 0, facing: 0, safe: 0, loadout: classesOf(t.arms), action: { kind: 'free' } }
    const threat = { near, at: near ? { x: Math.sin(side) * 3, z: Math.cos(side) * 3 } : null }
    const all = []
    for (let i = 0; i < 260; i++) { t.hero.pose(hero, i / 30, 1 / 30, 2.9, threat); if (i > 80) all.push(read(t)) }
    const range = (k) => Math.max(...all.map((f) => f.tip[k])) - Math.min(...all.map((f) => f.tip[k]))
    return { floor: Math.min(...all.map((f) => f.tip[1])), leg: Math.min(...all.map((f) => f.leg)), head: Math.min(...all.map((f) => f.head)), slip: Math.max(...all.map((f) => f.slip)), moves: Math.hypot(range(0), range(2)) }
  })
}
window.Film = Film
Object.assign(window, { take, copy, label, board, FEELS, NAMES })

/** Puts the view at a place and draws the same moment again, `height` world units from top to bottom. */
const from = (t, height, up, ahead = 0) => {
  const { x, z } = t.home
  t.view = { at: new THREE.Vector3(x + t.d[0] * ahead, up, z + t.d[1] * ahead), height }
  t.pipe.zoom(height)
  t.stage.focus.copy(t.view.at)
}
const CROWD = [[2.3, 0.1], [2.5, 1.5], [2.6, -1.4]]
/** Holds attack until two cuts have begun, starting `wait` seconds in. */
const twoCuts = (t, at, wait) => {
  const a = t.run.heroes[0].action
  if (a.kind === 'swing' && a.n === 1) t.done = true
  return { attack: at >= wait && !t.done }
}

/** The same two cuts three ways, one above another. At play size and speed from three sides, then closer at a quarter of the speed. */
window.swingFilm = async () => {
  const [W, H, FPS] = [1080, 1920, 60]
  const [canvas, g] = board(W, H)
  const film = new Film(W, H, FPS)
  const each = H / 3
  const picture = (text) => FEELS.forEach((f, i) => {
    copy(g, take(f), 0, i * each, W, each, 3)
    g.fillStyle = '#0d0f14'
    g.fillRect(0, (i + 1) * each - 4, W, 4)
    label(g, NAMES[f], 28, i * each + 70, 56)
    if (!i) label(g, text, W - 330, 56, 34)
  })
  const scenes = [['right', 1], ['near', 1], ['left', 1], ['right', 4], ['near', 4]]
  for (const [facing, slow] of scenes) {
    for (const f of FEELS) {
      const t = take(f)
      t.begin({ facing, foes: CROWD, ahead: 1 })
      t.done = false
      from(t, slow > 1 ? 7.5 : 13, 0.9, 1)
    }
    const wait = slow > 1 ? 0.06 : 0.3
    // A step is 1/120 s, so at full speed two pass for each frame, and at a quarter each is shown twice.
    for (let n = 0, steps = Math.round((slow > 1 ? 1.02 : 1.55) / STEP); n < steps; n++) {
      const shows = slow > 1 || n % 2
      for (const f of FEELS) { const t = take(f); t.step(twoCuts(t, n * STEP, wait)); if (shows) t.draw(slow > 1 ? STEP : STEP * 2) }
      if (!shows) continue
      picture(slow > 1 ? 'Quarter speed' : 'Play speed')
      await film.add(canvas)
      if (slow > 1) await film.add(canvas)
    }
  }
  return film.done()
}

/** Standing with nobody about, then with two enemies walking up. Each way is drawn at play size on the left and close up on the right. */
window.readyFilm = async (cases) => {
  const [W, H, FPS] = [1080, 1920, 30]
  const [canvas, g] = board(W, H)
  const film = new Film(W, H, FPS, 7e6)
  const each = H / 3
  const near = [[3.3, 0.5], [3.7, -1.2]]
  for (const [weapon, set] of cases) {
    for (const f of FEELS) { const t = take(f); t.begin({ facing: 'front', weapon, set, foes: near.map(([a, s]) => [a + 12, s]), still: true }) }
    const long = 12.2
    for (let n = 0; n < long * FPS; n++) {
      const at = n / FPS
      const come = Math.min(1, Math.max(0, (at - 4.9) / 2.2))
      FEELS.forEach((f, i) => {
        const t = take(f)
        t.foes.forEach((o, k) => { const a = near[k][0] + 12 * (1 - come); o.x = t.home.x + t.d[0] * a - t.d[1] * near[k][1]; o.z = t.home.z + t.d[1] * a + t.d[0] * near[k][1] })
        for (let k = 0; k < 4; k++) t.step()
        from(t, 13, 0.9, 0.6)
        t.draw(1 / FPS)
        copy(g, t, 0, i * each, 538, each, 3)
        from(t, 4.4, 1, 0.35)
        t.draw(0)
        copy(g, t, 542, i * each, 538, each, 2, 0.52)
        g.fillStyle = '#0d0f14'
        g.fillRect(0, (i + 1) * each - 4, W, 4)
        label(g, NAMES[f], 28, i * each + 70, 56)
        if (!i) label(g, come > 0.45 ? 'Enemies near' : 'Nobody near', W - 300, 56, 34)
      })
      await film.add(canvas)
    }
  }
  return film.done()
}

/** The moments that matter side by side. */
window.sheet = () => {
  const W = 2016
  const [cw, ch, top, gap] = [288, 270, 56, 64]
  const [sw, sh] = [252, 262]
  const [canvas, g] = board(W, top + 3 * ch + gap + 3 * sh + 6)
  const beats = [['Before', 0, 'ready'], ['Wound up', 0, 0.5], ['The hit-stop holds this', 0, 1], ['Where it stops', 0, 2.6], ['Wound up again', 1, 0.5], ['The hit-stop holds this', 1, 1], ['Where it stops', 1, 2.6]]
  FEELS.forEach((f, row) => {
    const t = take(f)
    t.begin({ facing: 'right', foes: [[2.5, 0.1]], hp: 9 })
    t.done = false
    from(t, 6.4, 0.95, 1.05)
    t.draw(STEP)
    beats.forEach(([name, n, beat], col) => {
      for (let guard = 0; guard < 200 && beat !== 'ready'; guard++) {
        const a = t.run.heroes[0].action
        if (a.kind === 'swing' && a.n === n) {
          const [from, to] = WEAPONS.sword.swings[n].active
          const now = a.t < from ? a.t / from : a.t < to ? 1 + (a.t - from) / (to - from) : 2 + (a.t - to) / (1 - to)
          // A chained swing is cut short, so its end is the last moment before the next.
          if (now >= Math.min(beat, n ? 9 : 2.3)) break
        }
        t.step(twoCuts(t, 1, 0))
        t.draw(STEP)
      }
      if (beat === 1) for (let k = 0; k < 3; k++) { t.step(twoCuts(t, 1, 0)); t.draw(STEP) }
      copy(g, t, col * cw, top + row * ch, cw - 2, ch - 2, 1, 0.55)
      if (!row) label(g, `${col ? `Cut ${n + 1}: ` : ''}${name}`, col * cw + 10, top - 14, 18)
    })
    label(g, NAMES[f], 12, top + row * ch + 40, 34)
  })
  const down = top + 3 * ch + gap
  const cases = [['worn', 0, 0.3], ['worn', 0, 0.8], ['worn', 1, 0.3], ['worn', 1, 0.8], ['houndstooth', 0, 0.3], ['houndstooth', 0, 0.8], ['houndstooth', 1, 0.3], ['houndstooth', 1, 0.8]]
  FEELS.forEach((f, row) => cases.forEach(([weapon, near, phase], col) => {
    const t = take(f)
    t.begin({ facing: 'front', weapon, foes: near ? [[3.4, 0.6]] : [], still: true, settle: 1.6 })
    from(t, 4.7, 1, 0.3)
    for (let k = 0; k < 400; k++) { const was = t.hero.sway; t.play(STEP * 4, {}, 4); if (f === 'now' || (was < phase && t.hero.sway >= phase)) break }
    copy(g, t, col * sw, down + row * sh, sw - 2, sh - 2, 1, 0.56)
    if (!row && col % 2 === 0) label(g, `${weapon === 'worn' ? 'Quick' : 'Heavy'} sword, ${near ? 'enemy near' : 'calm'}, one leg then the other`, col * sw + 10, down - 14, 18)
    if (!col) label(g, NAMES[f], 12, down + row * sh + 40, 34)
  }))
  return canvas.toDataURL()
}
