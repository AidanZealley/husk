import '@fontsource/jersey-10/latin.css'
import { armsOf, built, BUILT, CATALOGUE, entry, modelOf, outfit, PATHS, type Path, SET_IDS, type SetId } from '../render/gear'
import { type Level, LEVELS, TEMPER, TOP } from '../render/temper'
import { Pipeline } from '../render/pipeline'
import { Stage } from '../render/stage'
import { isWeapon, type Loadout, OFFHANDS, type OffhandId, WEAPONS, type WeaponId } from '../sim/weapons'
import type { ArenaId } from '../sim/arenas'
import { $, ARENA_NAMES, buildSlider, el, post, stale } from './page'
import { loadSettings, saveSettings } from './settings'
import { type Doing, DOING, PIECES, Showcase } from './showcase'

/**
 * The gear gallery, made for a phone. Everything it lists comes from the catalogue, so a new set appears here as soon as it is built.
 * `show` is the only writer of what is on show, and `paint` is the only thing that turns it into the page.
 */
type Shown = { id: SetId; place: ArenaId; doing: Doing; close: boolean; level: Level; /** Saved with the game's settings, so it is the same body in both. */ build: number; /** Only for themes that come in every class. */ hands: Loadout }
const REACTIONS = { love: 'Love', fine: 'Fine', drop: 'Drop' } as const
type Reaction = keyof typeof REACTIONS

// ------------------------------------------------------------------ reactions

const KEY = 'husk.reactions'
/** What was last sent for each set from this phone. Only marks buttons: the notes file is what counts. */
let sent: Partial<Record<SetId, Reaction>> = {}
try { sent = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* start with none */ }

async function react(id: SetId, reaction: Reaction | undefined, text = '') {
  const ok = await post({ kind: 'gear', set: id, reaction, text, level: shown.level, heads: shown.build, place: shown.place, doing: shown.doing, close: shown.close, loadout: hands() })
  if (ok && reaction) {
    sent[id] = reaction
    try { localStorage.setItem(KEY, JSON.stringify(sent)) } catch { /* private window: marks last for this visit */ }
  }
  return ok
}

// ------------------------------------------------------------------ what is on show

type Group = Path | 'earlier'
const GROUPS: Record<Group, string> = { ...(Object.fromEntries(Object.entries(PATHS).map(([id, p]) => [id, p.name])) as Record<Path, string>), earlier: 'Earlier' }
const groupOf = (id: SetId): Group => entry(id).rung?.path ?? 'earlier'
const inGroup = (g: Group) => SET_IDS.filter((id) => groupOf(id) === g)
const asked = () => { const id = location.hash.slice(1); return id in CATALOGUE ? (id as SetId) : null }
/** Opens on the newest thing there is to judge: the first made set without a reaction, with the ladder before the earlier themes. */
const first = () => asked() ?? SET_IDS.find((id) => built(id) && !sent[id]) ?? SET_IDS.find(built)!

let shown: Shown = { id: first(), place: 'crypt', doing: 'stand', close: true, level: 1, build: loadSettings().build, hands: outfit(BUILT[0]).loadout }
/** What the hero carries: the set's own pair, or the chosen classes for a theme that has them all. */
const hands = (): Loadout => (entry(shown.id).rung && built(shown.id) ? outfit(shown.id).loadout : shown.hands)

function show(change: Partial<Shown>) {
  const was = shown
  shown = { ...was, ...change }
  if (was.id !== shown.id) history.replaceState(null, '', '#' + shown.id)
  if (was.place !== shown.place) build()
  if (was.doing !== shown.doing) hero.begin(shown.place, shown.doing)
  if (change.close) hero.whole()
  if (was.close !== shown.close) fit()
  if (was.build !== shown.build) saveSettings({ ...loadSettings(), build: shown.build })
  paint(was.id !== shown.id)
  wake()
}
/** Moves to the next set that is made, round and round. */
function go(by: 1 | -1) {
  const n = SET_IDS.length
  let i = SET_IDS.indexOf(shown.id)
  do i = (i + by + n) % n
  while (!built(SET_IDS[i]))
  show({ id: SET_IDS[i] })
}

// ------------------------------------------------------------------ the page

const press = (label: string, on: boolean, onclick: () => void, ...kids: Node[]) => {
  const b = el('button', { type: 'button', onclick }, ...(kids.length ? kids : [label]))
  b.setAttribute('aria-pressed', String(on))
  b.setAttribute('aria-label', label)
  return b
}
function choices<K extends string>(where: string, options: Record<K, string>, now: K, pick: (k: K) => void) {
  const all = Object.entries<string>(options) as [K, string][]
  $(where).replaceChildren(...all.map(([k, label]) => press(label, k === now, () => pick(k))))
}

const markBuild = buildSlider('#build', () => shown.build, (build) => show({ build }))
function paint(moved = false) {
  markBuild()
  const { id, doing, close, level } = shown
  const { name, idea, rung, draft } = entry(id)
  const made = built(id)
  document.title = `${name}, Husk gear`
  document.body.classList.toggle('unmade', !made)

  choices('#doing', DOING, doing, (doing) => show({ doing }))
  choices('#places', ARENA_NAMES, shown.place, (place) => show({ place }))
  choices('#size', { close: 'Close', play: 'In play' }, close ? 'close' : 'play', (v) => show({ close: v === 'close' }))

  const group = groupOf(id)
  // Going to a path lands on something to see, if it has anything.
  choices('#paths', Object.fromEntries(Object.entries(GROUPS).filter(([g]) => inGroup(g as Group).length)) as typeof GROUPS, group, (g) => { if (g !== groupOf(shown.id)) show({ id: inGroup(g).find(built) ?? inGroup(g)[0] }) })
  const { scrollLeft } = $('#tiers')
  $('#tiers').replaceChildren(...inGroup(group).map((k) => {
    const mark = el('i')
    if (built(k)) {
      const { trim, glow } = modelOf(k).colors
      mark.style.background = `linear-gradient(135deg, ${trim} 50%, ${glow} 0)`
    }
    const { rung: at, name } = entry(k)
    const b = press(`${name}${at ? `, tier ${at.tier}` : ''}${built(k) ? '' : ', not made yet'}`, k === id, () => show({ id: k }), at ? new Text(String(at.tier)) : mark, ...(at && built(k) ? [mark] : []))
    b.className = `${at ? '' : 'theme'} ${!built(k) ? 'unmade' : sent[k] ? '' : 'new'}`
    return b
  }))
  $('#tiers').scrollLeft = scrollLeft
  if (moved) $('#tiers [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' })

  $('h1').textContent = name
  $('#rung').textContent = rung ? `${PATHS[rung.path].name}, tier ${rung.tier} of 7` : 'Earlier theme'
  $('#idea').textContent = draft ? `${idea} Still a draft.` : idea
  $('#empty').hidden = made
  $('#empty b').textContent = rung ? String(rung.tier) : '?'
  if (moved) $('#about').scrollTop = 0

  $('#temper b').textContent = `Temper ${level}`
  $('#temper i').textContent = TEMPER[level].name
  const [less, more] = document.querySelectorAll<HTMLButtonElement>('#temper button')
  less.disabled = level === 1
  more.disabled = level === TOP

  const held = hands()
  // A theme from before the ladder comes in several classes. A set on it has one weapon and one off-hand.
  const spare = made && !rung ? armsOf(id) : []
  const named = <K extends string>(ids: K[], all: Record<K, { name: string }>) => Object.fromEntries(ids.map((k) => [k, all[k].name])) as Record<K, string>
  choices('#weapons', named<WeaponId>(spare.filter(isWeapon), WEAPONS), held.weapon, (weapon) => show({ hands: { ...held, weapon } }))
  choices('#offhands', named(spare.filter((a): a is OffhandId => !isWeapon(a)), OFFHANDS), held.offhand, (offhand) => show({ hands: { ...held, offhand } }))
  const { weapon, offhand } = made ? held : entry(id)
  const { weaponName, offhandName } = entry(id)
  const own = (name: string | undefined, kind: string) => (name ? `${name} (${kind.toLowerCase()})` : kind)
  const pieces = { Weapon: own(weaponName, WEAPONS[weapon].name), 'Off-hand': own(offhandName, OFFHANDS[offhand].name) + (offhand === 'catalyst' ? '. Cannot be cast yet' : '') }
  $('#pieces').replaceChildren(...Object.entries(pieces).map(([k, v]) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: v }))))
  verdict()
}

function verdict(state = '', now = sent[shown.id]) {
  const { id } = shown
  $('#verdict').replaceChildren(
    ...(Object.keys(REACTIONS) as Reaction[]).map((r) => {
      const b = press(REACTIONS[r], r === now, async () => {
        verdict('', r)
        const ok = await react(id, r)
        paint()
        if (shown.id === id) verdict(ok ? 'Saved' : 'Could not send. Tap again.')
      })
      b.className = r
      return b
    }),
    Object.assign(press('Comment', false, comment), { className: 'comment' }),
    el('p', { textContent: state }),
  )
  $('#verdict p').setAttribute('role', 'status')
}

const dialog = $<HTMLDialogElement>('#note')
function comment() {
  $('#note-title').textContent = `What about ${entry(shown.id).name}?`
  $('#note [role=status]').textContent = ''
  dialog.showModal()
}
$('#cancel').onclick = () => dialog.close()
$('#note form').onsubmit = async (e) => {
  e.preventDefault()
  const words = $<HTMLTextAreaElement>('#words')
  if (!words.value.trim()) return dialog.close()
  const send = $<HTMLButtonElement>('#send')
  send.disabled = true
  const ok = await react(shown.id, sent[shown.id], words.value.trim())
  send.disabled = false
  if (!ok) { $('#note [role=status]').textContent = 'Could not send. Your words are still here.'; return }
  words.value = ''
  dialog.close()
  verdict('Sent. Thank you.')
}

$('#closer').append(...(Object.keys(PIECES) as (keyof typeof PIECES)[]).map((k) => el('button', {
  type: 'button', textContent: PIECES[k].name,
  onclick: () => { show({ doing: 'stand', close: true }); hero.inspect(k) },
})))
$('#prev').onclick = () => go(-1)
$('#next').onclick = () => go(1)
// The buttons go dead at either end.
const retemper = (by: number) => show({ level: LEVELS[LEVELS.indexOf(shown.level) + by] })
$('#temper button:first-child').onclick = () => retemper(-1)
$('#temper button:last-child').onclick = () => retemper(1)
// The picture is for turning the hero, so swiping between sets happens on the words below it.
let from: { x: number; y: number } | null = null
$('#about').addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY } })
$('#about').addEventListener('pointercancel', () => { from = null })
$('#about').addEventListener('pointerup', (e) => {
  if (!from) return
  const [dx, dy] = [e.clientX - from.x, e.clientY - from.y]
  from = null
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1)
})
addEventListener('hashchange', () => { const id = asked(); if (id) show({ id }) })
addEventListener('keydown', (e) => {
  if (dialog.open) return
  if (e.code === 'ArrowRight') go(1)
  if (e.code === 'ArrowLeft') go(-1)
})
$('#fresh').onclick = () => location.reload()
const look = async () => { if (!document.hidden && (await stale())) $('#fresh').hidden = false }
document.addEventListener('visibilitychange', look)
setInterval(look, 60_000)

// ------------------------------------------------------------------ drawing, no more often than it is worth

const canvas = $<HTMLCanvasElement>('canvas')
const hero = new Showcase(canvas, () => wake())
let pipe: Pipeline
let stage: Stage | null = null
/** Seconds without a touch until the picture slows down, and until it stops. */
const [SLOW, STOP] = [12, 90]
let touched = 0
let ticking = false
let drawn = 0
const ready = () => stage !== null && !building && !document.hidden && built(shown.id)

/** Something changed or was touched, so the picture is worth drawing for a while. */
function wake() {
  touched = performance.now()
  if (ticking || !ready()) return
  ticking = true
  drawn = touched
  $('#hint').textContent = ''
  requestAnimationFrame(tick)
}
/** Leaves the last picture up. */
function rest() {
  touched = -Infinity
}
function tick(now: number) {
  const idle = (now - touched) / 1000
  if (!ready() || idle > STOP) {
    ticking = false
    if (ready()) $('#hint').textContent = 'Resting. Tap to carry on.'
    return
  }
  requestAnimationFrame(tick)
  const rate = hero.held ? 60 : idle > SLOW && shown.doing === 'stand' ? 15 : 30
  // A little early is fine: waiting for another screen refresh would halve the rate.
  if (now - drawn < 1000 / rate - 4) return
  draw(Math.min(0.1, (now - drawn) / 1000))
  drawn = now
}
function draw(dt: number) {
  const { id, close, level, build } = shown
  if (!stage || building || !built(id)) return
  const loadout = hands()
  const { run, events } = hero.play(dt, loadout)
  const view = hero.view(close)
  // In play the camera trails a little. Here the hero is all there is to see, so it never leaves them.
  stage.focus.copy(view.at)
  stage.show(events)
  stage.draw(run, dt, { x: 0, y: 0 }, { look: outfit(id, level).look, build, warning: 1, shake: 0.3, reach: REACH, view })
}
const REACH = 2.9
/** Matches the picture's fineness to its size on the page. */
function fit() {
  if (!pipe) return
  const { rows, play, height } = hero.frame(shown.close)
  pipe.setRows(rows, play)
  pipe.zoom(height)
  draw(0)
}

document.addEventListener('visibilitychange', () => wake())
addEventListener('focus', () => wake())
addEventListener('blur', rest)
canvas.addEventListener('webglcontextrestored', () => wake())

paint(true)
/** Lets the page show what it has and answer touches before the next heavy step. */
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)))
let building = false
/** Builds the place that is wanted, one at a time. If another is picked meanwhile, it goes on to that one. */
async function build() {
  if (building) return
  building = true
  document.body.classList.remove('ready')
  $('#hint').textContent = 'Getting ready'
  while (stage?.id !== shown.place) {
    await breathe()
    pipe ??= new Pipeline(canvas)
    stage?.dispose()
    stage = null
    await breathe()
    const next = new Stage(pipe, shown.place, () => {}, true)
    await breathe()
    await pipe.compile()
    stage = next
  }
  building = false
  hero.begin(shown.place, shown.doing)
  fit()
  document.body.classList.add('ready')
  wake()
}
build().then(() => new ResizeObserver(() => { fit(); wake() }).observe(canvas), (e) => { console.error(e); $('#hint').textContent = 'This phone could not draw the hero.' })

/** For the browser check in tools/. */
Object.assign(window, { gallery: { shown: () => shown, ready: () => !!stage && !building, all: SET_IDS, made: BUILT, facing: () => hero.facing, ticking: () => ticking } })
