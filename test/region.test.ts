import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Area, denOf, lastOf, type Plan } from '../src/sim/area.ts'
import { atBoss, begin, enter, findsOf, isBeaten, isDive, placeOf } from '../src/sim/dive.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { dist } from '../src/sim/math.ts'
import { deepFrom } from '../src/sim/places.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { MATERIALS } from '../src/profile/economy.ts'
import { TROVES } from '../src/sim/loot.ts'
import { type FoeKind, type Input, newRun, STEP } from '../src/sim/run.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { KEEPER } from '../src/sim/lineups.ts'
import { inMire } from '../src/sim/space.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...o })
/** Open floor with mire over everything east of its middle. */
const plan = OPEN.shape as Plan
const BOG: Area = { ...OPEN, groups: [], shape: { ...plan, mire: plan.solid.map((s, i) => !s && i % plan.cols >= plan.cols / 2) } }
function meet(kind: FoeKind, from: { x: number; z: number }, to: { x: number; z: number }, facing = 0) {
  const run = newRun(BOG, 1, tune)
  Object.assign(run.heroes[0], to, { hp: 1e9 })
  run.foes = [{ ...from, id: 1, group: 0, kind, vx: 0, vz: 0, facing, hp: 1e9, full: 1e9, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 } }]
  return run
}

test('mire slows whoever walks in it, hero or enemy, and a dash goes straight over it', () => {
  /** How far the hero gets in a second. */
  const goes = (x: number, dash: boolean) => {
    const run = newRun(BOG, 1, tune)
    Object.assign(run.heroes[0], { x, z: -10 })
    for (let i = 0; i < (dash ? 0.15 : 1) / STEP; i++) step(run, [idle({ move: { x: 0, z: 1 }, dash: dash && i === 0 })], tune)
    return run.heroes[0].z + 10
  }
  assert.ok(goes(10, false) < goes(-10, false) * (tune.mire + 0.1))
  assert.ok(Math.abs(goes(10, true) - goes(-10, true)) < 0.05)
  const hunts = (x: number) => { const run = meet('husk', { x, z: -10 }, { x, z: 12 }); for (let i = 0; i < 1.5 / STEP; i++) step(run, [idle()], tune); return run.foes[0].z + 10 }
  assert.ok(hunts(10) < hunts(-10) * (tune.mire + 0.15))
})

test('the water of the Crypt arena is mire, clear of its pillars and of where anyone begins', () => {
  const { shape, start } = ARENAS.crypt
  assert.ok(shape.kind === 'hall' && shape.pools!.length > 2)
  for (const p of shape.pools!) {
    assert.ok(inMire(ARENAS.crypt, p) && !inMire(ARENAS.crypt, { x: p.x + p.r + 0.1, z: p.z }))
    assert.ok(Math.hypot(p.x, p.z) + p.r < shape.radius && dist(p, start) > p.r + 1)
    for (const b of shape.blockers) assert.ok(dist(p, b) > p.r + b.r, 'a pillar in the water')
  }
})

test('a flooded room of a dungeon has water wherever its floor has, with dry ways to the fight and the door', () => {
  for (const [floor, wet] of [[0, true], [1, true], [2, false]] as const) for (let seed = 1; seed < 9; seed++) {
    const rooms = deepFrom(seed, REGIONS.crypt.floors[floor].grade!, 'crypt', floor)
    for (const room of rooms) {
      const plan = room.shape as Plan
      assert.equal(!!plan.mire, wet && room.kind === 'flooded', `${room.id} ${room.kind}`)
      for (const at of [room.start, room.groups[0].at, room.exits[0].at]) assert.ok(!inMire(room, at))
    }
  }
})

test('a charge that runs into mire sticks there, and none begins in it', () => {
  const run = meet('ram', { x: -5, z: 0 }, { x: 4, z: 0 }, Math.PI / 2)
  let stuck = false
  for (let i = 0; i < 5 / STEP && !stuck; i++) { step(run, [idle()], tune); stuck = run.foes[0].action.kind === 'stuck' }
  assert.ok(stuck && inMire(run.area, run.foes[0]) && run.foes[0].x < 2, `${run.foes[0].x}`)
  const deep = meet('ram', { x: 8, z: 0 }, { x: 14, z: 0 }, Math.PI / 2)
  for (let i = 0; i < 1 / STEP; i++) { step(deep, [idle()], tune); assert.equal(deep.foes[0].action.kind, 'move') }
})

test('the second region ends with the stag alone, and beating it and whoever it called opens the way home', () => {
  for (const seed of [1, 2, 3]) {
    const dive = begin('delve', seed, tune, 'low', 'works')
    const run = enter(dive, tune)
    const last = lastOf(run.area).at(-1)!
    assert.deepEqual(run.area.exits.map((e) => [e.to, e.needs]), [[null, [last]]])
    assert.deepEqual(run.area.groups[last].waves, KEEPER)
    run.groups = run.groups.map((g, i) => (i === last ? g : { kind: 'clear' }))
    // Near enough for it to notice.
    const { x, z, facing } = denOf(run.area)!
    Object.assign(run.heroes[0], { x: x + Math.sin(facing) * 8, z: z + Math.cos(facing) * 8 })
    const called: number[] = []
    const seen = new Set<string>()
    for (let i = 0; i < 60 / STEP && !isBeaten(dive, run); i++) {
      run.heroes[0].hp = 1e9
      step(run, [idle()], tune)
      for (const f of run.foes) { seen.add(f.kind); if (f.kind !== 'stag') assert.equal(f.group, last) }
      const [stag] = run.foes.filter((f) => f.kind === 'stag')
      if (stag && 'attack' in stag.action && stag.action.attack === 'call' && stag.action.kind === 'recover') called.push(run.foes.length - 1)
      // It has had its say, and its last blow comes.
      if (called.length > 60 && stag?.hp > 0) hurtFoe(run, stag, { x: 0, z: 1 }, 1e6, 0, 0, 'cut', tune)
    }
    assert.ok(seen.has('stag') && called.some((n) => n > 1), [...seen].join())
    assert.deepEqual(run.foes.map((f) => f.kind), [])
    assert.ok(isBeaten(dive, run), `seed ${seed}`)
  }
})

test('the last fight can be tried by itself', () => {
  const dive = atBoss('delve', 4, tune, 'works')
  assert.ok(isDive(JSON.parse(JSON.stringify(dive))))
  const run = enter(dive, tune)
  assert.deepEqual(run.groups.flatMap((g, i) => (g.kind === 'clear' ? [] : [i])), lastOf(run.area))
  assert.ok(!isBeaten(dive, run))
})

test('the second region holds its own things and is drawn as its own place, above and below', () => {
  const dive = begin('delve', 5, tune, 'middle', 'works')
  assert.equal(placeOf(dive).world, 'wilds-zone')
  const own: string[] = [...TROVES.hound, ...TROVES.houndArms, ...MATERIALS]
  const all = Object.values(findsOf(dive)).flat()
  assert.ok(all.length > 10 && all.every((f) => own.includes(f.item)), all.map((f) => f.item).join())
})
