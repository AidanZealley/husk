import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Area } from '../src/sim/area.ts'
import { BEAT, fallsOf, nextJump, spotFor } from '../src/sim/casting.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type CommonKind, type Foe, type Input, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { gyreAt, type SpellId, type SpellLevel, SPELL_LEVELS, spellOf, SPELLS } from '../src/sim/spells.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const AT = { x: 0, z: 0 }
const IDS = Object.keys(SPELLS) as SpellId[]
const still = (more: Partial<Input> = {}): Input => ({ move: AT, goto: null, aim: { x: 0, z: 5 }, attack: false, shoot: false, dash: false, ...more })

function alone(spell: SpellId, level: SpellLevel = 1, area: Area = OPEN): Run {
  const run = newRun(area, 1, tune, { weapon: 'sword', off: { kind: 'spell', spell, level }, signature: 'line' })
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  Object.assign(run.heroes[0], AT, { facing: 0 })
  return run
}
let ids = 100
const foe = (kind: CommonKind, x: number, z: number, more: Partial<Foe> = {}): Foe => ({
  id: ids++, group: 0, kind, x, z, vx: 0, vz: 0, facing: 0, hp: 99, full: 99, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 }, ...more,
})
function play(run: Run, seconds: number, input: (i: number) => Input = () => still(), each?: () => void) {
  const events: RunEvent[] = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(run, [input(i)], tune); events.push(...run.events); each?.() }
  return events
}
/** The button goes down at the first step and up again after so many seconds. */
const held = (seconds: number, more: Partial<Input> = {}) => (i: number) => still({ cast: i === 0, shoot: i < seconds / STEP, ...more })
const tap = held(STEP)
const cast = (events: RunEvent[]) => events.filter((e) => e.type === 'spell').length
const struck = (events: RunEvent[], blow: string) => events.filter((e) => (e.type === 'hit' || e.type === 'kill') && e.blow === blow).map((e) => ('id' in e ? e.id : -1))

test('a tap casts at once, and holding casts as it is let go, for the same pips', () => {
  for (const id of IDS) for (const [input, when] of [[tap, 0], [held(1.5), 1.5]] as const) {
    const run = alone(id)
    let at = 0
    const events = play(run, 2.5, input, () => { if (run.events.some((e) => e.type === 'spell')) at = run.time })
    assert.equal(cast(events), 1, id)
    assert.ok(Math.abs(at - when - spellOf(id).at) < 0.03, `${id} leaves the hand at ${at.toFixed(2)}`)
    assert.equal(run.heroes[0].ammo, tune.ammo - spellOf(id).cost)
  }
})

test('a dash, a cut or a hit breaks an aim off, and the pips stay', () => {
  for (const [name, stop] of Object.entries({
    dash: (i: number) => ({ dash: i === 60 }), cut: (i: number) => ({ attack: i === 60 }), hit: (i: number) => { if (i === 60) hurtHero(run, run.heroes[0], { x: 0, z: 1 }, 5, tune); return {} },
  })) {
    var run = alone('gyre')
    const events = play(run, 3, (i) => ({ ...held(1.5)(i), ...stop(i) }))
    assert.equal(cast(events), 0, `${name}: nothing is cast, though the button was let go later`)
    assert.equal(run.heroes[0].ammo, tune.ammo)
    // Another press is another spell.
    assert.equal(cast(play(run, 1, tap)), 1)
  }
})

test('it comes straight out of a cut, the chain goes on after it, and nothing is cast without the pips', () => {
  const run = alone('lash')
  const events = play(run, 1.4, (i) => still({ attack: i === 0 || i === 62, cast: i === 6, shoot: i >= 6 && i < 40 }))
  const names = events.flatMap((e) => (e.type === 'swing' ? [`swing ${e.n}`] : e.type === 'spell' ? ['spell'] : []))
  assert.deepEqual(names, ['swing 0', 'spell', 'swing 1'])
  const poor = alone('gyre')
  poor.heroes[0].ammo = 2
  const said = play(poor, 1, tap)
  assert.deepEqual([cast(said), said.filter((e) => e.type === 'empty').length, poor.heroes[0].ammo], [0, 1, 2])
})

test('a spell in the hand is taken up in the middle of anything, once the hero is free', () => {
  const run = alone('lash')
  play(run, 0.5, held(9))
  const equip = { ...run.heroes[0].loadout, off: { kind: 'spell', spell: 'cinder', level: 5 } } as const
  play(run, 0.2, () => still({ shoot: true, equip }))
  assert.equal(run.heroes[0].action.kind === 'aim' && run.heroes[0].action.spell, 'lash')
  play(run, 1, () => still({ equip }))
  assert.deepEqual(run.heroes[0].loadout.off, equip.off)
})

test('a press in the same step as the hand takes up a spell still casts it', () => {
  const run = alone('gyre')
  const equip = run.heroes[0].loadout
  run.heroes[0].loadout = { ...equip, off: { kind: 'gun', gun: 'pistol' } }
  assert.equal(cast(play(run, 1, (i) => ({ ...tap(i), equip }))), 1)
})

test('Arc Lash goes from one to the next, comes back, and stuns the one it was aimed at', () => {
  const line = () => [0, 1, 2, 3, 4, 5, 6].map((i) => foe('husk', 0, 4 + i * 2.5, { action: { kind: 'move', t: 0 } }))
  const seen = SPELL_LEVELS.map((level) => {
    const run = alone('lash', level)
    run.foes = line()
    const [first] = run.foes
    const hits = struck(play(run, 1.5, held(STEP, { aim: { x: 0, z: 4 } })), 'zap')
    return { hits: hits.length, reached: new Set(hits).size, stunned: first.action.kind === 'daze' }
  })
  assert.deepEqual(seen.map((s) => s.reached), [4, 6, 6, 6, 7])
  assert.deepEqual(seen.map((s) => s.hits), [4, 6, 11, 11, 12])
  assert.deepEqual(seen.map((s) => s.stunned), [false, false, false, true, true])
})

test('Arc Lash says which of its jumps go back, which are its other end, and whom it stuns', () => {
  const run = alone('lash', 5)
  run.foes = [0, 1, 2, 3, 4, 5, 6].map((i) => foe('husk', i % 2, 4 + i * 2, { action: { kind: 'move', t: 0 } }))
  const events = play(run, 1.6, held(STEP, { aim: { x: 0, z: 4 } }))
  const zaps = events.flatMap((e) => (e.type === 'zap' ? [e] : []))
  const [out, back] = [zaps.filter((e) => e.back === undefined), zaps.filter((e) => e.back !== undefined)]
  assert.deepEqual(out.map(({ n }) => n), [0, 1, 2, 3, 4, 5, 6])
  assert.ok(out.some((e) => e.fork) && !out[0].fork)
  for (const fork of [undefined, true] as const) {
    const places = back.filter((e) => e.fork === fork).map((e) => e.back!)
    assert.ok(places.every((n, i) => n >= 0 && (i === 0 || n < places[i - 1])), 'it only ever goes back')
  }
  assert.equal(events.filter((e) => e.type === 'stun').length, run.foes.filter((f) => f.action.kind === 'daze').length)
})

test('Arc Lash reaches a choir through whoever it protects, and does them no harm', () => {
  const run = alone('lash')
  const [brute, choir] = [foe('brute', 0, 4), foe('choir', 0, 7, { hp: FOES.choir.hp, action: { kind: 'move', t: 0 } })]
  choir.holds = [brute.id]
  run.foes = [brute, choir]
  play(run, 1, held(STEP, { aim: { x: 0, z: 4 } }))
  assert.equal(brute.hp, 99)
  assert.ok(choir.hp < FOES.choir.hp)
})

test('Gyre brings everyone together, the heavy ones and bombs too, but neither a boss nor the protected', () => {
  const run = alone('gyre')
  const spread = [foe('husk', 2.8, 5), foe('brute', -2.6, 5), foe('bloat', 0, 7.6), foe('toad', 0, 2.4), foe('husk', -2, 6.6)]
  const [warded, choir, boss] = [foe('brute', 2, 3.5), foe('choir', 2, -3, { action: { kind: 'move', t: 0 } }), { ...foe('husk', -3, 3.4), kind: 'doorkeeper', stage: 1 } as Foe]
  choir.holds = [warded.id]
  run.foes = [...spread, warded, choir, boss]
  const at = { ...boss, x: boss.x }
  play(run, 2.3, tap)
  for (const f of spread) assert.ok(dist(f, { x: 0, z: 5 }) < 1.7, `${f.kind} is ${dist(f, { x: 0, z: 5 }).toFixed(1)} m off`)
  assert.ok(dist(boss, at) < 0.6)
  assert.ok(dist(warded, { x: 2, z: 3.5 }) < 0.9)
  assert.equal(run.strikes.length, 0)
})

test('a higher Gyre holds whoever reaches its middle, swallows what they throw, and shuts on them', () => {
  const run = alone('gyre', 5)
  const husk = foe('husk', 1.5, 5, { action: { kind: 'move', t: 0 } })
  run.foes = [husk]
  const events = play(run, 2.8, tap, () => { if (run.strikes[0]?.t > 2) assert.ok(husk.held > 0) })
  assert.ok(!events.some((e) => e.type === 'strike'))
  run.shots.push({ id: 9, x: 0, z: 6.8, vx: 0, vz: -7, life: 9, from: 'foe' })
  play(run, 0.3)
  assert.equal(run.shots.length, 0, 'swallowed on its way to the hero')
  const end = play(run, 0.5)
  assert.deepEqual([end.filter((e) => e.type === 'blast').length, husk.hp < 99, run.strikes.length], [1, true, 0])
})

test('Cinderfall falls after a beat, where the mark said, stops attacks, breaks guards and lights bombs', () => {
  const run = alone('cinder')
  const winds = foe('brute', 0.8, 5, { action: { kind: 'windup', t: 0.7 }, facing: Math.PI })
  const guard = foe('bulwark', 0, 6, { action: { kind: 'move', t: 0 }, facing: Math.PI })
  const bomb = foe('bloat', -1.2, 5)
  run.foes = [winds, guard, bomb]
  const before = play(run, SPELLS.cinder.at + 0.3, tap)
  assert.ok(!struck(before, 'blast').length)
  const events = play(run, BEAT - 0.25)
  assert.equal(struck(events, 'blast').length, 3)
  assert.notEqual(winds.action.kind, 'windup')
  assert.ok(events.some((e) => e.type === 'break'))
  assert.equal(bomb.action.kind, 'windup')
})

test('the higher levels of Cinderfall march, burn without anybody flinching, and end in a great one', () => {
  const falls = fallsOf({ x: 0, z: 5, facing: 0 }, 5, OPEN)
  assert.equal(falls.length, 3)
  assert.ok(falls[2].great && falls[2].wide > falls[1].wide * 1.5 && falls[2].z > falls[1].z && falls[1].z > falls[0].z)
  const run = alone('cinder', 4)
  play(run, 1.6, tap)
  const late = foe('brute', 0, 5, { action: { kind: 'windup', t: 0 }, facing: Math.PI, hp: 9, full: 9 })
  run.foes = [late]
  const events = play(run, 0.45)
  assert.ok(late.hp < 9)
  assert.equal(late.action.kind, 'windup')
  assert.ok(struck(events, 'burn').length)
  play(run, 5)
  assert.equal(run.strikes.length, 0)
})

test('what is drawn on the floor is where it goes: within reach, and on this side of a wall', () => {
  const run = alone('gyre')
  const h = run.heroes[0]
  assert.ok(dist(h, spotFor(h, 'gyre', { x: 0, z: 50 }, run.area)) <= SPELLS.gyre.range + 1e-6)
  run.foes = [foe('husk', 0, 4)]
  assert.equal(nextJump(run, { x: 0, z: 5, hand: h, path: [] }, SPELLS.lash.levels[0])?.foe, run.foes[0])
})

test('every level is told in its own words, and the third and fifth change what it can do', () => {
  for (const id of IDS) {
    const { levels } = spellOf(id)
    assert.equal(new Set(levels.map((l) => l.adds)).size, SPELL_LEVELS.length)
  }
  assert.ok(!gyreAt(2).shuts && gyreAt(3).shuts && !gyreAt(4).holds && gyreAt(5).holds)
})
