// Whole careers: bots begin with nothing, dive, spend what they bring, and go on until the second region's set is whole. Usage: pnpm climb [players] [careless|middling|careful] [slider=value ...]
// It says after how many dives and minutes each step came: the whole set, all of it and the sword at the temper the boss asks for, the boss beaten, and the next whole set.
// They play as the page does. They go down into the low dungeon they pass, and stand up again after a fall in the open. Until `readyFor` says they are ready they go home once only the boss's hall is left.
// Then they try the boss, and go home after falling to it three times. At camp they wear the best of everything and dismantle the rest, buy the piece they lack, and temper what the boss asks for, lowest first. From the teacher they take a spell first, then raise what they use, the lower one first, and learn something new when there is nothing to raise.
// It ends with what each sort has as they first set out for the second region.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { isArm, piecesOf, placeOf } from '../src/profile/items.ts'
import { apply, armour, canPay, diveOf, equipped, newProfile, loadoutOf, nextTemper, strengthOf, wearsAll, wornIn, wornOf } from '../src/profile/profile.ts'
import { readyFor } from '../src/profile/ready.ts'
import { knownOf, nextLevel, shownTo, usedIn } from '../src/profile/skills.ts'
import { offersOf } from '../src/profile/trade.ts'
import { lastOf } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, isBeaten, isMortal, onward } from '../src/sim/dive.ts'
import { isSpell, SKILL_KINDS, skillOf } from '../src/sim/skills.ts'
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
  const rows = [['', ...Object.values(STEPS), 'A dive', 'Ore', 'Scrap', 'Cores', 'Pieces', 'Falls', 'Fell in the dungeon', 'Tries at the boss']]
  for (const bot of new Set(jobs.map((j) => j.bot))) {
    const all = done.filter((d) => d.bot === bot)
    const dives = all.flatMap((d) => d.dives)
    const at = (k) => {
      const l = all.map((d) => d.steps[k]).filter(Boolean)
      if (l.length <= players / 2) return `${l.length} of ${players} did`
      const n = l.map((s) => s.dive)
      return `${mid(n)} (${Math.min(...n)}-${l.length < players ? `${MOST}+` : Math.max(...n)}), ${Math.round((mid(l.map((s) => s.time)) / 60) * AIDAN)} min`
    }
    rows.push([bot, ...Object.keys(STEPS).map(at), `${((mid(dives.map((d) => d.time)) / 60) * AIDAN).toFixed(1)} min`, ...['ore', 'scrap', 'cores', 'gear'].map((k) => String(mid(dives.map((d) => d[k])))), (dives.reduce((n, d) => n + d.falls, 0) / dives.length).toFixed(1),
      `${Math.round((dives.filter((d) => d.fell).length / dives.length) * 100)}%`, `${mid(all.map((d) => d.tries))}, ${all.reduce((n, d) => n + d.won, 0)} won of ${all.reduce((n, d) => n + d.tries, 0)}`])
  }
  for (const r of rows) console.log(r.map((c, i) => c.padEnd(Math.max(...rows.map((x) => x[i].length)) + 2)).join(''))
  // The one in the middle by how good what they wear is.
  for (const bot of new Set(jobs.map((j) => j.bot))) {
    const all = done.filter((d) => d.bot === bot && d.arrives).map((d) => d.arrives)
    if (!all.length) continue
    const m = (f) => mid(all.map(f)), { hands, worn, skills } = all.toSorted((a, b) => a.armour - b.armour || a.sword - b.sword)[all.length >> 1]
    console.log(`\n${bot}, setting out for the second region (${all.length} did), after ${m((a) => a.dives)} dives: armour ${m((a) => a.armour)}, sword at ${m((a) => a.sword)}, gun at ${m((a) => a.gun)}, ${m((a) => a.ore)} ore, ${m((a) => a.scrap)} scrap, ${m((a) => a.cores)} cores, ${m((a) => a.earned)} trophies earned and ${m((a) => a.trophies)} left.\n  The middle one has ${worn}; ${hands}; ${skills}`)
  }
  if (words.includes('each')) for (const d of done) console.log(`\n${d.bot} ${d.n}`, d.log.join('\n  '))
} else parentPort.postMessage(career(workerData))

function career({ bot: name, n, sliders }) {
  const skill = BOTS[name]
  const tune = { ...defaultTune(), ...sliders }
  let p = newProfile()
  const out = { bot: name, n, steps: {}, dives: [], tries: 0, won: 0, log: [] }
  let time = 0, earned = 0
  const mark = (k, is) => { if (is && !out.steps[k]) out.steps[k] = { dive: out.dives.length, time } }
  while (out.dives.length < MOST && !out.steps.next) {
    const got = play(5000 + n * 100 + out.dives.length)
    out.dives.push(got)
    time += got.time
    mark('beaten', p.open.length > 1)
    camp()
    const set = piecesOf('leather')
    if (p.open.length > 1) out.arrives ??= {
      dives: out.dives.length, armour: armour(p), sword: wornIn(p, 'weapon').temper, gun: wornIn(p, 'gun').temper, ore: p.ore, scrap: p.scrap, cores: p.cores, trophies: p.trophies, earned,
      hands: ['weapon', 'gun'].map((hand) => `${wornIn(p, hand).kind} ${wornIn(p, hand).temper}`).join(', '), worn: wornOf(p).filter((t) => !isArm(t.kind)).map((t) => `${t.kind} ${t.temper}`).join(', '),
      skills: SKILL_KINDS.flatMap((kind) => knownOf(p, kind).map((id) => `${skillOf(id).name} ${p.known[id]}${usedIn(p, kind)?.id === id ? '*' : ''}`)).join(', '),
    }
    mark('whole', wearsAll(p, 'leather'))
    mark('tempered', set.every((kind) => wornIn(p, placeOf(kind))?.kind === kind && wornIn(p, placeOf(kind)).temper >= 3))
    mark('ready', !readyFor(p, 'crypt', tune).next)
    mark('next', wearsAll(p, 'hound'))
    out.log.push(`${got.region} ${Math.round(got.time / 6) / 10} min, ${got.falls} falls, ${got.ore} ore, ${got.cores} cores, ${got.gear} pieces. Then ${wornOf(p).map((t) => t.kind.split('/')[1].slice(0, 2) + t.temper).join(' ')}, armour ${armour(p)}, left ${p.ore} ore, ${p.scrap} scrap, ${p.cores} cores`)
  }
  return out

  function play(seed) {
    const region = p.open.at(-1)
    const ready = readyFor(p, region, tune)
    const spare = !ready || !!ready.next
    let dive = begin('delve', seed, tune, 'low', region)
    p = apply(p, { type: 'begin', dive })
    const { ore, cores, scrap, trophies } = p
    const bot = makeBot(seed, skill, { dare: true, spare })
    const { strength } = equipped(p), equip = loadoutOf(p)
    let time = 0, fell = false, falls = 0, tries = 0
    while (dive) {
      const run = enter(dive, tune, undefined, diveOf(p).found)
      const last = lastOf(run.area)
      const enough = () => spare && last.length > 0 && run.groups.every((g, i) => last.includes(i) || g.kind === 'clear') && !run.finds.some((f) => f.now.kind === 'flying') && run.pit?.now.kind !== 'open'
      while (!run.left && run.time < LIMIT) {
        const { action } = run.heroes[0]
        if (action.kind === 'dead' && isMortal(dive)) { fell = true; break }
        if (action.kind === 'dead' && tries >= TRIES) break
        const awake = last.some((i) => run.groups[i].kind === 'awake')
        step(run, [{ ...bot(run), strength, equip, rise: action.kind === 'dead' && action.t > 1 }], tune)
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
    const got = { region, ore: p.ore - ore, cores: p.cores - cores, scrap: p.scrap - scrap, gear: diveOf(p).found.filter((f) => !f.n).length, time, fell, falls }
    earned += p.trophies - trophies
    p = apply(p, { type: 'end' })
    return got
  }

  /** What a player would take from the teacher next, if there is enough for it. */
  function learn() {
    const used = [usedIn(p, 'spell'), loadoutOf(p).signature].filter(Boolean).toSorted((a, b) => a.level - b.level)
    const first = used.length < 2 ? shownTo(p).filter((id) => isSpell(id)) : []
    const want = [...first, ...used.map((u) => u.id), ...shownTo(p).filter((id) => !p.known[id])].find((id) => nextLevel(p, id))
    const next = want && nextLevel(p, want)
    if (!next || !canPay(p, next.cost)) return false
    p = apply(p, { type: 'learn', skill: want, to: next.to })
    return true
  }
  function camp() {
    p = apply(p, { type: 'camp' })
    while (learn());
    for (;;) {
      // The strongest of everything goes on, and the rest is taken apart.
      for (const thing of p.carried) { const on = wornIn(p, placeOf(thing.kind)); if (!on || strengthOf(thing) > strengthOf(on)) p = apply(p, { type: 'equip', id: thing.id }) }
      p = apply(p, { type: 'dismantle', ids: p.carried.map((t) => t.id) })
      const piece = offersOf(p).find((o) => o.gives.kind === 'piece')
      if (piece && canPay(p, piece.cost)) { p = apply(p, { type: 'buy', id: piece.id }); continue }
      const [sword, gun] = ['weapon', 'gun'].map((hand) => wornIn(p, hand))
      // The sword and what is worn evenly. What is still to be bought comes before the third temper. The gun takes nothing from them until the rare materials.
      const all = [sword, ...wornOf(p).filter((t) => !isArm(t.kind)), gun].toSorted((a, b) => a.temper + (a === gun) - b.temper - (b === gun))
      const next = all.find((thing) => { const t = nextTemper(thing); return t && canPay(p, t.cost) && !(piece && t.to > 2 && thing !== gun) })
      if (next) { p = apply(p, { type: 'temper', id: next.id, to: nextTemper(next).to }); continue }
      const want = nextTemper(all[0])?.cost
      const swap = want?.cores > p.cores && offersOf(p).find((o) => o.gives.kind === 'swap' && o.cost.ore && canPay(p, o.cost) && p.ore - o.cost.ore >= want.ore)
      if (!swap) return
      p = apply(p, { type: 'buy', id: swap.id })
    }
  }
}
