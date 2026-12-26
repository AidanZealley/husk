import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { render } from './render.ts'

const { Portrait } = await render<typeof import('../src/app/portrait.ts')>('../app/portrait')

const helm = (kind: string, temper = 1) => ({ kind, temper }) as Parameters<InstanceType<typeof Portrait>['fit']>[0]
const [LEATHER, HOUND, DRAKE] = ['helm/leather', 'helm/hound', 'helm/drake'].map((kind) => helm(kind))
const FRAME = 1 / 60
function onShow() {
  globalThis.addEventListener ??= () => {}
  const p = new Portrait({ addEventListener() {} } as unknown as HTMLCanvasElement)
  assert.equal(p.fit(LEATHER, false, false, FRAME), LEATHER, 'whoever comes on show has it on at once')
  return p
}

test('the hero puts nothing on that is only passed by, however long a direction is held', () => {
  const p = onShow()
  for (let i = 0; i < 120; i++) assert.equal(p.fit(i % 40 < 20 ? HOUND : DRAKE, true, false, FRAME), LEATHER)
  // Quick taps are passing by as well.
  for (let i = 0; i < 60; i++) assert.equal(p.fit(i % 12 < 6 ? HOUND : DRAKE, false, false, FRAME), LEATHER)
  let frames = 1
  while (p.fit(DRAKE, false, false, FRAME) !== DRAKE) frames++
  assert.ok(frames * FRAME < 0.25, `it took ${frames} frames`)
})

test('what was just made, and the same thing at another temper, is on at once', () => {
  const p = onShow()
  assert.equal(p.fit(HOUND, true, true, FRAME), HOUND)
  const better = helm('helm/hound', 2)
  assert.equal(p.fit(better, true, false, FRAME), better)
  p.leave()
  assert.equal(p.fit(null, true, false, FRAME), null)
})

test('nothing is put on while the camera is on its way, and it goes to wherever it is sent last', () => {
  const p = onShow()
  const hole = { x: 100, y: 0, width: 400, height: 800 } as DOMRect
  Object.assign(globalThis, { innerWidth: 1440, innerHeight: 810 })
  const [head, foot] = [new Vector3(0, 1.9, 0), new Vector3(0, 0.1, 0)]
  const whole = p.show('whole', hole, [], FRAME)
  const facing = p.facing
  let view = whole
  for (let i = 0; i < 20; i++) { view = p.show('helm', hole, [head], FRAME); assert.equal(p.fit(HOUND, false, false, FRAME), LEATHER) }
  assert.ok(view.height < whole.height / 1.5, 'close to the head')
  assert.notEqual(p.facing, facing)
  // Half way there it is sent elsewhere.
  for (let i = 0; i < 120; i++) { view = p.show('cloak', hole, [head, foot], FRAME); p.fit(HOUND, false, false, FRAME) }
  assert.ok(Math.cos(p.facing - Math.PI / 4) < -0.99, 'the back is turned to the eye')
  assert.equal(p.fit(HOUND, false, false, FRAME), HOUND)
})
