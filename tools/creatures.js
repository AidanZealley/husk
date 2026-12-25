// Runs in the page, for creatures.mjs. Stands a region's creatures in their own light, on the most open ground its zone has.
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { S } from '../src/render/view'
import { makeBot } from '../src/sim/bot'
import { FOES } from '../src/sim/foes'
import { STEP } from '../src/sim/run'
import { begin, enter } from '../src/sim/dive'
import { REGIONS } from '../src/sim/regions'
import { inMire, stops } from '../src/sim/space'
import { step } from '../src/sim/step'
import { defaultTune } from '../src/sim/tune'

const tune = defaultTune()
let stage, run, gear, middle, pipe, bot
let next = 900

/** The cell with the most dry floor round it, out of the way of any wall that would hide it. */
function clearing(area) {
  const { cols, rows } = area.shape
  const free = (x, z) => !stops(area, { x, z })
  let best = { room: -1 }
  for (let i = 4; i < cols - 4; i++) for (let j = 4; j < rows - 4; j++) {
    const [x, z] = [(i + 0.5 - cols / 2) * 1.5, (j + 0.5 - rows / 2) * 1.5]
    let room = 0
    while (room < 9 && Array.from({ length: 16 }, (_, a) => (a / 16) * Math.PI * 2).every((a) => free(x + Math.sin(a) * (room + 1), z + Math.cos(a) * (room + 1)))) room++
    if (room > best.room) best = { room, x, z }
  }
  return best
}

/** The place in mire with the most of it all round, for a hero to stand in. */
function pool(area) {
  const { cols, rows } = area.shape
  const cells = Array.from({ length: cols * rows }, (_, n) => ({ x: ((n % cols) + 0.5 - cols / 2) * 1.5, z: (Math.floor(n / cols) + 0.5 - rows / 2) * 1.5 }))
  const wet = (c) => cells.filter((o) => Math.hypot(o.x - c.x, o.z - c.z) < 4 && inMire(area, o)).length
  return cells.filter((c) => inMire(area, c)).reduce((a, b) => (wet(b) > wet(a) ? b : a))
}

const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
const draw = (dt, view, shake = 0) => stage.draw(run, dt, { x: 0, y: 0 }, { kits: [gear], build: 6.24, tune: { ...tune, shake }, view })
const put = (r, d) => { const [x, z] = S(r, d); return { x: middle.x + x, z: middle.z + z } }
const foe = (kind, at, more = {}) => ({ ...at, id: next++, group: 0, kind, vx: 0, vz: 0, facing: Math.atan2(run.heroes[0].x - at.x, run.heroes[0].z - at.z), hp: 1e6, full: 1e6, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 1, action: { kind: 'move', t: 0 }, ...more })
/** Lets the simulation run, and shows it. */
const live = (seconds, input = IDLE, view) => {
  for (let i = Math.round(seconds / STEP); i > 0; i -= 2) {
    for (let k = 0; k < Math.min(2, i); k++) { run.heroes[0].hp = 100; step(run, [input], tune); stage.show(run.events) }
    draw(Math.min(2, i) * STEP, view)
  }
}

window.creatures = {
  /** Eight moments of everything one kind does, a row for each. */
  moves({ kind, does, from = 'right' }) {
    const [w, h, cols] = [400, 320, 8]
    const sheet = Object.assign(document.createElement('canvas'), { width: w * cols, height: h * does.length })
    const g = sheet.getContext('2d')
    g.font = '15px monospace'
    const s = FOES[kind]
    const hero = run.heroes[0]
    const side = from === 'left' ? -1 : 1
    run.foes = []
    // The camera takes a moment to get there.
    for (let i = 0; i < 60; i++) draw(1 / 30, { at: stage.focus.clone().set(middle.x, 0.7, middle.z), height: 4.6 })
    does.forEach((what, row) => {
      const kill = what.startsWith('kill')
      const blow = what.replace('kill-', '')
      Object.assign(hero, put(-1.6 * side, 0), { facing: Math.atan2(side, -side), action: { kind: 'free' }, held: 0, combo: { next: 0, t: 0 } })
      const away = what === 'walk' ? 5.5 : what === 'attack' || what === 'again' ? Math.min(5, s.range * 0.95) : what === 'rise' || what === 'daze' ? 4 : 1.9
      const f = foe(kind, put((away - 1.6) * side, 0), { ...(kill && { hp: 0.1, full: 0.1 }), ...((what === 'attack' || what === 'again') && { wait: 0 }), ...((what === 'rise' || what === 'daze') && { action: { kind: what, t: 0, time: 9 } }) })
      run.foes = [f]
      const go = { ...IDLE, aim: { x: f.x, z: f.z } }
      const total = (what === 'again' ? s.returns.windup : s.windup) * tune.warning
      // Nothing hits them, so that it misses.
      hero.safe = what === 'again' ? 99 : 0
      const near = () => ({ at: stage.focus.clone().set((f.x + hero.x) / 2, 0.7, (f.z + hero.z) / 2), height: (s.returns || s.shock || s.leaves) && (what === 'attack' || what === 'again') ? 8 : 4.6 })
      if (what === 'attack') while (f.action.kind !== 'windup') live(STEP, go, near())
      else if (what === 'again') while (!f.action.again) live(STEP, go, near())
      else if (what === 'walk') live(0.4, go, near())
      else if (blow !== 'rise' && blow !== 'daze') {
        run.events = []
        hero.combo = { next: ['cut', 'back', 'slam'].indexOf(blow), t: 1 }
        for (let i = 0, hit = false; i < 120 && !hit; i++) { live(STEP, { ...go, attack: i === 0 }, near()); hit = run.events.some((e) => ['hit', 'kill', 'block'].includes(e.type)) }
      }
      const times = what === 'attack' || what === 'again' ? [total * 0.25, total * 0.5, total * 0.88, total + 0.02, total + s.strike, total + s.strike + s.recover * 0.3, total + s.strike + s.recover * 0.6, total + s.strike + s.recover]
        : what === 'rise' ? [0.15, 0.3, 0.45, 0.6, 0.68, 0.76, 0.84, 0.95] : what === 'walk' || what === 'daze' ? Array.from({ length: 8 }, (_, i) => (i + 1) * 0.13) : [0.01, 0.06, 0.12, 0.18, 0.26, 0.36, 0.5, 0.75]
      let t = 0
      times.forEach((at, i) => {
        live(at - t, go, near())
        t = at
        g.drawImage(document.querySelector('canvas'), 0, 0, 1200, 900, i * w, row * h, w, 300)
        g.fillStyle = '#fff'
        g.fillText(`${i ? '' : what + ' '}${Math.round(at * 1000)} ms`, i * w + 6, row * h + 315)
      })
    })
    return sheet.toDataURL('image/png')
  },
  /** Starts a real fight, with the hero played by a bot. Everyone in `cast` is a kind and where they come from. */
  fight({ cast, skill = 0.9, tough = 4 }) {
    Object.assign(run.heroes[0], { x: middle.x, z: middle.z })
    run.foes = cast.map(([kind, r, d, wait = 0.6], i) => foe(kind, put(r, d), { hp: FOES[kind].hp * tough, full: FOES[kind].hp * tough, wait, phase: i * 1.7 }))
    bot = makeBot(3, skill)
    stage.focus.set(middle.x, 0, middle.z)
  },
  /** The next thirtieth of a second of it. */
  frame() {
    for (let half = 0; half < 2; half++) {
      for (let i = 0; i < 1 / 60 / STEP; i++) { run.heroes[0].hp = 100; step(run, [bot(run)], tune); stage.show(run.events) }
      draw(1 / 60, undefined, 0.4)
    }
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.95)
  },
  /** Changes what the hero wears, and whether they stand on open moss or in the bog. */
  dress({ set, level, bog }) {
    gear = outfit(set, level)
    middle = bog ? pool(run.area) : clearing(run.area)
    Object.assign(run.heroes[0], { x: middle.x, z: middle.z, loadout: classesOf(gear.arms) })
    stage.enter(run.area, run.heroes[0])
  },
  open({ region, seed, set, rows, all }) {
    // Those who are only blocked in are not in the region yet.
    if (region === 'works') REGIONS.works.cast = all
    gear = outfit(set)
    run = enter(begin('delve', seed, tune, undefined, region), tune, classesOf(gear.arms))
    run.groups = run.groups.map(() => ({ kind: 'clear' }))
    run.finds = []
    run.orbs = []
    middle = clearing(run.area)
    pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
    pipe.setRows(rows)
    stage = new Stage(pipe, run.area.world, () => {})
    Object.assign(run.heroes[0], { x: middle.x, z: middle.z })
    stage.enter(run.area, run.heroes[0])
    return middle
  },
  /** `cast` is who stands where: kind, across the screen, away from the camera, and which way they face, where 0 is towards the camera and 1 is to the right. `hero` is the same without a kind. */
  show({ cast, hero = [-1.5, 0, 0.4], height, at = [0, 0], up = 0.8 }) {
    const way = (turn) => Math.PI / 4 + (turn * Math.PI) / 2
    Object.assign(run.heroes[0], put(hero[0], hero[1]), { facing: way(hero[2]) })
    run.foes = cast.map(([kind, r, d, turn], i) => ({
      ...put(r, d), id: next++, group: 0, kind, vx: 0, vz: 0, facing: way(turn), hp: 9, full: 9, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i * 1.7, action: { kind: 'move', t: 0 },
    }))
    const c = put(...at)
    const view = height && { at: { x: c.x, y: up, z: c.z }, height }
    if (view) { view.at = stage.focus.clone().set(c.x, up, c.z) }
    for (let i = 0; i < 40; i++) stage.draw(run, 1 / 30, { x: 0, y: 0 }, { kits: [gear], build: 6.24, tune: { ...tune, shake: 0 }, view })
    return document.querySelector('canvas').toDataURL('image/png')
  },
}
