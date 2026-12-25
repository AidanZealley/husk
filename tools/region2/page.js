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

window.sketch = {
  /** With `marks`, the hero gathers a full charge among brutes about to strike, to judge what is drawn on the floor. `moment` is how long the fight has gone on, and `x`, `z` where the hero stands. */
  show({ id, set, moment = 0.5, marks = false, at = [-0.3, -0.3], facing = 3.9 }) {
    WORLDS.wilds = SKETCHES[id]
    document.querySelector('canvas')?.remove()
    const pipe = new Pipeline(document.body.appendChild(document.createElement('canvas')))
    pipe.setRows(540)
    const stage = new Stage(pipe, 'wilds', () => {})
    const area = arena('sketch', 'wilds', '', { radius: 30, front: 30, blockers: [] }, { husk: 1 })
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
