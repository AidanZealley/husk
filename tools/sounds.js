// The page half of tools/sounds.mjs: plays the game's own sound code into a file instead of a speaker, and measures it.
import { Scene } from 'three'
import { Finds } from '../src/render/finds'
import { blowsFor, endOf, heroAt, landsAt } from '../src/render/forging'
import { GATHER as DARK } from '../src/render/temper'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { outfit } from '../src/render/gear'
import { aiming, aimOf } from '../src/render/spells/aiming'
import { ARENAS } from '../src/sim/arenas'
import { REGIONS } from '../src/sim/regions'
import { CAMP } from '../src/sim/camp'
import { DEEP, deepFrom, ZONE, zoneFrom } from '../src/sim/places'
import { makeBot } from '../src/sim/bot'
import { atBoss, beforeBoss, enter, halve } from '../src/sim/dive'
import { beatsIn, blowsBetween } from '../src/render/kit/heart'
import { ATTACKS as BLOWN, BOSSES, FOES, isBare, isBoss } from '../src/sim/foes'
import { newRun, STEP } from '../src/sim/run'
import { SPELLS } from '../src/sim/spells'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { GATHER, GUNS, SIGNATURES, STARTER, WEAPONS } from '../src/sim/weapons'
import { OPEN } from '../test/open'
import { ARMS, ATTACKS, MIXES, SAID, SPELLS as CAST } from '../src/app/combat/layered/table'
import { acousticsOf } from '../src/app/combat/style'
import { STYLES } from '../src/app/combat'
import { Sound } from '../src/app/sound'

const RATE = 44100
const PLACES = { open: acousticsOf(ZONE), deep: acousticsOf(Object.values(DEEP).flat()[0]), camp: acousticsOf(CAMP), forest: acousticsOf(zoneFrom(1, 'works').zone), belly: acousticsOf(deepFrom(1, 'low', 'works')[0]) }
/** The same randomness every time, so that two sounds can be compared. */
function reseed(seed = 7) {
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Plays `script`, a list of { t, events, hero } or, for two, { t, events, heroes }, with one of the combat sounds. `ms` is what each call cost the page. */
export async function render(combat, script, seconds, { drone = true, timed = false, place = 'deep', muted = false, air = 0 } = {}) {
  reseed()
  const c = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE)
  // It only plays while running, and this one stands still while it is told what to play.
  Object.defineProperty(c, 'state', { value: 'running' })
  const sound = new Sound(0.7, combat, air)
  if (!drone) sound.drone = () => {}
  sound.enter(PLACES[place])
  await sound.open(c)
  // Warnings still push the fight down, and only they themselves are left out.
  if (muted) sound.styles.get(combat).ready.warning.gain.value = 0
  const ms = []
  // It stands still until it is told to go on. So a step that fails has to end all of it, or it would stand there for good.
  const steps = script.map(async ({ t, events, hero, heroes = [hero] }) => {
    await c.suspend(t)
    const from = performance.now()
    sound.play(events, { heroes, ears: 0 })
    ms.push(performance.now() - from)
    return c.resume()
  })
  const from = performance.now()
  const [b] = await Promise.all([c.startRendering(), ...steps])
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
  // What the place still answers, a third of a second to half a second on.
  const later = [0, 1].map((c) => channels[c].slice((first * n) + 0.33 * RATE, (first * n) + 0.53 * RATE))
  return {
    after: punch(later) - punch(channels),
    peak: 20 * Math.log10(peakOf(channels)), punch: punch(channels), low: band(mono, 0, 90) / all, body: band(mono, 90, 300) / all, top: band(mono, 2000, 0) / all,
    rise: (env.findIndex((v) => v > top * 0.9) - first) * 2, thick: ring(10), ring: ring(40), laptop: punch(small), lost: punch(small) - punch(channels),
  }
}

/** Each sound alone and without the drone. All are played in one go, far enough apart to be cut from each other, so that a kit is only made once. */
export async function singles(combat, sounds) {
  const APART = 2.6
  const script = sounds.map((events, i) => ({ t: i * APART + 0.05, events, hero: { x: 0, z: 0, loadout: STARTER } }))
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
  const swordpistol = { weapon: 'sword', off: { kind: 'gun', gun: 'pistol' }, signature: 'line' }
  const keep = { attack: false, shoot: false, equip: swordpistol, aim: [3, 0] }
  let hold = { ...keep }
  const heavy = { weapon: 'heavy', off: { kind: 'gun', gun: 'mortar' }, signature: 'upheaval' }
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
    stage.draw(run, 1 / 60, { x: 0, y: 0 }, { kits: [{ look, arms }], build: 7.2, tune: { ...tune, shake: 1 } })
    await film?.(canvas, i)
    const heard = [...all, ...events]
    if (heard.length) script.push({ t: i / 60 + 1e-4, events: heard, hero: { x: h.x, z: h.z, loadout: h.loadout } })
  }
  return { script, seconds: 13 }
}

/** A bot in the thick of it, for what a crowd costs and whether it stays clear. */
export function crowd(seconds = 40, seed = 5, works = false, off = { kind: 'gun', gun: 'mortar' }) {
  const tune = defaultTune()
  const run = newRun(works ? { ...ARENAS.crypt, groups: [{ ...ARENAS.crypt.groups[0], waves: { endless: Object.fromEntries(REGIONS.works.cast.map((kind) => [kind, 1])) } }] } : ARENAS.crypt, seed, tune, { weapon: 'heavy', off, signature: 'upheaval' })
  run.groups[0].wave = 11
  const bot = makeBot(seed, 1)
  const script = []
  let aims = null
  for (let i = 0; i < (seconds + 4) * 60; i++) {
    const all = []
    for (let k = 0; k < 2; k++) { run.heroes[0].hp = 100; step(run, [bot(run)], tune); all.push(...run.events, ...aiming(aims, aims = aimOf(run.heroes[0]), HERE)) }
    if (all.length && i >= 240) script.push({ t: (i - 240) / 60 + 1e-4, events: all, hero: { x: run.heroes[0].x, z: run.heroes[0].z, loadout: run.heroes[0].loadout } })
  }
  return { script, seconds }
}

/** A bot against a boss, in one half of its fight: from its first attack, or from just before it breaks into its second stage. Neither can die, so that everything is heard. A stag's heart and feet are told as its picture would tell them. */
export function boss(seconds = 40, seed = 3, region = 'crypt', half = 2) {
  const tune = defaultTune()
  const dive = atBoss(region === 'crypt' ? 'zone' : 'delve', seed, tune, region)
  const run = enter(dive, tune, STARTER, beforeBoss(dive))
  const bot = makeBot(seed, 0.8)
  const script = []
  let [from, beats, feet] = [null, 0, 0]
  for (let i = 0; i < 120 * 120 && (from === null || run.time < from + seconds); i++) {
    if (half === 2) halve(run)
    run.heroes[0].hp = region === 'crypt' ? 100 : 1e4
    for (const f of run.foes) if (isBoss(f)) f.hp = Math.max(f.hp, half === 2 ? (f.stage === 2 ? 20 : 0) : f.full * 0.6)
    step(run, [bot(run)], tune)
    const f = run.foes.find(isBoss)
    if (from === null && f && run.events.some((e) => e.type === 'windup' && (half === 1 ? isBoss({ kind: e.foe }) : e.attack === BOSSES[f.kind].breaks))) from = run.time - 0.1
    const { x, z, loadout } = run.heroes[0]
    const events = [...run.events]
    if (f?.kind === 'stag' && from !== null) {
      const [bare, was, stood] = [isBare(f), beats, Math.floor(feet * 2)]
      beats += beatsIn(STEP, bare ? 'bare' : f.stage === 2 ? 'fast' : 'slow')
      feet += (Math.hypot(f.vx, f.vz) * STEP) / 5.2
      events.push(...blowsBetween(was, beats).map((power) => ({ type: 'beat', x: f.x, z: f.z, power, bare })), ...(Math.floor(feet * 2) > stood ? [{ type: 'step', foe: 'stag', x: f.x, z: f.z }] : []))
    }
    if (from !== null && events.length) script.push({ t: run.time - from, events, hero: { x, z, loadout } })
  }
  return { script: script.filter(({ t }) => t < seconds), seconds }
}

export async function bake(id) {
  // What each sound holds the page up for, seen from outside: how late a timer that should fire at once is.
  let [last, worst, done] = [performance.now(), 0, false]
  const beat = new MessageChannel()
  beat.port1.onmessage = () => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; if (!done) beat.port2.postMessage(0) }
  beat.port2.postMessage(0)
  const from = performance.now()
  const { tapes } = await STYLES[id](new OfflineAudioContext(1, 1, RATE))
  done = true
  return { worst, all: performance.now() - from, seconds: [...tapes.values()].reduce((s, takes) => s + takes.reduce((n, { length }) => n + length, 0), 0) }
}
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
/** As loud as the ambience is until someone changes it. */
const AIR = 0.5
export async function cost(id) {
  const { script, seconds } = crowd()
  const { ms, took } = await render(id, script, seconds, { timed: true, air: AIR })
  ms.sort((a, b) => a - b)
  return { mean: ms.reduce((a, b) => a + b, 0) / ms.length, p95: ms[Math.floor(ms.length * 0.95)], top: ms.at(-1), load: took / seconds / 10 }
}
/** Whether the crowd clips, and whether its warnings can still be heard. */
export async function clarity(id, { script, seconds } = crowd()) {
  const isWarning = (e) => e.type === 'windup' || e.type === 'shock'
  const some = (keep) => script.map((s) => ({ ...s, events: s.events.filter(keep) }))
  const full = await render(id, script, seconds, { air: AIR })
  // The same fight with only its warnings, and with everything but.
  const only = await render(id, some(isWarning), seconds, { drone: false })
  const rest = id === 'layered' ? await render(id, script, seconds, { muted: true, air: AIR }) : await render(id, some((e) => !isWarning(e)), seconds, { air: AIR })
  const both = [full.left, full.right]
  // One that begins as the recording ends has not been heard yet.
  const stand = script.flatMap((s) => (s.t < seconds - 0.5 && s.events.some(isWarning) ? [clear([only.left, only.right], [rest.left, rest.right], s.t)] : [])).sort((a, b) => a - b)
  const { peak, low, body } = measure(both)
  return { peak, low, body, loud: loudness(both), clipped: full.clipped, warns: stand.length, middle: stand[stand.length >> 1], buried: stand.filter((d) => d < 0).length }
}
export const bossClarity = () => clarity('layered', boss())
/** Half of a fight with the stag, and the same with all it does silenced but its warnings: what its own weight hides. */
export async function stagClarity(half, seed) {
  const fight = boss(40, seed, 'works', half)
  const all = await clarity('layered', fight)
  for (const [id, mix] of Object.entries(MIXES)) if (mix.lane !== 'warning' && /stag|grown|shank|heart|bare|^(beat|stirs|uproot|bellow|answer|hung|wrenched)$/.test(id)) Object.assign(mix, { gain: 1e-6, dip: 0 })
  return { all, without: await clarity('layered', fight) }
}
/** A crowd with someone who casts this and aims all the while, which nobody could, and that very fight with the spell itself silenced: what it alone hides. */
export async function spellClarity(spell, seed) {
  const { script, seconds } = crowd(40, seed, false, { kind: 'spell', spell, level: 5 })
  const count = script.flatMap((s) => s.events).filter((e) => e.type === 'spell').length
  const fight = { seconds, script: [{ ...script[0], t: 0.01, events: [{ ...HERE, type: 'aim', spell }] }, ...script.map((s) => ({ ...s, events: s.events.filter((e) => !/aim/.test(e.type)) }))] }
  const all = await clarity('layered', fight)
  // Silenced and not left out, so that chance picks the same takes for all the rest.
  for (const mix of Object.values(CAST[spell])) Object.assign(mix, { gain: 1e-6, dip: 0 })
  const without = await clarity('layered', fight)
  return { count, all, without }
}
export const worksClarity = () => clarity('layered', crowd(40, 5, true))

/** What is heard in a place while nothing happens: the drone, with none of the ambience, as much as there is at first, and all of it. */
export async function quiet(place, gain) {
  const all = []
  for (const [name, options] of Object.entries({ drone: {}, both: { air: AIR }, most: { air: 1 }, bed: { air: AIR, drone: false } })) {
    const { left, right } = await render('now', [], 26, { place, ...options })
    // It fades in, and that is not what it is like to be there.
    const channels = [left, right].map((d) => d.slice(2 * RATE))
    all.push({ name, loud: loudness(channels), small: loudness(channels.map(laptop)), data: gain ? pack(channels, gain) : '' })
  }
  return all
}

// ------------------------------------------------------------------ layers

const NAMES = { sword: 'Everyday sword', heavy: 'Heavy sword', staff: 'Staff', pistol: 'Pistol', piercer: 'Piercing gun', mortar: 'Mortar' }
/** Someone made of each material, the most common there is. */
const WHO = { flesh: 'husk', bone: 'mite', iron: 'brute', thorn: 'briarling', copper: 'wasp', beast: 'boar' }
const HERE = { x: 1.1, z: -1.1, dx: 1, dz: 0, id: 1, facing: 0, hero: 0 }
/** Every weapon with everything it can do, as the events the game would send. `beat` is one blow, or three to hear how they vary. */
function combos(blows) {
  const all = []
  for (const by of Object.keys(ARMS)) {
    const gun = by in GUNS
    const lobbed = gun && GUNS[by].blast
    const loadout = { ...STARTER, [gun ? 'gun' : 'weapon']: by }
    const beat = (more) => {
      const script = []
      let t = 0.05
      for (let i = 0; i < blows; i++) {
        const n = gun ? 0 : i % 2
        const swing = gun ? null : WEAPONS[by].swings[n]
        const lands = lobbed ? GUNS[by].life : gun ? 0.12 : swing.time * swing.active[0]
        script.push({ t, events: [gun ? { ...HERE, type: 'shot', gun: by } : { ...HERE, type: 'swing', weapon: by, n }] })
        script.push({ t: t + lands, events: [...(gun ? [] : [{ ...HERE, type: 'sweep', weapon: by, n }]), ...(lobbed ? [{ ...HERE, type: 'blast', size: lobbed }] : []), ...more({ ...HERE, blow: lobbed ? 'blast' : gun ? 'bolt' : swing.blow })] })
        t += lobbed ? 1.5 : by === 'piercer' ? 0.7 : gun ? 0.55 : by === 'heavy' ? 1.1 : 0.7
      }
      return script.map((s) => ({ ...s, hero: { x: 0, z: 0, loadout } }))
    }
    const add = (what, more) => all.push({ by, what, script: beat(more) })
    add('miss', () => [])
    for (const [of, foe] of Object.entries(WHO)) add(of, (at) => [{ ...at, type: 'hit', foe }])
    add('block', (at) => [{ ...at, type: 'block', foe: 'bulwark' }])
    add('shell', (at) => [{ ...at, type: 'block', foe: 'tortoise' }])
    for (const [of, foe] of Object.entries(WHO)) add(`kill-${of}`, (at) => [{ ...at, type: 'kill', foe }])
    if (gun) continue
    const many = (foes) => (at) => foes.map((foe, i) => ({ ...at, x: 1.5 * Math.cos(i), z: 1.5 * Math.sin(i), type: 'hit', foe }))
    add('crowd', many(Array(8).fill('husk')))
    add('mixed', many(['husk', 'mite', 'brute', 'husk', 'mite', 'husk', 'mite', 'mite']))
    const { ground } = WEAPONS[by].swings.at(-1)
    if (ground) add('floor', (at) => [{ ...at, type: 'slam', size: ground.size }])
  }
  return all
}
/** Everything that is not a blow of the hero's: each enemy's attack from its warning to the instant it lands, and whatever has a sound of its own. */
function others(times) {
  const hero = { x: 0, z: 0, loadout: STARTER }
  const repeat = (gap, make) => Array.from({ length: times }, (_, i) => make(0.05 + i * gap)).flat().map((s) => ({ ...s, hero }))
  const attack = (by) => {
    const [foe, attack] = by.split('-')
    const { windup, reach, shock } = attack ? BLOWN[attack] : FOES[foe]
    const lands = windup * defaultTune().warning
    // Two metres outside the blow, so that a shockwave comes past.
    const e = shock ? { ...HERE, x: (reach + 2) * K, z: -(reach + 2) * K, foe, attack } : { ...HERE, foe, attack }
    if (shock) return [{ t: 0.05, events: [{ ...e, type: 'windup' }] }, { t: 0.05 + lands, events: [{ ...e, type: 'strike' }] },
      ...Array.from({ length: shock.rings }, (_, i) => ({ t: 0.05 + lands + (shock.wait + i * shock.apart) / shock.speed, events: [{ ...e, type: 'shock', from: reach }] }))].map((s) => ({ ...s, hero }))
    return repeat(lands + 1.1, (t) => [{ t, events: [{ ...e, type: 'windup' }] }, { t: t + lands, events: [FOES[foe]?.blast ? { ...e, type: 'kill', blow: 'burst', hero: undefined } : { ...e, type: 'strike' }] }])
  }
  const run = (more) => Array.from({ length: times * 4 }, (_, i) => ({ t: 0.05 + i * 0.31, events: [{ ...HERE, x: 0, z: 0, type: 'tread', ...more }], hero }))
  return [
    ...Object.keys(ATTACKS).map((by) => ({ by: 'attack', what: by, script: attack(by) })),
    ...Object.keys(SAID).filter((type) => SAID[type].length && !(type in MIXES && MIXES[type].lane === 'air')).map((type) => ({ by: 'said', what: type, script: repeat(type === 'land' || type === 'step' ? 0.45 : 1.9, (t) => [{ t, events: [{ ...HERE, type, size: 2.4, foe: 'ram' }] }]) })),
    // It falls, and bursts when the simulation lets go of it.
    { by: 'said', what: 'end-doorkeeper', script: [{ t: 0.05, events: [{ ...HERE, type: 'felled' }], hero }, { t: 1.95, events: [{ ...HERE, type: 'kill', foe: 'doorkeeper', blow: 'blast', hero: undefined }, { ...HERE, type: 'erupt' }], hero }] },
    { by: 'said', what: 'crash-doorkeeper', script: repeat(1.9, (t) => [{ t, events: [{ ...HERE, type: 'crash', foe: 'doorkeeper', attack: 'charge' }] }]) },
    // The stag goes down, its heart slows and stops, and it is gone from the fight.
    { by: 'said', what: 'end-stag', seconds: 11, script: [{ t: 0.05, events: [{ ...HERE, type: 'felled', foe: 'stag' }], hero }, ...[0.25, 1.15, 2.3, 3.7].map((t) => ({ t: 0.05 + t, events: [{ ...HERE, type: 'beat', power: 1.6 }], hero })), { t: 5.25, events: [{ ...HERE, type: 'kill', foe: 'stag', blow: 'cut' }], hero }] },
    ...[['body'], ['leg', { leg: true }], ['heart', { rich: true }]].map(([what, more]) => ({ by: 'said', what: `stag-${what}`, script: repeat(1, (t) => [{ t, events: [{ ...HERE, type: 'swing', weapon: 'sword', n: 0 }] }, { t: t + 0.09, events: [{ ...HERE, type: 'hit', foe: 'stag', blow: 'cut', ...more }] }]) })),
    // Its heart as it lies in the hill, once it is loose, and bare, with someone who goes in.
    { by: 'said', what: 'stag-beats', seconds: 11, script: [['slow', 0.05, 3.6], ['fast', 3.8, 3], ['bare', 7, 3]].flatMap(([pace, from, long]) => Array.from({ length: Math.round(long * 60) }, (_, i) => ({ t: from + i / 60, events: blowsBetween(beatsIn(i / 60, pace), beatsIn((i + 1) / 60, pace)).map((power) => ({ type: 'beat', x: 0, z: -3, power, bare: pace === 'bare' })), hero })).filter(({ events }) => events.length)) },
    ...['owl', 'toad'].map((foe) => ({ by: 'said', what: `sprout-${foe}`, script: repeat(4, (t) => [{ t, events: [{ ...HERE, type: 'sprout', foe, size: 1.5 }] }]) })),
    { by: 'said', what: 'turned-over', script: repeat(1.4, (t) => [{ t, events: [{ ...HERE, type: 'break', foe: 'tortoise', blow: 'heavy' }] }]) },
    { by: 'said', what: 'gate', script: repeat(0.7, (t) => [{ t, events: [{ ...HERE, type: 'block', foe: 'doorkeeper', blow: 'cut' }] }]) },
    { by: 'said', what: 'heal', script: repeat(0.9, (t) => [{ t, events: [{ ...HERE, type: 'heal' }] }]) },
    ...handled(),
    ...Object.entries(LOTS).map(([what, items]) => ({ by: 'found', what, ...found(items) })),
    { by: 'found', what: 'prize', ...found([{ item: 'chest/leather', prize: true }]) },
    // The boar runs, turns, and runs once more.
    { by: 'said', what: 'boar-twice', script: [[0.05, 'windup'], [0.77, 'strike'], [1.49, 'windup', { again: true }], [2.3, 'strike']].map(([t, type, more]) => ({ t, events: [{ ...HERE, type, foe: 'boar', ...more }], hero })) },
    // Someone walks up to the heart, and then its guards wake.
    { by: 'said', what: 'heart', seconds: 11, script: Array.from({ length: 24 }, (_, i) => { const n = i >> 1, second = i % 2, slow = n < 6; return { t: (slow ? n / 0.8 : 7.5 + (n - 6) / 1.9) + (second ? 0.24 / (slow ? 0.8 : 1.9) : 0) + 0.2, events: [{ type: 'beat', x: 0, z: -Math.max(3, 15 - n * 2), power: second ? 0.6 : 1 }], hero } }) },
    { by: 'said', what: 'tread', script: run() },
    { by: 'said', what: 'tread-bog', script: run({ mire: true }) },
  ]
}
/** The screens: the show at the smith, by the same clock it is drawn by, and everything a press can sound like. */
function handled() {
  const hero = { x: 0, z: 0, loadout: STARTER }
  const line = (by, what, all, more) => ({ by, what, script: all.map(([t, e]) => ({ t: 0.05 + t, events: [{ ...e, x: 0, z: 0 }], hero })), ...more })
  /** `until` is when somebody presses to get it over with. */
  const show = (temper, until = Infinity) => {
    const it = { blows: temper ? blowsFor(temper) : 1, worn: !!temper, t: 0 }
    const last = it.blows - 1
    const all = [[0, { type: 'pour' }], ...Array.from({ length: last }, (_, n) => [landsAt(n), { type: 'blow', n }]), [landsAt(last), { type: 'made', temper }], ...(temper === 5 ? [[heroAt(it) + DARK, { type: 'light' }]] : [])]
    return until < Infinity ? [...all.filter(([t]) => t < until), [until, { type: 'made', temper, cut: true }]] : all
  }
  const things = (n, item) => Array.from({ length: n }, () => item)
  const three = (type, item) => [0, 0.9, 1.8].map((t) => [t, { type, item }])
  return [
    ...[2, 3, 4, 5].map((temper) => line('smith', String(temper), show(temper), { seconds: endOf({ blows: blowsFor(temper), worn: true, t: 0 }) + 2 })),
    line('smith', 'heart', show(null)),
    // Cut short in the ring of a blow, which is the worst moment for it.
    line('smith', 'cut', show(4, landsAt(1) + 0.03)),
    line('smith', 'cut-5', show(5, landsAt(1) + 0.03)),
    ...Object.entries({ leather: 'chest/leather', plate: 'chest/hound', blade: 'weapon/worn', gun: 'gun/old' }).map(([what, item]) => line('wear', what, three('don', item))),
    ...Object.entries({ leather: 'chest/leather', plate: 'chest/hound' }).map(([what, item]) => line('off', what, three('doff', item))),
    line('apart', 'metal', three('apart', 'x').map(([t]) => [t, { type: 'apart', items: ['chest/hound'] }])),
    line('apart', 'gun', three('apart', 'x').map(([t]) => [t, { type: 'apart', items: ['gun/old'] }])),
    line('apart', 'many-metal', [[0, { type: 'apart', items: things(20, 'chest/hound') }]]),
    line('apart', 'many-guns', [[0, { type: 'apart', items: things(12, 'gun/old') }]]),
    line('apart', 'many', [[0, { type: 'apart', items: [...things(14, 'chest/hound'), ...things(6, 'gun/old')] }]]),
    // As fast as a held stick goes.
    line('screen', 'held', Array.from({ length: 24 }, (_, i) => [i ? 0.35 + (i - 1) * 0.09 : 0, { type: 'look' }])),
    line('screen', 'step', Array.from({ length: 6 }, (_, i) => [i * 0.3, { type: 'look' }])),
    line('screen', 'tab', [0, 0.5, 1].map((t) => [t, { type: 'turn' }])),
    line('screen', 'short', [0, 0.6, 1.2].map((t) => [t, { type: 'short' }])),
  ]
}
const KINDS_FOUND = ['ore', 'helm/leather', 'scrap', 'chest/hound', 'cores', 'gun/old', 'hearts', 'weapon/worn']
const mixed = (n) => Array.from({ length: n }, (_, i) => ({ item: KINDS_FOUND[i % KINDS_FOUND.length], n: 4 }))
const LOTS = { leather: [{ item: 'helm/leather' }], metal: [{ item: 'chest/hound' }], gun: [{ item: 'gun/old' }], ore: [{ item: 'ore', n: 6 }], scrap: [{ item: 'scrap', n: 6 }], core: [{ item: 'cores', n: 1 }], heart: [{ item: 'hearts', n: 1 }], twenty: mixed(20), 'twenty-ore': Array.from({ length: 20 }, () => ({ item: 'ore', n: 6 })) }
/** Thrown down around a hero who stands there, and picked up. The real simulation moves them and the real picture tells what is heard, so the sound keeps the time the player sees. */
function found(items) {
  const tune = defaultTune()
  const run = newRun(OPEN, 1, tune)
  for (const g of run.groups) g.t = 1e9
  const [h] = run.heroes
  Object.assign(h, { x: 0, z: 0 })
  run.finds = items.map((f, i) => ({ id: `d${i}`, at: { x: 0, z: 0 }, ...f, now: { kind: 'lying', x: 0, z: 0, vx: Math.sin(i * 2.4) * 2.6, vz: Math.cos(i * 2.4) * 2.6, t: 0 } }))
  let told = items.map(({ prize }) => ({ type: 'drop', prize, x: 0, z: 0 }))
  const finds = new Finds(new Scene(), (at, item, first) => first && told.push({ type: 'falls', item, x: at.x, z: at.z }), ({ hero, x, z }) => told.push({ type: 'raised', hero, x, z }), (by, _, first) => first && told.push({ ...by, x: 0, z: 0 }))
  const script = []
  for (let i = 0; i < 6 * 60; i++) {
    for (let k = 0; k < 1 / 60 / STEP - 0.5; k++) {
      step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 5 }, attack: false, shoot: false, dash: false }], tune)
      for (const e of run.events) if (e.type === 'find') finds.take(e)
    }
    finds.draw(run, i / 60, 1 / 60, () => true)
    if (told.length) script.push({ t: 0.05 + i / 60, events: told, hero: { x: 0, z: 0, loadout: STARTER } })
    told = []
  }
  return { script, seconds: 6 }
}
/** How loud finds are as they land and as they come in, however many there are, and a gun's shot and a sword blow to hold them against. */
export async function foundLevels() {
  const hero = { x: 0, z: 0, loadout: STARTER }
  const blow = [{ t: 0.05, events: [{ ...HERE, type: 'swing', weapon: 'sword', n: 0 }], hero }, { t: 0.14, events: [{ ...HERE, type: 'hit', foe: 'husk', blow: 'cut' }], hero }]
  const all = { 'a sword blow': { script: blow, seconds: 3 }, ...Object.fromEntries(Object.entries(LOTS).map(([what, items]) => [what, found(items)])), 'sixty': found(mixed(60)) }
  const rows = []
  for (const [what, { script, seconds }] of Object.entries(all)) {
    const { left, right, clipped } = await render('layered', script, seconds, { drone: false, place: 'open' })
    const from = script.find((s) => s.events.some((e) => e.type === 'find'))?.t ?? seconds
    const part = (a, b) => { const ch = [left, right].map((d) => d.slice(Math.round(a * RATE), Math.round(b * RATE))); return { punch: punch(ch), peak: 20 * Math.log10(peakOf(ch) + 1e-6) } }
    const takes = script.flatMap((s) => s.events.filter((e) => e.type === 'find').map(() => s.t))
    rows.push({ what, clipped, lands: part(0, from), comes: from < seconds ? part(from, seconds) : null, over: takes.length ? takes.at(-1) - takes[0] : 0 })
  }
  return rows
}
/** The button goes down, a cut comes, and it is held on until the blow is let go. Played through the real `step`, into a group of enemies who stand still and then, if it is a full one, once more into nobody. */
function signed(id, power = 1) {
  const weapon = id === 'upheaval' ? 'heavy' : 'sword'
  const tune = defaultTune()
  const run = newRun(OPEN, 1, tune, { weapon, off: { kind: 'gun', gun: 'pistol' }, signature: id })
  for (const g of run.groups) g.t = 1e9
  const [h] = run.heroes
  Object.assign(h, { x: 0, z: 0, facing: 0 })
  const around = [[0.4, 3], [-0.9, 3.8], [0.8, 4.6], [-0.3, 5.4], [0.6, 6.2]].map(([x, z], i) => (id === 'undertow' ? [3.4 * Math.sin(i * 1.25), 3.4 * Math.cos(i * 1.25)] : [x, z]))
  const group = () => around.map(([x, z], i) => { const kind = ['husk', 'mite', 'husk', 'brute', 'husk'][i]; return { id: 900 + i, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 } } })
  const [first] = WEAPONS[weapon].swings
  const gathers = GATHER.least + power * (GATHER.full - GATHER.least) + (power === 1 ? 0.35 : 0)
  const script = []
  let holds = 0
  for (let t = 0, i = 0; t < 6.8; i++, t = i * STEP) {
    const press = i === 6 || (power === 1 && i === Math.round(3.6 / STEP))
    if (press) holds = first.time * first.chain + gathers
    // Only once the cut is over, because the signature is what this is about.
    if (h.action.kind === 'charge' && h.action.t < STEP * 1.5 && t < 3) run.foes = group()
    if (t > 3.4) run.foes = []
    step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: { x: h.x, z: h.z + 99 }, attack: press, hold: holds > 0, shoot: false, dash: false }], tune)
    holds -= STEP
    if (run.events.length) script.push({ t, events: run.events, hero: { x: h.x, z: h.z, loadout: h.loadout } })
  }
  return { by: 'moment', what: power === 1 ? id : `${id}-weak`, script }
}
/** Aimed for a second, let go, and all that comes of it, played through the real `step` with nobody fighting back. */
function spelled(spell, level) {
  const tune = defaultTune()
  const run = newRun(OPEN, 1, tune, { weapon: 'sword', off: { kind: 'spell', spell, level }, signature: 'line' })
  for (const g of run.groups) g.t = 1e9
  const [h] = run.heroes
  Object.assign(h, { x: 0, z: 0, facing: 0 })
  const kinds = ['husk', 'mite', 'husk', 'brute', 'husk', 'husk', 'mite', 'husk']
  run.foes = kinds.map((kind, i) => {
    const [x, z] = spell === 'lash' ? [i % 2 ? 1 : -1, 3 + i * 1.6] : [2.4 * Math.sin(i * 0.8), 5 + 2.4 * Math.cos(i * 0.8)]
    return { id: 900 + i, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp: FOES[kind].hp * 3, full: FOES[kind].hp * 3, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 } }
  })
  const script = []
  const seconds = 7
  for (let i = 0, aims = null; i < seconds / STEP; i++) {
    step(run, [{ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: spell === 'lash' ? 3 : 5 }, attack: false, cast: i === 6, shoot: i >= 6 && i < 1.1 / STEP, dash: false }], tune)
    const events = [...run.events, ...aiming(aims, aims = aimOf(h), { hero: 0, x: h.x, z: h.z })]
    if (events.length) script.push({ t: i * STEP, events, hero: { x: h.x, z: h.z, loadout: h.loadout } })
  }
  return { by: 'moment', what: `${spell}-${level}`, script, seconds }
}
/** Moments of a fight told by hand, to hear one thing by itself. */
function moments() {
  const cut = (weapon, t, type, more = {}) => {
    const { time, active, blow } = WEAPONS[weapon].swings[0]
    return [{ t, events: [{ ...HERE, type: 'swing', weapon, n: 0 }] }, { t: t + time * active[0], events: type ? [{ ...HERE, type, foe: 'husk', blow, ...more }] : [] }]
  }
  const say = (t, type, more = {}) => ({ t, events: [{ ...HERE, x: 0, z: 0, type, ...more }] })
  const gather = (t, held, weapon) => [say(t, 'charge'), say(t + GATHER.full, 'charged'), say(t + GATHER.full + held, 'signature', { signature: weapon === 'heavy' ? 'upheaval' : 'line', power: 1 })]
  const lit = FOES.bloat.windup * defaultTune().warning
  const bloat = (t, type, more) => ({ t, events: [{ ...HERE, type, foe: 'bloat', ...more }] })
  const line = (what, script, weapon = 'sword') => {
    const at = new Map()
    // What comes in the same instant is told together, as the game does.
    for (const { t, events } of script.flat()) { const k = Math.round(t * 60); at.set(k, [...(at.get(k) ?? []), ...events]) }
    const hero = { x: 0, z: 0, loadout: { ...STARTER, weapon } }
    return { by: 'moment', what, script: [...at].sort(([a], [b]) => a - b).map(([k, events]) => ({ t: k / 60, events, heroes: [hero, { ...hero, x: 2 }] })) }
  }
  // Someone else's fight close by, with warnings in it.
  const din = Array.from({ length: 11 }, (_, i) => ({ t: 0.1 + i * 0.29, events: [{ ...HERE, x: 1 + (i % 3), z: i % 2 ? 1.5 : -1.5, type: i % 4 === 3 ? 'windup' : 'hit', foe: ['husk', 'mite', 'brute', 'acolyte'][i % 4], blow: 'cut', hero: 1 }] }))
  return [
    ...Object.keys(SIGNATURES).flatMap((id) => [signed(id), signed(id, 0.3)]),
    ...Object.keys(SPELLS).flatMap((id) => [1, 3, 5].map((level) => spelled(id, level))),
    line('charge', gather(0.05, 1.2, 'sword')),
    line('charge-heavy', gather(0.05, 1.2, 'heavy'), 'heavy'),
    line('charge-broken', [say(0.05, 'charge'), say(0.5, 'uncharge'), say(1.6, 'charge'), say(1.6 + GATHER.full, 'charged'), say(3, 'uncharge')]),
    line('charge-crowd', [gather(0.8, 0.9, 'sword'), din]),
    line('prime', [bloat(0.05, 'prime', { heat: 0 }), bloat(1.65, 'windup'), bloat(1.65 + lit, 'kill', { blow: 'burst', hero: undefined })]),
    line('prime-cool', [bloat(0.05, 'prime', { heat: 0 }), bloat(1.15, 'cool', { heat: 0.68 }), bloat(2.05, 'prime', { heat: 0.18 }), bloat(2.65, 'cool', { heat: 0.54 })]),
    line('ward', [0, 0.45, 0.9].map((t) => cut('sword', 0.05 + t, 'ward'))),
    line('ward-many', Array.from({ length: 20 }, (_, i) => ({ t: 0.05 + i * 0.12, events: [{ ...HERE, type: 'ward', foe: 'brute', blow: 'bolt' }] }))),
    line('resist', [0, 0.45, 0.9, 1.35].flatMap((t, i) => [cut('sword', 0.05 + t, 'hit'), i % 2 ? cut('sword', 0.05 + t, 'resist').slice(1) : []])),
  ]
}
/** Every combination through the game's own code in one place, each on its own. Three blows of each to listen to, or one to measure. */
export async function layers(place, blows, only = '') {
  const fights = blows === 1 ? [] : [{ by: 'boss', what: 'fight', ...boss(30) }, { by: 'boss', what: 'stag-1', ...boss(30, 4, 'works', 1) }, { by: 'boss', what: 'stag-2', ...boss(30, 4, 'works', 2) }]
  let end = 0
  const list = [...combos(blows), ...others(blows === 1 ? 1 : 2), ...moments(), ...fights].filter(({ by, what }) => `${by} ${what}`.startsWith(only))
    .map((one) => { const from = end; end += one.seconds ? one.seconds + 2 : blows === 1 ? 5 : 7; return { ...one, from, end } })
  const script = list.flatMap(({ script, from }) => script.map((s) => ({ ...s, t: s.t + from })))
  const { left, right, clipped } = await render('layered', script, end, { drone: false, place })
  return { clipped, all: list.map(({ by, what, from, end }) => ({ by, what, name: NAMES[by] ?? by, channels: [left, right].map((d) => d.slice(Math.round(from * RATE), Math.round(end * RATE))) })) }
}
const PARTS = [[0, 80], [80, 250], [250, 600], [600, 1200], [1200, 4000], [4000, 0]]
export async function layerTable(place) {
  const { clipped, all } = await layers(place, 1)
  return { clipped, rows: all.map(({ by, what, channels }) => {
    const mono = channels[0].map((v, i) => (v + channels[1][i]) / 2)
    const parts = PARTS.map(([lo, hi]) => band(mono, lo, hi))
    const sum = parts.reduce((a, b) => a + b)
    return { by, what, ...measure(channels), parts: parts.map((p) => p / sum) }
  }) }
}
export async function layerClips(place, gain, only) {
  const { all } = await layers(place, 3, only)
  return all.map(({ by, what, name, channels }) => {
    // Up to where it can no longer be heard.
    const end = Math.max(...channels.map((d) => d.findLastIndex((v) => Math.abs(v) > 0.0008))) + RATE * 0.1
    return { by, what, name, peak: peakOf(channels) * gain, data: pack(channels.map((d) => d.slice(0, end)), gain) }
  })
}
/** For every take that strikes: milliseconds from where it is started to where it is first a quarter as loud as it gets. Layers line up if these agree. */
export async function onsets() {
  const { tapes, mixes } = await STYLES.layered(new OfflineAudioContext(1, 1, RATE))
  return [...tapes].filter(([id]) => mixes[id] && !mixes[id].lane && !/^(kill|strike|door$|drop)/.test(id)).map(([id, takes]) => ({ id, ms: takes.map(({ sound, at, length }) => {
    const d = sound.getChannelData(0).subarray(Math.round(at * RATE), Math.round((at + length) * RATE))
    const top = peakOf([d])
    return (d.findIndex((v) => Math.abs(v) > top / 4) / RATE) * 1000
  }) }))
}

/** What a sound is to tell it from another: how loud it is in each part of its range, through its first 0.8 s. */
function shape(channels) {
  const mono = channels[0].map((v, i) => v + channels[1][i])
  const cells = [[90, 220], [220, 500], [500, 1100], [1100, 2400], [2400, 5000], [5000, 0]].flatMap(([lo, hi]) => {
    let x = filter(mono, 'high', lo)
    if (hi) x = filter(x, 'low', hi)
    return Array.from({ length: 10 }, (_, i) => energy(x, Math.round(i * 0.08 * RATE), Math.round((i + 1) * 0.08 * RATE)))
  })
  const top = Math.max(...cells)
  const dB = cells.map((e) => Math.max(-30, DB(e / top)))
  const mean = dB.reduce((a, b) => a + b) / dB.length
  return dB.map((v) => v - mean)
}
/** Every warning by itself, and which other one is most like it, from 0 for nothing in common to 1 for the same. */
export async function warnings() {
  const all = Object.entries(ATTACKS).flatMap(([by, { again }]) => (again ? [by, `${by}-again`] : [by]))
  const APART = 2.6
  const script = all.map((by, i) => { const [foe, how] = by.split('-'); return { t: i * APART + 0.05, events: [{ ...HERE, type: 'windup', foe, ...(how === 'again' ? { again: true } : { attack: how }) }], hero: { x: 0, z: 0, loadout: STARTER } } })
  const { left, right } = await render('layered', script, all.length * APART, { drone: false })
  const cut = all.map((_, i) => [left, right].map((d) => d.slice(Math.round((i * APART + 0.05) * RATE), Math.round((i + 1) * APART * RATE))))
  const shapes = cut.map(shape)
  const same = (a, b) => { let [ab, aa, bb] = [0, 0, 0]; a.forEach((v, i) => { ab += v * b[i]; aa += v * v; bb += b[i] * b[i] }); return ab / Math.sqrt(aa * bb) }
  return all.map((by, i) => {
    const [like, much] = all.map((o, j) => [o, i === j ? -1 : same(shapes[i], shapes[j])]).sort((a, b) => b[1] - a[1])[0]
    return { by, like, much, punch: punch(cut[i]), small: punch(cut[i].map(laptop)) }
  })
}
