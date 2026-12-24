import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARENAS, type ArenaId } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { newRun, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { STARTER } from '../src/sim/weapons.ts'

const tune = defaultTune()

export function botRun(seed: number, skill: number, id: ArenaId, minutes: number, loadout = STARTER) {
  const run = newRun(seed, tune, loadout)
  const bot = makeBot(seed, skill)
  for (let i = 0; i < (minutes * 60) / STEP && run.hero.action.kind !== 'dead'; i++) step(run, bot(run, ARENAS[id]), ARENAS[id], tune)
  return run
}

/** One arena per test file, so Node runs the slow batches side by side. */
export function testArena(id: ArenaId) {
  test(`bots survive a fair number of waves in ${id}`, (t) => {
    const waves = (skill: number) => Array.from({ length: 16 }, (_, i) => {
      const run = botRun(100 + i, skill, id, 8)
      for (const o of [run.hero, ...run.foes]) assert.ok(Number.isFinite(o.x + o.z) && Math.hypot(o.x, o.z) <= ARENAS[id].radius, 'inside the arena')
      assert.ok(run.hero.action.kind === 'dead' || run.wave > 3, 'no stalled wave')
      return run.wave
    }).sort((a, b) => a - b)[8]
    const [careless, careful] = [waves(0.25), waves(0.9)]
    t.diagnostic(`median wave: careless ${careless}, careful ${careful}`)
    assert.ok(careless >= 2, `careless bots reach ${careless}`)
    assert.ok(careful > careless, `dodging should pay: ${careful} vs ${careless}`)
  })
}
