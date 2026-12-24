import '@fontsource/jersey-10/latin.css'
import { isItem, type Item } from '../profile/items'
import { equipped, everything, type Find, gainOf, newProfile, type Profile, type ProfileEvent } from '../profile/profile'
import { type Arms, ARSENAL, armsOffered, classesOf } from '../render/arms'
import { BUILT, type BuiltId, entry, LEVELS, type Look, outfit } from '../render/gear'
import { Pipeline, PLAY_HEIGHT } from '../render/pipeline'
import { Stage } from '../render/stage'
import type { Level } from '../render/temper'
import { ARENAS } from '../sim/arenas'
import { makeBot } from '../sim/bot'
import { begin, type Dive, enter, isMortal, mark, onward, placeOf } from '../sim/dive'
import { isEndless } from '../sim/area'
import type { DiveId } from '../sim/places'
import { type Input, newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { trial } from '../sim/weapons'
import { Bag } from './bag'
import { echoOf } from './combat/style'
import { Controls } from './input'
import { Menu, type Way } from './menu'
import { $, post, stale } from './page'
import { Portrait } from './portrait'
import { openSave, Save } from './save'
import { loadSettings, saveSettings } from './settings'
import { Signs } from './signs'
import { Sound } from './sound'
import { arithmetic, FrameLog, machine, speedTest } from './speedtest'
import { type Mode, UI } from './ui'

const canvas = document.querySelector('canvas')!
const settings = loadSettings()
trial.feel = settings.feel
const pipe = new Pipeline(canvas)
pipe.setRows(settings.rows)
const controls = new Controls(canvas, pipe)
const menu = new Menu()
const sound = new Sound(settings.volume, settings.blows)
const log = new FrameLog()
const portrait = new Portrait(canvas)
const signs = new Signs(pipe)

const freshSeed = () => (Math.random() * 2 ** 31) | 0
let mode: Mode = 'title'
/** What is owned, and the only thing that writes it down. Null until this tab holds the save, and nothing can be played before that. */
let save: Save | null = null
const NOBODY = newProfile()
const profile = () => save?.profile ?? NOBODY
let stage = new Stage(pipe, settings.arena, hear)
/** The dive the current run belongs to, as it was when the run was made, or null in the endless arena. The profile knows how far it has got since. */
let dive: Dive | null = null
/** Where and when the hero fell on this dive, to send with its result. */
let falls: { area: string; x: number; z: number; time: number }[] = []
/** The fallen hero asked to stand up again. Taken by the next step. */
let stand = false
let run: Run
/** A bot plays behind the title screen, and in tests. */
let bot: ReturnType<typeof makeBot> | null = null

/** What tools have put on the hero, over what the profile shows. */
let costume: { look?: Look; arms?: Arms } = {}
let dressed: { by: [Profile, Item | null, typeof costume]; gear: ReturnType<typeof equipped> } | null = null
/** How the hero looks and fights right now. Asked for several times a frame, so it is only worked out again when something changed. */
function gear() {
  const by = [profile(), mode === 'bag' ? bag.trying : null, costume] as const
  if (!dressed || by.some((v, i) => v !== dressed!.by[i])) dressed = { by: [...by], gear: { ...equipped(by[0], by[1]), ...costume } }
  return dressed.gear
}
/** Everything that happens to the profile goes through here, so that what is said about it always follows. */
function record(e: ProfileEvent) {
  save?.apply(e)
  offer()
  return profile()
}
function offer() {
  const { dive, bag: loose } = profile()
  const carry = dive && `${placeOf(dive.at).name}, ${dive.found.length} found`
  const keeping = !save ? '' : showroom ? `Everything is owned at temper ${showroom}, and nothing is saved.` : { saved: '', behind: 'Your browser has no room left, so your last finds are not saved yet.', never: 'This browser is not letting Husk save. What you find is gone once you close it.' }[save.keeping]
  ui.offer(!!save, carry, loose.length, keeping)
}

/** The title screen and tests play silently. */
function hear(...heard: Parameters<Sound['play']>[0]) {
  if (mode !== 'title' && mode !== 'testing' && mode !== 'bag') sound.play(heard, run.hero)
}
function start(next: Mode, botSkill?: number) {
  const seed = freshSeed()
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  play(newRun(ARENAS[settings.arena], seed, settings.tune, classesOf(gear().arms)), null)
  setMode(next)
}
/** Starts a new dive, which gives up one still in progress. What was found on it is long in the bag. A bot may `dare` the dungeon. */
function descend(id: DiveId, botSkill?: number, dare = false) {
  const seed = freshSeed()
  bot = botSkill === undefined ? null : makeBot(seed, botSkill, { dare })
  falls = []
  const next = begin(id, seed, settings.tune, settings.grade)
  record({ type: 'begin', dive: next })
  delve(next)
}
/** Into the area a dive has reached, as it was left. Whatever was already picked up there stays gone. */
function delve(next: Dive) {
  play(enter(next, settings.tune, classesOf(gear().arms), profile().dive?.found), next)
  setMode('playing')
}
/** Back to where a dive was left, after the page was closed. */
function carryOn() {
  const at = profile().dive?.at
  if (!at) return
  bot = null
  falls = []
  delve(at)
}
/** The only place a new run is taken up, so the stage always has the shape of the area the run is in. */
function play(next: Run, of: Dive | null) {
  run = next
  dive = of
  controls.release()
  openWorld(run.area.world)
  sound.enter(echoOf(run.area))
  stage.enter(run.area, run.hero)
  if (dive) ui.banner(run.area.name)
}
/** Writes down how far the dive has got, so that closing the page costs no more than a fight that is not over. */
function keep() {
  if (dive && !run.left) record({ type: 'enter', dive: mark(dive, run, settings.tune) })
}
addEventListener('pagehide', keep)
addEventListener('visibilitychange', () => { if (document.hidden) keep() })
/** The dive is over, one way or the other. Whatever the screens say about it has to be said before this. */
function finish(how: 'home' | 'fell') {
  void post({ kind: 'dive', dive: dive?.id, how, seed: dive?.seed, path: dive?.where.path, grade: dive?.grade, pit: run.pit?.now.kind, ...total(), falls, found: profile().dive?.found.map((f) => f.item), bot: !!bot })
  record({ type: 'end' })
}
/** Through an open exit or down into a dungeon: into the next area, or home. */
function leave() {
  const next = dive && onward(dive, run)
  if (next) {
    // How a dungeon goes for a person is what its numbers are judged by.
    if (dive && (run.left === 'down' || isMortal(dive))) void post({ kind: 'room', grade: dive.grade, area: run.area.id, seed: dive.seed, time: Math.round(run.time), hp: Math.round(run.hero.hp), bot: !!bot })
    record({ type: 'enter', dive: next })
    ui.fade()
    return delve(next)
  }
  ui.tell('#done', run, sum())
  finish('home')
  setMode('done')
}
const total = () => ({ time: Math.round((dive?.time ?? 0) + run.time), kills: (dive?.kills ?? 0) + run.kills })
const loot = (find: Find) => ({ find, gain: gainOf(profile(), find) })
const sum = () => ({ ...total(), falls: falls.length, found: dive ? (profile().dive?.found ?? []).map(loot) : [] })
/** Falling in the open only costs a walk for now, so that a whole dive can be tried out. */
const canStand = () => !!dive && !isMortal(dive)
function setMode(next: Mode) {
  mode = next
  controls.release()
  ui.mode(next, run, canStand())
}

/** What the bag was opened over, and closes back onto. */
let under: Mode = 'title'
function openBag() {
  if (!save || mode === 'bag' || mode === 'testing') return
  under = mode
  setMode('bag')
  bag.open(profile())
}
const closeBag = () => setMode(under)

function openWorld(id: Run['area']['world']) {
  if (stage.id === id) return
  stage.dispose()
  stage = new Stage(pipe, id, hear)
}

const ui: UI = new UI(settings, {
  carryOn: () => { sound.start(); carryOn() },
  begin: () => { sound.start(); start('playing') },
  descend: (id) => { sound.start(); descend(id) },
  again: () => (dive ? descend(dive.id) : start('playing')),
  stand: () => { stand = true; setMode('playing') },
  title: () => start('title', 0.95),
  resume: () => { if (run.hero.action.kind !== 'dead') setMode('playing') },
  bag: openBag,
  leave: closeBag,
  change() {
    saveSettings(settings)
    trial.feel = settings.feel
    sound.setVolume(settings.volume)
    void sound.setCombat(settings.blows)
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
    post({ text, arena: run.area.id, dive: dive && { ...dive, falls }, scheme: settings.scheme, combat: settings.blows, device: controls.device, rows: settings.rows, ...gear(), heads: settings.build, feel: settings.feel, bag: profile().bag.length, seed: run.seed, groups: run.groups, time: run.time, hero: { x: run.hero.x, z: run.hero.z, hp: run.hero.hp }, tune: settings.tune, frame: log.take(), machine: machine(pipe) }),
})
const bag = new Bag(record)
controls.holds($('#pit button'))

/** Owning everything at one temper, to judge gear by, from `?everything=3`. The real save is neither opened nor touched. */
const showroom = LEVELS.find((level) => new URLSearchParams(location.search).get('everything') === String(level))
const opened = (showroom ? Promise.resolve(new Save(null, everything(showroom))) : openSave()).then((s) => {
  save = s
  offer()
  // The first button could not take focus while it was off.
  if (mode === 'title') ui.mode(mode, run, canStand())
  ui.busy('')
})
setTimeout(() => { if (!save) ui.busy('Husk is open in another tab. Close it to play here.') }, 600)
offer()
start('title', 0.95)

/** Escape, or a controller's menu button. */
function toggle() {
  if (mode === 'playing') setMode('paused')
  else if (mode === 'paused') setMode('playing')
  else if (mode === 'bag') closeBag()
}
const toggleBag = () => (mode === 'bag' ? closeBag() : openBag())
const ARROWS: Record<string, Way> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') return toggle()
  if ((e.target as HTMLElement).closest?.('textarea, input')) return
  // Tab moves between buttons everywhere else, so it only opens the bag from play.
  if (e.code === 'KeyI' || e.code === 'KeyB' || (e.code === 'Tab' && mode === 'playing')) toggleBag()
  else if (mode === 'bag' && e.code in ARROWS) menu.go($('#bag'), ARROWS[e.code])
  else return
  e.preventDefault()
})
// A controller that runs flat or drops out should not cost the run.
addEventListener('gamepaddisconnected', () => { if (mode === 'playing' && !bot && controls.device === 'pad') setMode('paused') })
// A run begun with a controller may start silent, because browsers want a click or a key before any sound.
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.wake())

const PANELS: Partial<Record<Mode, string>> = { title: '#title', paused: '#options', bag: '#bag', dead: '#dead', done: '#done' }
function usePad(now: number) {
  const pressed = controls.poll(settings.tune)
  const panel = PANELS[mode]
  if (pressed.includes('start') || (panel && pressed.includes('b'))) toggle()
  else if (pressed.includes('select')) toggleBag()
  else if (mode === 'bag' && (pressed.includes('lb') || pressed.includes('rb'))) bag.turn(pressed.includes('rb') ? 1 : -1)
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
  const { build, tune } = settings
  const { look, arms } = gear()
  const opts = { look, arms, build, warning: tune.warning, shake: tune.shake, reach: tune.reach }
  if (mode === 'bag') stage.draw(portrait.run(run, arms, dt), dt, { x: 0, y: 0 }, { ...opts, view: portrait.view(bag.hole()) })
  else stage.draw(run, dt, mode === 'playing' ? controls.look : { x: 0, y: 0 }, { ...opts, sight: mode === 'playing' && !bot ? controls.sight(run) : null })
  signs.draw(run, stage, mode === 'playing' || mode === 'paused')
}

function advance(steps: number) {
  if (mode === 'paused' || mode === 'bag') return
  const { arms, strength } = gear()
  const events: RunEvent[] = []
  for (let i = 0; i < steps && !run.left; i++) {
    step(run, { ...(bot ? bot(run) : controls.read(run, stage.focus, settings)), equip: classesOf(arms), strength, rise: stand }, settings.tune)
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
    if (e.type === 'find' && isItem(e.item)) {
      const find = { id: e.id, item: e.item, ...(e.temper && { temper: e.temper }) }
      const got = loot(find)
      record({ type: 'find', find })
      if (e.prize) ui.won(got)
      else ui.found(got)
    }
    if (e.type === 'dead' && dive) falls.push({ area: run.area.id, x: e.x, z: e.z, time: total().time })
    if (e.type === 'hurt' || e.type === 'dead') ui.hurt()
  }
  if (events.some((e) => e.type === 'dead')) {
    ui.tell('#dead', run, sum())
    if (dive && isMortal(dive)) finish('fell')
  }
  if (events.some((e) => e.type === 'clear' || e.type === 'hurt' || e.type === 'dead')) keep()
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
/** Dresses the hero for a tool, whatever is owned. A part left out stays as it was. */
const wear = (more: typeof costume) => { costume = { ...costume, ...more } }
let posed = ''
/** Draws the hero on show for long enough that the cloak settles and any smoke rises, for tools/gear.mjs. */
function exhibit(worn: typeof costume, facing: number, close: boolean, doing: Partial<Run['hero']> = {}) {
  wear(worn)
  // The same pose seen from another distance is already settled.
  const pose = JSON.stringify([worn, facing, doing])
  const settled = pose === posed
  posed = pose
  portrait.run(run, gear().arms, 0)
  const view = portrait.view(close ? 4.9 : PLAY_HEIGHT)
  const { look, arms } = gear()
  pipe.zoom(view.height)
  stage.focus.copy(view.at)
  for (let i = settled ? 39 : 0; i < 40; i++) {
    portrait.facing = facing
    const still = portrait.run(run, arms, 0)
    // Arriving from far away hangs the cloak afresh, instead of swinging it round from the last picture.
    if (!i) still.hero.x += 50
    Object.assign(still.hero, doing)
    stage.draw(still, 0.05, { x: 0, y: 0 }, { look, arms, build: settings.build, warning: 1, shake: 0, reach: 1, view })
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
Object.assign(window, { husk: { ARSENAL, armsOffered, run: () => run, film, exhibit, sets: BUILT, ladder, outfit: (id: BuiltId, level?: Level) => outfit(id, level), spot, slip: () => stage.slip(), mode: () => mode, settings, wear, gear, save: () => save, frames: () => log.take(), autoplay: (skill: number) => start('playing', skill), dive: (id: DiveId, skill?: number, dare?: boolean) => opened.then(() => descend(id, skill, dare)), progress: () => dive, advance, arithmetic } })
