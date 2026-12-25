// Whole careers: bots begin with nothing, dive, spend what they bring, and go on until the second region's set is whole. Usage: pnpm climb [players] [careless|middling|careful] [slider=value ...]
// It says after how many dives and minutes each step came: the whole set, all of it and the sword at the temper the boss asks for, the boss beaten, and the next whole set.
// They play as the page does. They go down into the low dungeon they pass, and stand up again after a fall in the open. Until `readyFor` says they are ready they go home once only the boss's hall is left.
// Then they try the boss, and go home after falling to it three times. At camp they keep everything, buy the piece they lack, and temper what the boss asks for, lowest first.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { isArm, piecesOf, placeOf, worthOf } from '../src/profile/items.ts'
import { apply, armour, canPay, equipped, heldIn, isWhole, newProfile, nextTemper } from '../src/profile/profile.ts'
import { readyFor } from '../src/profile/ready.ts'
import { offersOf } from '../src/profile/trade.ts'
import { lastOf } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, isBeaten, isMortal, onward } from '../src/sim/dive.ts'
import { TROVES } from '../src/sim/loot.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
/** How much longer Aidan takes than a bot, as in `pace.mjs`. */
const AIDAN = 1.9
const [MOST, LIMIT, TRIES] = [16, 20 * 60, 3]
const STEPS = { whole: 'Whole Leather', tempered: 'All of it at 3', ready: 'And the sword', beaten: 'Doorkeeper beaten', next: 'Whole Hound' }

if (isMainThread) {
  const words = process.argv.slice(2)
  const players = Number(words.find((w) => /^\d+$/.test(w)) ?? 8)
  const bots = Object.keys(BOTS).filter((b) => words.includes(b))
  const sliders = Object.fromEntries(words.filter((w) => w.includes('=')).map((w) => [w.split('=')[0], Number(w.split('=')[1])]))
  const jobs = (bots.length ? bots : Object.keys(BOTS)).flatMap((bot) => Array.from({ length: players }, (_, n) => ({ bot, n, sliders })))
  const done = []
  const todo = [...jobs]
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job; (job = todo.shift());) done.push(await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: job }).once('message', ok).once('error', no)))
  }))
  const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
  console.log(`${players} players of each sort. Dives and minutes until each step, for the middle one, with the quickest and the slowest. Minutes are for Aidan, who takes ${AIDAN} times as long as a bot.\n`)
  const rows = [['', ...Object.values(STEPS), 'A dive', 'Ore', 'Cores', 'Pieces', 'Falls', 'Fell in the dungeon', 'Tries at the boss']]
  for (const bot of new Set(jobs.map((j) => j.bot))) {
    const all = done.filter((d) => d.bot === bot)
    const dives = all.flatMap((d) => d.dives)
    const at = (k) => {
      const l = all.map((d) => d.steps[k]).filter(Boolean)
      if (l.length <= players / 2) return `${l.length} of ${players} did`
      const n = l.map((s) => s.dive)
      return `${mid(n)} (${Math.min(...n)}-${l.length < players ? `${MOST}+` : Math.max(...n)}), ${Math.round((mid(l.map((s) => s.time)) / 60) * AIDAN)} min`
    }
    rows.push([bot, ...Object.keys(STEPS).map(at), `${((mid(dives.map((d) => d.time)) / 60) * AIDAN).toFixed(1)} min`, ...['ore', 'cores', 'gear'].map((k) => String(mid(dives.map((d) => d[k])))), (dives.reduce((n, d) => n + d.falls, 0) / dives.length).toFixed(1),
      `${Math.round((dives.filter((d) => d.fell).length / dives.length) * 100)}%`, `${mid(all.map((d) => d.tries))}, ${all.reduce((n, d) => n + d.won, 0)} won of ${all.reduce((n, d) => n + d.tries, 0)}`])
  }
  for (const r of rows) console.log(r.map((c, i) => c.padEnd(Math.max(...rows.map((x) => x[i].length)) + 2)).join(''))
  if (words.includes('each')) for (const d of done) console.log(`\n${d.bot} ${d.n}`, d.log.join('\n  '))
} else parentPort.postMessage(career(workerData))

function career({ bot: name, n, sliders }) {
  const skill = BOTS[name]
  const tune = { ...defaultTune(), ...sliders }
  let p = newProfile()
  const out = { bot: name, n, steps: {}, dives: [], tries: 0, won: 0, log: [] }
  let time = 0
  const mark = (k, is) => { if (is && !out.steps[k]) out.steps[k] = { dive: out.dives.length, time } }
  while (out.dives.length < MOST && !out.steps.next) {
    const got = play(5000 + n * 100 + out.dives.length)
    out.dives.push(got)
    time += got.time
    mark('beaten', p.open.length > 1)
    camp()
    const set = piecesOf('leather')
    mark('whole', isWhole(p, 'leather'))
    mark('tempered', set.every((item) => p.owned[item] >= 3))
    mark('ready', !readyFor(p, 'crypt', tune).next)
    mark('next', isWhole(p, 'hound'))
    out.log.push(`${got.region} ${Math.round(got.time / 6) / 10} min, ${got.falls} falls, ${got.ore} ore, ${got.cores} cores, ${got.gear} pieces. Then ${set.filter((i) => p.owned[i]).map((i) => p.owned[i]).join('')} sword ${p.owned[heldIn(p, 'weapon')]}, armour ${armour(p).toFixed(1)}, left ${p.ore} ${p.cores}`)
  }
  return out

  function play(seed) {
    const region = p.open.at(-1)
    const ready = readyFor(p, region, tune)
    const spare = !ready || !!ready.next
    let dive = begin('delve', seed, tune, 'low', region)
    p = apply(p, { type: 'begin', dive })
    const { ore, cores } = p
    const bot = makeBot(seed, skill, { dare: true, spare })
    const { strength } = equipped(p)
    let time = 0, fell = false, falls = 0, tries = 0
    while (dive) {
      const run = enter(dive, tune, undefined, p.dive.found)
      const last = lastOf(run.area)
      const enough = () => spare && last.length > 0 && run.groups.every((g, i) => last.includes(i) || g.kind === 'clear') && !run.finds.some((f) => f.now.kind === 'flying') && run.pit?.now.kind !== 'open'
      while (!run.left && run.time < LIMIT) {
        const { action } = run.heroes[0]
        if (action.kind === 'dead' && isMortal(dive)) { fell = true; break }
        if (action.kind === 'dead' && tries >= TRIES) break
        const awake = last.some((i) => run.groups[i].kind === 'awake')
        step(run, [{ ...bot(run), strength, rise: action.kind === 'dead' && action.t > 1 }], tune)
        for (const e of run.events) {
          if (e.type === 'find') p = apply(p, { type: 'find', find: { id: e.id, item: e.item, ...(e.n && { n: e.n }), ...(e.temper && { temper: e.temper }) } })
          if (e.type === 'dead') { falls++; if (awake) { tries++; out.tries++ } }
        }
        if (run.events.some((e) => e.type === 'clear') && isBeaten(dive, run)) { if (p.open.length < 2) { out.tries++; out.won++ } p = apply(p, { type: 'beaten' }) }
        if (enough()) break
      }
      time += run.time
      if (!run.left) break
      dive = onward(dive, run)
      if (dive) p = apply(p, { type: 'enter', dive })
    }
    const got = { region, ore: p.ore - ore, cores: p.cores - cores, gear: p.dive.found.filter((f) => !f.n).length, time, fell, falls }
    p = apply(p, { type: 'end' })
    return got
  }

  function camp() {
    p = apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) })
    const { troves } = REGIONS[p.open.at(-1)]
    for (;;) {
      for (const item of Object.keys(p.owned)) if (isArm(item)) {
        const on = heldIn(p, placeOf(item))
        if (worthOf(item, p.owned[item]) > worthOf(on, p.owned[on])) p = apply(p, { type: 'show', items: [item] })
      }
      const piece = offersOf(p).find((o) => o.gives.kind === 'piece')
      if (piece && canPay(p, piece.cost)) { p = apply(p, { type: 'buy', id: piece.id }); continue }
      const [sword, gun] = ['weapon', 'gun'].map((hand) => heldIn(p, hand))
      // The sword and the set evenly, and the gun behind them. What is still to be bought comes before the third temper.
      const all = [sword, ...TROVES[troves.set].filter((i) => p.owned[i]), gun].toSorted((a, b) => p.owned[a] + (a === gun) - p.owned[b] - (b === gun))
      const item = all.find((i) => { const t = nextTemper(p, i); return t && canPay(p, t.cost) && !(piece && t.to > 2) })
      if (item) { p = apply(p, { type: 'temper', item }); continue }
      const want = nextTemper(p, all[0])?.cost
      const swap = want?.cores > p.cores && offersOf(p).find((o) => o.gives.kind === 'swap' && o.cost.ore && canPay(p, o.cost) && p.ore - o.cost.ore >= want.ore)
      if (!swap) return
      p = apply(p, { type: 'buy', id: swap.id })
    }
  }
}
