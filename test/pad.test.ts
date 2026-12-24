import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pad, padInput } from '../src/app/pad.ts'
import { newRun } from '../src/sim/run.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const none = { attack: false, dash: false }
function hold(axes: number[], down: number[] = [], mapping = 'standard') {
  const pad = { connected: true, mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }
  Object.defineProperty(navigator, 'getGamepads', { value: () => [null, pad], configurable: true })
}
const foe = (x: number, z: number) => ({ id: 1, kind: 'husk' as const, x, z, vx: 0, vz: 0, facing: 0, hp: 9, flash: 0, wait: 0, phase: 0, action: { kind: 'move' as const, t: 0 } })

test('a resting stick is still, a full push is whole, and half way is slower', () => {
  const pad = new Pad()
  const push = (x: number) => { hold([x, 0, 0, 0]); pad.poll(0.15); return pad.move.x }
  assert.equal(push(0.1), 0)
  assert.ok(push(0.5) > 0.3 && push(0.5) < 0.6)
  assert.equal(push(1), 1)
})

test('a button counts once per press', () => {
  const pad = new Pad()
  hold([0, 0, 0, 0], [0])
  assert.deepEqual(pad.poll(0.15), ['a'])
  assert.deepEqual(pad.poll(0.15), [])
  hold([0, 0, 0, 0])
  assert.deepEqual(pad.poll(0.15), [])
  assert.equal(pad.active, false)
})

test('a controller with an unknown layout is left alone', () => {
  const pad = new Pad()
  hold([1, 1, 1, 1], [0], '')
  assert.deepEqual(pad.poll(0.15), [])
  assert.equal(pad.active, false)
})

test('the right stick is helped onto an enemy it nearly points at, and no other', () => {
  const pad = new Pad()
  hold([0, 0, 0, -1]) // up the screen, which is toward -x and -z
  pad.poll(0.15)
  const run = newRun(1, tune)
  Object.assign(run.hero, { x: 0, z: 0 })
  run.foes = [foe(-4, -4.5)]
  assert.deepEqual(padInput(pad, run, tune, none).aim, { x: -4, z: -4.5 })
  run.foes = [foe(-4, 0)]
  const { aim } = padInput(pad, run, tune, none)
  assert.ok(Math.abs(aim.x - aim.z) < 1e-9 && aim.x < -5)
})

test('holding LT aims with the left stick instead of walking, and the right stick still aims on the move', () => {
  const pad = new Pad()
  const run = newRun(1, tune)
  const read = (axes: number[], down: number[]) => { hold(axes, down); pad.poll(0.15); return padInput(pad, run, tune, none) }
  const walking = read([1, 0, 0, 0], [])
  assert.ok(walking.move.x > 0.7 && !walking.brace)
  const braced = read([1, 0, 0, 0], [6, 7])
  assert.deepEqual(braced.move, { x: 0, z: 0 })
  assert.ok(braced.brace && braced.shoot && !braced.dash && braced.aim.x > run.hero.x + 5)
  const both = read([1, 0, 0, -1], [6])
  assert.ok(both.move.x > 0.7 && !both.brace && both.aim.x < run.hero.x - 5)
})
