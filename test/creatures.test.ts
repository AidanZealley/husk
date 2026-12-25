import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arena as hall } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { FOES, PLAYS, threatens } from '../src/sim/foes.ts'
import { kindsIn, playerIn, REGIONS } from '../src/sim/regions.ts'
import { type CommonKind, type Foe, type Input, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

/** What each creature of a region does that nobody else does. */

const tune = defaultTune()
const place = hall('test', 'crypt', 'Test', { radius: 30, front: 30, blockers: [] }, { husk: 1 })
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 9, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const foe = (kind: CommonKind, x: number, z = 0, more: Partial<Foe> = {}): Foe =>
  ({ id: 99, group: 0, kind, x, z, vx: 0, vz: 0, facing: -Math.PI / 2, hp: 1e6, full: 1e6, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 }, ...more })
/** The hero stands in the middle, and nobody else is coming. */
function meet(...foes: Foe[]): Run {
  const run = newRun(place, 1, tune)
  Object.assign(run.heroes[0], { x: 0, z: 0 })
  run.groups = run.groups.map(() => ({ kind: 'clear' as const }))
  run.foes = foes
  return run
}
function play(run: Run, seconds: number, input: (run: Run) => Input = () => idle()) {
  const events: RunEvent[] = []
  for (let i = 0; i < seconds / STEP; i++) { step(run, [input(run)], tune); events.push(...run.events) }
  return events
}
const hurt = (run: Run) => run.heroes[0].hp < tune.health

test('a region sends its own creatures for the parts its line-ups name, and the Crypt sends its own kinds', () => {
  assert.equal(playerIn(REGIONS.crypt.world, 'husk'), 'husk')
  for (const c of REGIONS.works.cast) if (c !== 'hound') assert.equal(playerIn(REGIONS.works.world, PLAYS[c]), c)
  assert.equal(playerIn(REGIONS.works.world, 'doorkeeper'), 'doorkeeper')
  assert.ok(REGIONS.works.cast.every((c) => kindsIn(REGIONS.works.world).includes(c)))
  assert.ok(!kindsIn(REGIONS.crypt.world).some((k) => k in PLAYS || k === 'hound'), 'the Crypt builds nobody it never sends')
})

test('a creature costs what the part it plays costs, and comes in the same number', () => {
  for (const [c, role] of Object.entries(PLAYS)) assert.deepEqual([FOES[c as CommonKind].cost, FOES[c as CommonKind].pack], [FOES[role].cost, FOES[role].pack], c)
})

test('a briarling is stepped aside from, and nobody backs out of its whip', () => {
  const during = (move: Input['move']) => {
    const run = meet(foe('briarling', 2.6))
    // They go once it has stopped turning after them, which is the time there is to dodge.
    play(run, 1.6, ({ foes: [f] }) => idle(f.action.kind === 'windup' && f.action.t > FOES.briarling.windup * tune.warning * FOES.briarling.locks ? { move } : {}))
    return hurt(run)
  }
  assert.ok(during({ x: 0, z: 0 }))
  assert.ok(during({ x: -1, z: 0 }), 'it reaches further than they get')
  assert.ok(!during({ x: 0, z: 1 }))
  assert.ok(!during({ x: 0, z: -1 }))
})

test('a whip hurts all along its lane and nowhere else, and is not a charge that stone could stop', () => {
  const f = foe('briarling', 0)
  assert.ok(threatens(f, { x: -0.6, z: 0 }, 0) && threatens(f, { x: -3.6, z: 0 }, 0))
  assert.ok(!threatens(f, { x: -3.8, z: 0 }, 0) && !threatens(f, { x: -2, z: 0.4 }, 0))
  const run = meet(foe('briarling', 2.6))
  const [events, from] = [play(run, 1), run.foes[0].x]
  assert.ok(events.some((e) => e.type === 'strike') && !events.some((e) => e.type === 'crash'))
  assert.ok(from > 2, 'it stays where it is')
})

test('a careful bot gets out of the way of every creature more often than not', () => {
  for (const kind of REGIONS.works.cast) {
    const taken = (skill: number) => {
      const run = meet(foe(kind, 3))
      const bot = makeBot(5, skill)
      let n = 0
      play(run, 25, (r) => { if (r.heroes[0].hp < tune.health) { n++; r.heroes[0].hp = tune.health } return { ...bot(r), attack: false, shoot: false } })
      return n
    }
    const [careful, careless] = [taken(1), taken(0)]
    assert.ok(careful < careless * 0.6, `${kind}: ${careful} of ${careless}`)
  }
})
