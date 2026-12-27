import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARENAS } from '../src/sim/arenas.ts'
import { healthOf } from '../src/sim/foes.ts'
import { burnLinks, hurtFoe } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { dealOf } from '../src/sim/places.ts'
import type { Bond, CommonKind, Foe, Run } from '../src/sim/run.ts'
import { newRun } from '../src/sim/run.ts'
import { ROOMS } from '../src/sim/places.ts'
import { step } from '../src/sim/step.ts'
import { BURNS, linksOf, STRETCH, TRIO } from '../src/sim/trios.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = { ...defaultTune(), healthDrops: 0 }
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
/** Three at the corners of a triangle, with a hero well away from them. */
function trio(bond: Bond, kind: CommonKind = 'husk', health = 30, area = ROOMS[0]): Run {
  const run = newRun(area, 4, tune)
  const [h] = run.heroes
  run.foes = [[0, 0], [2, 0], [0, 2]].map(([x, z], i): Foe => ({ id: 100 + i, group: 0, kind, elite: true, tie: { id: 100, bond }, x: h.x + 3 + x, z: h.z + 3 + z, vx: 0, vz: 0, facing: 0, hp: health, full: health, flash: 0, held: 0, quarry: 0, wait: 9, phase: 0, action: { kind: 'move', t: 0 } }))
  run.groups = run.groups.map(() => ({ kind: 'awake', wave: 1 }))
  return run
}
const strike = (run: Run, f: Foe, damage: number) => hurtFoe(run, f, { x: 1, z: 0 }, damage, 0, 0, 'cut', tune, 1, 0)
const left = (run: Run) => run.foes.map((f) => Math.round(f.hp * 100) / 100)

test('three that share take a third each of what one is dealt, and no more in all', () => {
  const run = trio('shared')
  strike(run, run.foes[0], 9)
  assert.deepEqual(left(run), [27, 27, 27])
  assert.ok(run.foes.every((f) => f.flash > 0), 'and all of them show it')
  const alone = trio('burning')
  strike(alone, alone.foes[0], 9)
  assert.deepEqual(left(alone), [21, 30, 30])
})

test('one drawn away from the others takes everything itself', () => {
  const run = trio('shared')
  run.foes[0].x -= STRETCH.shared + 1
  strike(run, run.foes[0], 9)
  assert.deepEqual(left(run), [21, 30, 30])
  strike(run, run.foes[1], 9)
  assert.deepEqual(left(run), [21, 25.5, 25.5])
})

test('whoever dies of what another was dealt is counted once, and those left share by two', () => {
  const run = trio('shared')
  run.foes[1].hp = 1
  const gone = run.foes[1]
  strike(run, run.foes[0], 9)
  assert.deepEqual([left(run), run.kills], [[27, 27], 1])
  strike(run, gone, 9)
  assert.equal(run.kills, 1, 'a blow that was already on its way to them finds nobody')
  strike(run, run.foes[0], 8)
  assert.deepEqual(left(run), [23, 23])
})

test('a burning link hurts whoever touches it, and nobody who dashes through or stands clear', () => {
  const run = trio('burning')
  const [h] = run.heroes
  const [a, b] = run.foes
  const on = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
  const lost = (more: object, from = run) => { Object.assign(h, on, { hp: 100, safe: 0, action: { kind: 'free' } }, more); burnLinks(from, tune); return 100 - h.hp }
  assert.ok(Math.abs(lost({}) - BURNS * run.harder.damage * tune.enemyDamage * h.strength.taken) < 1e-9)
  assert.equal(lost({ action: { kind: 'dash', t: 0, dir: { x: 1, z: 0 } } }), 0)
  assert.equal(lost({ z: on.z - 1 }), 0)
  run.groups = run.groups.map(() => ({ kind: 'asleep' }))
  assert.equal(lost({}), 0, 'not while they sleep')
  const calm = trio('shared')
  Object.assign(calm.heroes[0], on, { hp: 100, safe: 0 })
  burnLinks(calm, tune)
  assert.equal(calm.heroes[0].hp, 100)
})

test('trios wait where the floors say: small ones that share, and big ones with burning links before the last boss', () => {
  for (let seed = 1; seed < 40; seed++) {
    const found = [0, 1, 2].map((floor) => Object.entries(dealOf(seed, 'crypt', floor)).flatMap(([part, { camps }]) => camps.flatMap((c, i) => c.waves.flatMap((w, n) => (w.trio ? [{ part, ...w.trio, last: i === camps.length - 1 && n === c.waves.length - 1 }] : [])))))
    assert.deepEqual(found.map((f) => f.length), [0, 1, 3], `seed ${seed}`)
    for (const { part, bond, kind, last } of found.flat()) {
      assert.ok(last)
      assert.equal(bond, part === 'doorkeeper' ? 'burning' : 'shared')
      assert.ok((bond === 'burning' ? ['brute', 'bulwark'] : ['husk', 'acolyte', 'hound']).includes(kind), kind)
    }
  }
})

test('a wave brings a trio that is linked from the start, crowned and tougher together than one alone', () => {
  const area = { ...ROOMS[0], groups: [{ ...ROOMS[0].groups[0], waves: [{ trio: { kind: 'acolyte' as const, bond: 'shared' as const } }] }] }
  const run = newRun(area, 7, tune)
  for (let i = 0; i < 600 && !linksOf(run).length; i++) { Object.assign(run.heroes[0], { x: area.groups[0].at.x, z: area.groups[0].at.z, hp: 100 }); step(run, [IDLE], tune) }
  assert.equal(run.foes.length, TRIO)
  assert.ok(run.foes.every((f) => f.elite && f.tie?.id === run.foes[0].tie?.id && dist(f, run.foes[0]) < STRETCH.shared))
  assert.equal(linksOf(run).length, 3)
  assert.ok(run.foes[0].full > healthOf({ kind: 'acolyte', elite: true }, tune) * run.harder.health)
})

test('three with burning links go round to all sides of a hero, and three that share do not', () => {
  /** The widest gap between them as the hero sees it, on average over the fight after its first seconds. */
  const widest = (bond: Bond) => {
    const run = trio(bond, 'brute', 1e6, ARENAS.crypt)
    const [h] = run.heroes
    let [sum, n] = [0, 0]
    for (let i = 0; i < 3000; i++) {
      Object.assign(h, { hp: 100, safe: 1 })
      step(run, [IDLE], tune)
      const at = run.foes.map((f) => Math.atan2(f.x - h.x, f.z - h.z)).sort((a, b) => a - b)
      if (i > 600) [sum, n] = [sum + Math.max(...at.map((a, i) => (i ? a - at[i - 1] : a - at[2] + Math.PI * 2))), n + 1]
    }
    return sum / n
  }
  const [burning, shared] = [widest('burning'), widest('shared')]
  assert.ok(burning < Math.PI * 1.1 && shared > burning + 0.4, `the widest way out is ${burning} wide against ${shared}`)
})
