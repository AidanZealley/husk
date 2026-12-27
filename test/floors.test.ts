import assert from 'node:assert/strict'
import { TRIO } from '../src/sim/trios.ts'
import { test } from 'node:test'
import type { Exit } from '../src/sim/area.ts'
import { atBoss, begin, type Dive, enter, findsOf, isBeaten, isDive, onward, placeOf } from '../src/sim/dive.ts'
import { beside, peopleIn } from '../src/sim/camp.ts'
import { PARTS } from '../src/sim/lineups.ts'
import { dist } from '../src/sim/math.ts'
import { step } from '../src/sim/step.ts'
import { dealOf, isLast, placesOf, wayTo } from '../src/sim/places.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { BURNING, GOLD, PLAIN, STEEL, tierOf } from '../src/render/tiers.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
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

test('the only way out of a floor is down, and the teacher comes to stand by it once it is open', () => {
  for (const floor of [0, 1, 2]) {
    const run = enter(begin('delve', 5, tune, 'low', 'crypt', floor), tune), { exits, rest } = run.area
    assert.deepEqual(exits.map((e) => !!e.deeper), [floor < 2])
    assert.deepEqual(peopleIn(run), [])
    run.groups = run.groups.map(() => ({ kind: 'clear' }))
    assert.deepEqual(peopleIn(run), floor < 2 ? [{ id: 'teacher', at: rest }] : [])
    if (!rest) continue
    Object.assign(run.heroes[0], { x: rest.x, z: rest.z + 3 })
    assert.equal(beside(run, run.heroes[0])?.id, 'teacher')
    Object.assign(run.heroes[0], { x: rest.x + 0.1, z: rest.z })
    step(run, [IDLE], tune)
    assert.ok(dist(run.heroes[0], rest) > 0.5, 'nobody stands inside them')
  }
})

test('each floor has a harder dungeon and harder enemies than the one above', () => {
  const dives = REGIONS.crypt.floors.map((_, floor) => begin('delve', 9, tune, 'low', 'crypt', floor))
  assert.deepEqual(dives.map((d) => d.grade), ['low', 'middle', 'high'])
  const [first, second, third] = dives.map((d) => enter(d, tune).harder)
  assert.ok(first.damage < second.damage && second.damage < third.damage && first.health < second.health && second.health < third.health)
  for (let seed = 1; seed < 40; seed++) for (const part of PARTS) {
    const count = [0, 1, 2].map((floor) => dealOf(seed, 'crypt', floor)[part].camps.flatMap((c) => c.waves).reduce((n, w) => n + [w.elite ?? []].flat().length + (w.trio ? TRIO : 0), 0))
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

test('enemies are made finer floor by floor, in the zone and in its dungeon, and an elite is gold on all of them', () => {
  const run = enter(begin('delve', 5, tune), tune)
  const [foe] = [{ ...run.foes[0], kind: 'husk' as const, elite: undefined }]
  for (const [floor, tier] of [PLAIN, STEEL, BURNING].entries()) {
    const { above, deep } = placesOf(wayTo('delve', 5, 'crypt', floor))
    for (const area of [...above, ...deep]) {
      assert.equal(tierOf(foe, area), tier)
      assert.equal(tierOf({ ...foe, elite: true }, area), GOLD)
    }
  }
})

test('only a delve beats a region, and not the rooms that are there for trying things out', () => {
  const dive = { ...begin('rooms', 5, tune), where: { kind: 'delve' as const, path: ['doorkeeper'], kept: null } }
  const run = enter(dive, tune)
  run.groups = run.groups.map(() => ({ kind: 'clear' }))
  assert.ok(run.area.exits.some((e) => !e.to), 'it leads home')
  assert.equal(isBeaten(dive, run), false)
})
