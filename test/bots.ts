import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { ARENAS, type ArenaId } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { newRun, type Run, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune, type Tune } from '../src/sim/tune.ts'
import { type Loadout, STARTER } from '../src/sim/weapons.ts'

const tune = defaultTune()

export function botRun(seed: number, skill: number, id: ArenaId, minutes: number, loadout = STARTER, moved: Partial<Tune> = {}) {
  const rules = { ...tune, ...moved }
  const run = newRun(ARENAS[id], seed, rules, loadout)
  const bot = makeBot(seed, skill)
  for (let i = 0; i < (minutes * 60) / STEP && run.heroes[0].action.kind !== 'dead'; i++) step(run, [bot(run)], rules)
  return run
}

/** The wave an endless run has reached. */
export const waveOf = ({ groups: [g] }: Run) => ('wave' in g ? g.wave : 0)

type Batch = { seeds: number[]; skill: number; id: ArenaId; minutes: number; loadout?: Loadout; /** Sliders that are not where they start. */ moved?: Partial<Tune> }
function waves({ seeds, skill, id, minutes, loadout, moved }: Batch) {
  const { shape } = ARENAS[id]
  return seeds.map((seed) => {
    const run = botRun(seed, skill, id, minutes, loadout, moved)
    for (const o of [run.heroes[0], ...run.foes]) assert.ok(Number.isFinite(o.x + o.z) && Math.hypot(o.x, o.z) <= (shape.kind === 'hall' ? shape.radius : 0), 'inside the arena')
    assert.ok(run.heroes[0].action.kind === 'dead' || waveOf(run) > 3, 'no stalled wave')
    return waveOf(run)
  })
}
if (!isMainThread && workerData?.seeds) parentPort!.postMessage(waves(workerData))

/** The middle wave a number of bots reach. They play in threads of their own, because this is the slowest thing the tests do. */
export async function middleWave(runs: number, batch: Omit<Batch, 'seeds'>) {
  const seeds = Array.from({ length: runs }, (_, i) => 100 + i)
  const halves = [seeds.slice(0, runs >> 1), seeds.slice(runs >> 1)]
  const all = await Promise.all(halves.map((seeds) => new Promise<number[]>((done, fail) =>
    new Worker(new URL(import.meta.url), { workerData: { ...batch, seeds } }).once('message', done).once('error', fail))))
  return all.flat().sort((a, b) => a - b)[runs >> 1]
}

/** One arena per test file, so Node runs the slow batches side by side. */
export function testArena(id: ArenaId) {
  test(`bots survive a fair number of waves in ${id}`, async (t) => {
    const [careless, careful] = await Promise.all([0.25, 0.9].map((skill) => middleWave(16, { skill, id, minutes: 8 })))
    t.diagnostic(`median wave: careless ${careless}, careful ${careful}`)
    assert.ok(careless >= 2, `careless bots reach ${careless}`)
    assert.ok(careful > careless, `dodging should pay: ${careful} vs ${careless}`)
  })
}
