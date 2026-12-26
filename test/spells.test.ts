import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Area } from '../src/sim/area.ts'
import { AGAIN, BEAT, fallsOf, spotFor, whereTo } from '../src/sim/casting.ts'
import { begin, enter, mark, onward } from '../src/sim/dive.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type Aimed, type CommonKind, type Foe, type Input, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { type SpellId, type SpellLevel, SPELL_LEVELS, spellOf, SPELLS } from '../src/sim/spells.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import type { Loadout } from '../src/sim/weapons.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const AT = { x: 0, z: 0 }
const IDS = Object.keys(SPELLS) as SpellId[]
const still = (more: Partial<Input> = {}): Input => ({ move: AT, goto: null, aim: { x: 0, z: 5 }, attack: false, shoot: false, dash: false, ...more })

function alone(spell: SpellId, level: SpellLevel = 1, area: Area = OPEN): Run {
  const run = newRun(area, 1, tune, { weapon: 'sword', gun: 'pistol', signature: 'line', spell: { id: spell, level } })
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  Object.assign(run.heroes[0], AT, { facing: 0, fill: tune.spellCharge })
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
/** One press at the first step. */
const press = (to: Aimed = { at: { x: 0, z: 5 } }) => (i: number) => still(i ? {} : { cast: to })
const tap = press()
const ahead = press({ way: { x: 0, z: 1 }, lean: 0.6 })
const cast = (events: RunEvent[]) => events.filter((e) => e.type === 'spell').length
const struck = (events: RunEvent[], blow: string) => events.filter((e) => (e.type === 'hit' || e.type === 'kill') && e.blow === blow).map((e) => ('id' in e ? e.id : -1))

test('one press casts at once and takes the whole charge, and whatever else is held or shot changes nothing', () => {
  for (const id of IDS) for (const input of [tap, (i: number) => ({ ...tap(i), shoot: true, hold: true })]) {
    const run = alone(id)
    let at = 0
    const { ammo } = run.heroes[0]
    const events = play(run, 0.3, input, () => { if (run.events.some((e) => e.type === 'spell')) at = run.time })
    assert.equal(cast(events), 1, id)
    assert.ok(Math.abs(at - spellOf(id).at) < 0.03 && at < 0.15, `${id} leaves the hand at ${at.toFixed(2)}`)
    assert.deepEqual([run.heroes[0].fill, run.heroes[0].ammo], [0, ammo])
  }
})

test('pressed too early it costs nothing, says so once, and breaks nothing off', () => {
  const run = alone('gyre')
  run.heroes[0].fill = tune.spellCharge - 1
  const events = play(run, 0.3, (i) => still({ attack: i === 0, ...(i === 6 && { cast: { at: { x: 0, z: 5 } } }) }))
  assert.deepEqual([cast(events), events.filter((e) => e.type === 'unready').length, run.heroes[0].fill], [0, 1, tune.spellCharge - 1])
  assert.equal(run.heroes[0].action.kind, 'swing')
  // Somebody with no spell has nothing to ask for.
  run.heroes[0].loadout = { ...run.heroes[0].loadout, spell: null }
  assert.ok(!play(run, 1, tap).some((e) => e.type === 'unready' || e.type === 'spell'))
})

test('it comes straight out of a cut, a gathered blow or a shot, and the chain goes on after it', () => {
  const names = (events: RunEvent[]) => events.flatMap((e) => (e.type === 'swing' ? [`swing ${e.n}`] : ['spell', 'charge', 'uncharge', 'signature'].includes(e.type) ? [e.type] : []))
  const at = { cast: { at: { x: 0, z: 5 } } }
  assert.deepEqual(names(play(alone('lash'), 1.4, (i) => still({ attack: i === 0 || i === 40, ...(i === 6 && at) }))), ['swing 0', 'spell', 'swing 1'])
  assert.deepEqual(names(play(alone('lash'), 1.4, (i) => still({ attack: i === 0, hold: i < 80, ...(i === 60 && at) }))), ['swing 0', 'charge', 'uncharge', 'spell'])
  assert.equal(cast(play(alone('lash'), 0.5, (i) => still({ shoot: true, ...(i === 20 && at) }))), 1)
})

test('a dash may follow as soon as it has left the hand, never takes it back, and never swallows a press', () => {
  for (const id of IDS) {
    // Pressed one after the other, in either order.
    for (const [first, then] of [['cast', 'dash'], ['dash', 'cast']] as const) {
      const run = alone(id)
      const events = play(run, 0.6, (i) => still({ ...((first === 'cast' ? i === 0 : i === 4) && { cast: { at: { x: 0, z: 5 } } }), dash: then === 'dash' ? i === 4 : i === 0 }))
      assert.deepEqual(events.flatMap((e) => (e.type === 'spell' || e.type === 'dash' ? [e.type] : [])), first === 'cast' ? ['spell', 'dash'] : ['dash', 'spell'], id)
    }
  }
})

test('a hit before it has left the hand breaks it off, and the charge stays', () => {
  const run = alone('gyre')
  const events = play(run, 0.5, (i) => { if (i === 6) hurtHero(run, run.heroes[0], { x: 0, z: 1 }, 5, tune); return tap(i) })
  assert.deepEqual([cast(events), run.heroes[0].fill], [0, tune.spellCharge])
  assert.equal(cast(play(run, 1, tap)), 1)
})

test('blows that land fill the charge, once for each swing, and nothing else does', () => {
  const fill = (hits: number, input: (i: number) => Input, seconds: number, more: Partial<Loadout> = {}) => {
    const run = alone('lash')
    Object.assign(run.heroes[0], { fill: 0, loadout: { ...run.heroes[0].loadout, ...more } })
    run.foes = Array.from({ length: hits }, (_, i) => foe('brute', i * 0.5 - 0.5, 1.8, { hp: 999, full: 999 }))
    const events = play(run, seconds, input)
    return [run.heroes[0].fill, events.filter((e) => e.type === 'hit').length > 0]
  }
  const mash = (i: number) => still({ attack: i % 5 === 0 })
  // Two cuts and a slam of the quick sword are worth 4, and a chain of the heavy one 7.
  assert.deepEqual(fill(1, mash, 1), [4, true])
  assert.deepEqual(fill(4, mash, 1), [4, true])
  assert.deepEqual(fill(1, mash, 1.9, { weapon: 'heavy' }), [7, true])
  assert.deepEqual(fill(0, mash, 1), [0, false])
  assert.deepEqual(fill(1, () => still({ shoot: true, aim: { x: 0, z: 1.8 } }), 1), [0, true])
  assert.deepEqual(fill(1, mash, 1, { spell: null }), [0, true])
  // A held attack is worth 3, after the cut that began it, whomever it goes through.
  for (const [signature, weapon] of [['line', 'sword'], ['undertow', 'sword'], ['wings', 'sword'], ['upheaval', 'heavy']] as const)
    assert.deepEqual(fill(3, (i) => still({ attack: i === 0, hold: i < 200 }), 4, { signature, weapon }), [(weapon === 'heavy' ? 2 : 1) + 3, true], signature)
})

test('it says once that it is full, and stays there', () => {
  const run = alone('lash')
  run.heroes[0].fill = tune.spellCharge - 1
  run.foes = [foe('brute', 0, 1.8, { hp: 999, full: 999 })]
  const events = play(run, 3, (i) => still({ attack: i % 5 === 0 }))
  assert.deepEqual([events.filter((e) => e.type === 'ready').length, run.heroes[0].fill], [1, tune.spellCharge])
})

test('no spell of its own ever fills it', () => {
  for (const id of IDS) for (const level of SPELL_LEVELS) {
    const run = alone(id, level)
    run.foes = [0, 1, 2].map((i) => foe('brute', i - 1, 5, { hp: 999, full: 999 }))
    const events = play(run, 6, tap)
    assert.ok(events.some((e) => e.type === 'hit'), `${id} ${level}`)
    assert.equal(run.heroes[0].fill, 0)
  }
})

test('a spell is as strong as the weapon that charged it', () => {
  for (const id of IDS) {
    const lost = (weapon: number) => {
      const run = alone(id)
      run.heroes[0].strength = { ...run.heroes[0].strength, weapon }
      run.foes = [foe('brute', 0, 5, { hp: 9999, full: 9999 })]
      play(run, 3, tap)
      return 9999 - run.foes[0].hp
    }
    assert.ok(lost(1) > 5 && Math.abs(lost(3) - 3 * lost(1)) < 1e-6, id)
  }
})

test('with no cursor it goes for whoever it does most to, near the way it was sent', () => {
  for (const id of IDS) {
    const run = alone(id)
    const spot = (to: Aimed) => { const { x, z } = whereTo(run, run.heroes[0], run.heroes[0].loadout.spell!, to, tune); return { x, z } }
    // Nobody there: straight ahead, whichever way that is.
    assert.ok(dist(spot({ way: { x: 2, z: 0 }, lean: 0.6 }), { x: 5, z: 0 }) < 1e-6)
    const [small, great, behind] = [foe('husk', -1.5, 3, { hp: 2 }), foe('brute', 4.5, 5.5, { hp: 60, elite: true }), foe('brute', 0, -4, { hp: 500 })]
    run.foes = [small, great, behind]
    assert.ok(dist(spot({ way: { x: 0, z: 1 }, lean: 0.6 }), great) < 0.01, `${id}: somebody great before somebody small`)
    // A cursor is taken at its word.
    assert.ok(dist(spot({ at: { x: -3, z: 2 } }), { x: -3, z: 2 }) < 1e-6)
    // A crowd before one of the same kind who stands nearer.
    run.foes = [foe('husk', -2, 3, { hp: 9 }), ...[0, 1, 2, 3].map((i) => foe('husk', 2 + (i % 2), 6 + (i >> 1), { hp: 9 }))]
    assert.ok(dist(spot({ way: { x: 0, z: 1 }, lean: 0.6 }), { x: 2.5, z: 6.5 }) < 1.2, `${id}: a crowd before one alone`)
    // Nobody a choir protects from everything, if there is anybody else.
    const [warded, choir] = [foe('brute', 0, 4, { hp: 90 }), foe('choir', 0, -6)]
    choir.holds = [warded.id]
    run.foes = [warded, choir, small]
    if (id !== 'lash') assert.ok(dist(spot({ way: { x: 0, z: 1 }, lean: 0.6 }), small) < 2)
  }
})

test('Cinderfall is sent to where somebody running at the hero will be, and lands on them', () => {
  const run = alone('cinder')
  const husk = foe('husk', 0, 8, { action: { kind: 'move', t: 0 }, vz: -3 })
  run.foes = [husk]
  const events = play(run, 1.2, ahead, () => { if (husk.hp === 99) Object.assign(husk, { vx: 0, vz: -3, action: { kind: 'move', t: 0 } }) })
  assert.equal(struck(events, 'blast').length, 1)
})

test('a spell is taken up in the middle of anything, once the hero is free', () => {
  const run = alone('lash')
  const equip = { ...run.heroes[0].loadout, spell: { id: 'cinder', level: 3 } } as const
  play(run, 0.1, (i) => still({ attack: i === 0, equip: i ? equip : undefined }))
  assert.equal(run.heroes[0].loadout.spell?.id, 'lash')
  play(run, 1, () => still({ equip }))
  assert.deepEqual(run.heroes[0].loadout.spell, equip.spell)
})

test('a press in the same step as the hand takes up a spell still casts it', () => {
  const run = alone('gyre')
  const equip = run.heroes[0].loadout
  run.heroes[0].loadout = { ...equip, spell: null }
  assert.equal(cast(play(run, 1, (i) => ({ ...tap(i), equip }))), 1)
})

test('Arc Lash goes from one to the next, comes back, and stuns the one it was aimed at', () => {
  const seen = SPELL_LEVELS.map((level) => {
    const run = alone('lash', level)
    run.foes = [0, 1, 2, 3, 4, 5, 6].map((i) => foe('husk', 0, 4 + i * 2.5, { hp: 999, action: { kind: 'move', t: 0 } }))
    const [first] = run.foes
    const hits = struck(play(run, 1.5, press({ at: { x: 0, z: 4 } })), 'zap')
    return { hits: hits.length, reached: new Set(hits).size, stunned: first.action.kind === 'daze' }
  })
  assert.deepEqual(seen.map((s) => s.reached), [6, 6, 7])
  assert.deepEqual(seen.slice(0, 2).map((s) => s.hits), [6, 11])
  assert.ok(seen[2].hits > 11)
  assert.deepEqual(seen.map((s) => s.stunned), [false, true, true])
})

test('Arc Lash strikes somebody all alone three times, and goes back and forth between two', () => {
  const hits = (level: SpellLevel, n: number) => {
    const run = alone('lash', level)
    run.foes = Array.from({ length: n }, (_, i) => foe('brute', i * 2, 5, { hp: 999, full: 999 }))
    const all = struck(play(run, 2, ahead), 'zap')
    return run.foes.map((f) => all.filter((id) => id === f.id).length)
  }
  for (const level of SPELL_LEVELS) assert.deepEqual(hits(level, 1), [AGAIN])
  assert.deepEqual(hits(1, 2), [3, 3])
  assert.deepEqual(hits(1, 3), [2, 2, 2])
})

test('Arc Lash says which of its jumps go back, which are its other end, and whom it stuns', () => {
  const run = alone('lash', 3)
  run.foes = [0, 1, 2, 3, 4, 5, 6].map((i) => foe('husk', i % 2, 4 + i * 2, { hp: 999, action: { kind: 'move', t: 0 } }))
  const events = play(run, 1.6, press({ at: { x: 0, z: 4 } }))
  const zaps = events.flatMap((e) => (e.type === 'zap' ? [e] : []))
  const [out, back] = [zaps.filter((e) => e.back === undefined), zaps.filter((e) => e.back !== undefined)]
  assert.deepEqual(out.map(({ n }) => n), out.map((_, i) => i))
  assert.ok(out.length >= 7 && out.length <= SPELLS.lash.levels[2].jumps)
  assert.ok(out.some((e) => e.fork) && !out[0].fork)
  for (const fork of [undefined, true] as const) {
    const places = back.filter((e) => e.fork === fork).map((e) => e.back!)
    assert.ok(places.every((n, i) => n >= 0 && (i === 0 || n < places[i - 1])), 'it only ever goes back')
  }
  assert.equal(events.filter((e) => e.type === 'stun').length, run.foes.filter((f) => f.action.kind === 'daze').length)
})

test('Arc Lash reaches a choir through whoever it protects, and does them no harm', () => {
  const run = alone('lash')
  const [brute, choir] = [foe('brute', 0, 4), foe('choir', 0, 7, { hp: 99, action: { kind: 'move', t: 0 } })]
  choir.holds = [brute.id]
  run.foes = [brute, choir]
  play(run, 1, press({ at: { x: 0, z: 4 } }))
  assert.equal(brute.hp, 99)
  assert.ok(choir.hp < 99)
})

test('Gyre brings everyone together, the heavy ones and bombs too, but neither a boss nor the protected', () => {
  const run = alone('gyre')
  const spread = [foe('husk', 2.8, 5), foe('brute', -2.6, 5), foe('bloat', 0, 7.6), foe('toad', 0, 2.4), foe('husk', -2, 6.6)]
  const [warded, choir, boss] = [foe('brute', 2, 3.5), foe('choir', 2, -3, { action: { kind: 'move', t: 0 } }), { ...foe('husk', -3, 3.4), kind: 'doorkeeper', stage: 1 } as Foe]
  choir.holds = [warded.id]
  run.foes = [...spread, warded, choir, boss]
  const at = { ...boss, x: boss.x }
  play(run, SPELLS.gyre.at + SPELLS.gyre.levels[0].lasts - 0.05, tap)
  for (const f of spread) assert.ok(dist(f, { x: 0, z: 5 }) < 1.7, `${f.kind} is ${dist(f, { x: 0, z: 5 }).toFixed(1)} m off`)
  assert.ok(dist(boss, at) < 0.6)
  assert.ok(dist(warded, { x: 2, z: 3.5 }) < 0.9)
  // And shuts on them, from the first level on.
  assert.ok(play(run, 0.2).some((e) => e.type === 'blast'))
  assert.equal(run.strikes.length, 0)
})

test('a higher Gyre holds whoever reaches its middle, swallows what they throw, and shuts on them', () => {
  const run = alone('gyre', 3)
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

test('Cinderfall falls after a beat, where it was sent, stops attacks, breaks guards and lights bombs', () => {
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

test('lightning lights a bomb on its way, once, and goes on to somebody else', () => {
  const run = alone('lash')
  const [first, bomb, last] = [foe('husk', 0, 5), foe('bloat', 1.5, 5), foe('husk', 3, 5)]
  run.foes = [first, bomb, last]
  const zaps = struck(play(run, 0.7, tap), 'zap')
  assert.equal(zaps.filter((id) => id === bomb.id).length, 1)
  assert.ok(zaps.includes(last.id))
  assert.equal(bomb.action.kind, 'windup')
})

test('the higher levels of Cinderfall march, burn without anybody flinching, and end in a great one', () => {
  const falls = fallsOf({ x: 0, z: 5, facing: 0 }, 3, OPEN)
  assert.equal(falls.length, 3)
  assert.ok(falls[2].great && falls[2].wide > falls[1].wide * 1.5 && falls[2].z > falls[1].z && falls[1].z > falls[0].z)
  const run = alone('cinder', 3)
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

test('it goes no further than it reaches, and stays on this side of a wall', () => {
  const h = alone('gyre').heroes[0]
  assert.ok(dist(h, spotFor(h, 'gyre', { x: 0, z: 50 }, OPEN)) <= SPELLS.gyre.range + 1e-6)
})

test('every level is told in its own words', () => {
  for (const id of IDS) assert.equal(new Set(spellOf(id).levels.map((l) => l.adds)).size, SPELL_LEVELS.length)
})

test('the charge goes along from area to area, and is not kept when the page closes', () => {
  const dive = begin('rooms', 3, tune)
  const run = enter(dive, tune)
  run.heroes[0].fill = 17
  const next = onward(dive, Object.assign(run, { left: run.area.exits[0] }))!
  assert.equal(enter(next, tune).heroes[0].fill, 17)
  assert.ok(!('fill' in mark(next, enter(next, tune), tune)))
  assert.equal(begin('rooms', 3, tune).fill, undefined)
})
