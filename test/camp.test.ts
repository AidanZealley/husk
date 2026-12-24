import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOpen, middle, type Plan } from '../src/sim/area.ts'
import { beside, CAMP, PEOPLE } from '../src/sim/camp.ts'
import { newRun, STEP } from '../src/sim/run.ts'
import { stops } from '../src/sim/space.ts'
import { lay } from '../src/render/kit/lay.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
/** Walks there as a press on the floor does, and says how long it took, or null if it never came. */
function walk(run: ReturnType<typeof newRun>, to: { x: number; z: number }, there: () => boolean) {
  for (let t = 0; t < 12; t += STEP) {
    if (there()) return t
    step(run, [{ ...IDLE, goto: to, aim: to }], tune)
  }
  return null
}

test('from where the hero wakes, everyone and the gate are a few steps away', () => {
  const [gate] = CAMP.exits
  assert.ok(isOpen(newRun(CAMP, 1, tune), gate))
  for (const { id, at } of PEOPLE) {
    const run = newRun(CAMP, 1, tune)
    assert.equal(beside(CAMP, run.heroes[0]), undefined, 'nobody speaks up before they are walked to')
    const took = walk(run, { x: at.x, z: at.z + 3 }, () => beside(CAMP, run.heroes[0])?.id === id)
    assert.ok(took !== null && took < 4, `${id} ${took}`)
    assert.equal(run.left, null)
  }
  const run = newRun(CAMP, 1, tune)
  const took = walk(run, gate.at, () => !!run.left)
  assert.ok(took !== null && took < 4, String(took))
  assert.equal(run.left !== 'down' && run.left!.to, null)
})

test('going from one to the other along the wall never slips out by the gate', () => {
  const run = newRun(CAMP, 1, tune)
  const [smith, trader] = PEOPLE.map(({ at }) => ({ x: at.x, z: at.z + 3 }))
  for (const [to, id, x] of [[smith, 'smith', 0], [trader, 'trader', 1], [smith, 'smith', -1]] as const) {
    assert.ok(walk(run, to, () => beside(CAMP, run.heroes[0])?.id === id) !== null)
    // Pushed against the wall all the way, as a stick or two keys do.
    for (let t = 0; x && t < 2; t += STEP) step(run, [{ ...IDLE, move: { x: -x, z: 0 } }], tune)
    assert.equal(run.left, null)
  }
})

test('whoever deals can be reached over a counter, but never walked into', () => {
  const plan = CAMP.shape as Plan
  const run = newRun(CAMP, 1, tune)
  for (const { at } of PEOPLE) {
    assert.ok(!stops(CAMP, at))
    walk(run, at, () => false)
    const { x, z } = run.heroes[0]
    assert.ok(Math.hypot(x - at.x, z - at.z) > 1.5)
  }
  // Every spot on the open floor belongs to at most one of them.
  plan.solid.forEach((s, cell) => { if (!s) assert.ok(PEOPLE.filter(({ at }) => { const m = middle(plan, cell); return Math.hypot(m.x - at.x, m.z - at.z) < 4.4 }).length < 2) })
})

test('nothing happens there: no foes, no finds, and the same steps give the same run', () => {
  const play = () => { const run = newRun(CAMP, 4, tune); for (let i = 0; i < 600; i++) step(run, [{ ...IDLE, move: { x: Math.sin(i / 40), z: 0.2 }, attack: i % 50 === 0 }], tune); return run }
  const run = play()
  assert.deepEqual([run.foes.length, run.finds.length, run.orbs.length, run.pit, run.heroes[0].hp], [0, 0, 0, play().pit, tune.health])
  assert.deepEqual(run, play())
})

test('there is a fire to come home to', () => {
  const { x, z } = CAMP.start
  assert.ok(lay(CAMP).fires.some((f) => f.size && Math.hypot(f.x - x, f.z - z) < 6))
})
