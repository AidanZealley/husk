import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Area } from '../src/sim/area.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type CommonKind, type Foe, type Input, join, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { isRunning } from '../src/sim/signatures.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { GATHER, type SignatureId, signatureOf, SIGNATURES, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const AT = { x: 0, z: 0 }
const IDS = Object.keys(SIGNATURES) as SignatureId[]
/** Each signature in the hands it was made for. */
const heldBy = (id: SignatureId): WeaponId => (id === 'upheaval' ? 'heavy' : 'sword')
const still = (more: Partial<Input> = {}): Input => ({ move: AT, goto: null, aim: { x: 0, z: 99 }, attack: false, shoot: false, dash: false, ...more })

function alone(signature: SignatureId = 'line', area: Area = OPEN, weapon = heldBy(signature)): Run {
  const run = newRun(area, 1, tune, { weapon, off: { kind: 'gun', gun: 'pistol' }, signature })
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  Object.assign(run.heroes[0], AT, { facing: 0 })
  return run
}
let ids = 100
const foe = (kind: CommonKind, x: number, z: number, more: Partial<Foe> = {}): Foe => ({
  id: ids++, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 }, ...more,
})
/** When the first cut could be followed by something, and so when a hold starts to gather. */
const chains = (weapon: WeaponId) => { const [s] = WEAPONS[weapon].swings; return s.time * s.chain }
/** The button goes down at the first step and up again after so many seconds. */
const held = (seconds: number, more: Partial<Input> = {}) => (i: number) => still({ attack: i === 0, hold: i < seconds / STEP, ...more })
function play(run: Run, seconds: number, input: (i: number) => Input, each?: () => void) {
  const events: RunEvent[] = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(run, [input(i), ...run.heroes.slice(1).map(() => still())], tune); events.push(...run.events); each?.() }
  return events
}
/** Lets one go as if it had been gathered for so long, without the cut that comes first. */
function release(run: Run, seconds = 2, gathered: number = GATHER.full, each?: () => void) {
  run.heroes[0].action = { kind: 'charge', t: gathered }
  return play(run, seconds, () => still(), each)
}
const names = (events: RunEvent[]) => events.flatMap((e) => (e.type === 'swing' ? [`swing ${e.n}`] : ['charge', 'charged', 'uncharge', 'signature', 'down', 'dead', 'dash'].includes(e.type) ? [e.type] : []))
const partsOf = (events: RunEvent[]) => events.flatMap((e) => (e.type === 'part' ? [e.part] : []))
const struck = (events: RunEvent[]) => events.filter((e) => (e.type === 'hit' || e.type === 'kill') && e.blow === 'signature')
const ENDS = ['uncharge', 'signature', 'down', 'dead', 'lost']

/** What the hum that plays while a hero gathers depends on. */
function endsOnce(events: RunEvent[], label: string) {
  let gathering = false
  for (const e of events) {
    if (!('hero' in e) || e.hero !== 0) continue
    if (e.type === 'charge') { assert.ok(!gathering, `${label}: begins twice`); gathering = true }
    else if (e.type === 'charged') assert.ok(gathering, `${label}: full of nothing`)
    else if (gathering && ENDS.includes(e.type)) gathering = false
    else assert.ok(e.type !== 'uncharge' && e.type !== 'signature', `${label}: ends twice`)
  }
  assert.ok(!gathering, `${label}: never ends`)
}

test('a press cuts on the very step it comes, held or not', () => {
  for (const id of IDS) for (const hold of [false, true]) {
    const run = alone(id)
    step(run, [still({ attack: true, hold })], tune)
    assert.deepEqual(names(run.events), ['swing 0'], id)
  }
})

test('nothing repeats by itself: however long it is held, one press is one cut and one signature', () => {
  for (const id of IDS) {
    assert.deepEqual(names(play(alone(id), 7, held(4))), ['swing 0', 'charge', 'charged', 'signature'], id)
    assert.deepEqual(names(play(alone(id), 3, held(0.05))), ['swing 0'], id)
  }
})

test('pressing fast goes on with the chain, even with the button down as each cut ends', () => {
  const events = play(alone(), 1.5, (i) => still({ attack: i % 18 === 0, hold: i % 18 < 14 }))
  assert.deepEqual(names(events).slice(0, 4), ['swing 0', 'swing 1', 'swing 2', 'swing 0'])
  assert.ok(!names(events).includes('charge'))
})

test('letting go too soon does nothing, and the next press goes on with the chain', () => {
  const up = chains('sword') + GATHER.least * 0.6
  const events = play(alone(), up + 0.5, (i) => still({ attack: i === 0 || i === Math.round((up + 0.1) / STEP), hold: i < up / STEP }))
  assert.deepEqual(names(events), ['swing 0', 'charge', 'uncharge', 'swing 1'])
})

test('it is as strong as it was gathered, and no stronger for being held at full', () => {
  for (const id of IDS) {
    const powers = [GATHER.least + 0.03, (GATHER.least + GATHER.full) / 2, GATHER.full + 1].map((t) => {
      const e = play(alone(id), t + 3, held(chains(heldBy(id)) + t)).find((e) => e.type === 'signature')
      return e?.type === 'signature' ? e.power : NaN
    })
    assert.ok(powers[0] < 0.12 && powers[1] > 0.45 && powers[1] < 0.55 && powers[2] === 1, `${id}: ${powers}`)
  }
})

test('they walk slowly and turn freely while they gather, and can do nothing for a while once it goes off', () => {
  for (const id of IDS) {
    const run = alone(id)
    const h = run.heroes[0]
    const long = chains(heldBy(id)) + GATHER.full
    play(run, long, (i) => ({ ...held(9)(i), move: { x: 1, z: 0 }, aim: { x: h.x - 9, z: h.z } }))
    assert.equal(h.action.kind, 'charge')
    assert.ok(Math.abs(Math.hypot(h.vx, h.vz) - tune.moveSpeed * GATHER.pace) < 0.1)
    assert.ok(Math.sin(h.facing) < -0.99, 'they face where they aim, not where they walk')
    // Presses everything there is until something else comes of it.
    const spec = signatureOf(id)
    const from = run.time
    const events = play(run, 2, (i) => still({ attack: i > 2, dash: i > 2, shoot: i > 2 }), () => {})
    const free = events.findIndex((e) => e.type === 'dash')
    assert.ok(free > 0 && !events.slice(0, free).some((e) => e.type === 'swing' || e.type === 'shot'), id)
    assert.ok(from > 0 && (spec.kind === 'through' || (spec.time - spec.at > 0.45 && spec.time - spec.at < 0.65)), `${id} is open for ${(spec.time - spec.at).toFixed(2)} s`)
  }
})

test('every gathering ends exactly once, however it ends', () => {
  for (const id of IDS) {
    const weapon = heldBy(id)
    const [from, full] = [chains(weapon), chains(weapon) + GATHER.full]
    const strike = (run: Run) => run.shots.push({ id: 9, x: run.heroes[0].x, z: run.heroes[0].z, vx: 0.01, vz: 0, life: 1, from: 'foe' })
    /** Plays a hold, and does something to the run in the middle of it. */
    const during = (label: string, does: (run: Run) => void, wants: string[], run = alone(id)) => {
      const before = play(run, full + 0.1, held(9))
      assert.equal(names(before).at(-1), 'charged', `${id}, ${label}`)
      does(run)
      const after = play(run, 2, (i) => still({ hold: i < 30 }))
      endsOnce([...before, ...after], `${id}, ${label}`)
      assert.deepEqual(names(after), wants, `${id}, ${label}`)
      return run
    }
    during('let go', () => {}, ['signature'])
    during('wounded', strike, WEAPONS[weapon].steady ? ['signature'] : ['uncharge'])
    during('killed', (run) => { run.heroes[0].hp = 1; strike(run) }, ['dead'])
    during('felled beside a friend', (run) => { run.heroes[0].hp = 1; strike(run) }, ['down'], join(alone(id), tune))
    during('cleared', (run) => { run.groups[0] = { kind: 'clear' } }, ['signature'])
    // The way out opens under them, or the way down does.
    const area: Area = { ...OPEN, exits: [{ at: { x: 0, z: 0 }, to: null, sign: '', needs: [0] }], pit: { x: 0, z: 0 } }
    const out = during('leaving', (run) => { run.groups[0] = { kind: 'clear' }; Object.assign(run.heroes[0], AT) }, ['uncharge'], alone(id, area))
    assert.ok(out.left && out.left !== 'down')
    const down = alone(id, { ...area, exits: [] })
    down.pit = { grade: 'low', stuff: false, now: { kind: 'open', held: 0 } }
    down.groups[0] = { kind: 'clear' }
    const events = play(down, full + 1, (i) => ({ ...held(9)(i), use: i * STEP > from }))
    assert.equal(down.left, 'down')
    endsOnce(events, `${id}, going down`)

    const dashed = play(alone(id), full + 1, (i) => ({ ...held(9)(i), dash: i === Math.round(full / STEP) - 5, move: { x: 1, z: 0 } }))
    endsOnce(dashed, `${id}, a dash`)
    assert.deepEqual(names(dashed), ['swing 0', 'charge', 'uncharge', 'dash'], 'and holding on does not begin again')
    for (const seconds of [from + 0.02, from + GATHER.least + 0.05, full, full + 2]) endsOnce(play(alone(id), seconds + 2, held(seconds)), `${id}, held for ${seconds.toFixed(2)}`)
  }
})

test('one is worth about two slams to whoever it hits, once each, and stops a wind-up', () => {
  for (const id of IDS) {
    const run = alone(id)
    const { swings } = WEAPONS[heldBy(id)]
    const f = foe('acolyte', 0, 1.5, { hp: 99, action: { kind: 'windup', t: 0 } })
    run.foes = [f]
    const events = release(run)
    const worth = (99 - f.hp) / swings.at(-1)!.damage
    assert.ok(worth > 1.9 && worth < 2.1, `${id}: ${worth.toFixed(2)} slams`)
    assert.equal(struck(events).length, id === 'undertow' ? 2 : 1, id)
    assert.ok(!events.some((e) => e.type === 'strike'), `${id} lets it strike`)
    const weak = alone(id)
    weak.foes = [foe('husk', 0, 2.5, { hp: 99 })]
    release(weak, 2, GATHER.least)
    assert.ok(weak.foes[0].hp > f.hp + 2, `${id} is as strong when it is let go early`)
  }
})

test('one knocks a shield aside, from in front', () => {
  for (const id of IDS) {
    const run = alone(id)
    run.foes = [foe('bulwark', 0, 2.2, { action: { kind: 'move', t: 0 }, hp: 99 })]
    const events = release(run)
    // Undertow has hooked them round by their backs.
    assert.ok(id === 'undertow' ? struck(events).length === 2 : events.some((e) => e.type === 'break'), id)
  }
})

test('Clean Line goes through everyone in the way and out on the other side, and all of it opens at once', () => {
  const run = alone('line')
  run.foes = [foe('husk', 0, 1.5), foe('brute', 0.6, 3.5), foe('husk', -0.8, 5), foe('husk', 3.5, 4)]
  const [, , , beside] = run.foes
  let hung = 0
  const events = release(run, 2, GATHER.full, () => { const [s] = run.strikes; if (s?.kind === 'cuts') hung = Math.max(hung, s.hit.length) })
  assert.ok(dist(run.heroes[0], { x: 0, z: 7 }) < 0.5, `they end ${run.heroes[0].z.toFixed(1)} m on`)
  assert.equal(hung, 3)
  assert.deepEqual(partsOf(events), ['stop', 'open'])
  const open = events.findIndex((e) => e.type === 'part' && e.part === 'open')
  assert.equal(struck(events.slice(0, open)).length, 0, 'nobody bleeds before then')
  assert.equal(struck(events).length, 3)
  assert.equal(beside.hp, FOES.husk.hp)
  assert.equal(run.strikes.length, 0)
})

test('a boss is solid: a Clean Line that sets off right against one goes no further, but still cuts it', () => {
  const run = alone()
  const boss = { ...foe('husk', 0, 1.8), kind: 'doorkeeper', hp: 200, full: 200, action: { kind: 'stuck', t: 0, time: 1e9, attack: 'wedge' } } as Foe
  run.foes = [boss]
  const events = release(run, 1)
  assert.deepEqual(partsOf(events), ['stop', 'open'])
  assert.equal(struck(events).length, 1)
  assert.ok(run.heroes[0].z < boss.z)
})

test('the cuts of a Clean Line open even if the hero is put out of it', () => {
  const run = alone('line')
  run.foes = [foe('husk', 0, 1.5)]
  run.heroes[0].action = { kind: 'charge', t: GATHER.full }
  play(run, 0.2, () => still())
  assert.ok(isRunning(run.heroes[0]))
  hurtHero(run, run.heroes[0], { x: 1, z: 9 }, 5, tune)
  assert.equal(run.heroes[0].action.kind, 'hurt')
  const events = play(run, 1, () => still())
  assert.equal(struck(events).length, 1)
})

test('Undertow drags everyone round the hero into a heap, and rips through it', () => {
  const run = alone('undertow')
  run.foes = Array.from({ length: 8 }, (_, i) => foe('husk', Math.sin(i * 0.785) * 4.6, Math.cos(i * 0.785) * 4.6))
  let near = 0
  const events = release(run, 2, GATHER.full, () => { if (partsOf(run.events).includes('rip')) near = run.events.filter((e) => e.type === 'kill' || e.type === 'hit').length })
  assert.deepEqual(partsOf(events), ['pull', 'rip'])
  assert.equal(near, 8, 'the second turn reaches all it gathered')
  assert.equal(run.kills, 8)
})

test('Oathwings fly out through a long line, wider as they go, and Upheaval comes up tooth by tooth', () => {
  for (const [id, last] of [['wings', 8.8], ['upheaval', 7.8]] as const) {
    const run = alone(id)
    run.foes = [foe('husk', 0, 1.5), foe('husk', 0, 4), foe('choir', 0, last), foe('husk', 3.4, 1), foe('husk', 2.4, last - 0.6), foe('husk', 0, -4), foe('husk', 0, 12)]
    const times = new Map<number, number>()
    const events = release(run, 2, GATHER.full, () => { for (const e of run.events) if (e.type === 'kill') times.set(e.id, run.time) })
    const [a, b, c, wideNear, wideFar] = [...run.foes, ...events.filter((e) => e.type === 'kill')].map(({ id }) => id).sort((x, y) => x - y)
    assert.ok(times.get(a)! < times.get(b)! && times.get(b)! < times.get(c)!, `${id} takes them one after another`)
    assert.ok(!times.has(wideNear) && times.has(wideFar), `${id} is wider at its end`)
    assert.equal(run.kills, 4)
    assert.deepEqual(partsOf(events), id === 'wings' ? ['fly'] : ['land', ...Array(7).fill('tooth')])
    assert.ok(partsOf(release(alone(id), 2, GATHER.least + 0.1)).length <= (id === 'wings' ? 1 : 5), 'and a weak one goes less far')
  }
})

test('nothing goes through a wall', () => {
  const plan = OPEN.shape
  assert.ok(plan.kind === 'plan')
  // A wall across the room, 3 to 4.5 m ahead.
  const row = plan.rows / 2 + 2
  const area: Area = { ...OPEN, shape: { ...plan, solid: plan.solid.map((s, i) => s || Math.floor(i / plan.cols) === row) } }
  for (const id of IDS) {
    const run = alone(id, area)
    run.foes = [foe('husk', 0.75, 5), foe('husk', -0.75, 5)]
    release(run)
    assert.deepEqual([run.heroes[0].z < 3, run.kills, run.foes.every((f) => f.hp === f.full)], [true, 0, true], id)
  }
})

test('what an enemy has thrown is cut out of the air', () => {
  for (const id of IDS) {
    const run = alone(id)
    release(run, signatureOf(id).at + 0.02)
    run.shots = [{ id: 1, x: 0, z: run.heroes[0].z + 1.4, vx: 0, vz: 0.1, life: 9, from: 'foe' }]
    if (id === 'undertow') continue // which only does so as it turns
    play(run, 0.4, () => still())
    assert.equal(run.shots.length, 0, id)
  }
})
