import '@fontsource/jersey-10/latin.css'
import { isMaterial, type Material, MATERIALS, say } from '../profile/economy'
import { isItem, piecesOf, plainly } from '../profile/items'
import { diveOf, equipped, everything, type Find, type Found, having, isHaul, lent, loadoutOf, newProfile, type Profile, type ProfileEvent, taught, type Thing, trying, unseen } from '../profile/profile'
import { madeFor } from '../profile/ready'
import { FACING } from '../render/bench'
import { type Arms, ARSENAL, armsOffered, classesOf } from '../render/arms'
import { BUILT, type BuiltId, entry, KNIGHTS, LEVELS, type Look, outfit } from '../render/gear'
import { Pipeline, PLAY_HEIGHT } from '../render/pipeline'
import { anvilIn, type Kit, Stage } from '../render/stage'
import { exalted, type Level } from '../render/temper'
import { ARENAS } from '../sim/arenas'
import { makeBot } from '../sim/bot'
import { Vitals } from './vitals'
import { atBoss, beforeBoss, begin, type Dive, enter, halve, isBeaten, isDive, inDungeon, mark, onward, placeOf, type Way as Route } from '../sim/dive'
import { isEndless } from '../sim/area'
import { partOf, roundOf } from '../sim/rounds'
import { beside, campWith, isCamp } from '../sim/camp'
import { makePartner } from '../sim/partner'
import { areasOf, type DiveId, isLast, under as below, wayTo } from '../sim/places'
import { FIRST_REGION, REGION_IDS, type RegionId, REGIONS } from '../sim/regions'
import { carry, type Hero, type Input, isOver, join, newRun, type Placed, type Run, type RunEvent, STEP } from '../sim/run'
import { asleep } from '../sim/horde'
import { kindOf as swordFor, SKILL_LEVELS, SKILLS, skillOf } from '../sim/skills'
import { step } from '../sim/step'
import { defaultTune, together } from '../sim/tune'
import type { Loadout } from '../sim/weapons'
import { ready } from './ahead'
import { Friend, findIn, invitation, invited, newRoom } from './friend'
import type { Me } from '../net/session'
import type { Seat, World } from '../net/wire'
import { acousticsOf } from './combat/style'
import { Controls } from './input'
import { Menu, type Way } from './menu'
import type { Button } from './pad'
import { Crafting } from './crafting'
import { type Games, type Page, untouched } from './front'
import { Guide } from './guide'
import { $, DEV, post, stale, PUBLIC } from './page'
import { Portrait } from './portrait'
import { type Handled, handled } from './handled'
import { openSave, Save } from './save'
import { localMap, Minimap } from './minimap'
import { Marks } from './marks'
import { loadSettings, movedOf, saveSettings } from './settings'
import { Signs } from './signs'
import { Sound } from './sound'
import { arithmetic, FrameLog, machine, speedTest } from './speedtest'
import { Inventory } from './inventory'
import { Teaching, type Trial } from './teaching'
import { Trade } from './trade'
import { type Mode, UI } from './ui'

const canvas = document.querySelector('canvas')!
const settings = loadSettings()
exalted.way = settings.exalted
const pipe = new Pipeline(canvas)
pipe.setRows(settings.rows)
const controls = new Controls(canvas, pipe)
const menu = new Menu()
const sound = new Sound(settings.volume, settings.blows, settings.ambience)
const log = new FrameLog()
const portrait = new Portrait(canvas)
const signs = new Signs(pipe)

/** Someone on another machine, and the link to them. While they and the player are in a run together, `friend.net` alone steps it. */
let friend: Friend | null = null
/** That run, if there is one. */
const shared = () => (friend?.net.run ? friend.net : null)
/** Which of the run's heroes the player is. The simulation never asks, so only the page and what it draws know. */
const seat = (): Seat => shared()?.seat ?? 0
const me = () => run.heroes[seat()]
const marks = new Marks(pipe)
const minimap = new Minimap()
/** What the partner wears. Pale steel, against the browns and reds of what is found. */
const PARTNER = outfit('warden')

const freshSeed = () => (Math.random() * 2 ** 31) | 0
/** Every dive goes to the same place with `?seed=123`, and to the one drawn by hand with `?seed=drawn`. */
const asked = new URLSearchParams(location.search).get('seed')
const nextSeed = () => (asked && Number.isInteger(Number(asked)) ? Number(asked) : freshSeed())
/** The seed of the next dive. Its places are drawn as soon as it is known, which is long before anyone goes there. */
let coming = nextSeed()
const foresee = () => {
  for (const region of profile().open) {
    void ready(wayTo('delve', coming, region, 0, settings.grade))
  }
}
/** Where someone goes who does not say: the furthest region that is open. The camp has a gate for each. */
const furthest = () => profile().open.at(-1)!
let mode: Mode = 'title'
/** What is owned, and the only thing that writes it down. Null until this tab holds the save, and nothing can be played before that. */
let save: Save | null = null
const NOBODY = newProfile()
const profile = () => save?.profile ?? NOBODY
foresee()
let stage = new Stage(pipe, settings.arena, hear)
/** The dive the current run belongs to, as it was when the run was made, or null in the endless arena. The profile knows how far it has got since. */
let dive: Dive | null = null
/** Where and when the hero fell on this dive, to send with its result. */
let falls: { area: string; x: number; z: number; time: number }[] = []
let run: Run
const vitals = new Vitals()
/** A bot plays behind the title screen, and in tests. */
let bot: ReturnType<typeof makeBot> | null = null
/** Plays the second hero. While there is one, the camp and every run of a dive are made for two, so they stay beside the player until the title. */
let partner: ReturnType<typeof makePartner> | null = null
/** The numbers this dive is played by. With a friend they are those of whoever leads. */
const rules = () => {
  const net = shared()
  return net && !net.leads(performance.now()) ? net.tune! : partner || friend ? together(settings.tune) : settings.tune
}
/** Whether the player is in a run with somebody. */
const paired = () => run.heroes.length > 1

/** The screen that shows the hero off, if one is open. */
const mirror = () => (mode === 'inventory' ? inventory : mode === 'crafting' ? crafting : mode === 'teaching' ? teaching : mode === 'trade' ? trade : null)
/** The screen that is open over the game, if any. */
const showing = () => mirror() ?? (mode === 'guide' ? guide : null)
/** The one of those that is worked by counting through its own lists, with a button for each thing it does. */
const worked = () => (mode === 'inventory' ? inventory : mode === 'crafting' ? crafting : mode === 'teaching' ? teaching : mode === 'guide' ? guide : null)
/** What tools have put on the hero, over what the profile shows. */
let costume: { look?: Look; arms?: Arms; equip?: Partial<Loadout> } = {}
/** What the teacher has lent the hero to try on the dummies. It is given back as soon as they go anywhere, change anything or talk to the teacher again. */
let trial: Trial | null = null
/** Asked for several times a frame, so it is only worked out again when something changed. */
function dressing() {
  type Gear = ReturnType<typeof equipped> & { equip: Loadout }
  let last: { by: readonly unknown[]; gear: Gear } | null = null
  return (own: Profile, on: Pick<Thing, 'kind' | 'temper'> | null = null, of: Trial | null = null) => {
    const by = [own, on ? `${on.kind} ${on.temper}` : '', of, costume]
    if (!last || by.some((v, i) => v !== last!.by[i])) {
      const p = of ? lent(own, of.id, of.level) : on ? trying(own, on) : own
      const { equip, ...looks } = costume
      last = { by, gear: { ...equipped(p), ...looks, equip: { ...loadoutOf(p), ...(looks.arms && classesOf(looks.arms)), ...equip } } }
    }
    return last.gear
  }
}
const [worn, tried] = [dressing(), dressing()]
/** How the hero looks and fights right now. With a friend the run goes on under an open screen, so what is only tried on there is never in this. */
const gear = () => worn(profile(), null, trial)
/** Everything that happens to the profile goes through here, so that what is said about it always follows. */
function record(e: ProfileEvent) {
  save?.apply(e)
  offer()
  return profile()
}
/** A press in one of the screens, and what is heard of it. What was refused changed nothing. */
function act(e: ProfileEvent) {
  const before = profile()
  const after = record(e)
  if (after !== before) trial = null
  const said = handled(e, before, after)
  if (said) chime(said)
  if (said?.type === 'learn') glitter()
  return after
}
function offer() {
  const keeping = !save ? '' : practice ? `Practising in ${entry(practice).name}. Nothing is saved.` : apart ? `${bossFirst ? `Every dive starts before its boss${halfway ? ', at half its health' : ''}. ` : ''}${showroom ? `Everything is owned at temper ${showroom}` : 'You have the gear it asks for'}, and nothing is saved.` : { saved: '', behind: 'Your browser has no room left, so your last finds are not saved yet.', never: 'This browser is not letting Husk save. What you find is gone once you close it.' }[save.keeping]
  ui.offer(!!save, profile(), unseen(profile()).length, keeping)
}

/** The title screen and tests play silently. */
function hear(...heard: Parameters<Sound['play']>[0]) {
  if (mode !== 'title' && mode !== 'testing' && !showing()) sound.play(heard, { heroes: run.heroes, terrain: run.area.terrain, ears: run.heroes.indexOf(stage.seen(run)) })
}
/** What the player fights with. */
const loadout = () => gear().equip
function start(next: Mode, botSkill?: number) {
  const seed = freshSeed()
  bot = botSkill === undefined ? null : makeBot(seed, botSkill)
  partner = null
  record({ type: 'leave' })
  play(newRun(ARENAS[settings.arena], seed, settings.tune, loadout()), null)
  setMode(next)
}
/** Goes to a dive, or to the camp. What is not ready there yet is waited for in the dark, and `loading` keeps everything else from happening meanwhile. */
async function travel(to: Route | null, heroes: number, arrive: () => void) {
  if (mode === 'loading') return
  setMode('loading')
  if (to) await ready(to)
  // A return can open the next gate. Prepare both sides on the first load, including
  // the far side of that gate, so even the first walk home after a victory links nothing.
  for (const world of gates) if (!warm.has(world)) await raiseWorld(world, 1, 0)
  await raiseWorld((to ? areasOf('above', to)[0] : campWith(profile().open)).world, heroes, heroes > 1 ? friend?.seat ?? 0 : 0)
  ui.fade()
  arrive()
}
/** Starts a new dive, which gives up one still in progress. What was found on it is owned already. A bot may `dare` the dungeon. */
function descend(id: DiveId, beside: boolean, botSkill?: number, dare = false, region = furthest()) {
  if (id === 'delve' && asked === 'drawn') id = 'zone'
  // The boss is on the last floor.
  const to: Route = wayTo(id, coming, region, bossFirst && id === 'delve' ? REGIONS[region].floors.length - 1 : 0, settings.grade)
  return travel(to, beside || friend ? 2 : 1, () => plunge(to, beside, botSkill, dare))
}
function plunge({ id, region, seed, grade }: Route, beside: boolean, botSkill?: number, dare = false) {
  coming = nextSeed()
  foresee()
  bot = botSkill === undefined ? null : makeBot(seed, botSkill, { dare })
  partner = beside && !friend ? newPartner() : null
  falls = []
  const next = bossFirst ? atBoss(id, seed, rules(), region) : begin(id, seed, rules(), grade, region)
  record({ type: 'begin', dive: next })
  delve(next)
}
const newPartner = () => makePartner(freshSeed(), () => settings.tune.partnerSkill, 1, 0, settings.tune)
/** The partner comes along as they are, but what is found is the player's. They start afresh in each run, because its clock does. */
function bring(run: Run) {
  partner = newPartner()
  return join(run, rules(), classesOf(PARTNER.arms), { gathers: false })
}
/** Into the area a dive has reached, as it was left. Whatever was already picked up there stays gone. */
function delve(next: Dive, from?: Run) {
  const taken = [...(diveOf(profile())?.found ?? []), ...(bossFirst ? beforeBoss(next) : [])]
  const tune = rules()
  const run = enter(next, tune, loadout(), taken)
  if (partner) bring(run)
  if (friend) join(run, tune, loadout())
  if (run.heroes.length > 1 && from) carry(run, from)
  friend?.net.open(run, next, tune, taken.map(({ id }) => id))
  play(run, next)
  if (friend) under = 'playing'
  setMode(distracted() ? mode : 'playing')
  // The floor under this one is drawn while they fight.
  if (!isLast(next)) void ready(below(next))
}
/** Whether the player is only looking at something else for a moment, while the run goes on without them. */
const distracted = () => !!friend && (mode === 'paused' || mode === 'inventory' || mode === 'guide')
/** Goes to where the friend is: into their dive, or on with them into its next area. */
function follow({ dive: { id, region, seed, floor, grade } }: World) {
  const here = dive?.where.kind === 'delve' ? stage.fog?.snapshot() : undefined
  const [from, was] = [mode, distracted() ? mode : 'playing']
  under = 'playing'
  void travel({ id, region, seed, floor, grade }, 2, () => {
    // It went on while the place was made ready.
    const world = friend?.net.calls(performance.now())
    if (!world || !friend) return setMode(from)
    bot = hands === null ? null : makePartner(1, () => hands!, friend.seat, friend.seat ? 0 : 1)
    partner = null
    try {
      if (!isDive(world.dive)) throw new Error('No such dive')
      friend.net.join(world, placeOf(world.dive))
    } catch {
      // Asking again would give the same.
      unfriend()
      start('title', 0.95)
      return ui.busy('Your friend is in a place this game does not know. Both of you, load the page again.')
    }
    const previous = diveOf(profile())?.at
    const mine = previous?.seed === world.dive.seed
    const { dive: next, rejoining } = localMap(world.dive, previous, here)
    if (!mine) falls = []
    record({ type: mine ? 'enter' : 'begin', dive: next })
    play(friend.net.run!, next, rejoining)
    setMode(was)
  })
}
/** Takes up a seat at a link. */
function befriend(room: string, at: Seat) {
  friend?.leave(myself())
  friend = new Friend(room, at, () => { if (performance.now() - last > 60) beat(performance.now()) })
}
function unfriend() {
  friend?.leave(myself())
  friend = null
}
/** Escape, the menu button and Resume. With a friend it is for both of you. Looking away pauses only your own screen. */
function pause(on: boolean) {
  if (!on && isOver(run)) return
  shared()?.halt(on)
  setMode(on ? 'paused' : 'playing')
}
let halted = false
/** Takes up what either of you did about pausing. */
function halting() {
  const now = !!shared()?.pause.on
  if (now && mode === 'playing') setMode('paused')
  // Someone who is looking elsewhere stays in the menu, and a bot plays for them.
  else if (!now && halted && mode === 'paused' && document.hasFocus()) setMode('playing')
  halted = now
}
/** Whether the friend is there and made the link. The two go down together, and only one of them can say when. */
const second = () => !!friend?.seat && friend.net.where(performance.now()) !== 'gone'
/** The player as the other side needs to know them. */
function myself(): Me {
  const { look, arms, strength } = gear()
  return { here: mode === 'playing', kit: { look, arms }, equip: loadout(), strength, sums, read: (run) => (bot ? bot(run) : controls.read(run, run.heroes[seat()], stage.focus, settings)) }
}
/** How well a bot plays in the player's place at a friend's, for tools. */
let hands: number | null = null
/** How long this machine takes for a fixed calculation. Zero until it is asked for. */
let sums = 0
/** Home, where there is no dive in progress. One left half way is given up, and what was found on it is owned already. A partner comes too. */
const goHome = (fallen = false, beside = !!partner) => travel(null, beside ? 2 : 1, () => {
  record({ type: 'camp' })
  bot = partner = null
  falls = []
  friend?.net.part()
  const home = newRun(campWith(profile().open), freshSeed(), settings.tune, loadout())
  play(beside ? bring(home) : home, null)
  setMode('playing')
  if (fallen) { ui.fade(1.4); stage.wake(run) }
})
/** Deals with whoever the hero stands by. */
function talk() {
  const who = mode === 'playing' ? beside(run, me()) : undefined
  if (!who || !save) return
  under = mode
  const tried = trial?.id
  trial = null
  const screen = ({ smith: 'crafting', trader: 'trade', teacher: 'teaching' } as const)[who.id]
  setMode(screen)
  if (screen === 'teaching') teaching.open(profile(), tried)
  else ({ crafting, trade })[screen].open(profile())
}
/** On with the saved game, from wherever it was left. */
function goOn() {
  unfriend()
  if (diveOf(profile())) carryOn()
  else void goHome()
  sound.start()
}
/** Back to where a dive was left, after the page was closed. */
function carryOn() {
  const at = diveOf(profile())?.at
  if (!at) return
  void travel(at, friend ? 2 : 1, () => {
    bot = partner = null
    falls = []
    delve(at)
  })
}
/** The only place a new run is taken up, so the stage always has the shape of the area the run is in. */
function play(next: Run, of: Dive | null, explored = of?.where.kept?.explored) {
  run = next
  dive = of
  trial = null
  controls.release()
  openWorld(run.area.world, run.heroes.length)
  sound.enter(acousticsOf(run.area))
  stage.enter(run.area, me())
  stage.fog?.restore(explored)
  showMap()
  if (!isEndless(run.area)) ui.banner(run.area.name)
}
function showMap() {
  const on = dive && settings.minimap
  if (!on) stage.fog?.chart(undefined)
  minimap.enter(run, on ? stage.fog : undefined)
}
/** Writes down how far the dive has got, so that closing the page costs no more than a fight that is not over. A dive with a partner is not kept. */
function keep() {
  if (dive && !partner && !run.left && diveOf(profile())) record({ type: 'enter', dive: mark(dive, run, settings.tune, seat(), stage.fog?.snapshot()) })
}
/** A sound of a screen that shows the hero, which are silent otherwise. */
function chime(what: Handled | { type: 'drop'; prize: true }) {
  const at = { x: portrait.spot.x, z: portrait.spot.z }
  sound.play([{ ...what, ...at }], { heroes: [{ ...me(), ...at }], ears: 0 })
}
/** Something was bought: light, sparks, and the bell of a dungeon's prize. */
function bought() {
  chime({ type: 'drop', prize: true })
  glitter()
}
/** Light and sparks round the hero on show. */
function glitter() {
  stage.show([{ type: 'find', id: '', item: '', prize: true, hero: seat(), x: portrait.spot.x, z: portrait.spot.z }])
}
/** The smith at work. The light of the last temper comes out of a dark, and is the biggest thing that happens in these screens. */
function hammer(what: Handled) {
  if (what.type === 'light') return stage.exalt(() => chime(what))
  if (what.type === 'blow' || what.type === 'made') stage.strike(run.area, what.type === 'made')
  chime(what)
}
/** Says to the page that comes next what it was loaded again for: to go straight into the game that was chosen, or to open a page of the title. */
const NEXT = 'husk.next'
/** Another saved game. Everything on the page is about the one that is left, so it is loaded again. */
function become(next: 'play' | Page) {
  sessionStorage.setItem(NEXT, next)
  // Whoever is about to play with a friend still has the link in the address.
  if (next === 'play') location.assign(location.pathname)
  else location.reload()
}
const games: Games = {
  all: () => ({ saves: save?.all ?? [], room: save?.free != null }),
  play(slot, page) {
    const on = page === 'who' ? 'multi' : 'play'
    const to = slot ?? save!.free!
    if (to === save!.slot) { if (on === 'play') goOn(); else ui.front.show(on) }
    else if (save!.choose(to)) become(on)
    else ui.busy('Your browser has no room left, so nothing has changed.')
  },
  drop: (slot) => { if (save!.remove(slot)) become(document.body.dataset.page as Page) },
}
/** Leaves a dive with a partner for good, or its beginning would be offered to carry on with alone. */
function abandon() {
  if (partner && diveOf(profile())) record({ type: 'end' })
}
addEventListener('pagehide', () => { keep(); abandon(); friend?.hush(myself()) })
addEventListener('visibilitychange', () => { if (document.hidden) keep() })
/** The dive is over, one way or the other. Whatever the screens say about it has to be said before this. */
function finish(how: 'home' | 'fell' | 'left') {
  void post({ kind: 'dive', dive: dive?.id, region: dive?.region, how, seed: dive?.seed, floor: dive && dive.floor + 1, path: dive?.where.path, grade: dive?.grade, pit: run.pit?.now.kind, ...total(), falls, found: haul().gear.map((f) => f.item), stuff: Object.fromEntries(haul().stuff.map(({ item, n }) => [item, n])), difficulty: settings.difficulty, tune: movedOf(settings), partner: !!partner, friend: !!friend, bot: !!bot })
  record({ type: 'end' })
}
/** The way home at the end of a region is open, which opens the next one the first time. */
function beaten(region: RegionId) {
  const { open } = profile()
  const [next] = record({ type: 'beaten' }).open.filter((id) => !open.includes(id))
  if (next) ui.opened(REGIONS[next].name)
}
/** Through an open exit or down into a dungeon: into the next area, or home. */
function leave() {
  const { left } = run
  if (isCamp(run.area) && left && left !== 'down') {
    if (!second()) return void descend('delve', !!partner, undefined, false, left.region)
    play(newRun(campWith(profile().open), freshSeed(), settings.tune, loadout()), null)
    return ui.banner('Your friend starts the next dive')
  }
  const next = dive && onward(dive, run, seat(), left === 'down' ? stage.fog?.snapshot() : undefined)
  if (next) {
    // How a dungeon goes for a person is what its numbers are judged by.
    if (dive && (run.left === 'down' || inDungeon(dive))) void post({ kind: 'room', region: dive.region, grade: dive.grade, floor: dive.floor + 1, area: run.area.id, seed: dive.seed, time: Math.round(run.time), hp: Math.round(me().hp), partner: !!partner, bot: !!bot })
    record({ type: 'enter', dive: next })
    if (dive && next.floor !== dive.floor) {
      const from = run
      return void travel(next, from.heroes.length, () => delve(next, from))
    }
    ui.fade()
    return delve(next, run)
  }
  $('#done h1').textContent = dive && isBeaten(dive, run) ? `${REGIONS[dive.region].name}, beaten` : 'Home'
  if (dive && isBeaten(dive, run)) beaten(dive.region)
  ui.tell('#done', run, sum())
  finish('home')
  setMode('done')
}
const total = () => ({ time: Math.round((dive?.time ?? 0) + run.time), kills: (dive?.kills ?? 0) + run.kills })
const gearOf = (found: Found) => found.filter((f): f is Find => !isHaul(f))
/** What this dive has brought so far: the gear, and how much of each material. */
function haul() {
  const found = (dive && diveOf(profile())?.found) || []
  const much = (m: Material) => found.reduce((sum, f) => sum + (isHaul(f) && f.item === m ? f.n : 0), 0)
  return { gear: gearOf(found), stuff: MATERIALS.map((item) => ({ item, n: much(item) })).filter(({ n }) => n) }
}
const sum = () => ({ ...total(), falls: falls.length, found: haul().gear, stuff: haul().stuff })
/** Whoever falls on a dive of their own wakes at home. With somebody beside them there is more to choose from. */
const wakes = () => !!dive && !paired()
/** Home after a fall. It comes by itself after a while, or at a press. */
const [READS, wake] = [7, () => { if (mode === 'dead' && wakes()) void goHome(true) }]
function setMode(next: Mode) {
  if (next !== mode) worked()?.close()
  mode = next
  controls.release()
  if (next !== 'playing') sound.rest()
  ui.mode(next, run, wakes(), paired())
  ui.seed(dive)
}

/** What the inventory, the trader or the controls were opened over, and closes back onto. */
let under: Mode = 'title'
function openInventory() {
  if (!save || showing() || mode === 'testing' || mode === 'loading') return
  under = mode
  setMode('inventory')
  inventory.open(profile())
}
/** Shows the controls, of a controller if there is one. */
function openGuide() {
  if (mode !== 'title' && mode !== 'playing' && mode !== 'paused') return
  under = mode
  setMode('guide')
  guide.show(controls.pad.connected ? 'pad' : 'keys')
}
const toggleGuide = () => (mode === 'guide' ? closeScreen() : openGuide())
/** Closes whichever of them is open. */
const closeScreen = () => setMode(under)
/** One step back in it, or out of it. */
function back() { if (!worked()?.back()) closeScreen() }

// The solo scenes on either side of a gate share the pipeline. Keep their programs alive
// between trips. Arenas and multiplayer stages still live only as long as they are in use.
const gates = new Set<Stage['id']>(['nexus', ...REGION_IDS.map(id => REGIONS[id].world)])
const warm = new Map<Stage['id'], Stage>()
function openWorld(id: Run['area']['world'], heroes: number, me: number = seat(), later = false) {
  if (stage.id === id && stage.heroes === heroes && stage.me === me) return false
  if (warm.get(stage.id) !== stage) stage.dispose()
  const keep = heroes === 1 && me === 0 && gates.has(id)
  const ready = keep && warm.get(id)
  if (ready) {
    stage = ready
    stage.present()
    return false
  }
  stage = new Stage(pipe, id, hear, { heroes, me, later })
  if (keep) warm.set(id, stage)
  return true
}
/** The same without holding up the page, as long as nothing is drawn until it is done. */
async function raiseWorld(id: Run['area']['world'], heroes: number, me: number) {
  if (openWorld(id, heroes, me, true)) await stage.ready()
}

const ui: UI = new UI(settings, {
  // Somebody new has nothing to choose from.
  single: () => { if (games.all().saves.every((k) => untouched(k.profile)) && untouched(profile())) goOn(); else ui.front.show('single') },
  begin: () => { unfriend(); start('playing'); sound.start() },
  descend: (id) => { void descend(id, false); sound.start() },
  withBot: () => { unfriend(); void goHome(false, true); sound.start() },
  again: () => (dive ? void descend(dive.id, !!partner, undefined, false, dive.region) : start('playing')),
  wake: () => { wake(); sound.start() },
  title: () => { keep(); abandon(); unfriend(); start('title', 0.95) },
  resume: () => pause(false),
  games,
  inventory: openInventory,
  guide: openGuide,
  camp: () => {
    if (dive && diveOf(profile()) && mode !== 'title') {
      finish('left')
      // They play on, and would only fetch the player back.
      unfriend()
    }
    void goHome(mode === 'dead')
    sound.start()
  },
  talk,
  leave: () => back(),
  change() {
    saveSettings(settings)
    if (dive && minimap.visible !== settings.minimap) showMap()
    // Another grade has another dungeon.
    foresee()
    exalted.way = settings.exalted
    sound.setVolume(settings.volume)
    sound.setAmbience(settings.ambience)
    void sound.setCombat(settings.blows)
    pipe.setRows(settings.rows)
    // Positions from one arena mean nothing in another. A dive and the camp are not in an arena, so they carry on.
    if (!isEndless(run.area) || stage.id === settings.arena) return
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
      me().hp = 1e6
    }, (t) => ui.busy(t))
    Object.assign(settings, { arena, rows, tune })
    pipe.setRows(rows)
    start('title', 0.95)
    const sent = await post({ kind: 'speed', ...machine(pipe), arithmetic: arithmetic(), results })
    ui.busy(`${results[0].gap} ms per frame at Fine, ${results[4].gap} ms at Medium. ${sent ? 'Results sent, thank you.' : 'Could not send the results.'}`)
  },
  note: (text) =>
    post({ text, arena: run.area.id, dive: dive && { ...dive, falls }, combat: settings.blows, device: controls.device, rows: settings.rows, ...gear(), heads: settings.build, exalted: settings.exalted, fresh: unseen(profile()).length, difficulty: settings.difficulty, seed: run.seed, groups: run.groups, time: run.time, hero: { x: me().x, z: me().z, hp: me().hp }, partner: !!partner, tune: settings.tune, debris: settings.debris, frame: log.take(), machine: machine(pipe) }),
})
const guide = new Guide()
const inventory = new Inventory(act, () => settings.tune, chime)
const crafting = new Crafting(act, () => settings.tune, hammer)
const teaching = new Teaching(act, chime, (lending) => { closeScreen(); trial = lending })
const trade = new Trade(act, bought)
for (const id of ['#pit button', '#talk']) controls.holds($(id))
controls.does($('#heavy'), 'heavy')
controls.does($('#cast'), 'cast')
document.body.classList.toggle('public', PUBLIC)
document.body.classList.toggle('dev', DEV)
const panel: ReturnType<typeof invitation> = invitation({
  open: () => ui.front.show('multi'),
  make() { sums ||= arithmetic(); const room = newRoom(); befriend(room, 0); return room },
  seated: () => (friend?.seat === 0 ? invited()?.room ?? null : null),
  dive: () => { void descend('delve', true); sound.start() },
  join() { const at = invited(); sums ||= arithmetic(); if (at) { befriend(at.room, at.seat) } sound.start() },
})

/** Owning everything at one temper, to judge gear by, from `?everything=3`. The real save is neither opened nor touched. */
const query = new URLSearchParams(location.search)
const showroom = LEVELS.find((level) => query.get('everything') === String(level))
/** Straight to the boss, from `?boss`, in what it asks for. `?boss&region=works` goes to that region's. It is no way to earn anything, so it plays apart from the real save too. */
const bossFirst = query.has('boss')
const lair = REGION_IDS.find((id) => query.get('region') === id) ?? FIRST_REGION
/** And as good as straight to its second stage, from `?boss=2`. */
const halfway = query.get('boss') === '2'
/** One suit by itself, with the first sword and pistol, from `?practice=thorn`. */
const practice = KNIGHTS.find((id) => query.get('practice') === id)
/** Every skill at one level, from `?boss&skills=2`. Whoever starts before a boss knows them all, or it could not be met with each. */
const schooled = SKILL_LEVELS.find((level) => query.get('skills') === String(level))
const apart = practice ? having(piecesOf(practice), 1) : showroom ? (schooled ? taught(everything(showroom), schooled) : everything(showroom)) : bossFirst ? { ...taught(madeFor(lair), schooled ?? 1), open: REGION_IDS.slice(0, REGION_IDS.indexOf(lair) + 1) } : null
const locked = setTimeout(() => ui.busy('Husk is open in another tab. Close it to play here.'), 600)
/** The dive in the save, before it is known whether it can go on. */
let left: Route | null = null
/** The save is this tab's. Reading it asks about the place its dive is in, so that is drawn first. */
function comeBack(dive: Route | null) {
  left = dive
  clearTimeout(locked)
  ui.busy(left ? 'Finding the way back to your dive' : '')
  return left && ready(left)
}
const opened = (apart ? Promise.resolve(new Save(null, apart)) : openSave(comeBack)).then((s) => {
  clearTimeout(locked)
  save = s
  offer()
  foresee()
  // The first button could not take focus while it was off.
  if (mode === 'title') ui.mode(mode, run, wakes(), paired())
  // Both ends of a link come back to their seats when the page is loaded again, but only a click takes a seat for the first time.
  const at = invited()
  if (at && (at.seat === 0 || sessionStorage.getItem('husk.room') === at.room)) {
    befriend(at.room, at.seat)
    if (at.seat === 0) panel.made(at.room)
  } else if (at) panel.come()
  const next = sessionStorage.getItem(NEXT) as 'play' | Page | null
  sessionStorage.removeItem(NEXT)
  if (next === 'play') goOn()
  else if (next) { if (!at) panel.open(); ui.front.show(next) }
  ui.busy(left && !diveOf(profile()) ? 'The way down has changed since you left, so that dive is over. What you found is yours.' : '')
})
offer()
start('title', 0.95)

/** Escape, or a controller's menu button. */
function toggle() {
  if ((mode === 'title' || mode === 'paused') && ui.front.back()) return
  if (mode === 'playing') pause(true)
  else if (mode === 'paused') pause(false)
  else if (showing()) back()
}
const toggleInventory = () => (showing() ? closeScreen() : openInventory())
const ARROWS: Record<string, Way> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }
const LETTERS: Record<string, Way> = { KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' }
const STEERING = Object.keys({ ...ARROWS, ...LETTERS })
/** Keys that do what a button of the controller does, where a screen has a button for each thing it does. */
const DOES: Record<string, Button> = { KeyX: 'x', KeyG: 'y', KeyQ: 'lb', KeyE: 'rb' }
addEventListener('keydown', (e) => {
  if (e.code === 'Escape') return toggle()
  const at = (e.target as HTMLElement).closest?.('textarea, input')
  // Left and right move a slider, and up and down go on to the next thing.
  if (at && !(at.matches('[type=range]') && (e.code === 'ArrowUp' || e.code === 'ArrowDown'))) return
  // Tab moves between buttons everywhere else, so it only opens the inventory from play.
  if (e.code === 'KeyM' && !e.repeat && mode === 'playing') minimap.toggle()
  else if (e.code === 'KeyC' && !e.repeat) toggleGuide()
  else if (e.code === 'KeyF' && !e.repeat && mode === 'playing') talk()
  else if (e.code === 'KeyI' || e.code === 'KeyB' || (e.code === 'Tab' && mode === 'playing')) toggleInventory()
  else if (worked() && (e.code in ARROWS || e.code in LETTERS)) worked()!.go(ARROWS[e.code] ?? LETTERS[e.code])
  else if (worked() && e.code in DOES && !e.repeat) worked()!.press(DOES[e.code])
  else if ((mode === 'title' || mode === 'paused') && e.code in ARROWS) menu.go($(ui.front.panel), ARROWS[e.code])
  else if (mode === 'trade' && e.code in ARROWS) menu.go($(PANELS[mode]!), ARROWS[e.code])
  else return
  e.preventDefault()
})
// A controller that runs flat or drops out should not cost the run.
addEventListener('gamepaddisconnected', () => { if (mode === 'playing' && !bot && controls.device === 'pad') setMode('paused') })
// A run begun with a controller may start silent, because browsers want a click or a key before any sound. A finger only counts once it lifts.
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(type, () => sound.wake())

const PANELS: Partial<Record<Mode, string>> = { inventory: '#inventory', crafting: '#crafting', teaching: '#teaching', trade: '#trade', guide: '#guide', dead: '#dead', done: '#done' }
function usePad(now: number) {
  const pressed = controls.poll(settings.tune)
  const panel = mode === 'title' || mode === 'paused' ? ui.front.panel : PANELS[mode]
  const way = menu.heading(controls.pad, now, !!panel)
  const screen = worked()
  if (pressed.includes('start') || (panel && pressed.includes('b'))) toggle()
  else if (mode === 'playing' && pressed.includes('b')) talk()
  else if (mode === 'playing' && pressed.includes('up')) minimap.toggle()
  else if ((mode === 'playing' || mode === 'guide') && pressed.includes('down')) toggleGuide()
  else if (pressed.includes('select')) toggleInventory()
  else if (screen) {
    if (way) screen.go(way)
    for (const button of pressed) screen.press(button)
  } else if (panel) menu.update($(panel), way, pressed)
}
addEventListener('blur', () => { if (mode === 'playing' && !bot) setMode('paused') })

/** Nobody is using the window. Drawing anyway keeps the whole computer busy, which on a Mac makes typing in other apps lag. */
const away = () => !document.hasFocus() && mode !== 'testing'

let last = performance.now()
let owed = 0
function frame(now: number) {
  requestAnimationFrame(frame)
  beat(now)
}
/** Goes on by however long it has been. With a friend that is for every frame and also without one, since they may be waiting. */
function beat(now: number) {
  const ms = Math.max(0, now - last)
  last = now
  meet()
  const drawn = !away() && mode !== 'loading'
  if (!drawn && !shared()) return
  const began = performance.now()
  if (drawn) usePad(now)
  // Time that is not caught up with is lost to both, so with a friend there is more of it.
  const dt = Math.min(shared() ? 0.25 : 0.05, ms / 1000)
  // Whole steps only, carrying the remainder, so motion stays even at 60 and 120 Hz alike.
  owed += dt / STEP
  const steps = Math.round(owed)
  owed -= steps
  advance(steps)
  if (!drawn) return
  draw(dt)
  ui.hud(run, me(), rules(), trial)
  vitals.draw(run, me(), rules(), dt)
  log.add(ms, performance.now() - began)
}
// A new size clears the picture.
addEventListener('resize', () => { if (away() && mode !== 'loading') draw(0) })

function draw(dt: number) {
  const { build } = settings
  const tune = shared() ? rules() : settings.tune
  worked()?.update(profile(), dt)
  const show = mirror()
  if (!show) portrait.leave()
  const on = show && portrait.fit(show.trying, menu.steering || controls.anyDown(STEERING), crafting.making, dt)
  const { look, arms } = tried(profile(), on)
  const kits: Kit[] = [{ look, arms }, friend?.net.friend ?? PARTNER]
  if (seat()) kits.reverse()
  const opts = { kits, build, tune }
  const hole = show?.hole()
  // Where a screen leaves no room for the hero, as on a phone, there is nobody to draw.
  if (hole && mode === 'crafting') {
    // The hero waits beside the picture, and comes into it to turn round once.
    const top = anvilIn(run.area)!
    const { turned } = crafting
    portrait.facing = FACING + (turned ?? 0) * Math.PI * 2
    const alone = portrait.run(run, { x: top.x - 1, z: top.z + 3.8 }, arms, 0, seat())
    stage.draw(alone, dt, { x: 0, y: 0 }, { ...opts, anvil: crafting.anvil(on), view: turned === null ? portrait.piece(top, hole, crafting.near, dt) : portrait.view(hole, true) })
  } else if (hole && mode === 'inventory') {
    const place = inventory.near
    const alone = portrait.run(run, me(), arms, 0, seat())
    stage.draw(alone, dt, { x: 0, y: 0 }, { ...opts, view: portrait.show(place ?? 'whole', hole, place ? stage.spots(place) : [], dt) })
  } else if (hole) { if (hole.width) stage.draw(portrait.run(run, me(), arms, dt, seat()), dt, { x: 0, y: 0 }, { ...opts, view: portrait.view(hole) }) }
  else stage.draw(run, dt, mode === 'playing' ? controls.look : { x: 0, y: 0 }, { ...opts, ...(mode === 'playing' && !bot && { sight: controls.sight(me()), spell: controls.spell(me()) }) })
  const named = mode === 'playing' || mode === 'paused'
  if (mode === 'playing') minimap.draw(run, me(), stage.shows)
  signs.draw(run, me(), stage, named)
  marks.draw(run, stage, tune, named)
}

/** What there is to do about the friend, every frame: say what is due, go where they are, and take what the two of them found. */
function meet() {
  const news = friend?.news(sums) ?? ''
  // The menus cover the line over the game, so they have places of their own for it.
  for (const line of [$('#line'), ...document.querySelectorAll('.friend-line')]) if (line.textContent !== news) line.textContent = news
  document.body.classList.toggle('second', second())
  halting()
  if (!friend || !save) return
  void friend.speak(myself())
  const world = mode === 'loading' ? null : friend.net.calls(performance.now())
  if (world) follow(world)
  const { net } = friend
  if (!net.dive || diveOf(profile())?.at.seed !== net.dive.seed) return
  const had = new Set(diveOf(profile())!.found.map((f) => f.id))
  for (const id of net.taken) if (!had.has(id)) {
    const find = findIn(net.dive, id)
    if (find) take(find)
  }
}
/** One step after another of a run nobody else has a part in. */
function alone(steps: number): RunEvent[] {
  const { strength } = gear()
  const equip = loadout()
  const events: RunEvent[] = []
  for (let i = 0; i < steps && !run.left; i++) {
    const inputs: Input[] = [{ ...(bot ? bot(run) : controls.read(run, me(), stage.focus, settings)), equip, strength }]
    // As strong as the player, so that finding better gear does not leave them behind.
    if (partner) inputs.push({ ...partner(run), strength })
    step(run, inputs, rules())
    if (halfway) halve(run)
    events.push(...run.events)
  }
  return events
}

function advance(steps: number) {
  const net = shared()
  if (mode === 'loading' || (!net && (mode === 'paused' || showing()))) return
  const now = performance.now()
  const events = net ? net.advance(steps, now, myself(), together(settings.tune)) : alone(steps)
  if (!showing() && !away()) stage.show(events)
  if (mode === 'testing') return
  // Felt as well as seen and heard, because the eyes are on the crowd.
  const felt = (type: RunEvent['type']) => controls.device === 'pad' && events.some((e) => e.type === type && 'hero' in e && e.hero === seat())
  if (felt('signature')) controls.pad.knock(0.8, 0.6, 120)
  if (events.some((e) => e.type === 'ready' && e.spell && e.hero === seat()) && controls.device === 'pad') controls.pad.knock(0.6, 0.6, 160)
  if (felt('spell')) controls.pad.knock(1, 0.5, 200)
  if (mode === 'title') {
    if (lost(2)) start('title', 0.95)
    return
  }
  // What was picked up is heard as it reaches the hero, which the stage says.
  hear(...events.filter((e) => e.type !== 'find'))
  sound.hush(run.foes.some((f) => f.kind === 'stag' && !asleep(run, f)))
  for (const e of events) {
    if (e.type === 'wave' && isEndless(run.area)) ui.banner({ crowd: `Round ${roundOf(e.n)}`, mix: 'Wave 2', harder: 'Wave 3', crowns: roundOf(e.n) === 1 ? 'A champion' : 'Champions' }[partOf(e.n)])
    // With a friend, what was found is known from the run and not from what is seen of it.
    if (e.type === 'find' && !net) take(e)
    if ((e.type === 'down' || e.type === 'dead') && dive && e.hero === seat()) falls.push({ area: run.area.id, x: e.x, z: e.z, time: total().time })
    if (e.type === 'unready' && e.hero === seat()) vitals.lacks()
    if (['hurt', 'down', 'dead'].includes(e.type) && 'hero' in e && e.hero === seat()) ui.hurt()
  }
  if (!net && isOver(run) && events.some((e) => e.type === 'dead')) fell()
  // Whoever follows a friend only guesses that a fight is won. For them it counts once they are on their way home.
  if (dive && (!net || net.leads(now)) && events.some((e) => e.type === 'clear') && isBeaten(dive, run)) beaten(dive.region)
  if (events.some((e) => e.type === 'clear' || e.type === 'hurt' || e.type === 'dead')) keep()
  if (mode === 'playing' && !net && lost(1.1)) setMode('dead')
  if (mode === 'dead' && !net && lost(1.1 + READS)) wake()
  // A friend may take the player along, or fall, while they are looking at something else.
  if (net && (mode === 'playing' || distracted()) && isOver(run) && net.over(now) && lost(1.1)) {
    meet()
    fell()
    setMode('dead')
  }
  if ((mode === 'playing' || distracted()) && run.left && (!net || net.leads(now) || net.over(now))) {
    if (net) meet()
    leave()
  }
}
function fell() {
  ui.tell('#dead', run, sum())
  if (dive) finish('fell')
}
/** Something was found. */
function take({ id, item, n = 0, temper, prize }: Pick<Placed, 'id' | 'item' | 'n' | 'temper' | 'prize'>) {
  const find = isMaterial(item) ? { id, item, n } : isItem(item) ? { id, item, ...(temper && { temper }) } : null
  if (!find) return
  record({ type: 'find', find })
  if (prize) ui.won(isHaul(find) ? say({ [find.item]: find.n }) : plainly(find.item), temper)
}
/** Whether it has been over for this long. */
const lost = (seconds: number) => run.heroes.every(({ action }) => action.kind === 'dead' && action.t > seconds)
/** Where a point on the floor is in the window, for tools/poses.mjs. */
const spot = (x: number, z: number) => pipe.locate(x, z, stage.focus)
/** Steps the game by hand and draws the result, for tools/poses.mjs. Without an input, the bot plays. No seconds at all redraws the same moment. */
function film(input: Input | null, seconds: number, fresh = false) {
  if (fresh) start('testing')
  if (!seconds) return draw(STEP)
  const n = Math.max(1, Math.round(seconds / STEP))
  for (let i = 0; i < n; i++) {
    step(run, [input ?? bot!(run)], settings.tune)
    stage.show(run.events)
    if (i % 2 || i === n - 1) draw(n === 1 ? STEP : STEP * 2)
  }
}
/** Dresses the hero for a tool, whatever is owned. A part left out stays as it was. */
const wear = (more: typeof costume) => { costume = { ...costume, ...more } }
let posed = ''
/** Draws the hero on show for long enough that the cloak settles and any smoke rises, for tools/gear.mjs. */
function exhibit(worn: typeof costume, facing: number, close: boolean, doing: Partial<Hero> = {}) {
  wear(worn)
  // The same pose seen from another distance is already settled.
  const pose = JSON.stringify([worn, facing, doing])
  const settled = pose === posed
  posed = pose
  portrait.run(run, me(), gear().arms, 0)
  const view = portrait.view(close ? 4.9 : PLAY_HEIGHT)
  const { look, arms } = gear()
  pipe.zoom(view.height)
  stage.focus.copy(view.at)
  for (let i = settled ? 39 : 0; i < 40; i++) {
    portrait.facing = facing
    const still = portrait.run(run, me(), arms, 0)
    // Arriving from far away hangs the cloak afresh, instead of swinging it round from the last picture.
    if (!i) still.heroes[0].x += 50
    Object.assign(still.heroes[0], doing)
    stage.draw(still, 0.05, { x: 0, y: 0 }, { kits: [{ look, arms }], build: settings.build, tune: { ...settings.tune, warning: 1, shake: 0, reach: 1 }, view })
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
Object.assign(window, { husk: { page: (page: Page) => ui.front.show(page), skills: SKILLS.flatMap((id) => skillOf(id).levels.map((_, i) => ({ id, level: i + 1, for: swordFor(id) }))), ARSENAL, armsOffered, run: () => run, film, draw, exhibit, sets: BUILT, ladder, outfit: (id: BuiltId, level?: Level) => outfit(id, level), spot, slip: () => stage.slip(), mode: () => mode, settings, wear, gear, save: () => save, frames: () => log.take(), autoplay: (skill: number) => start('playing', skill), dive: (id: DiveId, skill?: number, dare?: boolean, beside = false, region?: RegionId) => opened.then(() => descend(id, beside, skill, dare, region)), progress: () => dive, friend: () => friend, hand: (skill: number) => { hands = skill; if (shared()) bot = makePartner(1, () => skill, seat(), seat() ? 0 : 1) }, visit: (region: RegionId) => opened.then(() => descend('delve', false, undefined, false, region)), camp: () => opened.then(() => goHome()), talk, advance, arithmetic } })
