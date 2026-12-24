import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARENAS, type ArenaId } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { newRun, type Run, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { STARTER } from '../src/sim/weapons.ts'

const tune = defaultTune()

export function botRun(seed: number, skill: number, id: ArenaId, minutes: number, loadout = STARTER) {
  const run = newRun(ARENAS[id], seed, tune, loadout)
  const bot = makeBot(seed, skill)
  for (let i = 0; i < (minutes * 60) / STEP && run.hero.action.kind !== 'dead'; i++) step(run, bot(run), tune)
  return run
}

/** The wave an endless run has reached. */
export const waveOf = ({ groups: [g] }: Run) => ('wave' in g ? g.wave : 0)

/** One arena per test file, so Node runs the slow batches side by side. */
export function testArena(id: ArenaId) {
  test(`bots survive a fair number of waves in ${id}`, (t) => {
    const waves = (skill: number) => Array.from({ length: 16 }, (_, i) => {
      const { shape } = ARENAS[id]
      const run = botRun(100 + i, skill, id, 8)
      for (const o of [run.hero, ...run.foes]) assert.ok(Number.isFinite(o.x + o.z) && Math.hypot(o.x, o.z) <= (shape.kind === 'hall' ? shape.radius : 0), 'inside the arena')
      assert.ok(run.hero.action.kind === 'dead' || waveOf(run) > 3, 'no stalled wave')
      return waveOf(run)
    }).sort((a, b) => a - b)[8]
    const [careless, careful] = [waves(0.25), waves(0.9)]
    t.diagnostic(`median wave: careless ${careless}, careful ${careful}`)
    assert.ok(careless >= 2, `careless bots reach ${careless}`)
    assert.ok(careful > careless, `dodging should pay: ${careful} vs ${careless}`)
  })
}
