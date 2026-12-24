// Plays whole dives with bots, to measure length, danger and breathing space. Usage: pnpm pace [runs] [rooms|zone] [careless|middling|careful]
// Bots do not measure fun. They also never hesitate: in the arena Aidan took 1.9 times as long as a bot, which is where "for Aidan" comes from.
// A hero who falls stands up at the start of that area, so every dive is played to the end and every death is counted.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, onward } from '../src/sim/dive.ts'
import { asleep } from '../src/sim/horde.ts'
import { equipped, newProfile } from '../src/profile/profile.ts'
import { STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const AIDAN = 1.9
const LIMIT = 30 * 60
const BATCH = 3
const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`

if (isMainThread) {
  const words = process.argv.slice(2)
  const runs = Number(words.find((w) => /^\d+$/.test(w)) ?? 24)
  const wanted = (w, all) => !words.some((x) => all.includes(x)) || words.includes(w)
  const jobs = [['rooms', false], ['zone', false], ['zone', true]].flatMap(([id, direct]) => Object.keys(BOTS).map((bot) => ({ id, direct, bot })))
    .filter((j) => wanted(j.id, ['rooms', 'zone']) && wanted(j.bot, Object.keys(BOTS)))
  const rows = jobs.map((j) => ({ ...j, all: [] }))
  // Small batches, so that no worker is left with one long row while the others are done.
  const batches = rows.flatMap((row) => Array.from({ length: Math.ceil(runs / BATCH) }, (_, i) => ({ row, from: i * BATCH, to: Math.min(runs, (i + 1) * BATCH) })))
  const work = async () => {
    for (let b = batches.shift(); b; b = batches.shift()) {
      const { row: { id, direct, bot }, from, to } = b
      b.row.all.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { id, direct, bot, from, to } }).once('message', ok).once('error', no)))
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, work))
  rows.sort((a, b) => a.id.localeCompare(b.id) || a.direct - b.direct || BOTS[a.bot] - BOTS[b.bot])
  console.log('dive                  bot        median time  for Aidan  quiet  no death  deaths/dive  kills  stuck')
  for (const { id, direct, bot, all } of rows) {
    const time = mid(all.map((r) => r.time))
    const deaths = all.reduce((n, r) => n + r.deaths.length, 0)
    console.log([`${id}${direct ? ', straight down' : ''}`.padEnd(21), bot.padEnd(10), clock(time).padStart(11), clock(time * AIDAN).padStart(10), `${Math.round(mid(all.map((r) => r.quiet / r.time)) * 100)}%`.padStart(6),
      `${Math.round((all.filter((r) => !r.deaths.length).length / all.length) * 100)}%`.padStart(9), (deaths / all.length).toFixed(1).padStart(12), String(mid(all.map((r) => r.kills))).padStart(6), String(all.filter((r) => r.stuck).length).padStart(6)].join(' '))
  }
  console.log('\nwhere, by share of time and of deaths')
  for (const { id, direct, bot, all } of rows) {
    const sum = (key) => all.reduce((m, r) => { for (const [k, v] of Object.entries(r[key])) m[k] = (m[k] ?? 0) + v; return m }, {})
    const [spent, fell] = [sum('spent'), sum('fell')]
    const deaths = all.reduce((n, r) => n + r.deaths.length, 0) || 1
    console.log(`${id}${direct ? ', straight down' : ''}, ${bot}: ` + Object.entries(spent).map(([k, v]) => `${k} ${clock(v / all.length)}${fell[k] ? ` (${Math.round((fell[k] / deaths) * 100)}% of deaths)` : ''}`).join(', '))
  }
} else {
  const { id, direct, bot: who, from, to } = workerData
  const tune = defaultTune()
  // What a new player starts with, and nothing found on the way, so this is a dive at its hardest.
  const { strength } = equipped(newProfile())
  const out = []
  for (let i = from; i < to; i++) {
    const bot = makeBot(100 + i, BOTS[who], direct)
    const r = { time: 0, quiet: 0, kills: 0, deaths: [], spent: {}, fell: {}, stuck: false }
    for (let dive = begin(id, 100 + i, tune); dive;) {
      const run = enter(dive, tune)
      /** In the zone, where means whose enemies were last awake. */
      let where = run.area.id
      while (!run.left && dive.time + run.time < LIMIT) {
        const dead = run.hero.action.kind === 'dead'
        step(run, { ...bot(run), strength, rise: dead && run.hero.action.t > 1 }, tune)
        const awake = run.foes.filter((f) => !asleep(run, f))
        if (id === 'zone' && awake.length) where = run.area.groups.indexOf(run.area.groups[awake[0].group])
        const name = id === 'zone' ? zoneName(where) : where
        r.spent[name] = (r.spent[name] ?? 0) + STEP
        if (!awake.length) r.quiet += STEP
        if (run.events.some((e) => e.type === 'dead')) { r.deaths.push(dive.time + run.time); r.fell[name] = (r.fell[name] ?? 0) + 1 }
      }
      r.time = dive.time + run.time
      r.kills = dive.kills + run.kills
      if (!run.left) { r.stuck = true; break }
      dive = onward(dive, run)
    }
    out.push(r)
  }
  parentPort.postMessage(out)
}

function zoneName(group) {
  if (typeof group !== 'number') return 'walking in'
  return [[3, 'way-in'], [8, 'first-crowd'], [12, 'two-ways'], [16, 'harder'], [19, 'safer'], [99, 'doorkeeper']].find(([n]) => group < n)[1]
}
