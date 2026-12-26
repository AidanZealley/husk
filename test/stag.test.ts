import assert from 'node:assert/strict'
import { test } from 'node:test'
import { denOf } from '../src/sim/area.ts'
import { MOVES } from '../src/sim/boss.ts'
import { atBoss, enter } from '../src/sim/dive.ts'
import { AGAIN } from '../src/sim/casting.ts'
import { ATTACKS, ATTACKS_OF, bodyOf, isBoss, partsOf, struckAt, threatens } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { startBossAgain } from '../src/sim/horde.ts'
import { dist, type Vec, wrap } from '../src/sim/math.ts'
import { type AttackId, type Foe, type Input, type Run, STEP } from '../src/sim/run.ts'
import type { SkillLevel } from '../src/sim/skills.ts'
import { gyreAt, type SpellId, spellOf } from '../src/sim/spells.ts'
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

/** A spell of the first level cast at a spot from the middle of the stag, at the first step: how often each strikes something that is all alone, and a spot from which it only reaches a foreleg. */
const ALONE: Record<SpellId, { hits: number; leg: readonly [number, number] }> = { lash: { hits: AGAIN, leg: [1.5, 3.2] }, gyre: { hits: 1, leg: [1.8, 5] }, cinder: { hits: 1, leg: [2.6, 5.4] } }
function castAt(spell: SpellId, level: SkillLevel, [ahead, side]: readonly [number, number], action: Foe['action'], stage: 1 | 2) {
  const { run, f, h } = meet(6, 4, action, stage)
  Object.assign(h, { loadout: { ...h.loadout, spell: { id: spell, level } }, dust: 1 })
  const aim = by(f, ahead, side)
  const hits: { x: number; z: number; blow: string; rich?: true; leg?: true }[] = []
  let lost = 0
  const { x, z, facing } = f
  for (let i = 0; i < 4.5 / STEP; i++) {
    // It stays as it is and where it is for as long as this takes.
    Object.assign(f, { x, z, facing, action: { ...action } })
    const { hp } = f
    step(run, [{ ...still, cast: i ? undefined : { at: aim } }], tune)
    const here = run.events.filter((e) => e.type === 'hit' && e.id === f.id) as unknown as typeof hits
    if (here.length && !hits.length) lost = hp - f.hp
    hits.push(...here)
  }
  return { hits, lost: lost / tune.damage, f, power: spellOf(spell).levels[level - 1].damage, aim }
}

for (const spell of Object.keys(ALONE) as SpellId[]) test(`${spell} counts for whatever part of the stag it lands on`, () => {
  const { hits, leg: beside } = ALONE[spell]
  const level = 1
  const heart = castAt(spell, level, [1.2, 0], { kind: 'windup', t: 0.1, attack: 'rear' }, 2)
  assert.equal(heart.hits.length, hits)
  assert.ok(heart.hits[0].rich && dist(heart.hits[0], by(heart.f, 0.9)) < 0.01, 'on the heart')
  assert.ok(Math.abs(heart.lost - heart.power * 2.4) < 1e-6, `${heart.lost} for ${heart.power}`)
  // Beside a foreleg, out of reach of the head.
  const leg = castAt(spell, level, beside, { kind: 'move', t: 0 }, 1)
  assert.equal(leg.hits.length, hits)
  assert.ok(leg.hits[0].leg && !heart.hits[0].leg, 'and says so, because it is heard')
  assert.ok(!leg.hits[0].rich && dist(leg.hits[0], by(leg.f, 2.3, 1.9)) < 0.01, 'on the leg')
  assert.ok(Math.abs(leg.lost - leg.power * 0.5) < 1e-6, `${leg.lost} for ${leg.power}`)
  // Far from all of it.
  assert.equal(castAt(spell, level, [9.5, -1], { kind: 'move', t: 0 }, 1).hits.length, 0)
})

test('a floor that burns under the heart burns the heart', () => {
  const burns = castAt('cinder', 3, [1.2, 0], { kind: 'windup', t: 0.1, attack: 'rear' }, 2).hits.filter((e) => e.blow === 'burn')
  assert.ok(burns.length > 4 && burns.every((e) => e.rich))
})

test('no whirl moves the stag or holds it, though it drags whoever is beside it', () => {
  const spot = (level: SkillLevel | null, stage: 1 | 2, lasts = gyreAt(level ?? 1).lasts) => {
    const { run, f, h } = meet(8, 0, { kind: 'move', t: 0 }, stage)
    const p = by(f, 4, -3)
    run.foes.push({ ...f, ...p, id: 999, kind: 'husk', stage: undefined, hp: 99, full: 99, action: { kind: 'daze', t: 0, time: 1e9 } })
    if (level) run.strikes.push({ ...by(f, 2, -2), kind: 'gyre', by: 0, t: 0, level })
    h.safe = 1e9
    const held: number[] = []
    // Up to the clap, which strikes it and so stops it for an instant, as any blow does.
    go(run, lasts - 0.05, (o) => held.push(o.held))
    const husk = run.foes.find((o) => o.id === 999)!
    return { at: { x: f.x, z: f.z, facing: f.facing }, held: Math.max(...held), dragged: dist(husk, p) }
  }
  for (const stage of [1, 2] as const) for (const level of [1, 3] as const) {
    const [with_, without] = [spot(level, stage), spot(null, stage, gyreAt(level).lasts)]
    assert.ok(dist(with_.at, without.at) < 1e-9 && with_.at.facing === without.at.facing, `stage ${stage}`)
    assert.equal(with_.held, 0)
    assert.ok(with_.dragged > 1 && without.dragged < 0.5, `${with_.dragged} and ${without.dragged}`)
  }
})
