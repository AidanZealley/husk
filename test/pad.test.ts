import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pad, padInput } from '../src/app/pad.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { newRun } from '../src/sim/run.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const none = { attack: false, dash: false }
function hold(axes: number[], down: number[] = [], mapping = 'standard') {
  const pad = { connected: true, mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })) }
  Object.defineProperty(navigator, 'getGamepads', { value: () => [null, pad], configurable: true })
}
const foe = (x: number, z: number) => ({ id: 1, group: 0, kind: 'husk' as const, x, z, vx: 0, vz: 0, facing: 0, hp: 9, full: 9, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move' as const, t: 0 } })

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

test('shots go exactly where the right stick points, whichever way the hero runs', () => {
  const pad = new Pad()
  hold([1, 0, 0, -1], [7]) // running right, aiming up the screen, which is toward -x and -z
  pad.poll(0.15)
  const run = newRun(ARENAS.crypt, 1, tune)
  Object.assign(run.heroes[0], { x: 0, z: 0 })
  run.foes = [foe(-4, -4.5)]
  const { move, aim, shoot } = padInput(pad, run, run.heroes[0], none)
  assert.ok(shoot && move.x > 0.7 && move.z < -0.7)
  assert.ok(Math.abs(aim.x - aim.z) < 1e-9 && aim.x < -5)
})

test('without the right stick, the hero goes for an enemy roughly ahead', () => {
  const pad = new Pad()
  hold([0, -1, 0, 0])
  pad.poll(0.15)
  const run = newRun(ARENAS.crypt, 1, tune)
  Object.assign(run.heroes[0], { x: 0, z: 0 })
  run.foes = [foe(-4, -3)]
  assert.deepEqual(padInput(pad, run, run.heroes[0], none).aim, { x: -4, z: -3 })
  run.foes = [foe(4, 3)]
  assert.ok(padInput(pad, run, run.heroes[0], none).aim.x < -5)
})
