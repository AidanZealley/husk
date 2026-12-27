import assert from 'node:assert/strict'
import { test } from 'node:test'
import { read } from '../src/app/save.ts'
import { equipped, apply, diveOf, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { madeFor } from '../src/profile/ready.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, type Dive, enter, findsOf, isDive, inDungeon, mark, onward } from '../src/sim/dive.ts'
import { DUNGEONS, GRADES } from '../src/sim/dungeon.ts'
import { TROVES } from '../src/sim/loot.ts'
import { DEEP, type DiveId, DIVES, placesOf } from '../src/sim/places.ts'
import { dist } from '../src/sim/math.ts'
import type { Input, Run } from '../src/sim/run.ts'
import { STEP } from '../src/sim/run.ts'
import { HOLD, step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const wait = (run: Run, seconds: number, input = idle()) => { for (let i = 0; i < seconds / STEP; i++) step(run, [input], tune) }
/** Through storage and back, as closing the page does. */
const stored = (dive: Dive) => diveOf(read(JSON.stringify({ version: 9, profile: { ...newProfile(), now: { kind: 'dive', at: dive, found: [] } } }))!)!.at
/** What `partway` counts as already picked up. */
const had = (run: Run) => run.finds.filter((f) => f.now.kind === 'taken')
const lying = (run: Run) => run.finds.flatMap(({ now }, n) => (now.kind === 'lying' ? [{ n, x: now.x, z: now.z }] : []))
const clear = (run: Run) => run.groups.map((g) => g.kind === 'clear')
const floor = (run: Run) => ({ clear: clear(run), lying: lying(run), orbs: run.orbs.map(({ x, z, rests }) => ({ x, z, rests: !!rests })), taken: run.finds.map((f) => f.now.kind === 'taken') })

/** The zone part of the way through: every camp near the way down beaten, their finds and some health left lying, and the hero at the way down. */
function partway(seed = 3) {
  const dive = begin('zone', seed, tune, 'middle')
  const run = enter(dive, tune)
  run.groups = run.area.groups.map((g, i) => (i === 0 || dist(g.at, run.area.pit!) < 24 ? { kind: 'clear' } : { kind: 'waiting' }))
  for (const f of run.finds) if (run.groups[f.after!]?.kind === 'clear') f.now = { kind: 'taken' }
  run.finds[0].now = { kind: 'lying', x: run.area.start.x - 9, z: run.area.start.z, vx: 0, vz: 0, t: 5 }
  run.orbs = [...run.orbs.slice(3), { id: 99, x: run.area.start.x, z: run.area.start.z, t: 3 }]
  Object.assign(run.heroes[0], { x: run.area.pit!.x + 1, z: run.area.pit!.z, hp: 61, ammo: 5 })
  run.nextId = 100
  run.time = 80
  return { dive, run }
}
/** Beats every room of a dungeon without a fight, and gives back what was found and the dive after it. */
function conquer(dive: Dive) {
  const found: string[] = []
  while (inDungeon(dive)) {
    const run = enter(dive, tune)
    run.groups[0] = { kind: 'clear' }
    for (let i = 0; i < 20 / STEP && !run.left; i++) {
      if (i > 5 / STEP) Object.assign(run.heroes[0], run.area.exits[0].at)
      step(run, [idle({ use: i > 5 / STEP })], tune)
      for (const e of run.events) if (e.type === 'find') found.push(e.id)
    }
    dive = onward(dive, run)!
  }
  return { dive, found }
}

test('the same seed always gives the same prize, of the class its entrance shows', () => {
  for (const grade of GRADES) {
    const { stuff, splinters, temper: [least, most] } = DUNGEONS[grade]
    const seen = new Set<string>()
    let paid = 0
    for (let seed = 1; seed < 60; seed++) {
      const of = (g = grade) => findsOf({ id: 'zone', region: 'crypt', seed, grade: g, floor: 0 })
      const last = DEEP[grade].at(-1)!.id
      const [prize, ...more] = of()[last]
      assert.deepEqual(of(), of())
      assert.deepEqual(more.filter((f) => f.item !== 'trophies').map((f) => [f.item, f.n]), splinters ? [['splinters', splinters]] : [], 'splinters lie beside the prize, and never instead of it')
      const dive = begin('zone', seed, tune, grade)
      assert.equal(enter(dive, tune).pit!.stuff, !!prize.n, 'the sign says which kind')
      assert.ok(DEEP[grade].slice(0, -1).flatMap((a) => of()[a.id]).every((f) => f.item === 'trophies'))
      assert.deepEqual(of().zone, of('low').zone, 'what lies above is the same whatever the grade')
      if (prize.n) { paid++; assert.deepEqual([prize.item, prize.n], [stuff!.item, stuff!.n]); continue }
      assert.ok((TROVES.leather as readonly string[]).includes(prize.item))
      assert.ok((prize.temper ?? 1) >= least && (prize.temper ?? 1) <= most)
      assert.ok(!of().zone.some((f) => f.item === prize.item), 'nothing the zone above has too')
      seen.add(`${prize.item} ${prize.temper ?? 1}`)
    }
    assert.ok(seen.size > 4, `${grade}: ${[...seen]}`)
    assert.ok(stuff ? paid > 18 && paid < 42 : !paid, `${grade} pays in materials ${paid} times in 59`)
  }
})

test('going down takes a held choice, close by and with no fight going on', () => {
  const at = () => partway().run
  const held = at()
  wait(held, HOLD / 2, idle({ use: true }))
  wait(held, STEP)
  wait(held, HOLD / 2, idle({ use: true }))
  assert.equal(held.left, null, 'letting go starts it again')
  wait(held, HOLD, idle({ use: true, move: { x: 0, z: 0 } }))
  assert.equal(held.left, 'down')
  const pressed = at()
  wait(pressed, 1, idle({ attack: true, shoot: true, dash: true }))
  assert.equal(pressed.left, null, 'fighting on top of it does nothing')
  const far = at()
  far.heroes[0].x += 4
  wait(far, 1, idle({ use: true }))
  assert.equal(far.left, null)
  const chased = at()
  chased.groups[1] = { kind: 'lull', wave: 1, t: 9 }
  wait(chased, 1, idle({ use: true }))
  assert.equal(chased.left, null, 'it is no way out of a fight')
})

test('coming back up gives the zone as it was left, with the way down spent and the prize in hand', () => {
  const { dive, run } = partway()
  const before = floor(run)
  wait(run, HOLD + 0.1, idle({ use: true }))
  assert.deepEqual(floor(run), before)
  const down = stored(onward(dive, run)!)
  assert.deepEqual([down.where.kind, down.hp, down.ammo], ['dungeon', 61, 5])
  assert.equal(enter(down, tune).heroes[0].hp, 61, 'with the health there was')
  const { dive: up, found } = conquer(down)
  const prize = findsOf(dive)['middle-3'][0].id
  assert.deepEqual(found.filter((id) => !id.includes('trophies')), [prize])
  const back = enter(stored(up), tune, undefined, [...had(run), { id: prize }])
  assert.deepEqual(floor(back), before)
  assert.deepEqual([back.heroes[0].x, back.heroes[0].z], [run.heroes[0].x, run.heroes[0].z])
  assert.equal(back.pit!.now.kind, 'spent')
  assert.ok(up.time > 80 && up.where.kind === 'delve')
  wait(back, 1, idle({ use: true }))
  assert.equal(back.left, null, 'nobody goes down twice')
})

test('a camp sleeps in the same places after coming back, and still does not notice', () => {
  const dive = begin('zone', 3, tune)
  const run = enter(dive, tune)
  Object.assign(run.heroes[0], { x: run.area.groups[8].at.x + 12, z: run.area.groups[8].at.z })
  const near = (r: Run) => { wait(r, 0.5); return r.foes.map(({ kind, group, x, z }) => [group, kind, x, z]).sort() }
  const before = near(run)
  assert.ok(before.length)
  run.rng = 99 // whatever else was rolled since
  const back = enter(stored(mark(dive, run, tune)), tune)
  assert.deepEqual(near(back), before)
  assert.deepEqual(back.groups, run.groups)
})

test('closing the page in the zone keeps what is beaten, and gives nothing back', () => {
  const { dive, run } = partway()
  const quiet = enter(stored(mark(dive, run, tune)), tune, undefined, had(run))
  assert.deepEqual([floor(quiet), quiet.heroes[0].hp, quiet.heroes[0].x], [floor(run), 61, run.heroes[0].x])
  assert.equal(quiet.pit!.now.kind, 'open')

  // A fight that goes badly, then well, and is not over.
  const camp = run.area.groups.findIndex((_, i) => run.groups[i].kind === 'waiting')
  run.groups[camp] = { kind: 'awake', wave: 1 }
  run.foes = [{ id: 100, group: camp, kind: 'brute', x: run.area.start.x, z: run.area.start.z, vx: 0, vz: 0, facing: 0, hp: 9, full: 9, flash: 0, held: 0, quarry: 0, wait: 99, phase: 0, action: { kind: 'move', t: 0 } }]
  const from = { x: run.heroes[0].x, z: run.heroes[0].z }
  wait(run, 2 * STEP)
  run.heroes[0].hp = 20
  wait(run, 2 * STEP)
  Object.assign(run.heroes[0], { hp: 75, x: run.heroes[0].x + 2 })
  run.nextId = 200
  run.orbs.push({ id: 150, x: run.heroes[0].x + 5, z: run.heroes[0].z, t: 1 })
  wait(run, 2 * STEP)
  const back = enter(stored(mark(dive, run, tune)), tune)
  assert.equal(back.heroes[0].hp, 20, 'the least there was')
  assert.deepEqual([back.heroes[0].x, back.heroes[0].z], [from.x, from.z], 'where the fight began')
  assert.equal(back.groups[camp].kind, 'waiting', 'and the fight starts again')
  assert.deepEqual(floor(back).orbs, floor(quiet).orbs, 'without the health it dropped')
  assert.deepEqual(clear(back), clear(quiet))
})

test('closing the page in a dungeon starts its room again, with the least health there was', () => {
  const { dive, run } = partway()
  wait(run, HOLD + 0.1, idle({ use: true }))
  const down = onward(dive, run)!
  const room = enter(down, tune)
  room.heroes[0].hp = 1e6
  const bot = makeBot(1, 0.9)
  for (let i = 0; i < 8 / STEP; i++) step(room, [bot(room)], tune)
  assert.equal(room.groups[0].kind, 'awake')
  // Safe for that moment, so that nothing takes them any lower.
  Object.assign(room.heroes[0], { hp: 5, safe: 1 })
  wait(room, STEP)
  room.heroes[0].hp = 90
  const at = stored(mark(down, room, tune))
  const again = enter(at, tune)
  assert.deepEqual([again.area.id, again.groups[0].kind, again.foes.length, again.heroes[0].hp], ['middle-1', 'waiting', 0, 5])
  assert.deepEqual(at.where.kind === 'dungeon' && at.where.above, down.where.kind === 'dungeon' && down.where.above, 'the zone waits unchanged')
  assert.ok(inDungeon(at))
})

test('closing the page after a fall in the zone is the same as standing up', () => {
  const { dive, run } = partway()
  run.heroes[0].action = { kind: 'dead', t: 0 }
  run.heroes[0].hp = 0
  const back = enter(stored(mark(dive, run, tune)), tune)
  wait(run, STEP, idle({ rise: true }))
  assert.deepEqual([back.heroes[0].hp, back.heroes[0].x, clear(back)], [run.heroes[0].hp, run.heroes[0].x, clear(run)])
})

test('falling in a dungeon hands over what was won, and the dive cannot be carried on', () => {
  const { dive, run } = partway()
  wait(run, HOLD + 0.1, idle({ use: true }))
  let down = onward(dive, run)!
  let p = apply(newProfile(), { type: 'begin', dive })
  const above = { id: findsOf(dive).zone[0].id, item: findsOf(dive).zone[0].item as never }
  p = apply(p, { type: 'find', find: above })
  down = { ...down, where: { ...down.where, path: ['middle-1', 'middle-2', 'middle-3'] } }
  const last = enter(down, tune)
  last.groups[0] = { kind: 'clear' }
  wait(last, 3 * STEP)
  assert.equal(last.finds[0].now.kind, 'lying')
  last.finds = last.finds.slice(0, 1)
  last.heroes[0].held = 0
  last.heroes[0].action = { kind: 'dead', t: 0 }
  step(last, [idle()], tune)
  for (const e of last.events) if (e.type === 'find') p = apply(p, { type: 'find', find: { id: e.id, item: e.item as never, temper: e.temper } })
  p = apply(p, { type: 'end' })
  assert.equal(diveOf(p), null)
  assert.equal(p.past.at(-1)!.found.length, 2)
  assert.equal(diveOf(apply(p, { type: 'enter', dive: down })), null, 'nothing written later brings it back')
})

test('a dive out of a save has to fit the places there are', () => {
  const { dive, run } = partway()
  wait(run, HOLD + 0.1, idle({ use: true }))
  const down = onward(dive, run)!
  assert.ok(isDive(down) && isDive(dive) && isDive(mark(dive, run, tune)))
  const zone = { path: ['zone'], kept: null }
  for (const where of [{ ...zone, kind: 'dungeon', above: zone }, { ...zone, kind: 'delve', path: ['middle-1'] }, { ...down.where, path: ['low-1'] }, { ...zone, kind: 'nowhere' }, { ...zone, kind: 'delve', kept: { at: { x: 0, z: 0 }, clear: [99], orbs: [], lying: [] } }])
    assert.ok(!isDive({ ...dive, where } as unknown as Dive), JSON.stringify(where))
  // Every area has a name of its own, and those from a seed say which way of drawing made them, so a dive kept from an older one ends.
  const ids = [...DIVES].flatMap((id) => { const { above, deep } = placesOf({ id, seed: 3, grade: 'low', region: 'crypt', floor: 0 }); return [...above, ...(id === 'rooms' ? [] : deep)] }).map((a) => a.id)
  assert.equal(new Set(ids).size, ids.length)
  const delve = begin('delve', 3, tune)
  assert.ok(isDive(delve))
  assert.ok(!isDive({ ...delve, where: { ...delve.where, path: ['delve-0'] } }))
})

/** A bot plays a whole dive with its dungeon through the profile, as the page does. With `closing`, the page is closed every so many seconds. */
function journey(seed: number, closing = Infinity, id: DiveId = 'zone') {
  const { strength } = equipped(madeFor('crypt', 4))
  let p: Profile = newProfile()
  const tell = (e: ProfileEvent) => { p = JSON.parse(JSON.stringify(apply(p, e))) }
  tell({ type: 'begin', dive: begin(id, seed, tune) })
  const places: string[] = []
  for (let runs = 0; runs < 60; runs++) {
    const { at, found } = diveOf(p)!
    const run = enter(at, tune, undefined, found)
    const beaten = clear(run)
    if (places.at(-1) !== run.area.id) places.push(run.area.id)
    const bot = makeBot(seed, 0.9, { dare: true })
    while (!run.left && run.time < closing) {
      step(run, [{ ...bot(run), strength }], tune)
      run.heroes[0].hp = Math.max(60, run.heroes[0].hp)
      for (const e of run.events) if (e.type === 'find') tell({ type: 'find', find: { id: e.id, item: e.item as never, ...(e.temper && { temper: e.temper }), ...(e.n && { n: e.n }) } })
      assert.ok(run.time < 900, `${run.area.id} was never finished`)
    }
    clear(run).forEach((c, i) => assert.ok(c || !beaten[i]))
    const next = run.left ? onward(at, run) : mark(at, run, tune)
    if (!next) return { found: diveOf(p)!.found, ore: p.ore, places }
    tell({ type: 'enter', dive: next })
  }
  assert.fail('the dive never ended')
}
test('a bot goes down, comes back up and brings everything home, however often the page is closed', () => {
  const all = Object.values(findsOf({ id: 'zone', region: 'crypt', seed: 5, grade: 'low', floor: 0 })).flat().map((f) => f.id).sort()
  // Longer than the boss lasts, because a fight that is not over starts again.
  for (const { found, places, ore } of [journey(5), journey(5, 110)]) {
    assert.deepEqual(places, ['zone', 'low-1', 'low-2', 'low-3', 'zone'])
    assert.deepEqual(found.map((f) => f.id).sort(), all)
    assert.ok(ore > 45)
  }
})
