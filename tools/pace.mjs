// Plays whole dives with bots, to measure length, danger and breathing space. Usage: pnpm pace [runs] [rooms|zone|dungeon|partner|alone] [careless|middling|careful]
// `partner` plays the zone with the partner beside each bot, against normal and double the monsters.
// `alone` fells the player in the middle of a big crowd, and reports how often the partner lasts until they are up.
// `dungeon` plays the zone as far as its way down, and then all three grades from there, each with the health the bot arrived with.
// Bots do not measure fun. They also never hesitate: in the arena Aidan took 1.9 times as long as a bot, which is where "for Aidan" comes from.
// A hero who falls stands up at the start of that area, so every dive is played to the end and every death is counted.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { makeBot } from '../src/sim/bot.ts'
import { DUNGEONS, GRADES } from '../src/sim/dungeon.ts'
import { begin, enter, isMortal, onward } from '../src/sim/dive.ts'
import { asleep } from '../src/sim/horde.ts'
import { equipped, newProfile } from '../src/profile/profile.ts'
import { STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { makePartner } from '../src/sim/partner.ts'
import { isDown, join } from '../src/sim/run.ts'
import { defaultTune, together } from '../src/sim/tune.ts'

const AIDAN = 1.9
const LIMIT = 30 * 60
const BATCH = 3
/** How many enemies near the partner make a big crowd. */
const BIG = 25
/** What the partner has left when the player falls. */
const LEFT = [100, 50, 25]
const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`

if (isMainThread) {
  const words = process.argv.slice(2)
  const dungeon = words.includes('dungeon')
  if (words.includes('partner')) { await partners(Number(words.find((w) => /^\d+$/.test(w)) ?? 24)); process.exit() }
  if (words.includes('alone')) { await alone(Number(words.find((w) => /^\d+$/.test(w)) ?? 24)); process.exit() }
  const runs = Number(words.find((w) => /^\d+$/.test(w)) ?? (dungeon ? 90 : 24))
  const wanted = (w, all) => !words.some((x) => all.includes(x)) || words.includes(w)
  const jobs = (dungeon ? [['dungeon', false]] : [['rooms', false], ['zone', false], ['zone', true]]).flatMap(([id, direct]) => Object.keys(BOTS).map((bot) => ({ id, direct, bot })))
    .filter((j) => (dungeon || wanted(j.id, ['rooms', 'zone'])) && wanted(j.bot, Object.keys(BOTS)))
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
  if (dungeon) { dungeons(rows); process.exit() }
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
} else if (workerData.skill) parentPort.postMessage(left(workerData))
else if (workerData.crowd) parentPort.postMessage(beside(workerData))
else {
  const { id, direct, bot: who, from, to } = workerData
  const tune = defaultTune()
  // What a new player starts with, and nothing found on the way, so this is a dive at its hardest.
  const { strength } = equipped(newProfile())
  const out = []
  for (let i = from; i < to; i++) {
    if (id === 'dungeon') { out.push(dare(100 + i)); continue }
    const bot = makeBot(100 + i, BOTS[who], { direct })
    const r = { time: 0, quiet: 0, kills: 0, deaths: [], spent: {}, fell: {}, stuck: false }
    for (let dive = begin(id, 100 + i, tune); dive;) {
      const run = enter(dive, tune)
      /** In the zone, where means whose enemies were last awake. */
      let where = run.area.id
      while (!run.left && dive.time + run.time < LIMIT) {
        const dead = run.heroes[0].action.kind === 'dead'
        step(run, [{ ...bot(run), strength, rise: dead && run.heroes[0].action.t > 1 }], tune)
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

/** One bot's way to the dungeon, and how each grade goes from there. */
function dare(seed) {
  const tune = defaultTune()
  const { strength } = equipped(newProfile())
  const skill = BOTS[workerData.bot]
  const play = (dive, bot) => {
    const run = enter(dive, tune)
    while (!run.left && run.time < LIMIT / 3) {
      const { action } = run.heroes[0]
      if (action.kind === 'dead' && isMortal(dive)) break
      step(run, [{ ...bot(run), strength, rise: action.kind === 'dead' && action.t > 1 }], tune)
    }
    return run
  }
  const top = begin('zone', seed, tune)
  const above = play(top, makeBot(seed, skill, { dare: true }))
  if (above.left !== 'down') return { stuck: true }
  return Object.fromEntries(GRADES.map((grade) => {
    const bot = makeBot(seed, skill)
    let dive = onward({ ...top, grade }, above)
    const r = { at: dive.time, hp: [dive.hp], time: 0, fell: 0, won: false }
    while (isMortal(dive)) {
      const run = play(dive, bot)
      r.time += run.time
      if (!run.left) return [grade, { ...r, fell: dive.where.path.length }]
      r.hp.push(run.heroes[0].hp)
      dive = onward(dive, run)
    }
    return [grade, { ...r, won: true }]
  }))
}

function dungeons(rows) {
  const there = (all) => all.filter((r) => !r.stuck)
  console.log('grade   bot        wins  median time  for Aidan   health on arrival and after each room   falls in each room')
  for (const grade of GRADES) for (const { bot, all } of rows) {
    const done = there(all).map((r) => r[grade])
    const won = done.filter((r) => r.won)
    const time = won.length ? mid(won.map((r) => r.time)) : 0
    const rooms = DUNGEONS[grade].rooms.map((_, i) => i + 1)
    const health = [0, ...rooms].map((i) => { const l = done.flatMap((r) => r.hp[i] ?? []); return l.length ? Math.round(mid(l)) : '-' })
    console.log([grade.padEnd(7), bot.padEnd(9), `${Math.round((won.length / done.length) * 100)}%`.padStart(5), clock(time).padStart(12), clock(time * AIDAN).padStart(10), '  ', health.join(' ').padEnd(37), rooms.map((i) => done.filter((r) => r.fell === i).length).join(' ')].join(' '))
  }
  for (const { bot, all } of rows) console.log(`${bot}: ${there(all).length} of ${all.length} went down, ${clock(mid(there(all).map((r) => r.low.at)))} into the dive`)
}

/** One dive with a partner, until it is home or both are down. */
function beside({ seed, bot: who, crowd }) {
  const base = { ...defaultTune(), partnerCrowd: crowd }
  const tune = together(base)
  const { strength } = equipped(newProfile())
  const run = join(enter(begin('zone', seed, tune), tune), tune, undefined, { gathers: false })
  const inputs = [makeBot(seed, BOTS[who]), makePartner(seed, () => base.partnerSkill)]
  const r = { kills: [0, 0], downs: [0, 0], ups: 0, apart: 0, most: 0, husks: 0, turns: 0, chased: 0, both: [0, 0] }
  const quarry = new Map()
  while (!run.left && run.time < LIMIT / 2) {
    step(run, inputs.map((f) => ({ ...f(run), strength })), tune)
    for (const e of run.events) {
      if (e.type === 'kill' && e.hero !== undefined) r.kills[e.hero]++
      if (e.type === 'dead') r.downs[e.hero]++
      if (e.type === 'up') r.ups++
    }
    const awake = run.foes.filter((f) => !asleep(run, f))
    r.most = Math.max(r.most, awake.length)
    r.husks = Math.max(r.husks, run.foes.filter((f) => f.kind === 'husk').length)
    for (const f of awake) {
      r.chased += STEP
      r.both[f.quarry] += STEP
      if (quarry.has(f.id) && quarry.get(f.id) !== f.quarry) r.turns++
      quarry.set(f.id, f.quarry)
    }
    r.apart = Math.max(r.apart, Math.hypot(run.heroes[0].x - run.heroes[1].x, run.heroes[0].z - run.heroes[1].z))
    if (run.heroes.every(isDown)) break
  }
  return { ...r, time: run.time, won: !!run.left, stuck: !run.left && !run.heroes.every(isDown) }
}

/** Fells the player whenever the crowd is big, at most three times a dive, and plays each on in a copy. */
function left({ seed, skill }) {
  const base = { ...defaultTune(), partnerSkill: skill }
  const tune = together(base)
  const { strength } = equipped(newProfile())
  const run = join(enter(begin('zone', seed, tune), tune), tune, undefined, { gathers: false })
  const inputs = [makeBot(seed, 0.6), makePartner(seed, () => skill)]
  const tries = []
  const near = (r, d) => r.foes.filter((f) => !asleep(r, f) && Math.hypot(f.x - r.heroes[1].x, f.z - r.heroes[1].z) < d).length
  let next = 0
  while (!run.left && run.time < 240 && tries.length < 3 * LEFT.length && !run.heroes.every(isDown)) {
    step(run, inputs.map((f) => ({ ...f(run), strength })), tune)
    if (run.time < next || run.heroes.some(isDown) || near(run, 12) < BIG) continue
    next = run.time + 25
    const { area } = run
    for (const hp of LEFT) {
      const copy = { ...structuredClone({ ...run, area: null }), area }
      Object.assign(copy.heroes[0], { hp: 0, action: { kind: 'dead', t: 0 } })
      copy.heroes[1].hp = hp
      const friend = makePartner(seed * 7 + tries.length, () => skill)
      const crowd = near(copy, 12)
      while (isDown(copy.heroes[0]) && !isDown(copy.heroes[1])) step(copy, [inputs[0](copy), { ...friend(copy), strength }], tune)
      tries.push({ hp, crowd, lasted: !isDown(copy.heroes[0]), least: copy.heroes[1].hp, after: copy.heroes[0].action.t ?? 0 })
    }
  }
  return tries
}

async function alone(runs) {
  const jobs = [0.25, 0.55, 0.9].flatMap((skill) => Array.from({ length: runs }, (_, i) => ({ skill, seed: 300 + i })))
  const done = []
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) done.push(...(await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: job }).once('message', ok).once('error', no))).map((t) => ({ ...job, ...t })))
  }))
  console.log(`how often the partner lasts until the player is up, with at least ${BIG} enemies near, by the health it had\npartner skill  times  enemies near  ${LEFT.map((hp) => `with ${hp}`.padStart(9)).join('')}  health left if so  otherwise falls after`)
  for (const skill of [0.25, 0.55, 0.9]) {
    const rows = done.filter((t) => t.skill === skill)
    const [ok, no] = [rows.filter((t) => t.lasted), rows.filter((t) => !t.lasted)]
    const share = (hp) => { const l = rows.filter((t) => t.hp === hp); return `${Math.round((l.filter((t) => t.lasted).length / l.length) * 100)}%` }
    console.log([String(skill).padEnd(13), String(rows.length / LEFT.length).padStart(6), String(mid(rows.map((t) => t.crowd))).padStart(13), ' ' + LEFT.map((hp) => share(hp).padStart(9)).join(''),
      String(ok.length ? Math.round(mid(ok.map((t) => t.least))) : '-').padStart(18), (no.length ? `${mid(no.map((t) => t.after)).toFixed(1)} s` : '-').padStart(22)].join(' '))
  }
}

async function partners(runs) {
  const jobs = [1, 2].flatMap((crowd) => Object.keys(BOTS).flatMap((bot) => Array.from({ length: runs }, (_, i) => ({ crowd, bot, seed: 100 + i }))))
  const done = []
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) done.push({ ...job, ...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { workerData: job }).once('message', ok).once('error', no)) })
  }))
  console.log('monsters  player     home  median time  partner kills  falls you/partner    got up  chasing partner  changes of mind a minute  most awake  most husks  stuck')
  for (const crowd of [1, 2]) for (const bot of Object.keys(BOTS)) {
    const rows = done.filter((r) => r.crowd === crowd && r.bot === bot)
    const per = (f) => (rows.reduce((n, r) => n + f(r), 0) / rows.length)
    const share = (k) => `${Math.round((100 * per((r) => r[k][1])) / (per((r) => r[k][0]) + per((r) => r[k][1])))}%`
    console.log([`x${crowd}`.padEnd(9), bot.padEnd(9), `${Math.round(per((r) => +r.won) * 100)}%`.padStart(5), clock(mid(rows.map((r) => r.time))).padStart(12), share('kills').padStart(14), `${per((r) => r.downs[0]).toFixed(1)} / ${per((r) => r.downs[1]).toFixed(1)}`.padStart(18),
      per((r) => r.ups).toFixed(1).padStart(10), share('both').padStart(16), (per((r) => r.turns) / (per((r) => r.chased) / 60)).toFixed(1).padStart(25), String(Math.max(...rows.map((r) => r.most))).padStart(11), String(Math.max(...rows.map((r) => r.husks))).padStart(11), String(rows.filter((r) => r.stuck).length).padStart(6)].join(' '))
  }
}
