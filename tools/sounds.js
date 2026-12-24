// The page half of tools/sounds.mjs: plays the game's own sound code into a file instead of a speaker, and measures it.
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { outfit } from '../src/render/gear'
import { ARENAS } from '../src/sim/arenas'
import { makeBot } from '../src/sim/bot'
import { FOES } from '../src/sim/foes'
import { newRun, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { KITS } from '../src/app/combat'
import { CUES } from '../src/app/combat/cues'
import { record } from '../src/app/combat/layers'
import { Sound } from '../src/app/sound'

const RATE = 44100
/** The same randomness every time, so that two sounds can be compared. */
function reseed(seed = 7) {
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Plays `script`, a list of { t, events, hero }, with one of the four combat sounds. `ms` is what each call cost the page. */
export async function render(combat, script, seconds, { drone = true, timed = false } = {}) {
  reseed()
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
  // It only plays while running, and this one stands still while it is told what to play.
  Object.defineProperty(c, 'state', { value: 'running' })
  const sound = new Sound(0.7, combat)
  if (!drone) sound.drone = () => {}
  await sound.open(c)
  const ms = []
  for (const { t, events, hero } of script)
    void c.suspend(t).then(() => { const from = performance.now(); sound.play(events, hero); ms.push(performance.now() - from); return c.resume() })
  const from = performance.now()
  const b = await c.startRendering()
  const [left, right] = [b.getChannelData(0), b.getChannelData(1)]
  // A real speaker is given nothing above full, so neither is a file.
  const clipped = [left, right].reduce((k, d) => { for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 1) { k++; d[i] = Math.sign(d[i]) } return k }, 0)
  return { left, right, clipped, ms, took: timed ? performance.now() - from : 0 }
}

// ------------------------------------------------------------------ measuring

/** One of the standard second-order filters, run over a copy. */
function filter(d, type, f, q = Math.SQRT1_2, db = 0) {
  const w = (2 * Math.PI * f) / RATE
  const [s, k] = [Math.sin(w), Math.cos(w)]
  const al = s / (2 * q)
  const A = 10 ** (db / 40)
  let b, a
  if (type === 'high') [b, a] = [[(1 + k) / 2, -(1 + k), (1 + k) / 2], [1 + al, -2 * k, 1 - al]]
  if (type === 'low') [b, a] = [[(1 - k) / 2, 1 - k, (1 - k) / 2], [1 + al, -2 * k, 1 - al]]
  if (type === 'shelf') {
    const r = 2 * Math.sqrt(A) * al
    ;[b, a] = [[A * (A + 1 + (A - 1) * k + r), -2 * A * (A - 1 + (A + 1) * k), A * (A + 1 + (A - 1) * k - r)], [A + 1 - (A - 1) * k + r, 2 * (A - 1 - (A + 1) * k), A + 1 - (A - 1) * k - r]]
  }
  const out = new Float32Array(d.length)
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  for (let i = 0; i < d.length; i++) {
    const y = (b[0] * d[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0]
    x2 = x1; x1 = d[i]; y2 = y1; y1 = y
    out[i] = y
  }
  return out
}
/** A small speaker: a steep loss below about 160 Hz. */
const laptop = (d) => filter(filter(d, 'high', 160, 0.54), 'high', 160, 1.31)
const heardAs = (d) => filter(filter(d, 'shelf', 1500, 0.71, 4), 'high', 38, 0.5)
const DB = (p) => 10 * Math.log10(p + 1e-12)
const energy = (d, from = 0, to = d.length) => { let e = 0; for (let i = from; i < to; i++) e += d[i] * d[i]; return e }

/** Loudness as broadcasters measure it, in LUFS: blocks of 0.4 s, leaving out the quiet ones. */
export function loudness(channels) {
  const w = channels.map(heardAs)
  const [n, hop] = [0.4 * RATE, 0.1 * RATE]
  const blocks = []
  for (let i = 0; i + n <= w[0].length; i += hop) blocks.push(w.reduce((s, d) => s + energy(d, i, i + n) / n, 0))
  const mean = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length)
  const loud = blocks.filter((p) => DB(p) - 0.691 > -70)
  const gate = DB(mean(loud)) - 0.691 - 10
  return DB(mean(loud.filter((p) => DB(p) - 0.691 > gate))) - 0.691
}
/** The loudest 50 ms, weighted as an ear would. */
const punch = (channels) => {
  const w = channels.map(heardAs)
  const [n, hop] = [Math.round(0.05 * RATE), Math.round(0.005 * RATE)]
  let top = 0
  for (let i = 0; i + n <= w[0].length; i += hop) top = Math.max(top, w.reduce((s, d) => s + energy(d, i, i + n) / n, 0))
  return DB(top) - 0.691
}
const peakOf = (channels) => { let p = 0; for (const d of channels) for (const v of d) p = Math.max(p, Math.abs(v)); return p }
const band = (d, lo, hi) => { let x = d; if (lo) x = filter(filter(x, 'high', lo, 0.54), 'high', lo, 1.31); if (hi) x = filter(filter(x, 'low', hi, 0.54), 'low', hi, 1.31); return energy(x) }

export function measure(channels) {
  const mono = channels[0].map((v, i) => (v + channels[1][i]) / 2)
  const all = band(mono, 0, 0)
  const small = channels.map(laptop)
  // How loud it is, every 2 ms, over 10 ms, so that single waves of a low note do not count as swells.
  const n = Math.round(0.002 * RATE)
  const env = Array.from({ length: Math.floor(mono.length / n) - 4 }, (_, i) => Math.sqrt(energy(mono, i * n, i * n + n * 5) / n))
  const top = Math.max(...env)
  const first = env.findIndex((v) => v > top * 0.02)
  const ring = (db) => (env.findLastIndex((v) => v > top * 10 ** (-db / 20)) - first) * 2
  return {
    peak: 20 * Math.log10(peakOf(channels)), punch: punch(channels), low: band(mono, 0, 90) / all, body: band(mono, 90, 300) / all, top: band(mono, 2000, 0) / all,
    rise: (env.findIndex((v) => v > top * 0.9) - first) * 2, thick: ring(10), ring: ring(40), laptop: punch(small), lost: punch(small) - punch(channels),
  }
}

/** Each sound alone and without the drone. All are played in one go, far enough apart to be cut from each other, so that a kit is only made once. */
export async function singles(combat, sounds) {
  const APART = 2.6
  const script = sounds.map((events, i) => ({ t: i * APART + 0.05, events, hero: { x: 0, z: 0 } }))
  const { left, right } = await render(combat, script, sounds.length * APART, { drone: false })
  return sounds.map((_, i) => measure([left, right].map((d) => d.slice(Math.round(i * APART * RATE), Math.round((i + 1) * APART * RATE)))))
}

// ------------------------------------------------------------------ the fight

const K = Math.SQRT1_2
/** Something at `r` metres to the right and `d` away from the camera, from the hero. */
const there = (h, r, d) => ({ x: h.x + (r - d) * K, z: h.z + (-r - d) * K })

/**
 * The same twelve seconds every time, played through the real `step`. Enemies are put in place by hand, and then it is only what the player presses.
 * `at` lists what happens when; `hold` is what is pressed from then on.
 */
export async function fight(canvas, film) {
  reseed()
  const tune = { ...defaultTune(), startingWave: 1 }
  const run = newRun(ARENAS.crypt, 11, tune)
  run.groups[0].t = 1e9
  run.heroes[0].x = 4.4
  run.heroes[0].z = 4.4
  const h = run.heroes[0]
  const script = []
  let events = []
  let pipe, stage
  const look = outfit('hound', 3).look
  if (canvas) {
    pipe = new Pipeline(canvas)
    pipe.setRows(360)
  }
  stage = new Stage(pipe, 'crypt', (m) => events.push(m))
  stage.enter(run.area, h)
  let id = 900
  const foe = (kind, r, d, more = {}) => {
    const p = there(h, r, d)
    const f = { id: id++, group: 0, kind, ...p, vx: 0, vz: 0, facing: Math.atan2(h.x - p.x, h.z - p.z), hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 0.6, phase: r, action: { kind: 'move', t: 0 }, ...more }
    run.foes.push(f)
  }
  const many = (kind, n, r, d, more) => { for (let i = 0; i < n; i++) foe(kind, r + (i % 4) * 0.75 - 1.1, d + Math.floor(i / 4) * 0.8 + (i % 2) * 0.3, more) }
  const swordpistol = { weapon: 'sword', gun: 'pistol' }
  const keep = { attack: false, shoot: false, equip: swordpistol, aim: [3, 0] }
  let hold = { ...keep }
  const heavy = { weapon: 'heavy', gun: 'mortar' }
  const beats = [
    [0, () => { hold = { ...keep, aim: [-3, 0.4] }; many('husk', 3, -2.2, 0.2, { wait: 9, hp: 5 }) }],
    // Quick cuts on a few, and the slam that ends them.
    [0.5, () => { hold.attack = true }],
    [1.5, () => { hold.attack = false }],
    // Shots into two on their way in.
    [1.8, () => { run.foes = []; hold.aim = [6, 0.6]; h.ammo = 8; foe('acolyte', 6, 0.6, { wait: 9 }); foe('husk', 4.4, 0.44, { wait: 9, hp: 2 }) }],
    [2.05, () => { hold.shoot = true }],
    [2.95, () => { hold.shoot = false }],
    // A shield: two cuts stopped, then the heavy sword breaks it.
    [3.1, () => { run.foes = []; hold.aim = [3, -0.5]; foe('bulwark', 2.6, -0.4, { wait: 9 }) }],
    [3.3, () => { hold.attack = true }],
    [3.7, () => { hold.attack = false; hold.equip = heavy }],
    [4.2, () => { hold.attack = true }],
    [4.5, () => { hold.attack = false }],
    // The whole of its chain, through a crowd.
    [5, () => { run.foes = []; hold.aim = [-3, 0]; many('husk', 8, -2.2, -0.3, { wait: 9, hp: 7 }) }],
    [5.3, () => { hold.attack = true }],
    [6.9, () => { hold.attack = false }],
    // Something large warns, and lands its blow. Then it dies.
    [7.9, () => { run.foes = []; hold.aim = [3, 0.4]; foe('brute', 2, 0.3, { wait: 0, hp: 3 }) }],
    [9, () => { hold.attack = true }],
    [9.25, () => { hold.attack = false }],
    [9.7, () => { h.ammo = 8; hold.aim = [3.9, 1]; many('husk', 6, 5.4, 0.7, { wait: 9 }) }],
    [10, () => { hold.shoot = true }],
    [10.3, () => { hold.shoot = false }],
    [11, () => { run.foes = []; hold.equip = swordpistol; hold.aim = [-3, 0.4]; many('husk', 5, -2, 0.1, { wait: 9, hp: 2 }) }],
    [11.3, () => { hold.attack = true }],
    [12.3, () => { hold.attack = false }],
  ]
  const FRAMES = 13 * 60
  for (let i = 0; i < FRAMES; i++) {
    events = []
    while (beats.length && beats[0][0] <= i / 60) beats.shift()[1]()
    const all = []
    for (let k = 0; k < 1 / 60 / STEP - 1e-6; k++) {
      const aim = there(h, ...hold.aim)
      step(run, [{ move: { x: 0, z: 0 }, goto: null, aim, attack: hold.attack, shoot: hold.shoot, dash: false, equip: hold.equip }], tune)
      all.push(...run.events)
    }
    stage.show(all)
    const arms = { weapon: hold.equip.weapon === 'heavy' ? 'oathbreaker' : 'worn', gun: 'old' }
    stage.draw(run, 1 / 60, { x: 0, y: 0 }, { kits: [{ look, arms }], build: 6.24, tune: { ...tune, shake: 1 } })
    await film?.(canvas, i)
    const heard = [...all, ...events]
    if (heard.length) script.push({ t: i / 60 + 1e-4, events: heard, hero: { x: h.x, z: h.z } })
  }
  return { script, seconds: 13 }
}

/** A bot in the thick of it, for what a crowd costs and whether it stays clear. */
export function crowd(seconds = 40, seed = 5) {
  const tune = defaultTune()
  const run = newRun(ARENAS.crypt, seed, tune, { weapon: 'heavy', gun: 'mortar' })
  run.groups[0].wave = 11
  const bot = makeBot(seed, 1)
  const script = []
  for (let i = 0; i < (seconds + 4) * 60; i++) {
    const all = []
    for (let k = 0; k < 2; k++) { run.heroes[0].hp = 100; step(run, [bot(run)], tune); all.push(...run.events) }
    if (all.length && i >= 240) script.push({ t: (i - 240) / 60 + 1e-4, events: all, hero: { x: run.heroes[0].x, z: run.heroes[0].z } })
  }
  return { script, seconds }
}

export async function bake(id) {
  // What each sound holds the page up for, seen from outside: how late a timer that should fire at once is.
  let [last, worst, done] = [performance.now(), 0, false]
  const beat = new MessageChannel()
  beat.port1.onmessage = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (!done) beat.port2.postMessage(0) }
  beat.port2.postMessage(0)
  const from = performance.now()
  const tapes = await record(KITS[id], CUES)
  done = true
  return { worst, all: performance.now() - from, seconds: [...tapes.values()].reduce((s, [{ sound }]) => s + sound.duration, 0) }
}
export { CUES, KITS }
/** 16-bit samples of both ears, side by side, as text to hand out of the page. */
export function pack(channels, gain) {
  const n = channels[0].length
  const v = new DataView(new ArrayBuffer(n * 4))
  for (let i = 0; i < n; i++) for (const c of [0, 1]) v.setInt16(i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, channels[c][i] * gain)) * 32767), true)
  const b = new Uint8Array(v.buffer)
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s)
}
export { peakOf, laptop }
/** How far a warning stands above everything else, in the part of the sound where it stands out most, over its first 0.3 s. */
export function clear(warn, rest, t) {
  const [from, to] = [Math.round(t * RATE), Math.round((t + 0.3) * RATE)]
  return Math.max(...[[90, 200], [200, 400], [400, 800], [800, 1600], [1600, 3200], [3200, 6400]].map(([lo, hi]) => {
    const part = (ch) => ch.reduce((s, d) => s + band(d.slice(Math.max(0, from - 2000), to), lo, hi), 0)
    const [w, r] = [part(warn), part(rest)]
    // Too quiet to hear at all does not count as standing out.
    return DB(w / (to - from)) < -62 ? -99 : DB(w) - DB(r)
  }))
}

/** What the crowd costs: the page's time for each call, and the share of one core the audio thread needs. */
export async function cost(id) {
  const { script, seconds } = crowd()
  const { ms, took } = await render(id, script, seconds, { timed: true })
  ms.sort((a, b) => a - b)
  return { mean: ms.reduce((a, b) => a + b, 0) / ms.length, p95: ms[Math.floor(ms.length * 0.95)], top: ms.at(-1), load: took / seconds / 10 }
}
/** Whether the crowd clips, and whether its warnings can still be heard. */
export async function clarity(id) {
  const { script, seconds } = crowd()
  const isWarning = (e) => e.type === 'windup'
  const some = (keep) => script.map((s) => ({ ...s, events: s.events.filter(keep) }))
  const full = await render(id, script, seconds)
  // The same fight with only its warnings, and with everything but.
  const only = await render(id, some(isWarning), seconds, { drone: false })
  const rest = await render(id, some((e) => !isWarning(e)), seconds)
  const both = [full.left, full.right]
  const stand = script.flatMap((s) => (s.events.some(isWarning) ? [clear([only.left, only.right], [rest.left, rest.right], s.t)] : [])).sort((a, b) => a - b)
  const { peak, low, body } = measure(both)
  return { peak, low, body, loud: loudness(both), clipped: full.clipped, warns: stand.length, middle: stand[stand.length >> 1], buried: stand.filter((d) => d < 0).length }
}
