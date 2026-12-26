import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Scene } from 'three'
import { ARENAS } from '../src/sim/arenas.ts'
import { newRun, type Placed, type Run, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { render } from './render.ts'

const { Finds, fall, rankOf } = await render<typeof import('../src/render/finds.ts')>('finds')
const { STUFF } = await render<typeof import('../src/render/stuff.ts')>('stuff')
const tune = defaultTune()
const still = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }

test('what is thrown leaves at the height of a body, touches the floor, bounces once and lies still', () => {
  const path = Array.from({ length: 201 }, (_, i) => fall(i / 200))
  assert.ok(path[0] > 0.5 && path.every((y) => y >= -1e-9))
  assert.equal(path.at(-1), 0)
  const tops = path.filter((y, i) => i && i < 200 && y > path[i - 1] && y >= path[i + 1])
  assert.equal(tops.length, 2)
  assert.ok(tops[0] > tops[1] * 3)
})

test('materials that are common stay quiet, and whatever a dungeon keeps is a prize', () => {
  assert.deepEqual([{ item: 'ore' }, { item: 'scrap' }, { item: 'helm/leather' }, { item: 'cores' }, { item: 'cores', prize: true as const }, { item: 'ore', prize: true as const }].map(rankOf), ['common', 'common', 'gear', 'rare', 'prize', 'prize'])
})

/** Drops these around the hero, plays on with the drawing at 60 frames a second, and tells what arrived, when and in what order. */
function gather(items: Partial<Placed>[], seconds: number) {
  const run: Run = newRun(ARENAS.crypt, 3, tune)
  run.groups[0] = { kind: 'lull', wave: 1, t: 1e9 }
  const { x, z } = run.heroes[0]
  run.finds = items.map((f, i) => ({ id: `d${i}`, item: 'ore', at: { x, z }, ...f, now: { kind: 'lying', x, z, vx: Math.sin(i * 2.4) * 3, vz: Math.cos(i * 2.4) * 3, t: 0 } })) as Run['finds']
  const [landed, taken, raised, came]: [string[], string[], { id: string; at: number }[], { id: string; at: number; first: boolean }[]] = [[], [], [], []]
  const finds = new Finds(new Scene(), (_, item) => landed.push(item), ({ id }) => raised.push({ id, at: run.time }), (by, _, first) => came.push({ id: by.id, at: run.time, first }))
  for (let i = 0; i < seconds * 60; i++) {
    for (let k = 0; k < 1 / 60 / STEP - 0.5; k++) { step(run, [still], tune); for (const e of run.events) if (e.type === 'find') { taken.push(e.id); finds.take(e) } }
    finds.draw(run, i / 60, 1 / 60, () => true)
  }
  return { landed, taken, raised, came: came.filter((c) => c.first), pieces: came.length, finds }
}

test('everything taken arrives once, one after another, and soon even when there is a lot', () => {
  const kinds = [...Object.keys(STUFF), 'helm/leather', 'weapon/worn']
  const { landed, taken, came, pieces } = gather(Array.from({ length: 24 }, (_, i) => ({ item: kinds[i % kinds.length], n: 4 })), 5)
  assert.equal(taken.length, 24)
  assert.deepEqual(came.map((c) => c.id).sort(), [...taken].sort())
  assert.equal(landed.length, pieces, 'every piece that landed also arrived')
  assert.ok(came.at(-1)!.at - came[0].at < 2.5, `${came.at(-1)!.at - came[0].at}`)
  assert.ok(new Set(came.map((c) => c.at)).size > 12, 'not all in the same picture')
})

test('a prize is held up before it goes in, and nothing arrives after the place was left', () => {
  const [prize, plain] = [gather([{ item: 'chest/leather', prize: true }], 6), gather([{ item: 'chest/leather' }], 6)]
  assert.ok(prize.came[0].at - plain.came[0].at > 1)
  // What is heard while it is held up runs into the notes it goes in with.
  assert.ok(prize.raised.length === 1 && Math.abs(prize.came[0].at - prize.raised[0].at - 1.86) < 0.03)
  assert.equal(plain.raised.length, 0)
  assert.equal(prize.finds.gearNear({ x: 0, z: 0 }, 1e3).length, 0)
})
