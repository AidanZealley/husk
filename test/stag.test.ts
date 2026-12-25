import assert from 'node:assert/strict'
import { test } from 'node:test'
import { denOf } from '../src/sim/area.ts'
import { MOVES } from '../src/sim/boss.ts'
import { atBoss, enter } from '../src/sim/dive.ts'
import { ATTACKS, ATTACKS_OF, bodyOf, isBoss, partsOf, struckAt, threatens } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { startBossAgain } from '../src/sim/horde.ts'
import { dist, type Vec, wrap } from '../src/sim/math.ts'
import { type AttackId, type Foe, type Input, type Run, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const still: Input = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
const stagOf = (run: Run) => run.foes.find(isBoss)!
/** A spot from the middle of the stag and the way it faces. */
const by = (f: Foe, ahead: number, side = 0): Vec => ({ x: f.x + Math.sin(f.facing) * ahead + Math.cos(f.facing) * side, z: f.z + Math.cos(f.facing) * ahead - Math.sin(f.facing) * side })
/** The stag awake in its den with a hero there, about to do this. In its second stage it stands in the middle of the hall. */
function meet(ahead: number, side = 0, action: Foe['action'] = { kind: 'move', t: 0 }, stage: 1 | 2 = 1) {
  const run = enter(atBoss('delve', 1, tune, 'works'), tune)
  const den = denOf(run.area)!
  Object.assign(run.heroes[0], { x: den.x + Math.sin(den.facing) * 12, z: den.z + Math.cos(den.facing) * 12 })
  step(run, [still], tune)
  const f = stagOf(run)
  run.groups[f.group] = { kind: 'awake', wave: 1 }
  Object.assign(f, { wait: 99, action, stage })
  if (stage === 2) Object.assign(f, by(f, 5))
  Object.assign(run.heroes[0], by(f, ahead, side), { hp: 1e6, safe: 0 })
  return { run, f, h: run.heroes[0] }
}
const go = (run: Run, seconds: number, each: (f: Foe) => void = () => {}) => { for (let i = 0; i < seconds / STEP; i++) { step(run, [still], tune); if (stagOf(run)) each(stagOf(run)) } }
const wind = (attack: AttackId): Foe['action'] => ({ kind: 'windup', t: 0, attack })

test('the hill holds it: it stays where it is and turns only so far, until it tears itself out', () => {
  const { run, f } = meet(9, 9)
  const { x, z } = f
  f.wait = 0
  go(run, 25, (o) => { assert.ok(dist(o, { x, z }) < 0.01); assert.ok(Math.abs(wrap(o.facing - denOf(run.area)!.facing)) <= 1.05 + 1e-9) })
  f.hp = f.full * 0.49
  const seen = new Set<unknown>()
  go(run, 14, (o) => seen.add('attack' in o.action && o.action.attack))
  assert.ok(seen.has('uproot') && f.stage === 2 && dist(f, { x, z }) > 1.5, [...seen].join())
  assert.ok(ATTACKS_OF.stag.filter((id) => MOVES.stag[1].some((m) => m.does.includes(id))).every((id) => MOVES.stag[2].every((m) => !m.does.includes(id))), 'what it did in the hill is over')
})

test('whoever comes in under the antlers is safe from them, and it is the head they find there', () => {
  for (const [ahead, hurts] of [[2.9, false], [5, true], [7.5, true], [9.5, false]] as const) {
    const { run, h } = meet(ahead, 0, wind('rake'))
    go(run, 1.6)
    assert.equal(h.hp < 1e6, hurts, `${ahead} m ahead`)
  }
  const { run, f } = meet(9.5, 0, wind('rake'))
  go(run, 2)
  assert.equal(f.action.kind, 'stuck')
  assert.equal(struckAt(f, (at, size) => dist(at, by(f, 3.2, 1.5)) < size)?.worth, 1)
})

test('there is a safe way between the lines of roots, and it is not the same one twice', () => {
  const safe = (attack: AttackId) => {
    const { f } = meet(9, 0, wind(attack))
    return Array.from({ length: 41 }, (_, i) => (i - 20) / 20).filter((a) => !threatens(f, { x: f.x + Math.sin(f.facing + a) * 8, z: f.z + Math.cos(f.facing + a) * 8 }, 0.4))
  }
  const [first, second] = [safe('roots'), safe('sprouts')]
  assert.ok(first.length > 5 && second.length > 5, `${first.length} and ${second.length}`)
  assert.ok(second.some((a) => !first.includes(a)))
  assert.deepEqual(first.filter((a) => Math.abs(a) < 0.8 && second.includes(a)).length < first.length / 2, true)
})

test('its heart counts for more than anything else, and only while it is bare', () => {
  const best = (f: Foe) => Math.max(...partsOf(f as Foe & { kind: 'stag' }).map((p) => p.worth))
  const { f } = meet(3, 0, wind('rear'), 2)
  assert.ok(best(f) > 2)
  for (const id of ATTACKS_OF.stag) for (const kind of ['windup', 'strike', 'recover', 'stuck'] as const) {
    if ((id === 'rear' && kind === 'windup') || (id === 'run' && kind === 'stuck')) continue
    Object.assign(f, { action: { kind, t: 0, attack: id, time: 9 }, stage: 2 })
    assert.ok(best(f) <= 1, `${id} ${kind}`)
  }
  const harm = (attack: AttackId) => { const { run, f } = meet(3, 0, wind(attack), 2); const on = struckAt(f, (at, size) => dist(at, by(f, 1.6)) < size + 0.3)!; const { full } = f; hurtFoe(run, f, { x: 0, z: 1 }, 10, 0, 0, 'cut', tune, 1, 0, on); return { lost: full - f.hp, rich: run.events.some((e) => e.type === 'hit' && e.rich) } }
  const [heart, chest] = [harm('rear'), harm('toss')]
  assert.ok(heart.lost > chest.lost * 2 && heart.rich && !chest.rich)
})

test('a run that meets the wall leaves it hanging there with its side open', () => {
  const { run, f } = meet(12, 0, { kind: 'move', t: 0 }, 2)
  f.facing += Math.PI
  Object.assign(run.heroes[0], by(f, 9))
  Object.assign(f, by(f, -4), { action: wind('run') })
  let hung = false
  go(run, 4, (o) => { hung ||= o.action.kind === 'stuck' })
  assert.ok(hung)
})

test('nobody walks through it, standing or lying', () => {
  const { f } = meet(9, 0, { kind: 'move', t: 0 }, 2)
  assert.ok(bodyOf(f).length > 1)
  f.stage = 1
  assert.ok(bodyOf(f).length)
})

test('a lost fight takes back whoever it called, and leaves it whole in its hill', () => {
  const { run, f } = meet(9, 0, wind('call'))
  go(run, 1.6)
  assert.ok(run.foes.length > 2 && run.foes.every((o) => o.group === f.group))
  f.hp = 5
  startBossAgain(run)
  assert.deepEqual([run.foes.length, run.groups[f.group].kind], [0, 'waiting'])
  go(run, 0.1)
  assert.deepEqual([run.foes.length, stagOf(run).hp === stagOf(run).full, stagOf(run).stage], [1, true, 1])
})
