// Whether the zone can be won by mashing. Usage: pnpm survive [dives] [new] [only=...] [drawn] [dial=0..10] [slider=value ...]
// Bots play it up to the boss, a zone from a seed each time, or the one drawn by hand with `drawn`: `mash` walks at whoever is nearest and only ever attacks, and `careful` dodges nine warnings in ten.
// Each plays the Crypt in nothing, and in its whole set, sword and gun at temper 1 and at 3. Then the second region in what beat the Crypt, and in its own set at temper 1. A masher should rarely live in the first, and a careful one should mostly. `new` plays only the first, and `only="new+set 3"` some of them.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { equipped, newProfile } from '../src/profile/profile.ts'
import { madeFor } from '../src/profile/ready.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { isBoss } from '../src/sim/foes.ts'
import { asleep } from '../src/sim/horde.ts'
import { dist } from '../src/sim/math.ts'
import { STEP, stands } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { NORMAL, tuneAt } from '../src/sim/difficulty.ts'

const LONG = 420
/** Which region it is, and what they own. */
const GEAR = { new: ['crypt', newProfile], 'set 1': ['crypt', () => madeFor('crypt', 1)], 'set 3': ['crypt', () => madeFor('crypt', 3)], '2nd, old set 3': ['second', () => madeFor('crypt', 3)], '2nd, own set 1': ['second', () => madeFor('second', 1)] }
if (isMainThread) {
  const args = process.argv.slice(2)
  const dives = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const dial = Number(args.find((a) => a.startsWith('dial='))?.slice(5) ?? NORMAL)
  const more = Object.fromEntries(args.filter((a) => a.includes('=') && !a.startsWith('dial=')).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]))
  const id = args.includes('drawn') ? 'zone' : 'delve'
  // A few dives at a time, so that no worker is left with a long row while the others are done.
  const SHARE = 4
  const only = args.find((a) => a.startsWith('only='))?.slice(5).split('+')
  const rows = Object.keys(GEAR).filter((g) => (only ? only.includes(g) : !args.includes('new') || g === 'new')).flatMap((gear) => ['mash', 'careful'].map((who) => ({ gear, who, all: [] })))
  const jobs = rows.flatMap((row) => Array.from({ length: Math.ceil(dives / SHARE) }, (_, i) => ({ row, id, dial, more, gear: row.gear, who: row.who, from: i * SHARE, to: Math.min(dives, (i + 1) * SHARE) })))
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { row, ...workerData } = job
      row.all.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData }).once('message', ok).once('error', no)))
    }
  }))
  console.log('gear            bot       lived   fell in the first two camps   camps beaten   lost a minute   healed a minute   warnings that landed')
  for (const { gear, who, all } of rows) {
    const sum = (key) => all.reduce((n, r) => n + r[key], 0)
    const share = (n, of) => `${Math.round((n / of) * 100)}%`
    console.log([gear.padEnd(15), who.padEnd(9), share(sum('lived'), dives).padStart(5), share(all.filter((r) => !r.lived && r.camps < 2).length, dives).padStart(29), String(all.map((r) => r.camps).sort((a, b) => a - b)[dives >> 1]).padStart(14),
      (sum('lost') / sum('time')).toFixed(0).padStart(15), (sum('healed') / sum('time')).toFixed(0).padStart(17), share(sum('landed'), sum('warned')).padStart(22)].join(' '))
  }
} else {
  const { gear, who, id, dial, more, from, to } = workerData
  const { strength } = equipped(GEAR[gear][1]())
  const tune = { ...tuneAt(dial), ...more }
  const rows = []
  for (let n = from; n < to; n++) {
    const run = enter(begin(id, 100 + n, tune, 'low', GEAR[gear][0]), tune)
    const bot = makeBot(n, who === 'mash' ? 0 : 0.9)
    const [h] = run.heroes
    const r = { lived: 0, camps: 0, lost: 0, healed: 0, time: 0, warned: 0, landed: 0 }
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
      r[h.hp < hp ? 'lost' : 'healed'] += Math.abs(h.hp - hp)
      for (const e of run.events) if (e.type === 'windup' || e.type === 'strike') r[e.type === 'strike' ? 'landed' : 'warned']++
    }
    rows.push({ ...r, lived: stands(h) ? 1 : 0, time: run.time / 60, camps: run.groups.filter((g) => g.kind === 'clear').length })
  }
  parentPort.postMessage(rows)
}
