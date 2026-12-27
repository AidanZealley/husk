import assert from 'node:assert/strict'
import { test } from 'node:test'
import { across, down, landmarks, localMap } from '../src/app/minimap.ts'
import { read } from '../src/app/save.ts'
import { world } from '../src/app/pad.ts'
import { sent } from '../src/net/wire.ts'
import { apply, diveOf, newProfile } from '../src/profile/profile.ts'
import { Fog } from '../src/render/fog.ts'
import { cellAt, draw, middle } from '../src/sim/area.ts'
import { begin, enter, mark, onward } from '../src/sim/dive.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
test('the map agrees with both sticks on which way is right and up', () => {
  const right = world(1, 0), up = world(0, 1)
  assert.ok(across(right) > 0 && down(right) === 0)
  assert.ok(down(up) < 0 && across(up) === 0)
})

test('both heroes uncover the same map once, with walls blocking the floor behind them', () => {
  const area = draw('test', 'Test', `
    ##############
    #...#........#
    #.S.#....+...#
    #...#........#
    ##############`, { groups: {}, exits: {} })
  const plan = area.shape
  assert.ok(plan.kind === 'plan')
  const fog = new Fog()
  fog.enter(plan, plan.solid)
  const painted: number[] = []
  fog.chart(i => painted.push(i))
  fog.follow([area.start], 0.1)
  assert.ok(fog.shows(area.start))
  assert.ok(fog.shows(middle(plan, cellAt(plan, area.start) + 2)))
  assert.ok(!fog.shows(area.orbs[0]))
  fog.follow([area.start, area.orbs[0]], 0.1)
  assert.ok(fog.shows(area.orbs[0]))
  assert.equal(new Set(painted).size, painted.length)
  const bits = fog.snapshot()
  fog.enter(plan, plan.solid)
  fog.restore('!'.repeat(bits.length))
  assert.ok(!fog.shows(area.start))
  fog.restore(bits)
  const again: number[] = []
  fog.chart(i => again.push(i))
  assert.deepEqual(again, painted.sort((a, b) => a - b))
  for (const cell of again) assert.equal(fog.uniforms.uFog.value.image.data![cell], 255)
})

test('a dungeon keeps the map above it through a save and a return, locally on each page', () => {
  const dive = begin('delve', 1, tune)
  const run = enter(dive, tune)
  const plan = run.area.shape
  assert.ok(plan.kind === 'plan')
  const fog = new Fog()
  fog.enter(plan, plan.solid)
  fog.follow(run.heroes, 0.1)
  const bits = fog.snapshot()
  run.left = 'down'
  let below = onward(dive, run, 0, bits)!
  assert.equal(below.where.kept, null)
  assert.equal(JSON.stringify(sent(below)).includes('explored'), false)
  assert.deepEqual(localMap(sent(below), dive, bits).dive, below)
  const room = enter(below, tune)
  below = mark(below, room, tune, 0, 'room')
  assert.equal(localMap(sent(below), below).rejoining, 'room')
  const profile = apply(newProfile(), { type: 'begin', dive: below })
  const saved = read(JSON.stringify({ version: 11, profile }))!
  let back = diveOf(saved)!.at
  assert.equal(back.where.kept?.explored, 'room')
  while (back.where.kind === 'dungeon') {
    const r = enter(back, tune)
    r.left = r.area.exits[0]
    back = onward(back, r)!
    assert.deepEqual(localMap(sent(back), below).dive, back)
  }
  assert.equal(back.where.kept?.explored, bits)
  assert.equal(localMap(sent(back), { ...below, seed: 2 }).dive.where.kept?.explored, undefined)
})

test('unseen landmarks and guarded or taken finds stay off the map', () => {
  const r = enter(begin('delve', 1, tune), tune)
  const marks = (visible: boolean) => {
    const ids: string[] = []
    landmarks(r, r.heroes[0], () => visible, kind => ids.push(kind))
    return ids
  }
  assert.deepEqual(marks(false), [])
  const ids = marks(true)
  assert.ok(ids.includes('camp') && ids.includes('pit') && (ids.includes('deeper') || ids.includes('home') || ids.includes('next')))
  assert.equal(ids.filter(id => id === 'find').length, 1)
  r.groups[0] = { kind: 'clear' }
  for (const f of r.finds) if (f.now.kind === 'lying') f.now = { kind: 'taken' }
  assert.ok(marks(true).includes('clear') && !marks(true).includes('find'))
})
