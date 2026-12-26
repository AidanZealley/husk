import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blowsFor, endOf, heroAt, landsAt, sceneOf } from '../src/render/forging.ts'

const show = (temper: number, t = 0) => ({ blows: blowsFor(temper), worn: true, t })

test('forging: each temper has one blow more than the one before, and takes longer to be shown', () => {
  assert.deepEqual([2, 3, 4, 5].map((to) => Number(endOf(show(to)).toFixed(2))), [2.5, 3.5, 4.5, 7])
  for (const to of [2, 3, 4, 5]) assert.equal(sceneOf(show(to, 99)).landed, to - 1)
})

test('forging: the hammer is down whenever a blow lands, and the hero comes after the last', () => {
  for (const to of [2, 3, 4, 5]) {
    for (let n = 0; n < to - 1; n++) assert.ok(sceneOf(show(to, landsAt(n) - 0.001)).hammer < 0.02)
    assert.ok(!sceneOf(show(to, landsAt(to - 2) - 0.01)).done && !sceneOf(show(to, landsAt(to - 2))).onHero)
    assert.ok(sceneOf(show(to, heroAt(show(to)))).onHero)
    assert.equal(sceneOf(show(to, endOf(show(to)))).turned, 1)
  }
})
