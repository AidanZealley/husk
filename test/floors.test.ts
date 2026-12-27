import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Exit } from '../src/sim/area.ts'
import { atBoss, begin, type Dive, enter, findsOf, isBeaten, isDive, onward, placeOf } from '../src/sim/dive.ts'
import { PARTS } from '../src/sim/lineups.ts'
import { dealOf, isLast } from '../src/sim/places.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
/** Everyone here beaten, and out by the gate that `wanted` picks. */
function out(dive: Dive, wanted: (e: Exit) => unknown) {
  const run = enter(dive, tune)
  run.groups = run.groups.map(() => ({ kind: 'clear' }))
  run.left = run.area.exits.find(wanted)!
  Object.assign(run.heroes[0], { hp: 41, dust: 0.3 })
  return { run, next: onward(dive, run) }
}

test('a delve goes down floor by floor to the boss, and what the hero has comes along', () => {
  let dive = begin('delve', 5, tune)
  const seen: string[] = []
  for (;;) {
    seen.push(placeOf(dive).id)
    assert.ok(isDive(structuredClone(dive)), 'it can be saved')
    const { run, next } = out(dive, (e) => e.deeper ?? !e.to)
    assert.equal(isBeaten(dive, run), isLast(dive))
    if (!next) break
    assert.deepEqual([next.floor, next.hp, next.dust, next.where.kept], [dive.floor + 1, 41, 0.3, null])
    dive = next
  }
  assert.equal(new Set(seen).size, REGIONS.crypt.floors.length)
  assert.ok(placeOf(dive).groups.some((g) => Array.isArray(g.waves) && g.waves.some((w) => w.doorkeeper)))
  assert.equal(atBoss('delve', 5, tune).floor, dive.floor)
})

test('the other gate leads home from any floor, and beats nothing', () => {
  const dive = begin('delve', 5, tune)
  const { run, next } = out(dive, (e) => !e.deeper)
  assert.equal(next, null)
  assert.ok(!isBeaten(dive, run))
})

test('each floor has a harder dungeon and harder enemies than the one above', () => {
  const dives = REGIONS.crypt.floors.map((_, floor) => begin('delve', 9, tune, 'low', 'crypt', floor))
  assert.deepEqual(dives.map((d) => d.grade), ['low', 'middle', 'high'])
  const [first, second, third] = dives.map((d) => enter(d, tune).harder)
  assert.ok(first.damage < second.damage && second.damage < third.damage && first.health < second.health && second.health < third.health)
  for (let seed = 1; seed < 40; seed++) for (const part of PARTS) {
    const count = [0, 1, 2].map((floor) => dealOf(seed, 'crypt', floor)[part].camps.flatMap((c) => c.waves).flatMap((w) => [w.elite ?? []].flat()).length)
    if (part !== 'harder') assert.ok(count[1] > 0 && count[2] > count[1], `${part}: ${count}`)
  }
})

test('nothing found on one floor has the number of something on another', () => {
  const ids = [0, 1, 2].flatMap((floor) => Object.values(findsOf(begin('delve', 3, tune, 'low', 'crypt', floor))).flat().map((f) => f.id))
  assert.equal(new Set(ids).size, ids.length)
})

test('a dive on a floor that is not there cannot be carried on', () => {
  const dive = begin('delve', 5, tune)
  for (const wrong of [{ floor: 3 }, { floor: undefined }, { grade: 'high' }, { floor: 1 }]) assert.ok(!isDive({ ...dive, ...wrong } as Dive), JSON.stringify(wrong))
})
