// What dives bring home, and how far it goes. Bots play whole dives, and everything they find goes through the real profile. Usage: pnpm income [players] [careless|middling|careful] [low|middle|high] [rush]
// Each player plays 40 dives in a row, daring the dungeon under each, and goes to camp after every one: they keep all they found, trade spares,
// temper what they wear from the lowest up and then everything else they own, because all of it counts, and buy the piece on offer once all they wear is at 3 and it can be paid for. Falls end a dive only in the dungeon, as in the game.
// They pick a harder grade as what they wear gets better: middle once all of it is at 3, high once it is at 4. Add low, middle or high to keep to one.
// Once everything is at 4 they make hearts of spare cores, and swap ore for a core when the trader offers it and there is enough left to temper with.
// Add rush for players who put everything into their sword first, which is the soonest anyone gets to 5.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { armourOf, isArm, ITEMS, PLACES, TEMPERS } from '../src/profile/items.ts'
import { apply, armour, canMakeHeart, canPay, equipped, might, newProfile, nextTemper, shownIn } from '../src/profile/profile.ts'
import { offersOf } from '../src/profile/trade.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, isMortal, onward } from '../src/sim/dive.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
const [DIVES, SHOWN] = [40, [1, 5, 10, 20, 30, 40]]
const LIMIT = 20 * 60

if (isMainThread) {
  const words = process.argv.slice(2)
  const players = Number(words.find((w) => /^\d+$/.test(w)) ?? 6)
  const bot = words.find((w) => w in BOTS) ?? 'middling'
  const all = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    while (next < players) {
      const n = next++
      all.push(await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: { n, bot, grade: words.find((w) => ['low', 'middle', 'high'].includes(w)), rush: words.includes('rush') } }).once('message', ok).once('error', no)))
    }
  }))
  const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
  const range = (l) => `${mid(l)} (${Math.min(...l)} to ${Math.max(...l)})`
  const one = all.flatMap((p) => p.dives)
  console.log(`${players} players, ${bot}. Middle player, and the least and most.\n`)
  console.log(`One dive: ${range(one.map((d) => d.ore))} ore, ${range(one.map((d) => d.cores))} cores, ${range(one.map((d) => d.gear))} pieces, ${(mid(one.map((d) => d.time)) / 60).toFixed(1)} minutes for a bot. ${Math.round((one.filter((d) => d.fell).length / one.length) * 100)}% fell in the dungeon.`)
  const fell = one.filter((d) => d.fell)
  if (fell.length) console.log(`Those brought ${range(fell.map((d) => d.ore))} ore, and ${fell.filter((d) => d.ore < TEMPERS[2].ore).length} of ${fell.length} too little for one first upgrade. Ore a minute: ${mid(fell.map((d) => (d.ore / d.time) * 60)).toFixed(1)} for them, ${mid(one.filter((d) => !d.fell).map((d) => (d.ore / d.time) * 60)).toFixed(1)} for the rest.`)
  // Falling must never pay better than going on. Only dives of one grade can be compared, and a core counts as the 25 ore the trader gives for it.
  const rate = (l) => { const sum = (k) => l.reduce((s, d) => s + d[k], 0); return `${(((sum('ore') + 25 * (sum('cores') + 6 * sum('hearts'))) / sum('time')) * 60).toFixed(1)} and ${(sum('gear') / l.length).toFixed(1)} pieces` }
  for (const g of new Set(fell.map((d) => d.grade))) { const l = one.filter((d) => d.grade === g); console.log(`All a ${g} dive pays, in ore a minute: ${rate(l.filter((d) => d.fell))} with a fall (${l.filter((d) => d.fell).length}), ${rate(l.filter((d) => !d.fell))} without.`) }
  for (const g of ['low', 'middle', 'high']) { const l = one.filter((d) => d.grade === g); if (l.length) console.log(`${g}: ${l.length} dives, ${Math.round((l.filter((d) => d.fell).length / l.length) * 100)}% fell, ${l.reduce((s, d) => s + d.hearts, 0)} hearts, ${(l.reduce((s, d) => s + d.cores, 0) / l.length).toFixed(1)} cores each.`) }
  console.log(`The first dive alone buys at least one temper for ${all.filter((p) => p.marks[1].bought > 0).length} of ${players} players.\n`)
  const rows = [['after', 'ore brought', 'cores brought', 'hearts found', 'made', 'tempers paid', 'at 5', 'pieces bought', 'worn at', 'sword', 'might', 'armour', 'left over']]
  for (const n of SHOWN) {
    const m = all.map((p) => p.marks[n])
    rows.push([`${n} dive${n > 1 ? 's' : ''}`, ...['ore', 'cores', 'hearts', 'made', 'bought', 'fives', 'pieces', 'worn', 'sword', 'might', 'armour'].map((k) => String(mid(m.map((x) => x[k])))), `${mid(m.map((x) => x.left[0]))} ore, ${mid(m.map((x) => x.left[1]))} cores, ${mid(m.map((x) => x.left[2]))} hearts`])
  }
  for (const r of rows) console.log(r.map((c, i) => c.padEnd(Math.max(...rows.map((x) => x[i].length)) + 2)).join(''))
  const until = (test) => { const l = all.map((p) => p.after.findIndex(test) + 1); return `${mid(l.map((x) => x || 99)) > DIVES ? `more than ${DIVES}` : mid(l.map((x) => x || 99))} (${l.filter(Boolean).length} of ${players} within ${DIVES})` }
  console.log(`\nDives until the sword is at 4: ${until((x) => x.sword >= 4)}. Until everything worn is: ${until((x) => x.least >= 4)}. Until the first temper 5: ${until((x) => x.fives > 0)}. Until everything worn is at 5: ${until((x) => x.least >= 5)}. Until everything owned is: ${until((x) => x.owned >= 5)}.\nThe first temper 5 of each: ${all.map((p) => p.after.findIndex((x) => x.fives > 0) + 1 || 'none').toSorted((a, b) => a - b).join(' ')}`)
} else parentPort.postMessage(life(workerData.n, BOTS[workerData.bot], workerData.grade, workerData.rush))

function life(n, skill, only, rush) {
  const tune = defaultTune()
  let p = newProfile()
  const [dives, marks, after, sum] = [[], {}, [], { ore: 0, cores: 0, hearts: 0, made: 0, bought: 0, pieces: 0, fives: 0 }]
  for (let i = 1; i <= DIVES; i++) {
    const seed = 1000 + n * 100 + i
    const got = play(seed)
    dives.push(got)
    sum.ore += got.ore
    sum.cores += got.cores
    sum.hearts += got.hearts
    camp()
    const worn = wearing()
    const levels = worn.map((item) => p.owned[item])
    const now = { ...sum, worn: Math.round((levels.reduce((a, b) => a + b, 0) / levels.length) * 10) / 10, least: Math.min(...levels), owned: Math.min(...ITEMS.filter((item) => p.owned[item]).map((item) => p.owned[item])), sword: p.owned[shownIn(p, 'weapon')], might: might(p), armour: armour(p), left: [p.ore, p.cores, p.hearts] }
    after.push(now)
    if (SHOWN.includes(i)) marks[i] = now
  }
  return { dives, marks, after }

  function wearing() {
    return PLACES.map((place) => shownIn(p, place)).filter((item) => p.owned[item])
  }

  function play(seed) {
    const least = Math.min(...wearing().map((item) => p.owned[item]))
    const grade = only ?? (least >= 4 ? 'high' : least >= 3 ? 'middle' : 'low')
    let dive = begin('delve', seed, tune, grade)
    p = apply(p, { type: 'begin', dive })
    const { ore, cores, hearts } = p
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
    const got = { ore: p.ore - ore, cores: p.cores - cores, hearts: p.hearts - hearts, grade, gear: p.dive.found.filter((f) => !f.n).length, time: Math.round(time), fell }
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
      const worn = wearing()
      const rest = ITEMS.filter((item) => p.owned[item] && !worn.includes(item))
      const by = (a, b) => (rush && (b.startsWith('weapon/') - a.startsWith('weapon/')) * (p.owned['weapon/' + p.shown.weapon] < 5)) || p.owned[a] - p.owned[b] || isArm(b) - isArm(a)
      const low = [...worn.toSorted(by), ...rest.toSorted(by)]
      const piece = offersOf(p).find((o) => o.gives.kind === 'piece')
      if (piece && worn.every((item) => p.owned[item] >= 3) && canPay(p, piece.cost)) { p = apply(p, { type: 'buy', id: piece.id }); sum.pieces++; continue }
      const want = low.map((x) => nextTemper(p, x)).find(Boolean)
      // One who is after something in particular saves up for it.
      const item = low.slice(0, rush && p.owned[low[0]] < 5 ? 1 : undefined).find((x) => { const t = nextTemper(p, x); return t && canPay(p, t.cost) })
      if (item) {
        p = apply(p, { type: 'temper', item })
        sum.bought++
        if (p.owned[item] === 5) sum.fives++
        continue
      }
      if (want?.cost.hearts && !p.hearts && p.cores >= 6 + want.cost.cores && canMakeHeart(p)) { p = apply(p, { type: 'heart' }); sum.made++; continue }
      const swap = want?.cost.cores && offersOf(p).find((o) => o.gives.kind === 'swap' && o.cost.ore && canPay(p, o.cost) && p.ore - o.cost.ore >= want.cost.ore)
      if (!swap) return
      p = apply(p, { type: 'buy', id: swap.id })
      sum.swaps = (sum.swaps ?? 0) + 1
    }
  }
}
