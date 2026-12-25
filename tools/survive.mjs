// Whether the zone can be won by mashing. Usage: pnpm survive [dives] [slider=value ...]
// Bots play it up to the boss: `mash` walks at whoever is nearest and only ever attacks, and `careful` dodges nine warnings in ten.
// Each plays in what a new player wears, and as someone who owns everything at temper 1 and at 5. A masher should rarely live in the first, and a careful one should mostly.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { equipped, everything, newProfile } from '../src/profile/profile.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { isBoss } from '../src/sim/foes.ts'
import { asleep } from '../src/sim/horde.ts'
import { dist } from '../src/sim/math.ts'
import { STEP, stands } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const LONG = 420
if (isMainThread) {
  const args = process.argv.slice(2)
  const dives = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const more = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]))
  const jobs = ['new', '1', '5'].flatMap((gear) => ['mash', 'careful'].map((who) => ({ gear, who, dives, more })))
  const rows = jobs.map(() => '')
  let next = 0
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, async () => {
    while (next < jobs.length) {
      const i = next++
      rows[i] = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: jobs[i] }).once('message', ok).once('error', no))
    }
  }))
  console.log('gear  bot       lived   camps beaten   lost a minute   healed a minute   warnings that landed')
  console.log(rows.join('\n'))
} else {
  const { gear, who, dives, more } = workerData
  const { strength } = equipped(gear === 'new' ? newProfile() : everything(Number(gear)))
  const tune = { ...defaultTune(), ...more }
  const sum = { lived: 0, lost: 0, healed: 0, time: 0, warned: 0, landed: 0 }
  const camps = []
  for (let n = 0; n < dives; n++) {
    const run = enter(begin('zone', 100 + n, tune), tune)
    const bot = makeBot(n, who === 'mash' ? 0 : 0.9)
    const [h] = run.heroes
    const mash = (input) => {
      const near = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f)).sort((a, b) => dist(a, h) - dist(b, h))[0]
      if (!near) return input
      const far = dist(near, h)
      return { ...input, move: { x: (near.x - h.x) / (far || 1), z: (near.z - h.z) / (far || 1) }, aim: near, attack: far < 4, shoot: false, dash: false }
    }
    while (stands(h) && !run.left && run.time < LONG && !run.foes.some((f) => isBoss(f) && !asleep(run, f))) {
      const { hp } = h
      const input = bot(run)
      step(run, [{ ...(who === 'mash' ? mash(input) : input), strength }], tune)
      sum[h.hp < hp ? 'lost' : 'healed'] += Math.abs(h.hp - hp)
      for (const e of run.events) if (e.type === 'windup' || e.type === 'strike') sum[e.type === 'strike' ? 'landed' : 'warned']++
    }
    sum.lived += stands(h) ? 1 : 0
    sum.time += run.time / 60
    camps.push(run.groups.filter((g) => g.kind === 'clear').length)
  }
  const middle = camps.sort((a, b) => a - b)[dives >> 1]
  parentPort.postMessage([gear.padEnd(5), who.padEnd(9), `${Math.round((sum.lived / dives) * 100)}%`.padStart(5), String(middle).padStart(10), (sum.lost / sum.time).toFixed(0).padStart(16), (sum.healed / sum.time).toFixed(0).padStart(17), `${Math.round((sum.landed / sum.warned) * 100)}%`.padStart(17)].join(' '))
}
