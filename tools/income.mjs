// What dives bring home, and how far it goes. Bots play whole dives, and everything they find goes through the real profile. Usage: pnpm income [players] [careless|middling|careful]
// Each player plays 20 dives in a row, daring the dungeon under each, and goes to camp after every one: they keep all they found, trade spares,
// temper what they wear from the lowest up, and buy the piece on offer once all they wear is at 3 and it can be paid for. Falls end a dive only in the dungeon, as in the game.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { armourOf, isArm, PLACES } from '../src/profile/items.ts'
import { apply, armour, canPay, equipped, might, newProfile, nextTemper, shownIn } from '../src/profile/profile.ts'
import { offersOf } from '../src/profile/trade.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, isMortal, onward } from '../src/sim/dive.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
const [DIVES, SHOWN] = [20, [1, 5, 20]]
const LIMIT = 20 * 60

if (isMainThread) {
  const words = process.argv.slice(2)
  const players = Number(words.find((w) => /^\d+$/.test(w)) ?? 12)
  const bot = words.find((w) => w in BOTS) ?? 'middling'
  const all = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    while (next < players) {
      const n = next++
      all.push(await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { n, bot } }).once('message', ok).once('error', no)))
    }
  }))
  const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
  const range = (l) => `${mid(l)} (${Math.min(...l)} to ${Math.max(...l)})`
  const one = all.flatMap((p) => p.dives)
  console.log(`${players} players, ${bot}. Middle player, and the least and most.\n`)
  console.log(`One dive: ${range(one.map((d) => d.ore))} ore, ${range(one.map((d) => d.cores))} cores, ${range(one.map((d) => d.gear))} pieces, ${(mid(one.map((d) => d.time)) / 60).toFixed(1)} minutes for a bot. ${Math.round((one.filter((d) => d.fell).length / one.length) * 100)}% fell in the dungeon.`)
  console.log(`The first dive alone buys at least one temper for ${all.filter((p) => p.marks[1].bought > 0).length} of ${players} players.\n`)
  const rows = [['after', 'ore brought', 'cores brought', 'tempers paid', 'pieces bought', 'worn at', 'sword', 'might', 'armour', 'left over']]
  for (const n of SHOWN) {
    const m = all.map((p) => p.marks[n])
    rows.push([`${n} dive${n > 1 ? 's' : ''}`, ...['ore', 'cores', 'bought', 'pieces', 'worn', 'sword', 'might', 'armour'].map((k) => String(mid(m.map((x) => x[k])))), `${mid(m.map((x) => x.left[0]))} ore, ${mid(m.map((x) => x.left[1]))} cores`])
  }
  for (const r of rows) console.log(r.map((c, i) => c.padEnd(Math.max(...rows.map((x) => x[i].length)) + 2)).join(''))
  const until = (test) => { const l = all.map((p) => p.after.findIndex(test) + 1); return `${mid(l.map((x) => x || 99)) > DIVES ? `more than ${DIVES}` : mid(l.map((x) => x || 99))} (${l.filter(Boolean).length} of ${players} within ${DIVES})` }
  console.log(`\nDives until the sword is at 4: ${until((x) => x.sword >= 4)}. Until everything worn is: ${until((x) => x.least >= 4)}.`)
} else parentPort.postMessage(life(workerData.n, BOTS[workerData.bot]))

function life(n, skill) {
  const tune = defaultTune()
  let p = newProfile()
  const [dives, marks, after, sum] = [[], {}, [], { ore: 0, cores: 0, bought: 0, pieces: 0 }]
  for (let i = 1; i <= DIVES; i++) {
    const seed = 1000 + n * 100 + i
    const got = play(seed)
    dives.push(got)
    sum.ore += got.ore
    sum.cores += got.cores
    camp()
    const worn = PLACES.map((place) => shownIn(p, place)).filter((item) => p.owned[item])
    const levels = worn.map((item) => p.owned[item])
    const now = { ...sum, worn: Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10, least: Math.min(...levels), sword: p.owned[shownIn(p, 'weapon')], might: might(p), armour: armour(p), left: [p.ore, p.cores] }
    after.push(now)
    if (SHOWN.includes(i)) marks[i] = now
  }
  return { dives, marks, after }

  function play(seed) {
    let dive = begin('delve', seed, tune)
    p = apply(p, { type: 'begin', dive })
    const { ore, cores } = p
    const bot = makeBot(seed, skill, { dare: true })
    const { strength } = equipped(p)
    let time = 0, fell = false
    while (dive) {
      const run = enter(dive, tune, undefined, p.dive.found)
      while (!run.left && run.time < LIMIT) {
        const { action } = run.heroes[0]
        if (action.kind === 'dead' && isMortal(dive)) { fell = true; break }
        step(run, [{ ...bot(run), strength, rise: action.kind === 'dead' && action.t > 1 }], tune)
        for (const e of run.events) if (e.type === 'find') p = apply(p, { type: 'find', find: { id: e.id, item: e.item, ...(e.n && { n: e.n }), ...(e.temper && { temper: e.temper }) } })
      }
      time += run.time
      if (!run.left) break
      dive = onward(dive, run)
      if (dive) p = apply(p, { type: 'enter', dive })
    }
    const got = { ore: p.ore - ore, cores: p.cores - cores, gear: p.dive.found.filter((f) => !f.n).length, time: Math.round(time), fell }
    p = apply(p, { type: 'end' })
    return got
  }

  function camp() {
    p = apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) })
    for (;;) {
      // Wears the best there is of each kind of armour, as a person after numbers would.
      for (const item of Object.keys(p.owned)) if (!isArm(item)) {
        const on = shownIn(p, item.split('/')[0])
        if (!p.owned[on] || armourOf(item, p.owned[item]) > armourOf(on, p.owned[on])) p = apply(p, { type: 'show', items: [item] })
      }
      const worn = PLACES.map((place) => shownIn(p, place)).filter((item) => p.owned[item])
      const low = worn.toSorted((a, b) => p.owned[a] - p.owned[b] || isArm(b) - isArm(a))
      const piece = offersOf(p).find((o) => o.gives.kind === 'piece')
      if (piece && worn.every((item) => p.owned[item] >= 3) && canPay(p, piece.cost)) { p = apply(p, { type: 'buy', id: piece.id }); sum.pieces++; continue }
      const item = low.find((x) => { const t = nextTemper(p, x); return t && canPay(p, t.cost) })
      if (!item) return
      p = apply(p, { type: 'temper', item })
      sum.bought++
    }
  }
}
