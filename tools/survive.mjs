// Whether the zone can be won by mashing. Usage: pnpm survive [dives] [new] [drawn] [second] [gear ...] [slider=value ...]
// Bots play it up to the boss, a zone from a seed each time, or the one drawn by hand with `drawn`: `mash` walks at whoever is nearest and only ever attacks, and `careful` dodges nine warnings in ten.
// Each plays in what a new player wears, and as someone who owns everything at temper 1 and at 5. A masher should rarely live in the first, and a careful one should mostly. `new` plays only the first.
// `second` plays the second region instead, its last fight as well, in what its players might own (`wearing.mjs`): Leather tempered, and Hound coming together. Name others, such as `leather3 hound2`, to play only those.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, isBeaten, lastOf } from '../src/sim/dive.ts'
import { isBoss } from '../src/sim/foes.ts'
import { asleep } from '../src/sim/horde.ts'
import { dist } from '../src/sim/math.ts'
import { STEP, stands } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { strengthOf } from './wearing.mjs'

const LONG = 600
/** What a new player wears, and everything there is at temper 1 and at 5. */
const GEAR = { crypt: ['new', '1', '5'], second: ['leather3', 'leather4', 'hound1', 'hound2'] }
if (isMainThread) {
  const args = process.argv.slice(2)
  const dives = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const more = Object.fromEntries(args.filter((a) => a.includes('=')).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]))
  const region = args.includes('second') ? 'second' : 'crypt'
  const named = args.filter((a) => /^(new|\d|(leather|hound)\d)$/.test(a) && a !== String(dives))
  const id = args.includes('drawn') ? 'zone' : 'delve'
  // A few dives at a time, so that no worker is left with a long row while the others are done.
  const SHARE = 4
  const rows = (named.length ? named : GEAR[region]).flatMap((gear) => ['mash', 'careful'].map((who) => ({ gear, who, all: [] })))
  const jobs = rows.flatMap((row) => Array.from({ length: Math.ceil(dives / SHARE) }, (_, i) => ({ row, id, region, more, gear: row.gear, who: row.who, from: i * SHARE, to: Math.min(dives, (i + 1) * SHARE) })))
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { row, ...workerData } = job
      row.all.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData }).once('message', ok).once('error', no)))
    }
  }))
  console.log('gear      bot       lived   met the last fight   fell in the first two camps   camps beaten   lost a minute   healed a minute   warnings that landed')
  for (const { gear, who, all } of rows) {
    const sum = (key) => all.reduce((n, r) => n + r[key], 0)
    const share = (n, of) => `${Math.round((n / of) * 100)}%`
    console.log([gear.padEnd(9), who.padEnd(9), share(sum('lived'), dives).padStart(5), share(sum('met'), dives).padStart(20), share(all.filter((r) => !r.lived && r.camps < 2).length, dives).padStart(29), String(all.map((r) => r.camps).sort((a, b) => a - b)[dives >> 1]).padStart(14),
      (sum('lost') / sum('time')).toFixed(0).padStart(15), (sum('healed') / sum('time')).toFixed(0).padStart(17), share(sum('landed'), sum('warned')).padStart(22)].join(' '))
  }
} else {
  const { gear, who, id, region, more, from, to } = workerData
  const strength = strengthOf(gear)
  const tune = { ...defaultTune(), ...more }
  const rows = []
  for (let n = from; n < to; n++) {
    const dive = begin(id, 100 + n, tune, 'low', region)
    const run = enter(dive, tune)
    const last = lastOf(run.area)
    const bot = makeBot(n, who === 'mash' ? 0 : 0.9)
    const [h] = run.heroes
    const r = { lived: 0, met: 0, camps: 0, lost: 0, healed: 0, time: 0, warned: 0, landed: 0 }
    const mash = (input) => {
      const near = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f)).sort((a, b) => dist(a, h) - dist(b, h))[0]
      if (!near) return input
      const far = dist(near, h)
      return { ...input, move: { x: (near.x - h.x) / (far || 1), z: (near.z - h.z) / (far || 1) }, aim: near, attack: far < 4, shoot: false, dash: false }
    }
    while (stands(h) && !run.left && run.time < LONG && !run.foes.some((f) => isBoss(f) && !asleep(run, f)) && !isBeaten(dive, run)) {
      const { hp } = h
      const input = bot(run)
      step(run, [{ ...(who === 'mash' ? mash(input) : input), strength }], tune)
      r[h.hp < hp ? 'lost' : 'healed'] += Math.abs(h.hp - hp)
      for (const e of run.events) if (e.type === 'windup' || e.type === 'strike') r[e.type === 'strike' ? 'landed' : 'warned']++
    }
    rows.push({ ...r, lived: stands(h) && run.time < LONG ? 1 : 0, met: ['asleep', 'waiting'].includes(run.groups[last].kind) ? 0 : 1, time: run.time / 60, camps: run.groups.filter((g) => g.kind === 'clear').length })
  }
  parentPort.postMessage(rows)
}
