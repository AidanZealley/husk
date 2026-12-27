// Plays whole dives with bots, to measure length, danger and breathing space. Usage: pnpm pace [runs] [delve|zone|rooms|dungeon|lineups|partner|alone|boss] [careless|middling|careful]
// `delve` is what players get, a zone from each seed, and `zone` the one drawn by hand. The other words play the first, or the second with `drawn` beside them.
// `partner` plays a zone with a partner of each skill beside each bot, against double the monsters.
// `alone` fells the player in the middle of a big crowd, and beside one elite, and reports how often and how fast a partner saves them, and how that compares with only staying alive.
// `boss` plays only the fight with a region's boss, the Doorkeeper or with `works` the Iron Stag, in both places, with several kinds of gear, alone and with a partner. `spells` has each spell at 1 and at 5 in the other hand instead, and `arms` the heavy sword and the mortar. Nobody stands up again in it. `heavies` has each heavy attack at 1 and at 3. `quick` beside it leaves out the other weapons, the rooms and the partner, and the name of a bot or of some gear all others.
// `lineups` plays the same zones once with each line-up of `src/sim/lineups.ts`, and says what each costs the hero in its own part of the dive.
// `dungeon` plays a zone as far as its way down, and then all three grades from there, each with the health the bot arrived with. `floor=3` has it under the third floor.
// `works` beside `delve`, `dungeon` or `lineups` plays the second region, and a word such as `hound2` says what they wear (`wearing.mjs`).
// Bots do not measure fun. They also never hesitate: in the arena Aidan took 1.9 times as long as a bot, which is where "for Aidan" comes from.
// A hero who falls stands up at the start of that area, so every dive is played to the end and every death is counted.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { makeBot, makeDodge, makeLastOut, still } from '../src/sim/bot.ts'
import { DUNGEONS, GRADES } from '../src/sim/dungeon.ts'
import { atBoss, beforeBoss, begin, enter, isBeaten, inDungeon, onward } from '../src/sim/dive.ts'
import { asleep } from '../src/sim/horde.ts'
import { equipped, newProfile } from '../src/profile/profile.ts'
import { madeFor } from '../src/profile/ready.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { canPay, WHOLE } from '../src/sim/dust.ts'
import { signatureOf, SIGNATURES } from '../src/sim/weapons.ts'
import { ATTACKS, ATTACKS_OF, healthOf, isBoss, partsOf } from '../src/sim/foes.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { deal, linesOf, PARTS } from '../src/sim/lineups.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { learnAreas, zoneFrom } from '../src/sim/places.ts'
import { isOver, join, newRun, stands, STEP } from '../src/sim/run.ts'
import { covers } from '../src/sim/shocks.ts'
import { steer } from '../src/sim/space.ts'
import { dist } from '../src/sim/math.ts'
import { step } from '../src/sim/step.ts'
import { makePartner } from '../src/sim/partner.ts'
import { defaultTune, together } from '../src/sim/tune.ts'
import { strengthOf } from './wearing.mjs'

const AIDAN = 1.9
const LIMIT = 30 * 60
const BATCH = 3
/** How many enemies near the partner make a big crowd. */
const BIG = 25
/** What the partner has left when the player falls. */
const LEFT = [100, 50, 25]
const SKILLS = [0.25, 0.55, 0.9]
const ELITE_KINDS = ['brute', 'ram', 'bulwark']
/** For trying another size of meter, without the comparison: HARM=40 pnpm pace alone */
const RIVALS = process.env.HARM ? ['fights'] : ['fights', 'circles, shooting', 'only circles']
const HARM = process.env.HARM ? { harmToSave: Number(process.env.HARM) } : {}
const BOTS = { careless: 0.25, middling: 0.6, careful: 0.9 }
/** Something that plays the partner's hero. The two who circle are only here to be compared with: nobody should be better off running. */
const SURVIVORS = {
  fights: (seed, skill) => makePartner(seed, () => skill),
  // Shoots what is far enough off and strikes at whoever is alone, but never stands in a crowd.
  'circles, shooting': circler(true),
  'only circles': circler(false),
}
const percent = (rows, fits) => (rows.length ? `${Math.round((rows.filter(fits).length / rows.length) * 100)}%` : '-')
const seconds = (l) => (l.length ? l.toSorted((a, b) => a - b) : null)
const at = (l, share) => (seconds(l) ? seconds(l)[Math.min(l.length - 1, Math.floor(l.length * share))].toFixed(1) : '-')
const copyOf = (run) => ({ ...structuredClone({ ...run, area: null }), area: run.area })
const mid = (l) => l.toSorted((a, b) => a - b)[l.length >> 1]
const clock = (s) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`

const handOf = ({ gun, spell }) => (spell ? `${gun}+${spell.id}${spell.level}` : gun)

const words = process.argv.slice(2)
/** Which floor the dungeon is under, from 0. */
const FLOOR = Number(words.find((w) => w.startsWith('floor='))?.slice(6) ?? 1) - 1
const REGION = words.includes('works') ? 'works' : 'crypt'
const SPENDS = words.find((w) => w.startsWith('spends='))?.slice(7) ?? 'both'
const GEAR = words.find((w) => /^(new|(leather|hound)\d)$/.test(w)) ?? (REGION === 'works' ? 'hound1' : 'new')
const OVER = words.includes('drawn') ? 'zone' : 'delve'
if (isMainThread) {
  const dungeon = words.includes('dungeon')
  if (words.includes('partner')) { await partners(Number(words.find((w) => /^\d+$/.test(w)) ?? 8)); process.exit() }
  if (words.includes('alone')) { await alone(Number(words.find((w) => /^\d+$/.test(w)) ?? 3)); process.exit() }
  if (words.includes('lineups')) { await lineups(Number(words.find((w) => /^\d+$/.test(w)) ?? 16)); process.exit() }
  if (words.includes('boss')) { await boss(Number(words.find((w) => /^\d+$/.test(w)) ?? 24)); process.exit() }
  const runs = Number(words.find((w) => /^\d+$/.test(w)) ?? (dungeon ? 90 : 24))
  const wanted = (w, all) => !words.some((x) => all.includes(x)) || words.includes(w)
  const jobs = (dungeon ? [['dungeon', false]] : [['delve', false], ['delve', true], ['zone', false], ['zone', true], ['rooms', false]]).flatMap(([id, direct]) => Object.keys(BOTS).map((bot) => ({ id, direct, bot })))
    .filter((j) => (dungeon || wanted(j.id, ['delve', 'zone', 'rooms'])) && wanted(j.bot, Object.keys(BOTS)))
  const rows = jobs.map((j) => ({ ...j, all: [] }))
  // Small batches, so that no worker is left with one long row while the others are done.
  const batches = rows.flatMap((row) => Array.from({ length: Math.ceil(runs / BATCH) }, (_, i) => ({ row, from: i * BATCH, to: Math.min(runs, (i + 1) * BATCH) })))
  const work = async () => {
    for (let b = batches.shift(); b; b = batches.shift()) {
      const { row: { id, direct, bot }, from, to } = b
      b.row.all.push(...await new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: words, workerData: { id, direct, bot, from, to } }).once('message', ok).once('error', no)))
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, work))
  if (dungeon) { dungeons(rows); process.exit() }
  rows.sort((a, b) => a.id.localeCompare(b.id) || a.direct - b.direct || BOTS[a.bot] - BOTS[b.bot])
  console.log('dive                  bot        median time  for Aidan  quiet  no death  deaths/dive  kills  stuck  fights left out')
  for (const { id, direct, bot, all } of rows) {
    const time = mid(all.map((r) => r.time))
    const deaths = all.reduce((n, r) => n + r.deaths.length, 0)
    console.log([`${id}${direct ? ', straight down' : ''}`.padEnd(21), bot.padEnd(10), clock(time).padStart(11), clock(time * AIDAN).padStart(10), `${Math.round(mid(all.map((r) => r.quiet / r.time)) * 100)}%`.padStart(6),
      `${Math.round((all.filter((r) => !r.deaths.length).length / all.length) * 100)}%`.padStart(9), (deaths / all.length).toFixed(1).padStart(12), String(mid(all.map((r) => r.kills))).padStart(6), String(all.filter((r) => r.stuck).length).padStart(6), String(direct ? '-' : all.filter((r) => r.undone).length).padStart(16)].join(' '))
  }
  console.log('\nwhere, by share of time and of deaths')
  for (const { id, direct, bot, all } of rows) {
    const sum = (key) => all.reduce((m, r) => { for (const [k, v] of Object.entries(r[key])) m[k] = (m[k] ?? 0) + v; return m }, {})
    const [spent, fell] = [sum('spent'), sum('fell')]
    const deaths = all.reduce((n, r) => n + r.deaths.length, 0) || 1
    console.log(`${id}${direct ? ', straight down' : ''}, ${bot}: ` + Object.entries(spent).map(([k, v]) => `${k} ${clock(v / all.length)}${fell[k] ? ` (${Math.round((fell[k] / deaths) * 100)}% of deaths)` : ''}`).join(', '))
  }
} else if (workerData.alone) parentPort.postMessage(left(workerData))
else if (workerData.shift !== undefined) parentPort.postMessage(fought(workerData))
else if (workerData.boss) parentPort.postMessage(bout(workerData))
else if (workerData.beside) parentPort.postMessage(beside(workerData))
else {
  const { id, direct, bot: who, from, to } = workerData
  const tune = defaultTune()
  // Unless told otherwise, what a new player starts with, and nothing found on the way, so this is a dive at its hardest.
  const strength = strengthOf(GEAR)
  const out = []
  for (let i = from; i < to; i++) {
    if (id === 'dungeon') { out.push(dare(100 + i)); continue }
    const bot = makeBot(100 + i, BOTS[who], { direct })
    const r = { time: 0, quiet: 0, kills: 0, deaths: [], spent: {}, fell: {}, stuck: false, undone: false }
    for (let dive = begin(id, 100 + i, tune, 'low', REGION); dive;) {
      const run = enter(dive, tune)
      /** In the zone, where means whose enemies were last awake. */
      let where = 'walking in'
      while (!run.left && dive.time + run.time < LIMIT) {
        const dead = run.heroes[0].action.kind === 'dead'
        step(run, [{ ...bot(run), strength, rise: dead && run.heroes[0].action.t > 1 }], tune)
        const awake = run.foes.filter((f) => !asleep(run, f))
        const [first] = awake
        const name = id === 'rooms' ? run.area.id : (where = first ? run.area.groups[first.group].part : where)
        r.spent[name] = (r.spent[name] ?? 0) + STEP
        if (!awake.length) r.quiet += STEP
        if (run.events.some((e) => e.type === 'dead')) { r.deaths.push(dive.time + run.time); r.fell[name] = (r.fell[name] ?? 0) + 1 }
      }
      r.time = dive.time + run.time
      r.kills = dive.kills + run.kills
      r.undone ||= run.groups.some((g) => g.kind !== 'clear')
      if (!run.left) { r.stuck = true; console.log(`stuck: ${id}, seed ${100 + i}, ${who}`); break }
      dive = onward(dive, run)
    }
    out.push(r)
  }
  parentPort.postMessage(out)
}

/** One bot's way to the dungeon, and how each grade goes from there. */
function dare(seed) {
  const tune = defaultTune()
  const strength = strengthOf(GEAR)
  const skill = BOTS[workerData.bot]
  const play = (dive, bot) => {
    const run = enter(dive, tune)
    while (!run.left && run.time < LIMIT / 3) {
      const { action } = run.heroes[0]
      if (action.kind === 'dead' && inDungeon(dive)) break
      step(run, [{ ...bot(run), strength, rise: action.kind === 'dead' && action.t > 1 }], tune)
    }
    return run
  }
  const top = begin(OVER, seed, tune, 'low', REGION, FLOOR)
  const above = play(top, makeBot(seed, skill, { dare: true }))
  if (above.left !== 'down') return { stuck: true }
  return Object.fromEntries(GRADES.map((grade) => {
    const bot = makeBot(seed, skill)
    let dive = onward({ ...top, grade }, above)
    const r = { at: dive.time, hp: [dive.hp], time: 0, fell: 0, won: false }
    while (inDungeon(dive)) {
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

function circler(armed) {
  return (seed, skill) => {
    const s = { rng: seed }
    const [dodge, lastOut] = [makeDodge(s, () => skill), makeLastOut(s, () => skill)]
    return (run) => {
      const h = run.heroes[1]
      const foes = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f))
      const input = still({ x: h.x + Math.sin(h.facing), z: h.z + Math.cos(h.facing) })
      const does = dodge(h, foes, input) ?? lastOut(run, h, run.heroes[0], foes, input) ?? input
      return armed ? does : { ...does, attack: false, shoot: false }
    }
  }
}
/** One dive with a partner, until it is home or lost. */
function beside({ seed, bot: who, skill }) {
  const tune = together(defaultTune())
  const strength = equipped(madeFor('crypt')).strength
  const run = join(enter(begin(OVER, seed, tune), tune), tune, undefined, { gathers: false })
  const inputs = [makeBot(seed, BOTS[who]), makePartner(seed, () => skill)]
  const r = { kills: [0, 0], downs: [0, 0], deaths: [0, 0], saves: [[], []], waits: [], apart: 0, most: 0, turns: 0, chased: 0, both: [0, 0] }
  const quarry = new Map()
  const since = [null, null]
  while (!run.left && !isOver(run) && run.time < LIMIT / 2) {
    const before = run.heroes.map((h) => h.action.kind)
    step(run, inputs.map((f) => ({ ...f(run), strength })), tune)
    for (const e of run.events) {
      if (e.type === 'kill' && e.hero !== undefined) r.kills[e.hero]++
      if (e.type === 'down') { r.downs[e.hero]++; since[e.hero] = run.time }
      if (e.type === 'lost') r.deaths[e.hero]++
      if (e.type === 'up') { r.waits.push(run.time - since[e.hero]); if (before[e.hero] === 'down') r.saves[e.hero].push(run.time - since[e.hero]) }
    }
    const awake = run.foes.filter((f) => !asleep(run, f))
    r.most = Math.max(r.most, awake.length)
    for (const f of awake) {
      r.chased += STEP
      r.both[f.quarry] += STEP
      if (quarry.has(f.id) && quarry.get(f.id) !== f.quarry) r.turns++
      quarry.set(f.id, f.quarry)
    }
  }
  return { ...r, time: run.time, won: !!run.left, stuck: !run.left && !isOver(run) }
}

/** Fells the first hero and plays on until they stand again or it is over, with the second played by `kind`. */
function fell(run, hp, kind, seed, skill, tune, strength) {
  run.heroes[0].safe = 0
  hurtHero(run, run.heroes[0], { x: run.heroes[0].x + 1, z: run.heroes[0].z }, 1e9, tune)
  if (hp) run.heroes[1].hp = hp
  const plays = SURVIVORS[kind](seed, skill)
  const from = run.time
  const nobody = still({ x: 0, z: 0 })
  while (!stands(run.heroes[0]) && !isOver(run)) step(run, [nobody, { ...plays(run), strength }], tune)
  const died = run.lives < Math.round(tune.lives)
  return { took: run.time - from, saved: stands(run.heroes[0]) && !died, died, over: isOver(run), least: run.heroes[1].hp }
}

/** Fells the player whenever the crowd is big, at most three times a dive, and plays each on in copies, once for each kind of survivor. */
function left({ seed, skill, elites }) {
  const tune = { ...together(defaultTune()), ...HARM }
  const strength = equipped(newProfile()).strength
  if (elites) return ELITE_KINDS.map((kind) => {
    const run = join(newRun(ARENAS.crypt, seed, tune), tune)
    run.groups = [{ kind: 'awake', wave: 99 }]
    run.foes = [{ id: 1, group: 0, kind, elite: true, x: 0, z: -5, vx: 0, vz: 0, facing: 0, hp: healthOf({ kind, elite: true }, tune), full: healthOf({ kind, elite: true }, tune), flash: 0, held: 0, quarry: 1, wait: 1, phase: 0, action: { kind: 'move', t: 0 } }]
    Object.assign(run.heroes[0], { x: 6, z: 4 })
    Object.assign(run.heroes[1], { x: -4, z: -4 })
    return { kind, ...fell(run, 0, 'fights', seed, skill, tune, strength) }
  })
  const run = join(enter(begin(OVER, seed, tune), tune), tune, undefined, { gathers: false })
  const inputs = [makeBot(seed, 0.6), makePartner(seed, () => skill)]
  const tries = []
  const near = (r, d) => r.foes.filter((f) => !asleep(r, f) && Math.hypot(f.x - r.heroes[1].x, f.z - r.heroes[1].z) < d).length
  let next = 0
  while (!run.left && run.time < 240 && !isOver(run) && next < 1e9) {
    step(run, inputs.map((f) => ({ ...f(run), strength })), tune)
    if (run.time < next || !run.heroes.every(stands) || near(run, 12) < BIG) continue
    next = tries.length >= 2 * LEFT.length * RIVALS.length ? 1e9 : run.time + 25
    const crowd = near(run, 12)
    for (const hp of LEFT) for (const kind of RIVALS) tries.push({ hp, crowd, kind, ...fell(copyOf(run), hp, kind, seed * 7 + tries.length, skill, tune, strength) })
  }
  return tries
}

/** What someone might own when they get there: nothing found yet, or the region's whole set, sword and gun, all at one temper. */
function gearOf(name) {
  if (REGION === 'works') return strengthOf(name)
  return equipped(name === 'bare' ? newProfile() : madeFor('crypt', Number(name.at(-1)))).strength
}

/** Walks up to the boss and holds the button down. It never dodges, never steps back and never looks for an orb. */
function mash(run) {
  const [h] = run.heroes
  const boss = run.foes.find(isBoss)
  // The part of it that sticks out furthest toward them.
  const f = boss && partsOf(boss).filter((p) => p.worth).sort((a, b) => dist(a, h) - a.r - dist(b, h) + b.r)[0]
  const input = still(f ?? h)
  if (!f) return { ...input, move: steer(h, run.area.groups[run.groups.findIndex(({ kind }) => kind !== 'clear')]?.at ?? h, run.area, 0.4, Infinity) }
  // Everything they have, as soon as they have it.
  if (h.loadout.spell ? canPay(h, WHOLE) : false) { if (dist(f, h) < 5) input.cast = { at: { x: f.x, z: f.z } } }
  else if (!h.loadout.spell && SPENDS !== 'none' && dist(f, h) < 4 && canPay(h, signatureOf(h.loadout.signature.id).costs)) input.heavy = true
  if (dist(f, h) < 2.6 + (run.groups[boss.group].kind === 'awake' ? 0 : -1)) input.attack = true
  else input.move = steer(h, f, run.area, 0.4, Infinity)
  return input
}

/** One fight with the boss, from the moment it wakes to its end or everyone's. */
function bout({ seed, bot, gear, place, loadout, skill }) {
  const tune = skill === undefined ? defaultTune() : together(defaultTune())
  const strength = gearOf(gear)
  const dive = atBoss(place, seed, tune, REGION)
  const run = enter(dive, tune, loadout, beforeBoss(dive))
  const plays = [bot === 'masher' ? mash : makeBot(seed, BOTS[bot], { spends: SPENDS })]
  if (skill !== undefined) { join(run, tune, undefined, { gathers: false }); plays.push(makePartner(seed, () => skill)) }
  const r = { woke: null, won: false, hits: 0, did: {}, crashes: 0, stuck: 0, open: 0, harm: 0, least: 100, half: null, shocked: 0, chained: 0, turns: [0, 0], left: 1, casts: 0, heavies: 0, dust: 0 }
  let hp = null
  while (!isOver(run) && !r.won && run.time < 300) {
    step(run, plays.map((f) => ({ ...f(run), strength })), tune)
    const f = run.foes.find(isBoss)
    if (f && run.groups[f.group].kind === 'awake') r.woke ??= run.time
    if (f) {
      if (f.action.kind === 'stuck') { r.stuck += STEP; r.open += (hp ?? f.hp) - f.hp }
      r.harm += (hp ?? f.hp) - f.hp
      hp = f.hp
      r.left = f.hp / f.full
      if (f.stage === 2) r.half ??= run.time - r.woke
      r.turns[f.quarry] += STEP
    }
    for (const e of run.events) {
      if (['hurt', 'dead', 'down'].includes(e.type)) { r.hits++; const a = f?.action.attack; (r.did[a] ??= [0, 0])[1]++; if (run.shocks.some((s) => run.heroes.some((h) => covers(s, h, 1.2)))) r.shocked++ }
      if (e.type === 'spell') r.casts++
      if (e.type === 'signature' && !e.hero) r.heavies++
      if (e.type === 'dust' && !e.hero) r.dust += e.size
      if (e.type === 'windup') (r.did[e.attack] ??= [0, 0])[0]++
      if (e.type === 'crash') r.crashes++
      if (e.type === 'kill' && isBoss({ kind: e.foe })) { r.won = true; r.time = run.time - r.woke }
    }
    r.least = Math.min(r.least, run.heroes[0].hp)
  }
  return { ...r, end: run.heroes[0].hp, time: r.time ?? run.time - r.woke }
}

/** With `quick`, only the everyday sword alone, in each set of gear. */
async function boss(runs) {
  const GEARS = REGION === 'works' ? ['leather4', 'hound1', 'hound2', 'hound3', 'hound4'] : ['bare', 'set 1', 'set 2', 'set 3', 'set 4']
  const kinds = [
    ...GEARS.map((gear) => ({ gear, place: OVER, loadout: { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null } })),
    { gear: GEARS[3], place: OVER, loadout: { weapon: 'heavy', gun: 'piercer', signature: { id: 'upheaval', level: 1 }, spell: null } }, { gear: GEARS[3], place: OVER, loadout: { weapon: 'sword', gun: 'mortar', signature: { id: 'line', level: 1 }, spell: null } },
    ...(REGION === 'works' ? [] : [{ gear: GEARS[3], place: 'rooms', loadout: { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null } }]),
    { gear: GEARS[3], place: OVER, loadout: { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null }, skill: 0.55 },
  ]
  // Without one first, to see what each adds. A word such as `lash3` or `none` plays only that.
  const all = [null, ...['lash', 'gyre', 'cinder'].flatMap((id) => [1, 3].map((level) => ({ id, level })))]
  const named = all.filter((s) => words.includes(s ? `${s.id}${s.level}` : 'none'))
  const spells = (named.length ? named : all).map((spell) => ({ gear: GEARS[3], place: OVER, loadout: { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell } }))
  // Each heavy attack at its first and last level, in the sword it is for. A word such as `headsman1` plays only that.
  const heavy = Object.entries(SIGNATURES).flatMap(([id, s]) => [1, 3].map((level) => ({ gear: GEARS[3], place: OVER, loadout: { weapon: s.for, gun: s.for === 'heavy' ? 'piercer' : 'pistol', signature: { id, level }, spell: null } })))
  const one = heavy.filter(({ loadout: { signature: s } }) => words.includes(`${s.id}${s.level}`))
  const chosen = one.length ? one : words.includes('heavies') ? heavy : words.includes('spells') ? spells : words.includes('arms') ? kinds.slice(5, 7) : words.includes('quick') ? kinds.slice(0, 5) : kinds
  const rows = chosen.flatMap((k) => [...(k.skill === undefined ? ['masher'] : []), ...Object.keys(BOTS)].map((bot) => ({ ...k, bot }))).filter(({ bot, gear }) => (![...Object.keys(BOTS), 'masher'].some((b) => words.includes(b)) || words.includes(bot)) && (!GEARS.some((g) => words.includes(g)) || words.includes(gear)))
  const done = await share(rows.flatMap((k, row) => Array.from({ length: runs }, (_, i) => ({ ...k, row, seed: 100 + i, boss: true }))))
  console.log('gear   place  weapon          bot        wins  time to win  for Aidan  2nd stage at  hits taken  health at the end  a minute  stuck  harm while stuck  walls  casts  heavies  bars a minute  attacks: how many, and how many of them hit')
  for (const [row, k] of rows.entries()) {
    const all = done.filter((r) => r.row === row)
    const won = all.filter((r) => r.won)
    const time = won.length ? mid(won.map((r) => r.time)) : null
    const sum = (f) => all.reduce((n, r) => n + f(r), 0)
    const attacks = ATTACKS_OF[REGIONS[REGION].boss.kind].map((a) => { const n = sum((r) => r.did[a]?.[0] ?? 0); return `${a} ${(n / runs).toFixed(1)}, ${percent(Array(n).fill(0).map((_, i) => i < sum((r) => r.did[a]?.[1] ?? 0)), Boolean)}` })
    console.log([k.gear.padEnd(6), k.place.padEnd(6), `${words.some((w) => w === "heavies" || /^[a-z]+[1-3]$/.test(w) && w.slice(0, -1) in SIGNATURES) ? `${k.loadout.signature.id}${k.loadout.signature.level}` : `${k.loadout.weapon}/${handOf(k.loadout)}`}`.padEnd(15), `${k.bot}${k.skill === undefined ? '' : ' +1'}`.padEnd(10), percent(all, (r) => r.won).padStart(5), (time ? clock(time) : '-').padStart(12), (time ? clock(time * AIDAN) : '-').padStart(10),
      (won.length ? clock(mid(won.map((r) => r.half ?? r.time)) * AIDAN) : '-').padStart(13), String(won.length ? mid(won.map((r) => r.hits)) : '-').padStart(11), String(won.length ? Math.round(mid(won.map((r) => r.end))) : '-').padStart(18), (sum((r) => r.hits) / (sum((r) => r.time) / 60)).toFixed(1).padStart(9), `${Math.round((sum((r) => r.stuck) / sum((r) => r.time)) * 100)}%`.padStart(6), `${Math.round((sum((r) => r.open) / sum((r) => r.harm)) * 100)}%`.padStart(17), (sum((r) => r.crashes) / runs).toFixed(1).padStart(6), (sum((r) => r.casts) / runs).toFixed(1).padStart(6), (sum((r) => r.heavies) / runs).toFixed(1).padStart(8), (sum((r) => r.dust) / (sum((r) => r.time) / 60)).toFixed(1).padStart(14), ` ${attacks.join('; ')}`].join(' '))
  }
}

/** Shares jobs out among workers, small ones so that nobody is left with one long row. */
async function share(jobs) {
  const done = []
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const data = job
      const out = await new Promise((ok, no) => new Worker(new URL(import.meta.url), { argv: words, workerData: data }).once('message', ok).once('error', no))
      for (const o of [out].flat()) done.push({ ...data, ...o })
    }
  }))
  return done
}

async function alone(runs) {
  const done = await share(SKILLS.flatMap((skill) => Array.from({ length: runs }, (_, i) => [{ skill, seed: 300 + i, alone: true }, ...(i < 8 ? [{ skill, seed: 500 + i, elites: true, alone: true }] : [])])).flat())
  console.log(`the player falls with at least ${BIG} enemies near. Seconds until saved: half of them within, and nine in ten.\npartner skill  survivor             times  saved  ${LEFT.map((hp) => `from ${hp}`.padStart(9)).join('')}   seconds  dies, comes back   delve over  waited`)
  for (const skill of SKILLS) for (const kind of RIVALS) {
    const rows = done.filter((t) => t.skill === skill && t.kind === kind && !t.elites)
    const took = rows.filter((t) => t.saved).map((t) => t.took)
    console.log([String(skill).padEnd(13), kind.padEnd(19), String(rows.length).padStart(6), percent(rows, (t) => t.saved).padStart(6), ' ' + LEFT.map((hp) => percent(rows.filter((t) => t.hp === hp), (t) => t.saved).padStart(9)).join(''),
      `${at(took, 0.5)} / ${at(took, 0.9)}`.padStart(11), percent(rows, (t) => t.died && !t.over).padStart(14), percent(rows, (t) => t.over).padStart(14), at(rows.filter((t) => !t.over).map((t) => t.took), 1).padStart(8)].join(' '))
  }
  console.log('\nthe player falls beside one lone elite\npartner skill  ' + ELITE_KINDS.map((k) => k.padStart(20)).join(''))
  for (const skill of SKILLS) console.log(String(skill).padEnd(13), ELITE_KINDS.map((k) => {
    const rows = done.filter((t) => t.elites && t.skill === skill && t.kind === k)
    const took = rows.filter((t) => t.saved).map((t) => t.took)
    return `${percent(rows, (t) => t.saved)}, ${at(took, 0.5)} / ${at(took, 0.9)}`.padStart(20)
  }).join(''))
}

async function partners(runs) {
  const done = await share(SKILLS.flatMap((skill) => Object.keys(BOTS).flatMap((bot) => Array.from({ length: runs }, (_, i) => ({ skill, bot, seed: 100 + i, beside: true })))))
  const total = (rows, f) => rows.reduce((n, r) => n + f(r), 0)
  console.log('partner skill  player     home  lost  median time  partner kills  falls you/partner  saved you/partner  seconds to save  deaths  longest wait  chasing partner  changes of mind a minute  most awake  stuck')
  for (const skill of SKILLS) for (const bot of Object.keys(BOTS)) {
    const rows = done.filter((r) => r.skill === skill && r.bot === bot)
    const per = (f) => total(rows, f) / rows.length
    const part = (k) => `${Math.round((100 * per((r) => r[k][1])) / (per((r) => r[k][0]) + per((r) => r[k][1])))}%`
    const saved = [0, 1].map((i) => { const n = total(rows, (r) => r.downs[i]); return n ? `${Math.round((total(rows, (r) => r.saves[i].length) / n) * 100)}%` : '-' })
    const took = rows.flatMap((r) => r.saves.flat())
    console.log([String(skill).padEnd(13), bot.padEnd(9), percent(rows, (r) => r.won).padStart(5), percent(rows, (r) => !r.won && !r.stuck).padStart(5), clock(mid(rows.map((r) => r.time))).padStart(12), part('kills').padStart(14),
      `${per((r) => r.downs[0]).toFixed(1)} / ${per((r) => r.downs[1]).toFixed(1)}`.padStart(18), saved.join(' / ').padStart(18), `${at(took, 0.5)} / ${at(took, 0.9)}`.padStart(16), per((r) => r.deaths[0] + r.deaths[1]).toFixed(1).padStart(7),
      at(rows.flatMap((r) => r.waits), 1).padStart(13), part('both').padStart(16), (per((r) => r.turns) / (per((r) => r.chased) / 60)).toFixed(1).padStart(25), String(Math.max(...rows.map((r) => r.most))).padStart(11), String(rows.filter((r) => r.stuck).length).padStart(6)].join(' '))
  }
}

/** One dive with each part's line-up moved on by `shift`, so that the same place is fought with all of them. */
function fought({ seed, bot: who, shift }) {
  const tune = defaultTune()
  const strength = strengthOf(GEAR)
  const dealt = deal((all) => all[(seed + shift) % all.length], REGION)
  const of = { id: 'delve', region: REGION, seed, grade: 'low' }
  learnAreas('above', of, [zoneFrom(seed, REGION, 0, dealt).zone])
  const dive = begin(of.id, seed, tune, of.grade, REGION)
  const run = enter(dive, tune)
  const bot = makeBot(seed, BOTS[who])
  const parts = Object.fromEntries(PARTS.map((part) => [part, { name: dealt[part].name, time: 0, harm: 0, fell: 0 }]))
  const crowd = {}
  let part = 'way in'
  // The boss is the same in every dive, so it is over once he wakes.
  const met = () => run.left || isBeaten(dive, run) || run.foes.some((f) => isBoss(f) && !asleep(run, f))
  for (let steps = 0; !met() && run.time < LIMIT / 2; steps++) {
    const [h] = run.heroes
    const { hp, action } = h
    const dead = action.kind === 'dead'
    step(run, [{ ...bot(run), strength, rise: dead && action.t > 1 }], tune)
    const first = run.foes.find((f) => !asleep(run, f))
    if (first && !isBoss(first)) part = run.area.groups[first.group].part
    parts[part].time += STEP
    parts[part].harm += Math.max(0, hp - h.hp)
    if (run.events.some((e) => e.type === 'dead')) parts[part].fell++
    if (steps % 30) continue
    // What the renderer has to find a body for: anyone on the screen or just off it.
    const near = {}
    for (const f of run.foes) { const [x, z] = [f.x - h.x, f.z - h.z]; if (Math.abs(x - z) * Math.SQRT1_2 < 16 && Math.abs(x + z) * Math.SQRT1_2 < 16) near[f.kind] = (near[f.kind] ?? 0) + 1 }
    for (const [k, n] of Object.entries(near)) crowd[k] = Math.max(crowd[k] ?? 0, n)
  }
  return { parts, crowd, stuck: !met() }
}
async function lineups(runs) {
  const done = await share(Object.keys(BOTS).flatMap((bot) => Array.from({ length: runs * 4 }, (_, i) => ({ bot, seed: 100 + (i >> 2), shift: i & 3 }))))
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length
  const spread = (l) => { const m = mean(l); return Math.sqrt(mean(l.map((v) => (v - m) ** 2)) / l.length) }
  console.log(`${done.length} dives, ${done.filter((r) => r.stuck).length} stuck. Health lost and falls in that part, for each dive.\npart         line-up            seconds  health lost  careless middling careful   falls`)
  for (const part of PARTS) for (const { name } of linesOf(REGION)[part]) {
    const rows = done.filter((r) => r.parts[part].name === name)
    const harm = (bot) => mean(rows.filter((r) => r.bot === bot).map((r) => r.parts[part].harm)).toFixed(0)
    const all = rows.map((r) => r.parts[part].harm)
    console.log([part.padEnd(12), name.padEnd(18), mean(rows.map((r) => r.parts[part].time)).toFixed(0).padStart(7), `${mean(all).toFixed(0)} ±${spread(all).toFixed(0)}`.padStart(12), ...Object.keys(BOTS).map((b) => harm(b).padStart(8)), mean(rows.map((r) => r.parts[part].fell)).toFixed(2).padStart(7)].join(' '))
  }
  const kinds = [...new Set(done.flatMap((r) => Object.keys(r.crowd)))]
  console.log('most of a kind on the screen or just off it: ' + kinds.map((k) => `${k} ${Math.max(...done.map((r) => r.crowd[k] ?? 0))}`).join(', '))
}
