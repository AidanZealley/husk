import '@fontsource/jersey-10/latin.css'
import { Pipeline } from '../render/pipeline'
import { Stage } from '../render/stage'
import { type ArenaId, ARENAS } from '../sim/arenas'
import { makeBot } from '../sim/bot'
import { newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { Controls } from './input'
import { loadSettings, saveSettings } from './settings'
import { Sound } from './sound'
import { FrameLog, machine, speedTest } from './speedtest'
import { type Mode, UI } from './ui'

const canvas = document.querySelector('canvas')!
const settings = loadSettings()
const pipe = new Pipeline(canvas)
pipe.setRows(settings.rows)
const controls = new Controls(canvas, pipe)
const sound = new Sound(settings.volume)
const log = new FrameLog()

const freshSeed = () => (Math.random() * 2 ** 31) | 0
let mode: Mode = 'title'
let stage = new Stage(pipe, settings.arena)
let run: Run
/** A bot plays behind the title screen, and in tests. */
let bot: ReturnType<typeof makeBot> | null = null

function start(next: Mode, botSkill?: number) {
  const seed = freshSeed()
  run = newRun(seed, settings.tune)
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  controls.release()
  setMode(next)
}
function setMode(next: Mode) {
  mode = next
  controls.release()
  ui.mode(next, run)
}

function openArena(id: ArenaId) {
  settings.arena = id
  if (stage.id === id) return
  stage.dispose()
  stage = new Stage(pipe, id)
}
const post = (body: object) =>
  fetch('/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.ok, () => false)

const ui: UI = new UI(settings, {
  begin: () => { sound.start(); start('playing') },
  resume: () => { if (run.hero.action.kind !== 'dead') setMode('playing') },
  change() {
    saveSettings(settings)
    sound.setVolume(settings.volume)
    pipe.setRows(settings.rows)
    if (stage.id === settings.arena) return
    openArena(settings.arena)
    // Positions from one arena mean nothing in another.
    if (mode === 'title') start('title', 0.95)
    else { run = newRun(freshSeed(), settings.tune); ui.mode(mode, run) }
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
    const sent = await post({ kind: 'speed', build: __VERSION__, ...machine(pipe), results })
    ui.busy(`${results[0].gap} ms per frame at Fine, ${results[4].gap} ms at Medium. ${sent ? 'Results sent, thank you.' : 'Could not send the results.'}`)
  },
  note: (text) =>
    post({ text, build: __VERSION__, arena: settings.arena, scheme: settings.scheme, rows: settings.rows, seed: run.seed, wave: run.wave, time: run.time, hero: { x: run.hero.x, z: run.hero.z, hp: run.hero.hp }, tune: settings.tune, frame: log.take(), machine: machine(pipe) }),
})
start('title', 0.95)

addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return
  if (mode === 'playing') setMode('paused')
  else if (mode === 'paused') setMode('playing')
})
addEventListener('blur', () => { if (mode === 'playing' && !bot) setMode('paused') })

let last = performance.now()
let owed = 0
function frame(now: number) {
  const ms = now - last
  last = now
  const began = performance.now()
  const dt = Math.min(0.05, ms / 1000)
  // Whole steps only, carrying the remainder, so motion stays even at 60 and 120 Hz alike.
  owed += dt / STEP
  const steps = Math.round(owed)
  owed -= steps
  advance(steps)
  stage.draw(run, dt, mode === 'playing' ? controls.look : { x: 0, y: 0 }, { warning: settings.tune.warning, shake: settings.tune.shake })
  ui.hud(run, settings.tune)
  log.add(ms, performance.now() - began)
  requestAnimationFrame(frame)
}

function advance(steps: number) {
  if (mode === 'paused') return
  const events: RunEvent[] = []
  const arena = ARENAS[settings.arena]
  for (let i = 0; i < steps; i++) {
    step(run, bot ? bot(run, arena) : controls.read(run, stage.focus, settings.scheme), arena, settings.tune)
    events.push(...run.events)
  }
  stage.show(events)
  if (mode === 'testing') return
  if (mode === 'title') {
    if (run.hero.action.kind === 'dead' && run.hero.action.t > 2) start('title', 0.95)
    return
  }
  sound.play(events)
  for (const e of events) {
    if (e.type === 'wave') ui.banner(`Wave ${e.n}`)
    if (e.type === 'hurt' || e.type === 'dead') ui.hurt()
  }
  if (mode === 'playing' && run.hero.action.kind === 'dead' && run.hero.action.t > 1.1) setMode('dead')
}
requestAnimationFrame(frame)

// An open tab learns about new builds without interrupting play.
setInterval(async () => {
  const v = await fetch('/version.json', { cache: 'no-store' }).then((r) => r.json(), () => null)
  if (v && v.version !== __VERSION__) ui.update()
}, 60_000)

/** For the browser check in tools/. */
Object.assign(window, { husk: { run: () => run, mode: () => mode, settings, frames: () => log.take(), autoplay: (skill: number) => start('playing', skill), advance } })
