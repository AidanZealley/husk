// Runs in the page, for creatures.mjs. Stands a region's creatures in their own light, on the most open ground its zone has.
import { classesOf } from '../src/render/arms'
import { outfit } from '../src/render/gear'
import { Pipeline } from '../src/render/pipeline'
import { Stage } from '../src/render/stage'
import { S } from '../src/render/view'
import { begin, enter } from '../src/sim/dive'
import { inMire, stops } from '../src/sim/space'
import { defaultTune } from '../src/sim/tune'

const tune = defaultTune()
let stage, run, gear, middle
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

window.creatures = {
  /** Changes what the hero wears, and whether they stand on open moss or in the bog. */
  dress({ set, level, bog }) {
    gear = outfit(set, level)
    middle = bog ? pool(run.area) : clearing(run.area)
    Object.assign(run.heroes[0], { x: middle.x, z: middle.z, loadout: classesOf(gear.arms) })
    stage.enter(run.area, run.heroes[0])
  },
  open({ region, seed, set, rows }) {
    gear = outfit(set)
    run = enter(begin('delve', seed, tune, undefined, region), tune, classesOf(gear.arms))
    run.groups = run.groups.map(() => ({ kind: 'clear' }))
    run.finds = []
    run.orbs = []
    middle = clearing(run.area)
    const pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
    pipe.setRows(rows)
    stage = new Stage(pipe, run.area.world, () => {})
    Object.assign(run.heroes[0], { x: middle.x, z: middle.z })
    stage.enter(run.area, run.heroes[0])
    return middle
  },
  /** `cast` is who stands where: kind, across the screen, away from the camera, and which way they face, where 0 is towards the camera and 1 is to the right. `hero` is the same without a kind. */
  show({ cast, hero = [-1.5, 0, 0.4], height, at = [0, 0], up = 0.8 }) {
    const put = (r, d) => { const [x, z] = S(r, d); return { x: middle.x + x, z: middle.z + z } }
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
