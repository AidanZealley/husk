import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Draw } from '../src/app/draw.ts'

const NOTHING = { heavy: false, readies: false, exact: false }

test('a tap goes off once, when it is let go, and finds its own target', () => {
  const draw = new Draw()
  draw.press(0)
  assert.deepEqual(draw.read(50, true, false), NOTHING)
  draw.letGo(80)
  assert.deepEqual(draw.read(80, true, false), { heavy: true, readies: false, exact: false })
  assert.deepEqual(draw.read(90, true, true), NOTHING)
})

test('held on it aims, and goes off where it was aimed, until the attack is over', () => {
  const draw = new Draw()
  draw.press(0)
  assert.deepEqual(draw.read(200, true, false), { heavy: false, readies: true, exact: true })
  draw.letGo(900)
  assert.deepEqual(draw.read(900, true, false), { heavy: true, readies: false, exact: true })
  assert.deepEqual(draw.read(910, true, true), { heavy: false, readies: false, exact: true })
  assert.deepEqual(draw.read(1500, true, false), NOTHING)
  assert.deepEqual(draw.read(1600, true, true), NOTHING, 'and the next one starts from nothing')
})

test('called off, letting go does nothing. Without the dust it says so at once', () => {
  const draw = new Draw()
  draw.press(0)
  draw.callOff()
  draw.letGo(500)
  assert.deepEqual(draw.read(500, true, false), NOTHING)
  draw.press(600)
  assert.deepEqual(draw.read(600, false, false), { heavy: true, readies: false, exact: false })
  draw.letGo(900)
  assert.deepEqual(draw.read(900, true, false), NOTHING)
})
