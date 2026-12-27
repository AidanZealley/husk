import assert from 'node:assert/strict'
import { test } from 'node:test'
import { equipped } from '../src/profile/profile.ts'
import { madeFor } from '../src/profile/ready.ts'
import { type Area, cellAt, middle, type Plan, type Wave } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, onward } from '../src/sim/dive.ts'
import { specOf } from '../src/sim/foes.ts'
import { asleep } from '../src/sim/horde.ts'
import { dist, type Vec } from '../src/sim/math.ts'
import { DEEP, type DiveId, ROOMS, ZONE } from '../src/sim/places.ts'
import { type FoeKind, type Input, newRun, type Run, STEP } from '../src/sim/run.ts'
import { contain, stops, walk } from '../src/sim/space.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const AREAS = [...ROOMS, ZONE]
const planOf = (a: Area) => a.shape as Plan
const floor = (a: Area) => planOf(a).solid.flatMap((s, i) => (s ? [] : [middle(planOf(a), i)]))
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...o })
/** An area with nobody in it but one enemy, already awake. */
function hunt(area: Area, kind: FoeKind, from: Vec, to: Vec, elite?: true): Run {
  const run = newRun({ ...area, groups: [], exits: [], orbs: [] }, 1, tune)
  Object.assign(run.heroes[0], to, { hp: 1e9 })
  run.foes = [{ ...from, id: 1, group: 0, kind, elite, vx: 0, vz: 0, facing: 0, hp: 1e9, full: 1e9, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 } }]
  return run
}

test('every plan is walled in, and all of its floor can be reached', () => {
  for (const a of AREAS) {
    const { cols, rows, solid } = planOf(a)
    solid.forEach((s, i) => { if (!(i % cols) || i % cols === cols - 1 || i < cols || i >= cols * (rows - 1)) assert.ok(s, `${a.id} is open at its edge`) })
    for (const p of floor(a)) assert.ok(walk(a, p, a.start) < Infinity, `${a.id} has floor nobody can reach`)
  }
})

test('every door leads somewhere, and every way down ends', () => {
  for (const rooms of Object.values(DEEP)) for (const [i, a] of rooms.entries()) assert.deepEqual(a.exits.map((e) => e.to), [rooms[i + 1]?.id ?? null])
  const ids = ROOMS.map((r) => r.id)
  for (const a of AREAS) for (const e of a.exits) assert.ok(e.to === null || ids.indexOf(e.to) > ids.indexOf(a.id), `${a.id} leads to ${e.to}`)
})

test('the rooms and the zone hold the same enemies', () => {
  const all = (areas: Area[]) => areas.flatMap((a) => a.groups.flatMap((g) => g.waves as Wave[])).map((w) => JSON.stringify(w)).sort()
  assert.deepEqual(all(ROOMS), all([ZONE]))
})

test('nothing ends up inside a wall, wherever it is thrown', () => {
  for (const a of AREAS) {
    const { cols, rows } = planOf(a)
    for (let i = 0; i < 4000; i++) {
      const p = { x: (Math.sin(i * 12.9) * cols) / 1.4, z: (Math.sin(i * 78.2) * rows) / 1.4 }
      contain(p, 0.4, a)
      assert.ok(!stops(a, p), `${a.id} ${p.x} ${p.z}`)
    }
  }
})

test('every kind of enemy finds its way round walls to the hero', () => {
  const kinds: [FoeKind, true?][] = [['husk'], ['mite'], ['acolyte'], ['choir'], ['ram'], ['bloat'], ['bulwark'], ['brute'], ['brute', true]]
  const cells = floor(ZONE)
  for (const [n, [kind, elite]] of kinds.entries())
    for (let i = n; i < cells.length; i += 173) {
      const from = cells[i]
      const to = cells.find((c) => { const w = walk(ZONE, from, c); return w > 15 && w < 25 && dist(from, c) < w }) ?? ZONE.start
      if (walk(ZONE, from, to) > 25) continue
      const run = hunt(ZONE, kind, from, to, elite)
      const near = specOf({ kind, elite }).range + 1
      let there = false
      for (let s = 0; s < 40 / STEP && !there; s++) { step(run, [idle()], tune); there = dist(run.foes[0], run.heroes[0]) < near }
      assert.ok(there, `${kind} from ${from.x},${from.z} to ${to.x},${to.z} is stuck at ${run.foes[0].x},${run.foes[0].z}`)
    }
})

test('a group sleeps until the hero is near, then wakes as one', () => {
  const run = newRun(ZONE, 1, tune)
  const f = () => run.foes.filter((o) => o.group === 0)
  step(run, [idle()], tune)
  assert.equal(run.groups[0].kind, 'asleep')
  const before = f().map(({ x, z }) => [x, z])
  for (let i = 0; i < 2 / STEP; i++) step(run, [idle()], tune)
  assert.deepEqual(f().map(({ x, z }) => [x, z]), before, 'nobody stirs')
  Object.assign(run.heroes[0], { x: f()[0].x + 5, z: f()[0].z })
  step(run, [idle()], tune)
  assert.equal(run.groups[0].kind, 'awake')
  assert.ok(f().every((o) => !asleep(run, o)))
  assert.ok(run.groups.some((g) => g.kind === 'waiting'), 'the far end of the zone is not there yet')
})

test('a shot from out of sight wakes a sleeping group', () => {
  const run = newRun(ZONE, 1, tune)
  step(run, [idle()], tune)
  const [f] = run.foes
  run.shots.push({ id: 999, x: f.x, z: f.z, vx: 0.01, vz: 0, life: 1, from: 'pistol', hit: [] })
  step(run, [idle()], tune)
  assert.equal(run.groups[f.group].kind, 'awake')
})

test('a door opens only when the room is clear, and going through it ends the run', () => {
  const run = newRun(ROOMS[0], 1, tune)
  const [door] = run.area.exits
  Object.assign(run.heroes[0], door.at, { hp: 1e9 })
  for (let i = 0; i < 1 / STEP; i++) { Object.assign(run.heroes[0], door.at); step(run, [idle({ use: true })], tune) }
  assert.equal(run.left, null)
  run.foes = []
  run.groups[0] = { kind: 'clear' }
  Object.assign(run.heroes[0], door.at)
  step(run, [idle()], tune)
  assert.equal(run.left, null, 'standing at it is not enough')
  step(run, [idle({ use: true })], tune)
  assert.equal(run.left, door)
  const then = structuredClone({ ...run, events: [] })
  step(run, [idle({ attack: true })], tune)
  assert.deepEqual({ ...run }, then, 'nothing happens after leaving')
})

test('the fallen stand up at the start, and the living cannot', () => {
  const run = newRun(ROOMS[0], 1, tune)
  run.heroes[0].x -= 3
  const { x } = run.heroes[0]
  step(run, [idle({ rise: true })], tune)
  assert.equal(run.heroes[0].x, x)
  run.heroes[0].action = { kind: 'dead', t: 0 }
  step(run, [idle({ rise: true })], tune)
  assert.equal(run.heroes[0].x, run.area.start.x)
  assert.equal(run.heroes[0].hp, tune.health)
})

function play(id: DiveId, seed: number) {
  // Nobody gets past the Doorkeeper in nothing.
  const { strength } = equipped(madeFor('crypt', 4))
  const bot = makeBot(seed, 0.9)
  const ends = []
  for (let dive = begin(id, seed, tune) as ReturnType<typeof onward>; dive;) {
    const run = enter(dive, tune)
    for (let i = 0; i < (15 * 60) / STEP && !run.left; i++) {
      step(run, [{ ...bot(run), rise: true, strength }], tune)
      if (i % 120 === 0) for (const o of [run.heroes[0], ...run.foes]) assert.ok(!planOf(run.area).solid[cellAt(planOf(run.area), o)], `${run.area.id}: in a wall at ${o.x},${o.z}`)
    }
    assert.ok(run.left, `${run.area.id} was never finished`)
    ends.push([run.area.id, run.time, run.kills, run.heroes[0].hp, run.heroes[0].x])
    dive = onward(dive, run)
  }
  return ends
}
for (const id of ['rooms', 'zone'] as const)
  test(`a bot gets to the end of the ${id}, the same way every time`, () => {
    const a = play(id, 4)
    assert.deepEqual(play(id, 4), a)
    assert.equal(a.length, id === 'rooms' ? 5 : 1)
  })
