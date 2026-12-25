// Runs in the page, for doorkeeper.mjs. A bot fights a boss through the game's own simulation and stage, in its own hall.
import * as THREE from 'three'
import { classesOf } from '../src/render/arms'
import { Figure, LOOKS, SHOWN } from '../src/render/boss'
import { playTrack } from '../src/render/boss/figure'
import { drift } from '../src/render/boss/view'
import { outfit } from '../src/render/gear'
import { PLAY_HEIGHT } from '../src/render/framing'
import { HeroView } from '../src/render/hero'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { R, U } from '../src/render/view'
import { equipped } from '../src/profile/profile'
import { madeFor } from '../src/profile/ready'
import { makeBot } from '../src/sim/bot'
import { atBoss, beforeBoss, enter } from '../src/sim/dive'
import { ATTACKS, ATTACKS_OF, BOSSES, isBoss, middleOf } from '../src/sim/foes'
import { asleep } from '../src/sim/horde'
import { MOVES } from '../src/sim/boss'
import { REGIONS } from '../src/sim/regions'
import { makePartner } from '../src/sim/partner'
import { isOver, join, STEP } from '../src/sim/run'
import { step } from '../src/sim/step'
import { defaultTune, together } from '../src/sim/tune'
import { Film } from './mp4.js'

const HEADS = 7.2
const NAMES = { doorkeeper: 'The Doorkeeper', stag: 'The Iron Stag' }
const kindOf = (region) => REGIONS[region].boss.kind
const DRESS = outfit('hound')
const FRIEND = outfit('warden')
const BONE = '#ffe3ad'
const game = () => document.querySelector('canvas')

/** One whole fight, from the hero's first step to a little after the boss is gone. The same words always give the same fight. */
class Fight {
  constructor({ seed = 4, skill = 0.85, pair = false, was = false, region = 'crypt' }) {
    /** What the boss asks for, or no fight would last. */
    this.strength = equipped(madeFor(region)).strength
    this.kind = kindOf(region)
    this.tune = pair ? together(defaultTune()) : defaultTune()
    const dive = region === 'crypt' ? atBoss('zone', seed, this.tune) : atBoss('delve', seed, this.tune, region)
    this.run = enter(dive, this.tune, classesOf(DRESS.arms), beforeBoss(dive))
    if (pair) join(this.run, this.tune, classesOf(FRIEND.arms), { gathers: false })
    this.bots = [makeBot(seed, skill), ...(pair ? [makePartner(seed + 1, () => skill, 1, 0)] : [])]
    this.kits = [DRESS, FRIEND].map(({ look, arms }) => ({ look, arms }))
    this.pipe = new Pipeline(game())
    this.pipe.setRows(540)
    this.stage = new Stage(this.pipe, this.run.area.world, () => {}, { heroes: this.run.heroes.length, me: 0 })
    this.stage.enter(this.run.area, this.run.heroes[0])
    if (was) this.stage.framing = { frame: () => PLAY_HEIGHT }
    this.hits = 0
    this.gone = 0
    for (let i = 0; i < 40; i++) this.draw(1 / 30)
  }
  get boss() { return this.run.foes.find(isBoss) }
  get over() { return this.gone > 2.2 || this.run.left || isOver(this.run) || this.run.time > 240 }
  tick() {
    step(this.run, this.bots.map((b) => ({ ...b(this.run), strength: this.strength })), this.tune)
    this.stage.show(this.run.events)
    this.hits += this.run.events.filter((e) => e.type === 'hurt').length
    if (!this.boss && this.met) this.gone += STEP
    if (this.boss && !asleep(this.run, this.boss)) this.met = true
  }
  draw(dt) { this.stage.draw(this.run, dt, { x: 0, y: 0 }, { kits: this.kits, build: HEADS, tune: this.tune }) }
  spot(p) { return this.pipe.locate(p.x, p.z, this.stage.focus) }
}

/** Only the numbers, to pick a fight worth filming. */
window.score = (words) => {
  const f = new Fight(words)
  const seen = new Set()
  while (!f.over) { f.tick(); if (f.boss?.action.attack) seen.add(f.boss.action.attack) }
  return { time: Math.round(f.run.time), hits: f.hits, won: f.gone > 0, never: ATTACKS_OF[f.kind].filter((id) => !seen.has(id)).join() }
}

const V = new THREE.Vector3()
/** What the drawn boss covers, across the view and up it, in metres from the spot it stands on. */
function outline({ stage }, f) {
  const { mesh } = stage.boss.figure
  mesh.updateMatrixWorld()
  const o = { left: 1e9, right: -1e9, low: 1e9, top: -1e9 }
  for (let i = 0; i < mesh.geometry.attributes.position.count; i += 3) {
    mesh.getVertexPosition(i, V)
    V.x -= f.x; V.z -= f.z
    const [a, b] = [V.dot(R), V.dot(U)]
    if (a < o.left) o.left = a
    if (a > o.right) o.right = a
    if (b < o.low) o.low = b
    if (b > o.top) o.top = b
  }
  return o
}
/** How well the view holds a whole fight: how often some of the boss, or of the hero, is out of it, and how fast each of them crosses it. `was` is without framing. */
window.framing = (words) => {
  const f = new Fight(words)
  const reach = {}
  const own = f.run.heroes[0]
  let [n, cut, bar, out, worst] = [0, 0, 0, 0, 0]
  const when = {}
  const heights = new Set()
  const speeds = { boss: [], hero: [] }
  let last = null
  while (!f.over) {
    for (let i = 0; i < 4; i++) f.tick()
    f.draw(1 / 30)
    const { boss } = f
    if (!boss || !f.met) continue
    const o = outline(f, boss)
    const r = (reach[`${boss.action.kind} ${boss.action.attack ?? ''}`] ??= { ...o })
    for (const side of ['left', 'low']) r[side] = Math.min(r[side], o[side])
    for (const side of ['right', 'top']) r[side] = Math.max(r[side], o[side])
    const [w, h] = f.pipe.extent
    const [b, a] = [boss, own].map((p) => { V.set(p.x, 0, p.z).sub(f.stage.focus); return [V.dot(R), V.dot(U)] })
    n++
    const over = Math.max(b[1] + o.top - h / 2, -h / 2 - b[1] - o.low, -w / 2 - b[0] - o.left, b[0] + o.right - w / 2)
    if (over > 0) cut++
    worst = Math.max(worst, over)
    if (b[1] + o.top > h / 2 - h * 0.09) { bar++; const k = `${boss.action.kind} ${boss.action.attack ?? ''}${n < 60 ? ' as it wakes' : ''}`; when[k] = (when[k] ?? 0) + 1 }
    if (own.action.kind !== 'dead' && (a[1] + 1.9 > h / 2 || a[1] - 0.3 < -h / 2 || Math.abs(a[0]) + 0.5 > w / 2)) out++
    if (last) for (const [k, now, then] of [['boss', b, last[0]], ['hero', a, last[1]]]) speeds[k].push(Math.hypot(now[0] - then[0], now[1] - then[1]) / h * 30)
    last = [b, a]
    heights.add(+h.toFixed(3))
  }
  const share = (k) => `${((100 * k) / n).toFixed(1)}%`
  const typical = (list) => { list.sort((a, b) => a - b); return [0.5, 0.95, 0.99].map((k) => list[Math.floor((list.length - 1) * k)].toFixed(2)).join(' ') }
  return { frames: n, 'boss cut off': share(cut), 'at most, metres': +worst.toFixed(2), 'behind its health': share(bar), when, 'own hero cut off': share(out), 'heights seen': heights.size, 'boss, screens a second': typical(speeds.boss), 'hero, screens a second': typical(speeds.hero), reach }
}

/** The moments worth comparing. Each is the frame of the fight where `far` is most. */
const UP = (f, b) => { V.set(b.x - f.run.heroes[0].x, 0, b.z - f.run.heroes[0].z); return V.dot(U) }
const ABOUT = (id) => (b) => b.action.kind === 'windup' && b.action.attack === id && b.action.t > ATTACKS[id].windup * 0.8
const MOMENTS = {
  'Wedge: the raised door, with the boss at the top': [ABOUT('wedge'), UP],
  'Wedge: with the boss at the bottom': [ABOUT('wedge'), (f, b) => -UP(f, b)],
  'Knock: the raised door, with the boss at the top': [ABOUT('knock'), UP],
  'Charge: about to run, from furthest off': [ABOUT('charge'), (f, b) => Math.hypot(b.x - f.run.heroes[0].x, b.z - f.run.heroes[0].z)],
  'Two heroes, as far apart as they get': [(b) => b.action.kind === 'windup' || b.action.kind === 'strike', (f) => (f.run.heroes[1] ? Math.hypot(f.run.heroes[1].x - f.run.heroes[0].x, f.run.heroes[1].z - f.run.heroes[0].z) : -1)],
}
/** The same moments of the same fight, without framing and with it. */
window.compare = (seed) => {
  const rows = []
  for (const pair of [false, true]) {
    const best = {}
    const f = new Fight({ seed, pair })
    for (let n = 0; !f.over; n++) {
      for (let i = 0; i < 4; i++) f.tick()
      if (f.boss && f.met) for (const [name, [when, far]] of Object.entries(MOMENTS)) if ((name === 'Two heroes, as far apart as they get') === pair && when(f.boss) && !(best[name]?.far >= far(f, f.boss))) best[name] = { n, far: far(f, f.boss) }
    }
    const shots = [true, false].map((was) => {
      const f = new Fight({ seed, pair, was })
      const seen = {}
      for (let n = 0; Object.keys(seen).length < Object.keys(best).length; n++) {
        for (let i = 0; i < 4; i++) f.tick()
        f.draw(1 / 30)
        for (const name in best) if (best[name].n === n) {
          const c = Object.assign(document.createElement('canvas'), { width: game().width, height: game().height })
          const g = c.getContext('2d')
          g.drawImage(game(), 0, 0)
          bars(g, f, c.width, c.height)
          seen[name] = c
        }
      }
      return seen
    })
    for (const name in MOMENTS) if (best[name]) rows.push([name, shots[0][name], shots[1][name]])
  }
  const [w, h, gap, line] = [game().width / 2, game().height / 2, 6, 34]
  const canvas = Object.assign(document.createElement('canvas'), { width: w * 2 + gap, height: rows.length * (h + line + gap) })
  const g = canvas.getContext('2d')
  g.fillStyle = '#0c0a16'; g.fillRect(0, 0, canvas.width, canvas.height)
  g.font = '22px sans-serif'; g.fillStyle = BONE; g.imageSmoothingEnabled = false
  rows.forEach(([name, ...pair], r) => pair.forEach((c, i) => {
    g.fillText(`${i ? 'After' : 'Before'}. ${name}`, i * (w + gap) + 8, r * (h + line + gap) + 24)
    g.drawImage(c, i * (w + gap), r * (h + line + gap) + line, w, h)
  }))
  return canvas.toDataURL()
}

/** The bars the page draws over the game, near enough, so that a film shows how the fight goes. */
function bars(g, { run, boss, tune, met }, W, H) {
  const k = H / 1080
  const bar = (x, y, w, h, left, colour) => {
    g.fillStyle = '#0b0814'; g.fillRect(x - 4 * k, y - 4 * k, w + 8 * k, h + 8 * k)
    g.fillStyle = colour; g.fillRect(x, y, w * Math.max(0, left), h)
  }
  if (met && boss) {
    g.font = `${36 * k}px "Jersey 10", monospace`; g.textAlign = 'center'
    g.fillStyle = '#0b0814'; g.fillText(NAMES[boss.kind], W / 2, 53 * k)
    g.fillStyle = '#f7ecd2'; g.fillText(NAMES[boss.kind], W / 2, 50 * k)
    bar(W / 2 - 280 * k, 64 * k, 560 * k, 26 * k, boss.hp / boss.full, '#ffd98a')
  }
  run.heroes.forEach((h, i) => bar(24 * k, H - (60 + i * 44) * k, 380 * k, 26 * k, h.hp / tune.health, i ? '#7fc6e8' : '#d8303c'))
}

/** What the sheet shows of each attack, by how far in it is. `after` is stuck or getting the door back. */
const PHASES = [
  ['The warning starts', (a, w) => a.kind === 'windup' && a.t > w * 0.3],
  ['It holds still, about to land', (a, w) => a.kind === 'windup' && a.t > w * 0.9],
  ['It lands', (a) => a.kind === 'strike' && a.t > 0.05],
  ['The opening', (a) => a.kind === 'stuck' ? a.t > 0.5 : a.kind === 'recover' && a.t > 0.45],
]
const [CW, CH] = [760, 700]
/** So that the spot a wedge falls on is in the picture too. */
const between = (a, b) => ({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })
const crop = (fight, at) => {
  const c = Object.assign(document.createElement('canvas'), { width: CW, height: CH })
  const [x, y] = fight.spot(at)
  c.getContext('2d').drawImage(game(), Math.round(x - CW / 2), Math.round(y - CH * 0.68), CW, CH, 0, 0, CW, CH)
  return c
}

/** Plays the fight once. Films it if asked, and always lays out one of each attack, a blow on its door, and its end. */
window.fight = async ({ fps = 60, film: filmed = true, ...words }) => {
  const f = new Fight(words)
  const [W, H] = [game().width, game().height]
  const page = Object.assign(document.createElement('canvas'), { width: W, height: H })
  const g = page.getContext('2d')
  const film = filmed && new Film(W, H, fps, 3.5e6)
  const cells = {}
  const extra = []
  /** The whole picture with two shockwaves in it, once the first is well out. */
  let waves = null
  const once = (name, at) => { if (!extra.some((e) => e[0] === name)) extra.push([name, crop(f, at)]) }
  /** The attack being watched, and what of it has been seen. One that is seen whole is kept. */
  let watch = null
  while (!f.over) {
    let blocked = false
    for (let i = 0; i < Math.round(1 / fps / STEP); i++) { f.tick(); blocked ||= f.run.events.some((e) => e.type === 'block') }
    f.draw(1 / fps)
    const { boss } = f
    if (!waves && f.run.shocks.length > 1 && f.run.shocks[0].r > 6.4) { waves = Object.assign(document.createElement('canvas'), { width: W, height: H }); waves.getContext('2d').drawImage(game(), 0, 0) }
    if (boss) {
      const { action } = boss
      // One in the middle of a chain goes straight on to the next, and has no opening to show.
      if (watch && action.attack !== watch.attack) { if (watch.shots.length > 2) cells[watch.attack] ??= watch.shots; watch = null }
      if (action.attack && !cells[action.attack]) {
        if (action.kind === 'windup' && !watch) watch = { attack: action.attack, shots: [] }
        const next = watch && PHASES[watch.shots.length]
        if (next?.[1](action, ATTACKS[action.attack].windup * f.tune.warning) && watch.shots.push(crop(f, between(boss, middleOf(boss)))) === PHASES.length) cells[action.attack] = watch.shots
      }
      if (blocked && action.kind === 'move') once('The door takes a blow', boss)
      if (action.kind === 'dying') for (const [name, t] of [['Beaten', 0.2], ['It goes down', 0.5], ['The end of it', 0.8]].map(([name, k]) => [name, k * BOSSES[boss.kind].throes])) if (action.t > t) once(name, boss)
    }
    if (film) {
      g.drawImage(game(), 0, 0)
      bars(g, f, W, H)
      await film.add(page)
    }
  }
  const off = drift(f.kind)
  if (off > 0.02) console.log(`The poses are ${off.toFixed(2)} s away from the simulation's timing`)
  const missing = ATTACKS_OF[f.kind].filter((id) => !cells[id])
  if (missing.length) console.log(`Never seen whole in this fight: ${missing.join(', ')}`)
  return { time: Math.round(f.run.time), hits: f.hits, won: f.gone > 0, sheet: layout(cells, extra), waves: waves?.toDataURL(), film: film && (await film.done()) }
}

function layout(cells, extra) {
  const [gap, line] = [6, 34]
  const rows = [...Object.entries(cells).map(([id, shots]) => shots.map((c, i) => [`${id[0].toUpperCase()}${id.slice(1)}. ${PHASES[i][0]}`, c])), extra]
  const cols = Math.max(...rows.map((r) => r.length))
  const canvas = Object.assign(document.createElement('canvas'), { width: cols * (CW + gap) - gap, height: rows.length * (CH + line + gap) })
  const g = canvas.getContext('2d')
  g.fillStyle = '#0c0a16'; g.fillRect(0, 0, canvas.width, canvas.height)
  g.font = '22px sans-serif'; g.fillStyle = BONE
  rows.forEach((row, r) => row.forEach(([text, c], i) => {
    const [x, y] = [i * (CW + gap), r * (CH + line + gap)]
    g.fillText(text, x + 8, y + 24)
    g.drawImage(c, x, y + line)
  }))
  return canvas.toDataURL()
}

/** Every attack of the look the game draws, frame by frame from its warning to its end, without pixels. */
window.moves = (region, W, H, frames, only) => {
  const kind = kindOf(region)
  const ids = only ?? ATTACKS_OF[kind]
  const look = SHOWN[kind]
  const canvas = Object.assign(document.createElement('canvas'), { width: W * frames, height: H * ids.length })
  const g = canvas.getContext('2d')
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(W, H)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2a3442')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(3, 5, 4)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key, new THREE.GridHelper(20, 20, '#667', '#445'))
  const tall = { doorkeeper: 9.5, stag: 15 }[kind]
  const camera = new THREE.OrthographicCamera((-tall * W) / H / 2, (tall * W) / H / 2, tall / 2, -tall / 2, 0.1, 60)
  const boss = new Figure(look).addTo(scene)
  g.font = '15px sans-serif'; g.fillStyle = BONE
  ids.forEach((id, row) => {
    const { windup, strike } = ATTACKS[id]
    const track = look.attacks[id]
    const end = track.at(-1)[0]
    // Mostly the warning and the blow, and less of what comes after.
    const times = Array.from({ length: frames }, (_, i) => { const k = i / (frames - 1); return k < 0.7 ? (k / 0.7) * (windup + strike) : windup + strike + ((k - 0.7) / 0.3) * (end - windup - strike) })
    times.forEach((t, i) => {
      playTrack(track, t, boss.now)
      look.always?.(boss.now, MOVES[kind][2].some(({ does }) => does.includes(id)) || (id === BOSSES[kind].breaks && t >= windup) ? 2 : 1, 0)
      boss.place(0, 0, 0.5)
      camera.position.copy(R).multiplyScalar(0).addScaledVector(U, 1.6).add(new THREE.Vector3(0.58, 0.57, 0.58).multiplyScalar(25))
      camera.lookAt(U.x * 1.6, U.y * 1.6, U.z * 1.6)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, i * W, row * H)
      g.fillText(`${id} ${t.toFixed(2)}${t >= windup && t <= windup + strike ? ' HURTS' : ''}`, i * W + 6, row * H + 18)
    })
  })
  renderer.dispose()
  return canvas.toDataURL()
}

/** Each look from a few sides with the hero next to it, without pixels. */
window.looks = (ids, W, H, views) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: W * ids.length, height: H * views.length })
  const g = canvas.getContext('2d')
  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(W, H)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c222c')
  const key = new THREE.DirectionalLight(0xffffff, 2.3)
  key.position.set(-3, 4, 2)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb3caff, 1.6), key)
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 40)
  const hero = new HeroView(scene)
  hero.wear(DRESS.look, DRESS.arms, HEADS)
  ids.forEach((id, i) => {
    const boss = new Figure(LOOKS[id]).addTo(scene)
    views.forEach(({ angle, at = 'rest', tall = 7, pitch = 0.2, hero: hx = -2.75 }, row) => {
      if (at === 'rest') { Object.assign(boss.now, boss.look.rest) } else playTrack(boss.look.attacks[at[0]], at[1], boss.now)
      boss.place(0, 0, angle)
      const facing = angle * 0.5
      for (let n = 0; n < 200; n++) hero.pose({ x: hx, z: 1.2, vx: 0, vz: 0, facing, loadout: classesOf(DRESS.arms), safe: 0, action: { kind: 'free' } }, n / 120, 1 / 120, 2.7)
      camera.top = tall / 2; camera.bottom = -tall / 2; camera.right = (tall * W) / H / 2; camera.left = -camera.right
      camera.updateProjectionMatrix()
      camera.position.set(-0.3, tall * 0.43 + Math.sin(pitch) * 12, Math.cos(pitch) * 12)
      camera.lookAt(-0.3, tall * 0.43, 0)
      renderer.render(scene, camera)
      g.drawImage(renderer.domElement, i * W, row * H)
    })
    scene.remove(boss.root, boss.mesh)
  })
  renderer.dispose()
  return canvas.toDataURL()
}
