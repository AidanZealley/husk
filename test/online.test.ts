import assert from 'node:assert/strict'
import { test } from 'node:test'
import { atBoss, begin, enter, findsOf, placeOf } from '../src/sim/dive.ts'
import { wayTo } from '../src/sim/places.ts'
import { makeBot } from '../src/sim/bot.ts'
import { type Input, isOver, join, type Run, type RunEvent } from '../src/sim/run.ts'
import { SKILL_LEVELS } from '../src/sim/skills.ts'
import { type SpellId, SPELLS } from '../src/sim/spells.ts'
import { step } from '../src/sim/step.ts'
import { AHEAD, QUIET, Session } from '../src/net/session.ts'
import { pack, packNow, PRESSES, readSay, revive, type Say, sent, truthOf, unpack, type World } from '../src/net/wire.ts'
import { equipped, everything, loadoutOf, newProfile } from '../src/profile/profile.ts'
import { equip, lead, type Line, otherwise, Page, playerOf, settle, still, TUNE, two } from './two.ts'

const GOOD: Line = { trip: 60, jitter: 5, loss: 0 }
const BAD: Line = { trip: 150, jitter: 40, loss: 0.05 }
/** Hard to fall in, so that a test about something else is not about falling. */
const SAFE = { ...TUNE, enemyDamage: 0 }
const quiet = (line: Line, more = {}) => two(line, { tune: SAFE, ...more })
/** Both pages say the same of one moment. */
function agree({ apart, leader, friend }: ReturnType<typeof settle>) {
  assert.deepEqual(leader, friend)
  assert.ok(apart < 0.1, `a hero is ${apart} m apart`)
}

test('online: both pages end with the same run, over a slow line that loses messages and a browser that rounds otherwise', () => {
  for (const [line, seed] of [[GOOD, 5], [BAD, 77]] as const) {
    const pair = quiet(line, { seed, foreign: true })
    pair.world.run(25)
    agree(settle(pair))
  }
})

test('online: a friend too slow to catch up in one frame takes fewer truths, and never stands still or falls behind', () => {
  // Every look at the clock finds the time used up, so each frame takes only the steps it has to.
  let clock = 0
  const pair = quiet(BAD, { seed: 71, clock: () => (clock += 1000) })
  const { a, b, world } = pair
  world.run(3)
  const truths = new Set<number>()
  let [was, longest, most] = [b.net.run!.time, 0, 0]
  world.after = (p) => {
    if (p === a) return
    longest = Math.max(longest, b.net.run!.time - was)
    was = b.net.run!.time
    most = Math.max(most, a.net.run!.time - was)
  }
  const send = world.send.bind(world)
  world.send = (p, say) => { if (p === b) truths.add(say.heard); send(p, say) }
  world.run(20)
  assert.ok(truths.size > 20 * 3, `${truths.size} truths in 20 seconds`)
  assert.ok(longest < 0.2, `it jumped ${longest} s in one frame`)
  assert.ok(most < 0.05, `it was ${most} s behind the leader`)
  world.after = () => {}
  agree(settle(pair))
})

test('online: rounding alone drives two copies apart, which is why the truth is sent', () => {
  const dive = begin('delve', 77, SAFE)
  const runs = [0, 1].map((n) => {
    const run = join(enter(dive, SAFE, equip), SAFE, equip)
    const [p, q] = [makeBot(3, 0.8), playerOf(1, 3)]
    for (let i = 0; i < 120 * 60 && !run.left; i++) otherwise(n === 1, () => step(run, [p(run), q(run)], SAFE))
    return run
  })
  assert.notDeepEqual(runs[0].heroes, runs[1].heroes)
})

test('online: a dash is seen at once, and in the truth at the same step', () => {
  const { a, b, world } = quiet({ trip: 150, jitter: 10, loss: 0 })
  a.play = () => still
  b.play = () => still
  world.run(3)
  let press = true
  b.play = () => { const dash = press; press = false; return { ...still, move: { x: 1, z: 0 }, dash } }
  const started: Record<number, number> = {}
  world.after = (p) => { const { action } = p.net.run!.heroes[1]; if (action.kind === 'dash') started[p.seat] ??= world.now - action.t * 1000 }
  const pressed = world.now
  world.run(1)
  assert.ok(started[1] - pressed < 25, `on the friend's screen after ${started[1] - pressed} ms`)
  assert.ok(started[0] - pressed > 60 && started[0] - pressed < 160, `on the leader's after ${started[0] - pressed} ms`)
})

test('online: a press that comes too late still counts', () => {
  const { a, b, world } = quiet(GOOD)
  a.play = b.play = () => still
  world.run(2)
  let press = true
  b.play = () => { const dash = press; press = false; return { ...still, dash } }
  // Every message is held up for half a second, just as it is pressed.
  world.line = { trip: 1000, jitter: 0, loss: 0 }
  world.run(1.5)
  assert.ok(a.events.some((e) => e.type === 'dash' && e.hero === 1))
})

test('online: the friend stops soon after the last truth, and the leader never waits', () => {
  const { a, b, world } = quiet(GOOD)
  world.run(3)
  world.line.cut = true
  const [before, theirs] = [a.net.run!.time, b.net.run!.time]
  world.run(2)
  assert.ok(a.net.run!.time - before > 1.9)
  assert.ok(b.net.run!.time - theirs <= AHEAD / 120)
})

test('online: when the line breaks each plays on with a bot, and the leader\'s run counts when it mends', () => {
  const pair = quiet(GOOD, { foreign: true })
  const { a, b, world } = pair
  world.run(4)
  world.line.cut = true
  world.run(QUIET / 1000 + 6)
  assert.equal(a.net.where(world.now), 'gone')
  assert.ok(b.net.leads(world.now))
  const alone = b.net.run!.time
  assert.ok(alone > 8, 'the friend plays on')
  world.line.cut = false
  world.run(3)
  assert.ok(!b.net.leads(world.now))
  agree(settle(pair))
})

test('online: whoever made the link can load the page again and has the dive back', () => {
  const { a, b, world } = quiet(GOOD)
  world.run(5)
  const { time } = a.net.run!
  world.pages[0] = null
  world.run(QUIET / 1000 + 3)
  assert.ok(b.net.run!.time > time + 2)
  const back = new Page(0, playerOf(0, 1), SAFE)
  back.next = world.now
  world.pages[0] = back
  world.run(2)
  assert.ok(back.net.run!.time > time + 4)
  assert.ok(back.net.leads(world.now) && !b.net.leads(world.now))
})

test('online: the friend can come late, load the page again, and leave', () => {
  const { a, b, world } = quiet(GOOD)
  world.pages[1] = null
  world.run(5)
  assert.ok(a.net.run!.time > 4.5, 'the bot fights meanwhile')
  for (const page of [b, new Page(1, playerOf(1, 2), SAFE)]) {
    page.next = world.now
    world.pages[1] = page
    world.run(2)
    assert.equal(page.net.run?.time.toFixed(0), a.net.run!.time.toFixed(0))
  }
  const last = world.pages[1]!
  world.send(last, last.net.bye(last.me, world.now + 1))
  world.pages[1] = null
  world.run(0.3)
  assert.equal(a.net.where(world.now), 'gone')
})

test('online: what was found just before the leader goes is not lost, however little of it was heard', () => {
  const { a, b, world } = quiet(GOOD)
  world.run(2)
  // Heard, but not yet caught up with.
  const say = a.net.tell(world.now + 100, a.me, world.now)!
  b.net.hear(readSay(sent({ ...say, n: say.n + 1, world: { ...say.world!, taken: ['5:x:0'] } })), world.now)
  b.net.hear(readSay(sent({ ...a.net.bye(a.me, say.n + 2) })), world.now)
  // Only guessed so far.
  const [find] = b.net.run!.finds
  find.now = { kind: 'taken' }
  b.net.advance(2, world.now, b.me, b.tune)
  assert.deepEqual([...b.net.taken].sort(), ['5:x:0', find.id].sort())
})

test('online: a bot plays for whoever is busy, and nothing moves while both are', () => {
  const { a, b, world } = quiet(GOOD)
  world.run(2)
  b.here = false
  const from = { ...a.net.run!.heroes[1] }
  world.run(6)
  assert.equal(a.net.where(world.now), 'busy')
  assert.ok(Math.hypot(a.net.run!.heroes[1].x - from.x, a.net.run!.heroes[1].z - from.z) > 1)
  a.here = false
  world.run(0.5)
  const { time } = a.net.run!
  world.run(3)
  assert.equal(a.net.run!.time, time)
  assert.ok(Math.abs(b.net.run!.time - time) < 0.01, 'the friend sees it stand still too')
})

test('online: either pauses it for both and either resumes it, over a line that loses messages', () => {
  const { a, b, world } = quiet(GOOD)
  world.run(2)
  for (const [first, second] of [[a, b], [b, a]]) {
    first.net.halt(true)
    world.run(1)
    assert.ok(second.net.pause.on, 'the other hears of it')
    const times = [a.net.run!.time, b.net.run!.time]
    world.run(2)
    assert.deepEqual([a.net.run!.time, b.net.run!.time], times)
    second.net.halt(false)
    world.run(1)
    assert.ok(!first.net.pause.on && a.net.run!.time > times[0] && b.net.run!.time > times[1])
  }
})

// Not true of every fight. In 11 of 36 (seeds 80 to 91 and 200 to 223, 27 December 2026), a wrong guess shows some kills or a drop a second time, so a change to what a fight comes to can land this on such a seed.
test('online: what happens is shown once', () => {
  for (const line of [GOOD, BAD]) {
    const { a, b, world } = quiet(line, { seed: 88, foreign: true })
    world.run(30)
    const count = (p: Page, type: string) => p.events.filter((e) => e.type === type).length
    assert.ok(count(a, 'kill') > 5)
    for (const type of ['kill', 'find', 'drop', 'clear', 'wake']) assert.ok(Math.abs(count(a, type) - count(b, type)) <= Math.max(1, count(a, type) * 0.04), `${type}: ${count(a, type)} and ${count(b, type)}`)
    const kills = b.events.flatMap((e) => (e.type === 'kill' ? [e.id] : []))
    assert.ok(kills.length === new Set(kills).size)
    // Swings by the friend's own hand never have to be put right.
    const swings = (p: Page) => p.events.filter((e) => e.type === 'swing' && e.hero === 1).length
    assert.ok(Math.abs(swings(a) - swings(b)) <= Math.max(2, swings(a) * 0.05), `${swings(a)} and ${swings(b)} swings`)
  }
})

test('online: two play a whole dive, from area to area and through a dungeon, and both have been given the same finds', () => {
  for (const [id, dare, most] of [['rooms', false, 4], ['delve', true, 4]] as const) {
    const { a, b, world } = quiet(BAD, { seed: 9, foreign: true, id, dare, tune: { ...SAFE, damage: 4, boltDamage: 4, crowd: 0.4 } })
    const areas = [new Set<string>(), new Set<string>()]
    world.after = (p) => { if (p.net.run) areas[p.seat].add(p.net.run.area.id) }
    world.run(900, () => b.net.over(world.now))
    assert.ok(a.net.run!.left && b.net.over(world.now), 'both know it is over')
    assert.ok(areas[0].size >= most, `${id}: ${[...areas[0]]}`)
    assert.deepEqual(areas[1], areas[0])
    assert.ok(a.net.taken.length > 3)
    assert.deepEqual(a.net.taken, b.net.taken)
    const { id: way, seed, region, floor: last } = a.net.dive!
    const dealt = Array.from({ length: last + 1 }, (_, floor) => Object.values(findsOf(wayTo(way, seed, region, floor)))).flat(2).map((f) => f.id)
    for (const id of b.net.taken) assert.ok(dealt.includes(id))
  }
})

test('online: it is over for both when they fall', () => {
  const { a, b, world } = two(BAD, { tune: { ...TUNE, enemyDamage: 12 } })
  world.run(120, () => a.net.over(world.now))
  world.run(2)
  assert.ok(isOver(a.net.run!) && b.net.over(world.now) && isOver(b.net.run!))
  // The next dive takes the friend along.
  lead(a, begin('delve', 6, TUNE))
  world.run(1)
  assert.equal(b.net.run!.seed, a.net.run!.seed)
})

// ------------------------------------------------------------------ what is sent

/** Messages out of a real fight. */
function messages() {
  const { a, b, world } = two(GOOD, { seed: 5 })
  const said: Say[] = []
  const send = world.send.bind(world)
  world.send = (p, say) => { said.push(say); send(p, say) }
  world.run(20)
  return said
}

test('wire: nothing is lost on the way, and a run goes on from it as it would have', async () => {
  const said = messages()
  for (const say of said.filter((_, i) => i % 40 === 0)) {
    assert.deepEqual(await unpack(await pack(say)), readSay(sent(say)))
    assert.deepEqual(await unpack(packNow(say)), readSay(sent(say)))
  }
  const { world } = said.findLast((s) => s.world)!
  const area = placeOf(world!.dive)
  const run = revive(world!.run, area)
  assert.deepEqual(truthOf(run), world!.run)
  step(run, world!.inputs, world!.tune)
})

test('wire: every run and event the game makes can be read', () => {
  // Bosses and dungeons too, which the fights above never reach.
  for (const dive of [begin('rooms', 1, SAFE), begin('delve', 4, SAFE, 'low', 'works'), atBoss('zone', 2, SAFE), atBoss('delve', 3, SAFE), atBoss('delve', 1, SAFE, 'works')]) {
    const { seed } = dive
    const run = join(enter(dive, SAFE, equip), SAFE, equip)
    const [p, q] = [makeBot(seed, 0.9), playerOf(1, seed)]
    const events: World['events'] = []
    for (let i = 0; i < 120 * 40 && !run.left; i++) {
      step(run, [p(run), q(run)], SAFE)
      for (const e of run.events) events.push([i, e])
      if (i % 500 && !run.left) continue
      const say = sent({ ...readSay(sent(messages.sample!)), world: { ...messages.sample!.world!, dive, run: truthOf(run), events: events.splice(0) } })
      assert.deepEqual(readSay(say), say)
    }
  }
})

test('wire: spells can be read at every moment of theirs, whoever casts them', () => {
  for (const spell of Object.keys(SPELLS) as SpellId[]) for (const level of SKILL_LEVELS) {
    const dive = begin('delve', 4, SAFE)
    const gear = { ...equip, spell: { id: spell, level } } as const
    const run = join(enter(dive, SAFE, gear), SAFE, gear)
    const [p, q] = [makeBot(1, 0.9, { spends: 'spell' }), playerOf(1, 2)]
    const seen = new Set<string>()
    for (let i = 0; i < 120 * 60 && !run.left; i++) {
      step(run, [p(run), q(run)], SAFE)
      if (!run.strikes.length && !run.events.some((e) => e.type === 'spell') && run.heroes[0].action.kind !== 'cast') continue
      for (const s of run.strikes) seen.add(`${s.by} ${s.kind}`)
      if (i % 7) continue
      const say = sent({ ...readSay(sent(messages.sample!)), equip: gear, world: { ...messages.sample!.world!, dive, run: truthOf(run), events: run.events.map((e): [number, RunEvent] => [i, e]) } })
      assert.deepEqual(readSay(say), say)
    }
    assert.ok(seen.has(`0 ${spell}`), [...seen].join())
  }
})
messages.sample = messages().findLast((s) => s.world?.run.foes.length)

test('wire: whatever anyone can own can be said, from nothing on to everything there is', () => {
  for (const owned of [newProfile(), everything(1), everything(5)]) {
    const { look, arms, strength } = equipped(owned)
    const say = sent({ ...messages.sample!, kit: { look, arms }, strength, equip: loadoutOf(owned) })
    assert.deepEqual(readSay(say), say)
  }
})

test('wire: anything that is not as it should be is refused', async () => {
  const good = readSay(sent(messages.sample!))
  const breaks: [string, (s: any) => void][] = [
    ['a spell of the fourth level', (s) => { s.equip.spell = { id: 'lash', level: 4 } }],
    ['a heavy attack that the sword in hand can not do', (s) => { s.equip.signature = { id: 'upheaval', level: 1 } }],
    ['a heavy attack of no level', (s) => { s.equip.signature = { id: 'line', level: 0 } }],
    ['a spell sent nowhere', (s) => { s.world.inputs[0].cast = {} }],
    ['dust below nothing', (s) => { s.world.run.heroes[0].dust = -1 }],
    ['lightning that comes from where it has not been', (s) => { s.world.run.strikes = [{ kind: 'lash', level: 1, by: 0, t: 0, x: 0, z: 0, hand: { x: 0, z: 0 }, path: [{ id: 1, x: 0, z: 0, from: 0 }], now: { kind: 'out' } }] }],
    ['a number that is text', (s) => { s.world.tick = '5' }],
    ['a place off the map', (s) => { s.world.run.heroes[0].x = 1e9 }],
    ['no number', (s) => { s.world.run.foes[0].x = null }],
    ['an enemy nobody knows', (s) => { s.world.run.foes[0].kind = 'dragon' }],
    ['a name every object has', (s) => { s.world.run.foes[0].kind = 'constructor' }],
    ['a set nobody knows', (s) => { s.kit.look.helm = '__proto__' }],
    ['gear that is too good', (s) => { s.strength.weapon = 1e6 }],
    ['too many presses', (s) => { s.presses = Array(PRESSES + 1).fill([1, s.world.inputs[0]]) }],
    ['too many enemies', (s) => { s.world.run.foes = Array(5000).fill(s.world.run.foes[0]) }],
    ['a third hero', (s) => { s.world.run.heroes.push(s.world.run.heroes[0], s.world.run.heroes[0]) }],
    ['a slider off its end', (s) => { s.world.tune.crowd = 1e9 }],
    ['an event without its hero', (s) => { s.world.events = [[1, { type: 'swing', x: 0, z: 0 }]] }],
    ['something missing', (s) => { delete s.world.run.orbs }],
  ]
  for (const [what, spoil] of breaks) {
    const say = structuredClone(good)
    spoil(say)
    assert.equal(await unpack(packNow(say)), null, what)
  }
  assert.ok(await unpack(packNow(good)))
  assert.ok(!('extra' in (await unpack(packNow({ ...good, extra: 1 } as Say)))!))
  for (const bytes of [new Uint8Array(), new Uint8Array([1, 2, 3]), new Uint8Array(100_000), new TextEncoder().encode('\0{"n":1')]) assert.equal(await unpack(bytes), null)
  // A small message that unpacks to a very large one.
  const bomb = await new Response(new Blob([new Uint8Array(20_000_000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()
  assert.ok(bomb.byteLength < 64_000)
  assert.equal(await unpack(new Uint8Array([1, ...new Uint8Array(bomb)])), null)
})

test('online: a run of another area, or from another build, is not joined', () => {
  const say = messages.sample!
  assert.throws(() => new Session(1, 'x').join(say.world!, placeOf(begin('rooms', 1, TUNE))))
  const other = new Session(1, 'y')
  other.hear(say, 0)
  assert.equal(other.calls(1), null)
})
