import '@fontsource/jersey-10/latin.css'
import { BUILT, type BuiltId, outfit } from '../render/gear'
import { Pipeline } from '../render/pipeline'
import { Stage } from '../render/stage'
import type { Level } from '../render/temper'
import { type ArenaId, ARENAS } from '../sim/arenas'
import { makeBot } from '../sim/bot'
import { type Input, newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { Armoury } from './armoury'
import { Controls } from './input'
import { Menu } from './menu'
import { $, post, stale } from './page'
import { loadSettings, saveSettings } from './settings'
import { Sound } from './sound'
import { arithmetic, FrameLog, machine, speedTest } from './speedtest'
import { type Mode, UI } from './ui'

const canvas = document.querySelector('canvas')!
const settings = loadSettings()
const pipe = new Pipeline(canvas)
pipe.setRows(settings.rows)
const controls = new Controls(canvas, pipe)
const menu = new Menu()
const sound = new Sound(settings.volume)
const log = new FrameLog()
const armoury = new Armoury(canvas)

const freshSeed = () => (Math.random() * 2 ** 31) | 0
let mode: Mode = 'title'
let stage = new Stage(pipe, settings.arena, hear)
let run: Run
/** A bot plays behind the title screen, and in tests. */
let bot: ReturnType<typeof makeBot> | null = null

/** The title screen and tests play silently. */
function hear(...heard: Parameters<Sound['play']>[0]) {
  if (mode !== 'title' && mode !== 'testing' && mode !== 'armoury') sound.play(heard)
}
function start(next: Mode, botSkill?: number) {
  const seed = freshSeed()
  run = newRun(seed, settings.tune, settings.loadout)
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  controls.release()
  setMode(next)
}
function setMode(next: Mode) {
  mode = next
  controls.release()
  ui.mode(next, run)
}

/** The armoury opens over the title or the pause screen, and closes back onto it. */
const closeArmoury = () => setMode(bot ? 'title' : 'paused')

function openArena(id: ArenaId) {
  settings.arena = id
  if (stage.id === id) return
  stage.dispose()
  stage = new Stage(pipe, id, hear)
}

const ui: UI = new UI(settings, {
  begin: () => { sound.start(); start('playing') },
  resume: () => { if (run.hero.action.kind !== 'dead') setMode('playing') },
  armoury: () => setMode('armoury'),
  leave: closeArmoury,
  change() {
    saveSettings(settings)
    sound.setVolume(settings.volume)
    pipe.setRows(settings.rows)
    if (stage.id === settings.arena) return
    const was = mode
    openArena(settings.arena)
    // Positions from one arena mean nothing in another.
    if (bot) { start('title', 0.95); if (mode !== was) setMode(was) }
    else { run = newRun(freshSeed(), settings.tune, settings.loadout); ui.mode(mode, run) }
  },
  async speedTest() {
    const { arena, rows, tune } = settings
    settings.tune = defaultTune()
    ui.busy('Speed test')
    const results = await speedTest(pipe, log, (a, r) => {
      openArena(a)
      pipe.setRows(r)
      start('testing', 1)
      run.wave = 9
      run.hero.hp = 1e6
    }, (t) => ui.busy(t))
    Object.assign(settings, { arena, rows, tune })
    pipe.setRows(rows)
    openArena(arena)
    start('title', 0.95)
    const sent = await post({ kind: 'speed', ...machine(pipe), arithmetic: arithmetic(), results })
    ui.busy(`${results[0].gap} ms per frame at Fine, ${results[4].gap} ms at Medium. ${sent ? 'Results sent, thank you.' : 'Could not send the results.'}`)
  },
  note: (text) =>
    post({ text, arena: settings.arena, scheme: settings.scheme, device: controls.device, rows: settings.rows, look: settings.look, loadout: run.hero.loadout, seed: run.seed, wave: run.wave, time: run.time, hero: { x: run.hero.x, z: run.hero.z, hp: run.hero.hp }, tune: settings.tune, frame: log.take(), machine: machine(pipe) }),
})
start('title', 0.95)

/** Escape, or a controller's menu button. */
function toggle() {
  if (mode === 'playing') setMode('paused')
  else if (mode === 'paused') setMode('playing')
  else if (mode === 'armoury') closeArmoury()
}
addEventListener('keydown', (e) => { if (e.code === 'Escape') toggle() })
// A controller that runs flat or drops out should not cost the run.
addEventListener('gamepaddisconnected', () => { if (mode === 'playing' && !bot && controls.device === 'pad') setMode('paused') })
// A run begun with a controller may start silent, because browsers want a click or a key before any sound.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.wake())

const PANELS: Partial<Record<Mode, string>> = { title: '#title', paused: '#options', armoury: '#armoury', dead: '#dead' }
function usePad(now: number) {
  const pressed = controls.poll(settings.tune)
  const panel = PANELS[mode]
  if (pressed.includes('start') || (panel && pressed.includes('b'))) toggle()
  else menu.update(panel ? $(panel) : null, controls.pad, pressed, now)
}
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
  usePad(now)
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
  const { look, loadout, tune } = settings
  const opts = { look, warning: tune.warning, shake: tune.shake, reach: tune.reach }
  if (mode === 'armoury') stage.draw(armoury.run(loadout, dt), dt, { x: 0, y: 0 }, { ...opts, view: armoury.view(ui.panel(), ui.close) })
  else stage.draw(run, dt, mode === 'playing' ? controls.look : { x: 0, y: 0 }, { ...opts, sight: mode === 'playing' && !bot ? controls.sight(run) : null })
}

function advance(steps: number) {
  if (mode === 'paused' || mode === 'armoury') return
  const events: RunEvent[] = []
  const arena = ARENAS[settings.arena]
  for (let i = 0; i < steps; i++) {
    step(run, { ...(bot ? bot(run, arena) : controls.read(run, stage.focus, settings)), equip: settings.loadout }, arena, settings.tune)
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
    if (e.type === 'wave') ui.banner(`Wave ${e.n}`)
    if (e.type === 'hurt' || e.type === 'dead') ui.hurt()
  }
  if (mode === 'playing' && run.hero.action.kind === 'dead' && run.hero.action.t > 1.1) setMode('dead')
}
/** Where a point on the floor is in the window, for tools/poses.mjs. */
const spot = (x: number, z: number) => pipe.locate(x, z, stage.focus)
/** Steps the game by hand and draws the result, for tools/poses.mjs. Without an input, the bot plays. No seconds at all redraws the same moment. */
function film(input: Input | null, seconds: number, fresh = false) {
  if (fresh) start('testing')
  if (!seconds) return draw(STEP)
  const n = Math.max(1, Math.round(seconds / STEP))
  for (let i = 0; i < n; i++) {
    const arena = ARENAS[settings.arena]
    step(run, input ?? bot!(run, arena), arena, settings.tune)
    stage.show(run.events)
    if (i % 2 || i === n - 1) draw(n === 1 ? STEP : STEP * 2)
  }
}
let posed = ''
/** Draws the hero on show for long enough that the cloak settles and any smoke rises, for tools/gear.mjs. */
function exhibit(gear: Partial<Pick<typeof settings, 'look' | 'loadout'>>, facing: number, close: boolean, doing: Partial<Run['hero']> = {}) {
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
    const still = armoury.run(settings.loadout, 0)
    // Arriving from far away hangs the cloak afresh, instead of swinging it round from the last picture.
    if (!i) still.hero.x += 50
    Object.assign(still.hero, doing)
    stage.draw(still, 0.05, { x: 0, y: 0 }, { look: settings.look, warning: 1, shake: 0, reach: 1, view })
  }
}
if (!location.search.includes('film')) {
  draw(0) // for a window opened behind another
  requestAnimationFrame(frame)
}

// An open tab learns about new builds without interrupting play.
setInterval(async () => { if (await stale()) ui.update() }, 60_000)

/** For the browser check in tools/. */
Object.assign(window, { husk: { run: () => run, film, exhibit, sets: BUILT, outfit: (id: BuiltId, level?: Level) => outfit(id, level), spot, slip: () => stage.slip(), mode: () => mode, settings, frames: () => log.take(), autoplay: (skill: number) => start('playing', skill), advance, arithmetic } })
