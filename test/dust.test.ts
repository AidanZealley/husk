import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canPay, pay, WHOLE } from '../src/sim/dust.ts'
import { ELITES, FOES, specOf } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { type BossKind, type CommonKind, type Foe, type Input, join, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const still = (more: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 9 }, attack: false, shoot: false, dash: false, ...more })
function meet(spell = false, two = false): Run {
  const run = newRun(OPEN, 1, tune, { weapon: 'sword', gun: 'mortar', signature: { id: 'line', level: 1 }, spell: spell ? { id: 'cinder', level: 1 } : null })
  if (two) join(run, tune)
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  run.heroes.forEach((h, i) => Object.assign(h, { x: i * 30, z: 0, facing: 0, dust: 0 }))
  return run
}
let ids = 100
const foe = (kind: CommonKind, x: number, z: number, more: Partial<Foe> = {}): Foe => ({
  id: ids++, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 }, ...more,
})
function play(run: Run, seconds: number, input: (i: number) => Input = () => still()) {
  const events: RunEvent[] = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(run, [input(i), ...run.heroes.slice(1).map(() => still())], tune); events.push(...run.events) }
  return events
}
const round = (n: number) => Math.round(n * 1e6) / 1e6
const had = (run: Run) => run.heroes.map((h) => round(h.dust))
/** What so much health is worth. */
const share = (hp: number) => round(hp / tune.healthToFill)

test('the dead let go of what their health is worth, however they die and whoever did it, to everyone and once', () => {
  const ways: Record<string, (run: Run) => void> = {
    'a cut': (run) => { play(run, 1, (i) => still({ attack: i % 5 === 0 })) },
    'a shell': (run) => { play(run, 3, () => still({ shoot: true, aim: { x: 0, z: 1.8 } })) },
    'a bloat beside them': (run) => {
      run.foes.push(foe('bloat', 0.6, 2, { action: { kind: 'windup', t: 0 } }))
      play(run, 4)
    },
  }
  for (const [name, does] of Object.entries(ways)) {
    const run = meet(false, true)
    run.foes = [foe('husk', 0, 1.8, { hp: 1 })]
    // Out of the way of the blast.
    if (name.startsWith('a bloat')) run.heroes[0].z = -20
    does(run)
    const all = share(FOES.husk.hp + (name.startsWith('a bloat') ? FOES.bloat.hp : 0))
    assert.equal(run.foes.length, 0, name)
    assert.deepEqual(had(run), [all, all], name)
  }
})

test('nobody but a boss gives anything before they die, and then it is what the health in the table is worth, however tough they were made', () => {
  for (const kind of Object.keys(FOES) as CommonKind[]) for (const elite of [false, true]) {
    if (kind === 'bloat' || kind === 'toad') continue
    const f = foe(kind, 0, 1.8, { hp: 400, full: 400, ...(elite && { elite }) })
    const run = meet()
    run.foes = [f]
    hurtFoe(run, f, { x: 0, z: 1 }, 390, 0, 0, 'slam', tune, 1, 0)
    assert.deepEqual(had(run), [0], kind)
    for (let i = 0; i < 9 && run.foes.includes(f); i++) hurtFoe(run, f, { x: 0, z: 1 }, 400, 0, 0, 'slam', tune, 1, 0)
    assert.deepEqual(had(run), [share((elite ? ELITES : FOES)[kind].hp)], `${kind}${elite ? '+' : ''}`)
  }
})

test('a boss gives some with every blow, as much for each share of its health, and about four bars in all', () => {
  for (const [kind, attack] of [['doorkeeper', 'wedge'], ['stag', 'rake']] as [BossKind, string][]) {
    const whole = (specOf({ kind }).hp * specOf({ kind }).dust) / tune.healthToFill
    assert.ok(Math.abs(whole - 4) < 0.1, `${kind}: ${whole}`)
    // Hit harder, it lets go of more at a time and of the same in all.
    for (const harm of [3, 7, 90]) {
      const f = { ...foe('husk', 0, 1.8, { hp: 400, full: 400 }), kind, action: { kind: 'stuck', t: 0, time: 1e9, attack } } as Foe
      const run = meet()
      run.foes = [f]
      let got = 0
      while (run.foes.includes(f) && f.hp > 0) {
        const { hp } = f
        run.heroes[0].dust = 0
        hurtFoe(run, f, { x: 0, z: 1 }, harm, 0, 0, 'slam', tune, 1, 0)
        const gone = (hp - Math.max(0, f.hp)) / 400
        assert.ok(gone > 0 && Math.abs(run.heroes[0].dust - Math.min(1, gone * whole)) < 1e-6, `${kind}: ${run.heroes[0].dust} for ${gone}`)
        got += gone * whole
      }
      assert.ok(Math.abs(got - whole) < 1e-6, `${kind}: ${got} of ${whole}`)
    }
  }
})

test('the bar holds no more than is needed, and tells each time it is enough for one more', () => {
  for (const spell of [false, true]) {
    const run = meet(spell)
    const ready: [number, boolean][] = []
    for (let i = 0; i < 60; i++) {
      run.foes = [foe('choir', 0, 1.8, { hp: 0.1 })]
      run.events = []
      hurtFoe(run, run.foes[0], { x: 0, z: 1 }, 9, 0, 0, 'cut', tune, 1, 0)
      for (const e of run.events) if (e.type === 'ready') ready.push([e.n, !!e.spell])
    }
    assert.deepEqual([had(run), ready], [[1], [[1, false], [2, false], [3, false], [4, spell]]])
  }
})

test('what is paid is a share of the bar, and never goes below nothing', () => {
  const [h] = meet().heroes
  h.dust = 1
  for (let i = 0; i < 4; i++) { assert.ok(canPay(h, 0.25)); pay(h, 0.25) }
  assert.ok(!canPay(h, 0.25) && !canPay(h, WHOLE) && h.dust >= 0)
})
