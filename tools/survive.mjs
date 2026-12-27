// Whether the zone can be won by mashing. Usage: pnpm survive [dives] [new] [drawn] [works] [gear ...] [spell=gyre5] [spends=both|heavy|spell|none] [signature=line] [weapon=heavy] [dial=0..10] [slider=value ...]
// Bots play it up to the boss, a zone from a seed each time, or the one drawn by hand with `drawn`: `mash` walks at whoever is nearest and only ever attacks, and `careful` dodges nine warnings in ten.
// Each plays in nothing, and in the whole set, sword and gun of the Crypt at temper 1 and at 3. A masher should rarely live in the first, and a careful one should mostly. `new` plays only the first.
// With `spell`, everyone has that one, at that level, and a masher casts it straight ahead as soon as there is dust enough. `gun=mortar`, `weapon=heavy` and `signature=wings` give everyone another of those.
// `spends` says what bots do with their dust. A masher presses the heavy attack whenever there is enough and somebody near, unless it is `none`, or `spell`, for which they save all of it. `bars` is how much of it they earned for each camp beaten.
// `floor=2` plays the second floor of the Crypt instead of the first.
// `works` plays the second region instead as far as its boss, in what its players might own (`wearing.mjs`): Leather tempered, and Hound coming together. Name others, such as `leather3 hound2`, to play only those.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { isOpen, lastOf } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { NORMAL, tuneAt } from '../src/sim/difficulty.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { canPay, WHOLE } from '../src/sim/dust.ts'
import { isBoss } from '../src/sim/foes.ts'
import { asleep } from '../src/sim/horde.ts'
import { dist } from '../src/sim/math.ts'
import { STEP, stands } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { signatureOf, STARTER } from '../src/sim/weapons.ts'
import { levelled, strengthOf } from './wearing.mjs'

const LONG = 600
/** What they wear, by the names in `wearing.mjs`. */
const GEAR = { crypt: ['new', 'leather1', 'leather3'], works: ['leather3', 'leather4', 'hound1', 'hound2'] }
if (isMainThread) {
  const args = process.argv.slice(2)
  const dives = Number(args.find((a) => /^\d+$/.test(a)) ?? 12)
  const more = Object.fromEntries(args.filter((a) => a.includes('=') && !/^(dial|spell|gun|spends|signature|weapon|floor)=/.test(a)).map((a) => a.split('=')).map(([k, v]) => [k, Number(v)]))
  const dial = Number(args.find((a) => a.startsWith('dial='))?.slice(5) ?? NORMAL)
  const region = args.includes('works') ? 'works' : 'crypt'
  const [spell, gun, spends, signature, weapon] = ['spell', 'gun', 'spends', 'signature', 'weapon'].map((k) => args.find((a) => a.startsWith(`${k}=`))?.slice(k.length + 1))
  const named = args.filter((a) => /^(new|(leather|hound)\d)$/.test(a))
  const floor = Number(args.find((a) => a.startsWith('floor='))?.slice(6) ?? 1) - 1
  const id = args.includes('drawn') ? 'zone' : 'delve'
  // A few dives at a time, so that no worker is left with a long row while the others are done.
  const SHARE = 4
  const rows = (named.length ? named : GEAR[region]).flatMap((gear) => ['mash', 'careful'].map((who) => ({ gear, who, all: [] })))
  const jobs = rows.flatMap((row) => Array.from({ length: Math.ceil(dives / SHARE) }, (_, i) => ({ row, id, region, floor, dial, more, spell, gun, spends, signature, weapon, gear: row.gear, who: row.who, from: i * SHARE, to: Math.min(dives, (i + 1) * SHARE) })))
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { row, ...workerData } = job
      row.all.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData }).once('message', ok).once('error', no)))
    }
  }))
  console.log('gear      bot       lived   met the last fight   fell in the first two camps   camps beaten   lost a minute   healed a minute   warnings that landed   heavies   spells   bars a camp')
  for (const { gear, who, all } of rows) {
    const sum = (key) => all.reduce((n, r) => n + r[key], 0)
    const share = (n, of) => `${Math.round((n / of) * 100)}%`
    console.log([gear.padEnd(9), who.padEnd(9), share(sum('lived'), dives).padStart(5), share(sum('met'), dives).padStart(20), share(all.filter((r) => !r.lived && r.camps < 2).length, dives).padStart(29), String(all.map((r) => r.camps).sort((a, b) => a - b)[dives >> 1]).padStart(14),
      (sum('lost') / sum('time')).toFixed(0).padStart(15), (sum('healed') / sum('time')).toFixed(0).padStart(17), share(sum('landed'), sum('warned')).padStart(22), (sum('heavies') / dives).toFixed(1).padStart(9), (sum('spells') / dives).toFixed(1).padStart(8), (sum('bars') / sum('camps')).toFixed(2).padStart(13)].join(' '))
  }
} else {
  const { gear, who, id, region, floor, dial, more, spell, gun, spends = 'both', signature, weapon, from, to } = workerData
  const equip = { ...STARTER, ...(gun && { gun }), ...(weapon && { weapon, signature: { id: weapon === 'heavy' ? 'upheaval' : 'line', level: 1 } }), ...(signature && { signature: levelled(signature) }), ...(spell && { spell: { id: spell.slice(0, -1), level: Number(spell.at(-1)) } }) }
  const strength = strengthOf(gear)
  const tune = { ...tuneAt(dial), ...more }
  const rows = []
  for (let n = from; n < to; n++) {
    const dive = begin(id, 100 + n, tune, 'low', region, floor)
    const run = enter(dive, tune)
    const last = lastOf(run.area).at(-1)
    const bot = makeBot(n, who === 'mash' ? 0 : 0.9, { tune, spends })
    const [h] = run.heroes
    const r = { lived: 0, met: 0, camps: 0, lost: 0, healed: 0, time: 0, warned: 0, landed: 0, heavies: 0, spells: 0, bars: 0 }
    const mash = (input) => {
      const near = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f)).sort((a, b) => dist(a, h) - dist(b, h))[0]
      if (!near) return input
      const far = dist(near, h)
      return { ...input, move: { x: (near.x - h.x) / (far || 1), z: (near.z - h.z) / (far || 1) }, aim: near, attack: far < 4, shoot: !!gun && far < 7, heavy: far < 4 && (spends === 'heavy' || (spends === 'both' && !spell)) && canPay(h, signatureOf(h.loadout.signature.id).costs), cast: spell && spends !== 'heavy' && spends !== 'none' && canPay(h, WHOLE) && far < 7 ? { way: { x: near.x - h.x, z: near.z - h.z }, lean: 0.6 } : undefined, dash: false }
    }
    while (stands(h) && !run.left && run.time < LONG && !run.foes.some((f) => isBoss(f) && !asleep(run, f)) && !run.area.exits.some((e) => isOpen(run, e))) {
      const { hp } = h
      const input = bot(run)
      step(run, [{ ...(who === 'mash' ? mash(input) : input), strength, equip }], tune)
      r[h.hp < hp ? 'lost' : 'healed'] += Math.abs(h.hp - hp)
      for (const e of run.events) {
        if (e.type === 'windup' || e.type === 'strike') r[e.type === 'strike' ? 'landed' : 'warned']++
        else if (e.type === 'signature') r.heavies++
        else if (e.type === 'spell') r.spells++
        else if (e.type === 'dust') r.bars += e.size
      }
    }
    rows.push({ ...r, lived: stands(h) && run.time < LONG ? 1 : 0, met: ['asleep', 'waiting'].includes(run.groups[last].kind) ? 0 : 1, time: run.time / 60, camps: run.groups.filter((g) => g.kind === 'clear').length })
  }
  parentPort.postMessage(rows)
}
