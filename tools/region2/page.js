// Runs in the page, for region2.mjs. One fight, stopped at the same moment in each sketch.
import { classesOf } from '../../src/render/arms'
import { outfit } from '../../src/render/gear'
import { Pipeline } from '../../src/render/pipeline'
import { Stage } from '../../src/render/stage'
import { WORLDS } from '../../src/render/worlds'
import { arena } from '../../src/sim/area'
import { makeBot } from '../../src/sim/bot'
import { newRun, STEP } from '../../src/sim/run'
import { step } from '../../src/sim/step'
import { defaultTune } from '../../src/sim/tune'
import { foundry } from './foundry'
import { overgrown } from './overgrown'
import { salt } from './salt'

const SKETCHES = { a: overgrown, b: salt, c: foundry }
const tune = defaultTune()
/** Where the enemies stand to begin with: across the screen and away from the camera, and what they are. */
const CROWD = [[-3.3, 1.3, 'husk'], [-2.3, -0.9, 'husk'], [3.3, 1.5, 'husk'], [2.5, -0.5, 'husk'], [1.8, -5.2, 'husk'], [-1.7, 1.5, 'mite'], [-4.8, -0.8, 'mite'], [4.4, -4.6, 'mite'], [5.3, 2.3, 'brute'], [-5.8, 2.4, 'acolyte'], [7.4, -3, 'husk'], [-5.4, -4.4, 'bulwark'], [-1.6, -6.6, 'husk']]

/** What a film shows: where the hero goes and when, and who comes at them after the first crowd, across the screen, away from the camera and when. */
const WALK = [[0, 6.4, 5.8], [1.7, 2.6, 2.4], [2.9, 0.4, 0.4], [4, -0.3, -0.1], [5, 0.6, -0.9], [6, 1, -0.6]]
const LATER = [[-7, -2, 'husk', 2.2], [7, -1, 'husk', 2.6], [2, -7, 'mite', 3]]
/** Where the beast lies, so that nobody walks into it. */
const BEASTS = { a: [{ x: -2.6, z: -2.8, r: 2.1 }], b: [{ x: -2.9, z: -2.9, r: 2.1 }], c: [{ x: -4, z: -4, r: 2.6 }] }
const arrive = (run, [cx, cz], [r, d, kind], i, wait) => ({
  x: cx + (r - d) * Math.SQRT1_2, z: cz + (-r - d) * Math.SQRT1_2, id: run.nextId++, group: 0, kind, vx: 0, vz: 0, facing: Math.atan2(-(r - d), r + d), hp: 60, full: 60, flash: 0, held: 0, quarry: 0,
  wait, phase: i, action: { kind: 'move', t: 0 },
})
let film

window.sketch = {
  /** Sets a film up. Every `frame` after it is a thirtieth of a second. */
  begin({ id, set }) {
    WORLDS.wilds = SKETCHES[id]
    const pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
    pipe.setRows(540)
    const stage = new Stage(pipe, 'wilds', () => {})
    const gear = outfit(set)
    const run = newRun(arena('sketch', 'wilds', '', { radius: 30, front: 30, blockers: BEASTS[id] }, { husk: 1 }), 3, tune, classesOf(gear.arms))
    const [, x, z] = WALK[0]
    Object.assign(run.heroes[0], { x, z, facing: -2.4 })
    run.foes = CROWD.filter((_, i) => ![1, 3, 5, 7].includes(i)).map((c, i) => ({ ...arrive(run, [0, 0], c, i, 0.9 + (i % 4) * 0.3), hp: c[2] === 'brute' ? 60 : 26 }))
    stage.focus.set(x, 0, z)
    film = { stage, run, gear, bot: makeBot(4, 0.95), t: 0, later: [...LATER] }
  },
  frame() {
    const { stage, run, gear, bot } = film
    const hero = run.heroes[0]
    for (let half = 0; half < 2; half++) {
      film.t += 1 / 60
      while (film.later[0]?.[3] < film.t) { const c = film.later.shift(); run.foes.push(arrive(run, [hero.x, hero.z], c, c[3] * 10, 0.2)) }
      const n = Math.max(1, WALK.findIndex(([t]) => t > film.t))
      const [[t0, x0, z0], [t1, x1, z1]] = [WALK[n - 1], WALK[n]]
      const k = (film.t - t0) / (t1 - t0)
      const [dx, dz] = [x0 + (x1 - x0) * k - hero.x, z0 + (z1 - z0) * k - hero.z]
      const far = Math.hypot(dx, dz)
      for (let i = 0; i < 1 / 60 / STEP; i++) {
        hero.hp = 100
        step(run, [{ ...bot(run), move: far > 0.25 ? { x: dx / far, z: dz / far } : { x: 0, z: 0 }, dash: false, shoot: false }], tune)
        stage.show(run.events)
      }
      stage.draw(run, 1 / 60, { x: 0, y: 0 }, { kits: [gear], build: 6.24, tune: { ...tune, shake: tune.shake * 0.4 } })
    }
    return document.querySelector('canvas').toDataURL('image/jpeg', 0.95)
  },
  /** With `marks`, the hero gathers a full charge among brutes about to strike, to judge what is drawn on the floor. `moment` is how long the fight has gone on, and `x`, `z` where the hero stands. */
  show({ id, set, moment = 0.5, marks = false, at = [-0.3, -0.3], facing = 3.9 }) {
    // The same dice every time, so that two pictures only differ by what was changed. The game's own worlds go by their names.
    let dice = 1
    Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647
    const world = SKETCHES[id] ? 'wilds' : id
    if (SKETCHES[id]) WORLDS.wilds = SKETCHES[id]
    else at = [4.6, 0.4]
    document.querySelector('canvas')?.remove()
    const pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
    pipe.setRows(540)
    const stage = new Stage(pipe, world, () => {})
    const area = arena('sketch', world, '', { radius: 30, front: 30, blockers: [] }, { husk: 1 })
    const gear = outfit(set)
    const run = newRun(area, 3, tune, classesOf(gear.arms))
    const hero = run.heroes[0]
    Object.assign(hero, { x: at[0], z: at[1], facing })
    run.foes = CROWD.map(([r, d, kind], i) => ({
      x: at[0] + (r - d) * Math.SQRT1_2, z: at[1] + (-r - d) * Math.SQRT1_2, id: run.nextId++, group: 0, kind, vx: 0, vz: 0, facing: Math.atan2(-(r - d), r + d), hp: 60, full: 60, flash: 0, held: 0, quarry: 0,
      wait: kind === 'brute' ? 0 : 0.2 + (i % 5) * 0.35, phase: i, action: { kind: 'move', t: 0 },
    }))
    if (marks) {
      hero.action = { kind: 'charge', t: 0.4 }
      run.foes = run.foes.filter((f) => f.kind !== 'husk' && f.kind !== 'mite')
      for (const [n, [r, d]] of [[3, -0.6], [-2.6, 1.6], [0.6, -3.2]].entries()) run.foes.push({ ...run.foes[0], x: at[0] + (r - d) * Math.SQRT1_2, z: at[1] + (-r - d) * Math.SQRT1_2, id: run.nextId++, kind: 'brute', wait: 0, phase: n, action: { kind: 'move', t: 0 } })
    }
    stage.focus.set(hero.x, 0, hero.z)
    const bot = makeBot(4, 0.95)
    const draw = (dt) => stage.draw(run, dt, { x: 0, y: 0 }, { kits: [gear], build: 6.24, tune: { ...tune, shake: 0 } })
    for (let t = 0; t < moment; t += 1 / 60) {
      for (let i = 0; i < 1 / 60 / STEP; i++) {
        hero.hp = 100
        const input = bot(run)
        // It holds its ground, so that every picture is of the same place.
        step(run, [{ ...input, move: { x: 0, z: 0 }, dash: false, shoot: false, ...(marks && { hold: true, attack: false }) }], tune)
        stage.show(run.events)
      }
      draw(1 / 60)
    }
    stage.focus.set(hero.x, 0, hero.z)
    draw(0)
    return document.querySelector('canvas').toDataURL('image/png')
  },
}
