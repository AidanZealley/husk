import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canPay, dustIn, pay, WHOLE } from '../src/sim/dust.ts'
import { FOES, specOf } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { type CommonKind, type Foe, type Input, join, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const still = (more: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 9 }, attack: false, shoot: false, dash: false, ...more })
function meet(spell = false, two = false): Run {
  const run = newRun(OPEN, 1, tune, { weapon: 'sword', gun: 'mortar', signature: 'line', spell: spell ? { id: 'cinder', level: 1 } : null })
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
const had = (run: Run) => run.heroes.map((h) => Math.round(h.dust * 1e6) / 1e6)

test('the dead let go of what they cost, however they die and whoever did it, to everyone and once', () => {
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
    const all = FOES.husk.cost + (name.startsWith('a bloat') ? FOES.bloat.cost : 0)
    assert.equal(run.foes.length, 0, name)
    assert.deepEqual(had(run), [all, all], name)
  }
})

test('blows that do not kill give nothing, and bigger ones give more', () => {
  const run = meet()
  run.foes = [foe('brute', 0, 1.8, { hp: 999, full: 999 })]
  play(run, 2, (i) => still({ attack: i % 5 === 0 }))
  assert.deepEqual(had(run), [0])
  assert.ok(FOES.brute.cost > FOES.husk.cost * 3)
})

test('elites and bosses let go of theirs as their health goes, and never any of it twice', () => {
  for (const f of [foe('brute', 0, 1.8, { elite: true as never }), { ...foe('husk', 0, 1.8), kind: 'doorkeeper', action: { kind: 'stuck', t: 0, time: 1e9, attack: 'wedge' } } as Foe]) {
    Object.assign(f, { hp: 400, full: 400 })
    const whole = dustIn(f, f.hp, tune)
    assert.ok(Math.abs(whole - (f.kind === 'doorkeeper' ? tune.dustFromBoss * tune.dustToFill : specOf(f).cost)) < 1e-9)
    const run = meet()
    run.foes = [f]
    const at: number[] = []
    let got = 0
    while (run.foes.includes(f) && f.hp > 0 && at.length < 200) {
      run.heroes[0].dust = 0
      hurtFoe(run, f, { x: 0, z: 1 }, 7, 0, 0, 'slam', tune, 1, 0)
      got += run.heroes[0].dust
      at.push(got)
    }
    assert.ok(Math.abs(got - whole) < 1e-6, `${f.kind}: ${got.toFixed(2)} of ${whole}`)
    const half = at[Math.floor(at.length / 2)] / whole
    assert.ok(half > 0.35 && half < 0.65, `${f.kind}: ${half.toFixed(2)} of it half way`)
  }
})

test('the bar holds no more than is needed, and tells each time it is enough for one more', () => {
  for (const spell of [false, true]) {
    const run = meet(spell)
    const ready: [number, boolean][] = []
    for (let i = 0; i < 40; i++) {
      run.foes = [foe('brute', 0, 1.8, { hp: 0.1 })]
      run.events = []
      hurtFoe(run, run.foes[0], { x: 0, z: 1 }, 9, 0, 0, 'cut', tune, 1, 0)
      for (const e of run.events) if (e.type === 'ready') ready.push([e.n, !!e.spell])
    }
    assert.deepEqual([had(run), ready], [[tune.dustToFill], [[1, false], [2, false], [3, false], [4, spell]]])
  }
})

test('what is paid is a share of the bar, and never goes below nothing', () => {
  const [h] = meet().heroes
  h.dust = tune.dustToFill
  for (let i = 0; i < 4; i++) { assert.ok(canPay(h, 0.25, tune)); pay(h, 0.25, tune) }
  assert.ok(!canPay(h, 0.25, tune) && !canPay(h, WHOLE, tune) && h.dust >= 0)
})
