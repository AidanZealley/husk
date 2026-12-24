import '@fontsource/jersey-10/latin.css'
import { ARSENAL, armsOffered, classesOf } from '../render/arms'
import { BUILT, type BuiltId, entry, outfit } from '../render/gear'
import { Pipeline } from '../render/pipeline'
import { Stage } from '../render/stage'
import type { Level } from '../render/temper'
import { ARENAS } from '../sim/arenas'
import { makeBot } from '../sim/bot'
import { begin, type Dive, enter, onward } from '../sim/dive'
import { isEndless } from '../sim/area'
import type { DiveId } from '../sim/places'
import { type Input, newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { Armoury } from './armoury'
import { Controls } from './input'
import { post, stale } from './page'
import { loadSettings, saveSettings } from './settings'
import { Signs } from './signs'
import { Sound } from './sound'
import { arithmetic, FrameLog, machine, speedTest } from './speedtest'
import { type Mode, UI } from './ui'

const canvas = document.querySelector('canvas')!
const settings = loadSettings()
const pipe = new Pipeline(canvas)
pipe.setRows(settings.rows)
const controls = new Controls(canvas, pipe)
const sound = new Sound(settings.volume)
const log = new FrameLog()
const armoury = new Armoury(canvas)
const signs = new Signs(pipe)

const freshSeed = () => (Math.random() * 2 ** 31) | 0
let mode: Mode = 'title'
let stage = new Stage(pipe, settings.arena, hear)
/** The dive the current run belongs to, or null in the endless arena. */
let dive: Dive | null = null
/** Where and when the hero fell on this dive, to send with its result. */
let falls: { area: string; x: number; z: number; time: number }[] = []
/** The fallen hero asked to stand up again. Taken by the next step. */
let stand = false
let run: Run
/** A bot plays behind the title screen, and in tests. */
let bot: ReturnType<typeof makeBot> | null = null

/** The title screen and tests play silently. */
function hear(...heard: Parameters<Sound['play']>[0]) {
  if (mode !== 'title' && mode !== 'testing' && mode !== 'armoury') sound.play(heard)
}
function start(next: Mode, botSkill?: number) {
  const seed = freshSeed()
  dive = null
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  play(newRun(ARENAS[settings.arena], seed, settings.tune, classesOf(settings.arms)))
  setMode(next)
}
function descend(id: DiveId, botSkill?: number) {
  const seed = freshSeed()
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  falls = []
  dive = begin(id, seed, settings.tune)
  play(enter(dive, settings.tune, classesOf(settings.arms)))
  setMode('playing')
}
/** The only place a new run is taken up, so the stage always has the shape of the area the run is in. */
function play(next: Run) {
  run = next
  controls.release()
  openWorld(run.area.world)
  stage.enter(run.area, run.hero)
  if (dive) ui.banner(run.area.name)
}
/** Through an open exit: into the next area, or out. */
function leave() {
  const next = dive && onward(dive, run)
  if (next) {
    dive = next
    ui.fade()
    return play(enter(dive, settings.tune, classesOf(settings.arms)))
  }
  void post({ kind: 'dive', dive: dive?.id, seed: dive?.seed, path: dive?.path, ...total(), falls, bot: !!bot })
  setMode('done')
}
const total = () => ({ time: Math.round((dive?.time ?? 0) + run.time), kills: (dive?.kills ?? 0) + run.kills })
function setMode(next: Mode) {
  mode = next
  controls.release()
  ui.mode(next, run, { ...total(), falls: falls.length })
}

/** The armoury opens over the title or the pause screen, and closes back onto it. */
const closeArmoury = () => setMode(bot ? 'title' : 'paused')

function openWorld(id: Run['area']['world']) {
  if (stage.id === id) return
  stage.dispose()
  stage = new Stage(pipe, id, hear)
}

const ui: UI = new UI(settings, {
  begin: () => { sound.start(); start('playing') },
  descend: (id) => { sound.start(); descend(id) },
  again: () => (dive ? descend(dive.id) : start('playing')),
  stand: () => { stand = true; setMode('playing') },
  title: () => start('title', 0.95),
  resume: () => { if (run.hero.action.kind !== 'dead') setMode('playing') },
  armoury: () => setMode('armoury'),
  leave: closeArmoury,
  change() {
    saveSettings(settings)
    sound.setVolume(settings.volume)
    pipe.setRows(settings.rows)
    // Positions from one arena mean nothing in another. A dive is not in an arena, so it carries on.
    if (dive || stage.id === settings.arena) return
    const was = mode
    start(was, bot ? 0.95 : undefined)
  },
  async speedTest() {
    const { arena, rows, tune } = settings
    settings.tune = defaultTune()
    ui.busy('Speed test')
    const results = await speedTest(pipe, log, (a, r) => {
      settings.arena = a
      pipe.setRows(r)
      start('testing', 1)
      Object.assign(run.groups[0], { wave: 9 })
      run.hero.hp = 1e6
    }, (t) => ui.busy(t))
    Object.assign(settings, { arena, rows, tune })
    pipe.setRows(rows)
    start('title', 0.95)
    const sent = await post({ kind: 'speed', ...machine(pipe), arithmetic: arithmetic(), results })
    ui.busy(`${results[0].gap} ms per frame at Fine, ${results[4].gap} ms at Medium. ${sent ? 'Results sent, thank you.' : 'Could not send the results.'}`)
  },
  note: (text) =>
    post({ text, arena: run.area.id, dive: dive && { ...dive, falls }, scheme: settings.scheme, rows: settings.rows, look: settings.look, heads: settings.build, arms: settings.arms, seed: run.seed, groups: run.groups, time: run.time, hero: { x: run.hero.x, z: run.hero.z, hp: run.hero.hp }, tune: settings.tune, frame: log.take(), machine: machine(pipe) }),
})
start('title', 0.95)

addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return
  if (mode === 'playing') setMode('paused')
  else if (mode === 'paused') setMode('playing')
  else if (mode === 'armoury') closeArmoury()
})
addEventListener('blur', () => { if (mode === 'playing' && !bot) setMode('paused') })

/** Nobody is using the window. Drawing anyway keeps the whole computer busy, which on a Mac makes typing in other apps lag. */
const away = () => !document.hasFocus() && mode !== 'testing'

let last = performance.now()
let owed = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  const ms = now - last
  last = now
  if (away()) return
  const began = performance.now()
  const dt = Math.min(0.05, ms / 1000)
  // Whole steps only, carrying the remainder, so motion stays even at 60 and 120 Hz alike.
  owed += dt / STEP
  const steps = Math.round(owed)
  owed -= steps
  advance(steps)
  draw(dt)
  ui.hud(run, settings.tune)
  log.add(ms, performance.now() - began)
}
// A new size clears the picture.
addEventListener('resize', () => { if (away()) draw(0) })

function draw(dt: number) {
  const { look, arms, build, tune } = settings
  const opts = { look, arms, build, warning: tune.warning, shake: tune.shake, reach: tune.reach }
  if (mode === 'armoury') stage.draw(armoury.run(run, arms, dt), dt, { x: 0, y: 0 }, { ...opts, view: armoury.view(ui.panel(), ui.close) })
  else stage.draw(run, dt, mode === 'playing' ? controls.look : { x: 0, y: 0 }, opts)
  signs.draw(run, stage, mode === 'playing' || mode === 'paused')
}

function advance(steps: number) {
  if (mode === 'paused' || mode === 'armoury') return
  const events: RunEvent[] = []
  for (let i = 0; i < steps && !run.left; i++) {
    step(run, { ...(bot ? bot(run) : controls.read(run, stage.focus, settings.scheme)), equip: classesOf(settings.arms), rise: stand }, settings.tune)
    stand = false
    events.push(...run.events)
  }
  stage.show(events)
  if (mode === 'testing') return
  if (mode === 'title') {
    if (run.hero.action.kind === 'dead' && run.hero.action.t > 2) start('title', 0.95)
    return
  }
  hear(...events)
  for (const e of events) {
    if (e.type === 'wave' && isEndless(run.area)) ui.banner(`Wave ${e.n}`)
    if (e.type === 'dead' && dive) falls.push({ area: run.area.id, x: e.x, z: e.z, time: total().time })
    if (e.type === 'hurt' || e.type === 'dead') ui.hurt()
  }
  if (mode === 'playing' && run.hero.action.kind === 'dead' && run.hero.action.t > 1.1) setMode('dead')
  if (mode === 'playing' && run.left) leave()
}
/** Where a point on the floor is in the window, for tools/poses.mjs. */
const spot = (x: number, z: number) => pipe.locate(x, z, stage.focus)
/** Steps the game by hand and draws the result, for tools/poses.mjs. Without an input, the bot plays. No seconds at all redraws the same moment. */
function film(input: Input | null, seconds: number, fresh = false) {
  if (fresh) start('testing')
  if (!seconds) return draw(STEP)
  const n = Math.max(1, Math.round(seconds / STEP))
  for (let i = 0; i < n; i++) {
    step(run, input ?? bot!(run), settings.tune)
    stage.show(run.events)
    if (i % 2 || i === n - 1) draw(n === 1 ? STEP : STEP * 2)
  }
}
let posed = ''
/** Draws the hero on show for long enough that the cloak settles and any smoke rises, for tools/gear.mjs. */
function exhibit(gear: Partial<Pick<typeof settings, 'look' | 'arms'>>, facing: number, close: boolean, doing: Partial<Run['hero']> = {}) {
  Object.assign(settings, gear)
  // The same pose seen from another distance is already settled.
  const pose = JSON.stringify([gear, facing, doing])
  const settled = pose === posed
  posed = pose
  const view = armoury.view(0, close)
  pipe.zoom(view.height)
  stage.focus.copy(view.at)
  for (let i = settled ? 39 : 0; i < 40; i++) {
    armoury.facing = facing
    const still = armoury.run(run, settings.arms, 0)
    // Arriving from far away hangs the cloak afresh, instead of swinging it round from the last picture.
    if (!i) still.hero.x += 50
    Object.assign(still.hero, doing)
    stage.draw(still, 0.05, { x: 0, y: 0 }, { look: settings.look, arms: settings.arms, build: settings.build, warning: 1, shake: 0, reach: 1, view })
  }
}
if (!location.search.includes('film')) {
  draw(0) // for a window opened behind another
  requestAnimationFrame(frame)
}

// An open tab learns about new builds without interrupting play.
setInterval(async () => { if (await stale()) ui.update() }, 60_000)

/** The nearest built sets below and above one on its path, for tools/block.mjs. */
function ladder(id: BuiltId) {
  const rung = entry(id).rung
  const path = BUILT.filter((k) => entry(k).rung?.path === rung?.path).sort((a, b) => entry(a).rung!.tier - entry(b).rung!.tier)
  const i = path.indexOf(id)
  return rung ? [path[i - 1], path[i + 1]] : []
}

/** For the browser check in tools/. */
Object.assign(window, { husk: { ARSENAL, armsOffered, run: () => run, film, exhibit, sets: BUILT, ladder, outfit: (id: BuiltId, level?: Level) => outfit(id, level), spot, slip: () => stage.slip(), mode: () => mode, settings, frames: () => log.take(), autoplay: (skill: number) => start('playing', skill), dive: (id: DiveId, skill?: number) => descend(id, skill), progress: () => dive, advance, arithmetic } })
