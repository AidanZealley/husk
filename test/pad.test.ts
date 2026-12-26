import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Pad, padInput } from '../src/app/pad.ts'
import { Press } from '../src/app/press.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { newRun } from '../src/sim/run.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const none = { attack: false, heavy: false, cast: false, dash: false }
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

test('LB turns the trigger over to the spell, and it stays the spell\'s until it is let go', () => {
  const pad = new Pad()
  const read = (...buttons: number[]) => { hold([0, 0, 0, 0], buttons); const down = pad.poll(0.15); return [pad.casting, down.includes('rt'), pad.shoots(true), pad.shoots(false)] }
  const [LB, RT] = [4, 7]
  assert.deepEqual(read(RT), [false, true, true, true], 'alone it shoots')
  assert.deepEqual(read(RT, LB), [true, false, false, true], 'LB on the way stops the gun, but is no press of the trigger')
  assert.deepEqual(read(LB), [true, false, false, false])
  assert.deepEqual(read(LB, RT), [true, true, false, true], 'and now it is one')
  assert.deepEqual(read(RT), [false, false, false, true], 'letting go of LB first does not go on to shoot')
  assert.deepEqual(read(), [false, false, false, false])
  assert.deepEqual(read(RT), [false, true, true, true])
})

test('for whoever walks by pressing, the press decides what the button is for until it is let go', () => {
  const press = new Press()
  const at = { x: 5, z: 0 }
  const read = (pressed: boolean, held: boolean, foe: number | null, shift = false) => { const i = press.read({ pressed, held, shift, foe, at }); return [i.attack, !!i.goto] }
  assert.deepEqual(read(true, true, null), [false, true], 'the floor is for walking')
  assert.deepEqual(read(false, true, 1), [false, true], 'and an enemy under the cursor on the way changes nothing')
  assert.deepEqual(read(false, false, 1), [false, true], 'they go on to where it was let go')
  assert.deepEqual(read(true, true, 1), [true, false], 'on an enemy it cuts, once')
  assert.deepEqual(read(false, true, null), [false, false], 'and nothing more for as long as it is held, wherever the cursor goes')
  assert.deepEqual(read(false, false, null), [false, false])
  assert.deepEqual(read(true, true, 6), [false, true], 'one too far off is walked up to')
  assert.deepEqual([read(false, true, 2), read(false, true, 2)], [[true, false], [false, false]], 'and cut once they are there')
  assert.deepEqual(read(true, false, null, true), [true, false], 'Shift strikes at nothing')
})

test('a heavy attack that is held goes exactly where the left stick points, and a tap to whoever is near that way', () => {
  const pad = new Pad()
  const run = newRun(ARENAS.crypt, 1, tune)
  const [h] = run.heroes
  Object.assign(h, { x: 0, z: 0, facing: 0 })
  run.foes = [foe(-4, -3)]
  const aim = (exact: boolean) => padInput(pad, run, h, none, exact).aim
  hold([0, -1, 0, 0])
  pad.poll(0.15)
  assert.deepEqual(aim(false), { x: -4, z: -3 })
  assert.ok(Math.abs(aim(true).x - aim(true).z) < 1e-9 && aim(true).x < -5)
  hold([0, 0, 0, 0])
  pad.poll(0.15)
  assert.ok(aim(true).z > 5 && Math.abs(aim(true).x) < 1e-9, 'let go of, it stays the way they face')
})
