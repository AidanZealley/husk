import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HARDEST, NORMAL, tuneAt, turned, within } from '../src/sim/difficulty.ts'
import { defaultTune } from '../src/sim/tune.ts'

test('in the middle the dial changes nothing, and it never leaves a slider', () => {
  assert.deepEqual(tuneAt(NORMAL), defaultTune())
  for (let dial = 0; dial <= HARDEST; dial++) assert.ok(within(tuneAt(dial)), String(dial))
})

test('every turn up is harder in some way, and easier in none', () => {
  const harder = { enemyDamage: 1, attackers: 1, warning: -1, enemySpeed: 1, crowd: 1, eliteHealth: 1, flinch: -1, healthDrops: -1, dashCooldown: 1 }
  for (let dial = 1; dial <= HARDEST; dial++) {
    const steps = Object.entries(harder).map(([key, way]) => (tuneAt(dial)[key as 'crowd'] - tuneAt(dial - 1)[key as 'crowd']) * way)
    assert.ok(steps.every((s) => s >= -1e-9) && steps.some((s) => s > 0), String(dial))
  }
})

test('turning the dial leaves alone what it does not govern', () => {
  const mine = { ...defaultTune(), moveSpeed: 8, enemyDamage: 2 }
  const hard = turned(mine, 8)
  assert.equal(hard.moveSpeed, 8)
  assert.equal(hard.enemyDamage, tuneAt(8).enemyDamage)
})
