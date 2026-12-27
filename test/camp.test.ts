import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOpen, middle, type Plan } from '../src/sim/area.ts'
import { beside, CAMP, campWith, livingIn, thresholds, tree } from '../src/sim/camp.ts'
import { REGION_IDS } from '../src/sim/regions.ts'
import { join, newRun, STEP } from '../src/sim/run.ts'
import { open, stops } from '../src/sim/space.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const IDLE = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
/** Walks there as a press on the floor does, and says how long it took, or null if it never came. */
function walk(run: ReturnType<typeof newRun>, to: { x: number; z: number }, there: () => boolean) {
  for (let t = 0; t < 12; t += STEP) {
    if (there()) return t
    step(run, [{ ...IDLE, goto: to, aim: to, use: true }], tune)
  }
  return null
}

/** One for each number of regions that can be open. */
REGION_IDS.forEach((_, n) => {
  const camp = campWith(REGION_IDS.slice(0, n + 1))
  const people = livingIn(camp)
  const name = `camp ${n + 1}`

  test(`${name}: from where the hero wakes, everyone and every gate are a few steps away`, () => {
    for (const { id, at } of people) {
      const run = newRun(camp, 1, tune)
      assert.equal(beside(run, run.heroes[0]), undefined, 'nobody speaks up before they are walked to')
      const took = walk(run, { x: at.x, z: at.z + 3 }, () => beside(run, run.heroes[0])?.id === id)
      assert.ok(took !== null && took < 4, `${id} ${took}`)
      assert.equal(run.left, null)
    }
    assert.deepEqual(camp.exits.map((gate) => gate.region).sort(), REGION_IDS.slice(0, n + 1).sort())
    for (const gate of camp.exits) {
      const run = newRun(camp, 1, tune)
      assert.ok(isOpen(run, gate))
      const took = walk(run, gate.at, () => !!run.left)
      assert.ok(took !== null && took < 4, `${gate.region} ${took}`)
      assert.ok(run.left && run.left !== 'down' && run.left.region === gate.region)
    }
  })

  test(`${name}: going from one to the other along the wall never slips out by the gate`, () => {
    const run = newRun(camp, 1, tune)
    const [smith, trader] = people.map(({ at }) => ({ x: at.x, z: at.z + 3 }))
    for (const [to, id, x] of [[smith, 'smith', 0], [trader, 'trader', 1], [smith, 'smith', -1]] as const) {
      assert.ok(walk(run, to, () => beside(run, run.heroes[0])?.id === id) !== null)
      // Pushed against the wall all the way, as a stick or two keys do.
      for (let t = 0; x && t < 2; t += STEP) step(run, [{ ...IDLE, move: { x: -x, z: 0 }, use: true }], tune)
      assert.equal(run.left, null)
    }
  })

  test(`${name}: whoever deals can be reached over a counter, but never walked into`, () => {
    const plan = camp.shape as Plan
    const run = newRun(camp, 1, tune)
    for (const { id, at } of people) {
      assert.ok(!stops(camp, at))
      walk(run, at, () => false)
      const { x, z } = run.heroes[0]
      const far = Math.hypot(x - at.x, z - at.z)
      // The teacher has no counter, and is only stood beside.
      assert.ok(far > (id === 'teacher' ? 0.9 : 1.5), `${id} ${far}`)
    }
    // Every spot on the open floor belongs to at most one of them.
    plan.solid.forEach((s, cell) => { if (!s) assert.ok(people.filter(({ at }) => { const m = middle(plan, cell); return Math.hypot(m.x - at.x, m.z - at.z) < 4.4 }).length < 2) })
  })

  test(`${name}: nothing happens there: nobody to fight but dummies, no finds, and the same steps give the same run`, () => {
    const play = () => { const run = newRun(camp, 4, tune); for (let i = 0; i < 600; i++) step(run, [{ ...IDLE, move: { x: Math.sin(i / 40), z: 0.2 }, attack: i % 50 === 0 }], tune); return run }
    const run = play()
    assert.ok(camp.yard!.dummies.length === 3 && run.foes.every((f) => f.kind === 'dummy'))
    assert.deepEqual([run.foes.length, run.finds.length, run.orbs.length, run.pit, run.heroes[0].hp], [3, 0, 0, play().pit, tune.health])
    assert.deepEqual(run, play())
  })

  test(`${name}: dummies take any blow and are never beaten, and dust is always there again`, () => {
    for (const { at, ...input } of [{ at: 1.8, attack: true }, { at: 1.8, heavy: true }, { at: 5, cast: true }] as { at: number; attack?: true; heavy?: true; cast?: true }[]) {
      const run = newRun(camp, 1, tune, { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: { id: 'lash', level: 3 } })
      const [h] = run.heroes, [d] = run.foes
      Object.assign(h, { x: d.x + at * Math.SQRT1_2, z: d.z + at * Math.SQRT1_2 })
      let hits = 0
      for (let t = 0; t < 12; t += STEP) {
        const way = { x: d.x - h.x, z: d.z - h.z }
        step(run, [{ ...IDLE, aim: d, attack: !!input.attack, heavy: !!input.heavy, ...(input.cast && { cast: { way, lean: 0.4 } }) }], tune)
        hits += run.events.filter((e) => e.type === 'hit').length
        assert.ok(!run.events.some((e) => e.type === 'kill' || e.type === 'dust' || e.type === 'hurt'))
      }
      assert.ok(hits > 3, `${JSON.stringify(input)} ${hits}`)
      for (let t = 0; t < 2; t += STEP) step(run, [IDLE], tune)
      assert.deepEqual([run.foes.length, h.hp, h.dust], [3, tune.health, 1])
    }
  })

  test(`${name}: everyone wakes under the tree and every door keeps its place`, () => {
    assert.equal(camp.shape, CAMP.shape)
    assert.equal(camp.terrain, CAMP.terrain)
    assert.equal(thresholds.length, 5)
    assert.deepEqual(camp.exits.map(e => e.at), thresholds.slice(0, n + 1))
    assert.ok(Math.hypot(tree.x - camp.start.x, tree.z - camp.start.z) < 6)
    assert.equal(camp.terrain!.height(tree), camp.terrain!.height(camp.start))
  })
})

test('both heroes wake on the same landing and no path skips a tread', () => {
  const { heroes } = join(newRun(CAMP, 1, tune), tune)
  const floor = CAMP.terrain!
  assert.equal(heroes.length, 2)
  for (const h of heroes) {
    assert.ok(open(CAMP, h))
    assert.equal(floor.height(h), floor.height(CAMP.start))
  }
  const plan = CAMP.shape as Plan
  const { tread, rise } = floor
  const levels = new Set<number>()
  plan.solid.forEach((solid, cell) => {
    if (solid) return
    const p = middle(plan, cell)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = p.x + (i - 1.5) * tread, z = p.z + (j - 1.5) * tread
      const h = floor.height({ x, z })
      levels.add(h)
      for (const q of [{ x: x + tread, z }, { x, z: z + tread }]) {
        if (open(CAMP, q)) assert.ok(Math.abs(floor.height(q) - h) <= rise + 1e-6, `step at ${x}, ${z}`)
      }
    }
  })
  assert.equal(levels.size, floor.steps + 1)
})
