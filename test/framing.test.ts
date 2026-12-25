import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { COVERS, Framing, PLAY_HEIGHT } from '../src/render/framing.ts'
import { R, U } from '../src/render/view.ts'
import { atBoss, beforeBoss, enter } from '../src/sim/dive.ts'
import { isBoss } from '../src/sim/foes.ts'
import { type Hero, join, type Run } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { STARTER } from '../src/sim/weapons.ts'

const TALL = 14.5
const BOSS_COVER = { ...COVERS.doorkeeper, top: COVERS.doorkeeper.tops[1] }
const WIDE = 16 / 9
const DT = 1 / 60

function meet(pair = false) {
  const tune = defaultTune()
  const dive = atBoss('zone', 4, tune)
  const run = enter(dive, tune, STARTER, beforeBoss(dive))
  if (pair) join(run, tune, STARTER, { gathers: false })
  // Long enough for the boss to be there, asleep.
  for (let i = 0; i < 12; i++) step(run, run.heroes.map(() => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false })), tune)
  const boss = run.foes.find(isBoss)!
  run.groups[boss.group] = { kind: 'asleep' }
  return { run, boss, hero: run.heroes[0], wake: () => { run.groups[boss.group] = { kind: 'awake', wave: 1 } } }
}

/** The view after this many seconds of standing still. */
function hold(framing: Framing, run: Run, own: Hero, seconds: number, wide = WIDE) {
  let height = 0
  const at = new Vector3()
  for (let t = 0; t < seconds; t += DT) height = framing.frame(run, own, at.set(own.x, 0, own.z), wide, TALL, DT)
  const spot = (p: { x: number; z: number }) => { const d = new Vector3(p.x, 0, p.z).sub(at); return { r: d.dot(R), u: d.dot(U) } }
  return { at, height, spot }
}

/** Where the boss may be from the hero, by how far and which way round. */
const around = (far: number[]) => far.flatMap((d) => Array.from({ length: 16 }, (_, i) => ({ d, x: Math.sin((i * Math.PI) / 8) * d, z: Math.cos((i * Math.PI) / 8) * d })))

test('the view is left alone until the boss wakes', () => {
  const { run, boss, hero } = meet()
  Object.assign(boss, { x: hero.x - 5, z: hero.z })
  const { at, height } = hold(new Framing(), run, hero, 2)
  assert.equal(height, PLAY_HEIGHT)
  assert.deepEqual([at.x, at.z], [hero.x, hero.z])
})

test('the raised door is in view from every side, as far off as it is ever raised', () => {
  const { run, boss, hero, wake } = meet()
  wake()
  for (const { d, x, z } of around([2, 4, 6, 7])) {
    Object.assign(boss, { x: hero.x + x, z: hero.z + z, action: { kind: 'windup', attack: 'wedge', t: 0 } })
    const { spot, height } = hold(new Framing(), run, hero, 6)
    const { r, u } = spot(boss)
    const say = `${d} m off at ${x.toFixed(1)}, ${z.toFixed(1)}: ${r.toFixed(2)}, ${u.toFixed(2)}`
    assert.ok(u + BOSS_COVER.top <= height / 2 && u - BOSS_COVER.low >= -height / 2, say)
    assert.ok(Math.abs(r) + BOSS_COVER.side <= (height * WIDE) / 2, say)
  }
})

test("the player's own hero stays in view wherever the boss is, on their feet or not, and wherever a partner is", () => {
  const { run, boss, hero, wake } = meet(true)
  wake()
  for (const wide of [WIDE, 4 / 3, 0.5]) for (const { d, x, z } of around([3, 9, 16, 30])) for (const kind of ['free', 'down'] as const) {
    Object.assign(boss, { x: hero.x + x, z: hero.z + z })
    Object.assign(run.heroes[1], { x: hero.x + x, z: hero.z + z })
    hero.action = { kind, t: 0 } as Hero['action']
    const { spot, height } = hold(new Framing(), run, hero, 6, wide)
    const { r, u } = spot(hero)
    assert.ok(Math.abs(r) + 0.5 <= (height * wide) / 2 && u + 1.9 <= height / 2 && u - 0.3 >= -height / 2, `${wide} ${d} ${kind}: ${r.toFixed(2)}, ${u.toFixed(2)} of ${height}`)
  }
})

test('nobody who runs from it is held at the edge of the screen', () => {
  const { run, boss, hero, wake } = meet()
  wake()
  const framing = new Framing()
  Object.assign(boss, { x: hero.x - 6, z: hero.z - 6 })
  assert.equal(hold(framing, run, hero, 3).height, TALL)
  Object.assign(boss, { x: hero.x - 14, z: hero.z - 14 })
  const { at, height } = hold(framing, run, hero, 3)
  assert.deepEqual([height, at.x, at.z], [PLAY_HEIGHT, hero.x, hero.z])
})

test('it eases to one height, keeps it for the whole fight, and eases back', () => {
  const { run, boss, hero, wake } = meet()
  wake()
  const framing = new Framing()
  const at = new Vector3()
  const seen: number[] = []
  const frame = (n: number) => { for (let i = 0; i < n; i++) seen.push(framing.frame(run, hero, at.set(hero.x, 0, hero.z), WIDE, TALL, DT)) }
  frame(120)
  const easing = seen.length
  for (let i = 0; i < 8; i++) { Object.assign(boss, { x: hero.x + i - 4, z: hero.z + 5 - i }); frame(20) }
  assert.deepEqual([...new Set(seen.slice(easing))], [TALL])
  run.foes = run.foes.filter((f) => f !== boss)
  frame(120)
  assert.equal(seen.at(-1), PLAY_HEIGHT)
  assert.deepEqual([at.x, at.z], [hero.x, hero.z])
  seen.forEach((h, i) => assert.ok(!i || Math.abs(h - seen[i - 1]) < 0.03))
})
