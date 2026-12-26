// Runs in the page, for tour.mjs. Plays the zone through the game's own simulation and stage, without the rest of the page.
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { makeBot } from '../src/sim/bot'
import { campWith } from '../src/sim/camp'
import { begin, enter, findsOf } from '../src/sim/dive'
import { AIR } from '../src/sim/finds'
import { placesOf, ZONE } from '../src/sim/places'
import { REGION_IDS } from '../src/sim/regions'
import { newRun, STEP } from '../src/sim/run'
import { stops } from '../src/sim/space'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'
import { invent, mirror, turn } from './replan'

const tune = defaultTune()
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
let run, bot, gear, stage, pipe, world
/** Plans nobody dressed by hand, to show that scenery follows from any drawing. */
const REPLANS = { camp1: campWith(REGION_IDS.slice(0, 1)), camp2: campWith(REGION_IDS), mirrored: mirror(ZONE), turned: turn(ZONE), ...Object.fromEntries([1, 2, 3, 4].map((n) => [`invented${n}`, invent(n)])) }
/** Everywhere the hero has been, so that another world can be shown the same. */
let been = []

function open(next) {
  world = next
  document.querySelector('canvas')?.remove()
  pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
  pipe.setRows(540)
  stage = new Stage(pipe, world, () => {})
  stage.enter(run.area, run.heroes[0])
}
const draw = (dt, view, as = run) => stage.draw(as, dt, { x: 0, y: 0 }, { kits: [gear], build: 7.2, tune: { ...tune, shake: 0.6 }, view })
const place = ([i, j]) => { const { cols, rows } = run.area.shape; return { x: (i + 0.5 - cols / 2) * 1.5, z: (j + 0.5 - rows / 2) * 1.5 } }

window.tour = {
  /**
   * A new run with the hero in a cell. Camps named in `clear`, by their place in the list, are dead and robbed already.
   * `all` leaves those that keep the way out shut, because once it opens every find comes flying. `spent` has the dungeon beaten too.
   * `camp` puts the hero in the middle of one instead.
   * `delve` is the seed of a zone to be in, and without it that is the one drawn by hand. `area` is one of the rooms under the zone, such as `low-2`, or one of the plans above. `region` is the crypt without one.
   */
  begin({ at, camp, set, seed = 5, clear = [], grade, spent, area, delve, region }) {
    gear = outfit(set)
    const [dive, arms] = [begin(delve === undefined ? 'zone' : 'delve', delve ?? seed, tune, area?.match(/^(low|middle|high)-/)?.[1] ?? grade, region), classesOf(gear.arms)]
    if (REPLANS[area]) run = newRun(REPLANS[area], seed, tune, arms, REPLANS[area].finds.length ? findsOf(dive).zone : [])
    else {
      if (area) dive.where = { kind: 'dungeon', path: [placesOf(dive).deep.find((a) => a.id.endsWith(area)).id], kept: null, above: { path: dive.where.path, kept: null } }
      run = enter(dive, tune, arms)
    }
    if (spent) run.pit.now = { kind: 'spent' }
    const { exits } = run.area
    const dead = (i) => (clear === 'all' ? !exits.some((e) => e.needs.includes(i)) : clear.includes(i))
    run.groups = run.groups.map((g, i) => (dead(i) ? { kind: 'clear' } : g))
    run.finds.forEach((f) => { if (f.after !== undefined && dead(f.after)) f.now = { kind: 'taken' } })
    if (at) Object.assign(run.heroes[0], place(at))
    if (camp !== undefined) Object.assign(run.heroes[0], run.area.groups[camp].at)
    if (at && stops(run.area, run.heroes[0])) throw new Error(`Cell ${at} is wall, so the hero would see nothing from it`)
    bot = makeBot(seed, 0.95)
    been = []
    open(run.area.world)
    tour.stand(1.2)
  },
  /** Lets time pass without anybody noticing the hero. */
  stand(seconds) { for (let t = 0; t < seconds; t += 1 / 30) draw(1 / 30); been.push({ ...run.heroes[0] }) },
  /** Plays on for a while. Walks to `to` if given one, and otherwise fights as the bots do. */
  play(seconds, to, fps = 60) {
    for (let f = 0; f < Math.round(seconds * fps); f++) {
      for (let i = 0; i < 1 / fps / STEP; i++) {
        run.heroes[0].hp = 100
        step(run, [to ? { ...IDLE, goto: place(to), aim: place(to) } : bot(run)], tune)
        stage.show(run.events)
      }
      draw(1 / fps)
      if (f % 10 === 0) been.push({ ...run.heroes[0] })
    }
  },
  /** Puts these things on the floor, each some metres right of the hero and further from the camera: as they lie there, or `t` seconds into falling out of whoever died at `from`. */
  drop(list, from) {
    const [h] = run.heroes, on = ([r, d]) => ({ x: h.x + (r - d) * Math.SQRT1_2, z: h.z + (-r - d) * Math.SQRT1_2 })
    run.finds = list.map(({ at, t = 9, ...find }, i) => {
      const to = on(at), o = from ? on(from) : to
      return { id: `drop:${i}`, at: to, ...find, now: { kind: 'lying', ...o, vx: (to.x - o.x) / AIR, vz: (to.z - o.z) / AIR, t } }
    })
    if (from) stage.show(list.map((d) => ({ type: 'drop', ...on(from), ...(d.prize && { prize: true }) })))
  },
  /** Whether anybody is this near the hero. */
  near: (far) => run.foes.some((f) => Math.hypot(f.x - run.heroes[0].x, f.z - run.heroes[0].z) < far),
  /** Walks through some cells, one frame at each call, and says when it is there. */
  walk(cells, fps) {
    const to = place(cells[0])
    if (Math.hypot(to.x - run.heroes[0].x, to.z - run.heroes[0].z) < 2.2 && !(cells.length === 1)) cells = cells.slice(1)
    tour.play(1 / fps, cells[0], fps)
    return cells
  },
  /** Plays until a warning is showing and the hero is in the middle of it. */
  thick(near, most = 20) {
    const close = () => run.foes.filter((f) => Math.hypot(f.x - run.heroes[0].x, f.z - run.heroes[0].z) < 7)
    for (let t = 0; t < most; t += 0.1) {
      tour.play(0.1, undefined, 20)
      if (close().length >= near && close().some((f) => f.action.kind === 'windup' && f.action.t > 0.2) && run.heroes[0].action.kind === 'swing') return close().length
    }
    return -close().length
  },
  /** The same instant in another world. */
  again(next) {
    open(next)
    for (const at of been) draw(0.2, undefined, { ...run, foes: [], heroes: [{ ...run.heroes[0], x: at.x, z: at.z }] })
    for (let i = 0; i < 40; i++) draw(0.05, undefined, { ...run, freeze: 1 })
    draw(0)
  },
  /** Everything between two cells at once, all of it seen. */
  above(height) {
    const [a, b] = [place([1, 1]), place([run.area.shape.cols - 2, run.area.shape.rows - 2])]
    for (let x = a.x; x <= b.x; x += 6) for (let z = a.z; z <= b.z; z += 6) draw(0.2, undefined, { ...run, foes: [], heroes: [{ ...run.heroes[0], x, z }] })
    const { cols, rows } = run.area.shape
    const view = { at: stage.focus.clone().set((a.x + b.x) / 2, 0, (a.z + b.z) / 2), height }
    for (let i = 0; i < 60; i++) draw(0.1, view)
    return [cols, rows]
  },
  /** Draws with this many rows of pixels from here on. */
  rows(n) { pipe.setRows(n) },
  /** Each of these alone beside the hero, cut out of the picture and set in rows. */
  sheet(items, across = 6, times = 1, [w, h] = [320, 240]) {
    const from = document.querySelector('canvas')
    const sheet = Object.assign(document.createElement('canvas'), { width: w * times * across, height: h * times * Math.ceil(items.length / across) })
    const g = sheet.getContext('2d')
    g.imageSmoothingEnabled = false
    items.forEach((item, i) => {
      tour.drop([{ id: `sheet:${item}`, item, n: 9, at: [2, -0.6] }])
      tour.stand(0.7)
      draw(0)
      const [x, y] = pipe.locate(run.heroes[0].x, run.heroes[0].z, stage.focus)
      g.drawImage(from, x - w * 0.24, y - h * 0.62, w, h, (i % across) * w * times, Math.floor(i / across) * h * times, w * times, h * times)
    })
    return sheet.toDataURL('image/png')
  },
  frame() { draw(0); return document.querySelector('canvas').toDataURL('image/jpeg', 0.96) },
  look: () => ({ hero: run.heroes[0], foes: run.foes.length, awake: run.groups.filter((g) => g.kind === 'awake').length }),
}
