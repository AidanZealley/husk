import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Area } from '../src/sim/area.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtHero } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type CommonKind, type Foe, type Input, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { floorOf } from '../src/sim/signatures.ts'
import { SKILL_LEVELS, type SkillLevel } from '../src/sim/skills.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { type SignatureId, signatureOf, SIGNATURES, type WeaponId, WEAPONS } from '../src/sim/weapons.ts'
import { OPEN } from './open.ts'

const tune = defaultTune()
const AT = { x: 0, z: 0 }
const IDS = Object.keys(SIGNATURES) as SignatureId[]
/** Each signature in the hands it was made for. */
const heldBy = (id: SignatureId): WeaponId => (SIGNATURES[id].for === 'heavy' ? 'heavy' : 'sword')
const still = (more: Partial<Input> = {}): Input => ({ move: AT, goto: null, aim: { x: 0, z: 99 }, attack: false, shoot: false, dash: false, ...more })

function alone(id: SignatureId = 'line', area: Area = OPEN, weapon = heldBy(id), level: SkillLevel = 1): Run {
  const run = newRun(area, 1, tune, { weapon, gun: 'pistol', spell: null, signature: { id, level } })
  for (const g of run.groups) Object.assign(g, { t: 1e9 })
  Object.assign(run.heroes[0], AT, { facing: 0 })
  return run
}
let ids = 100
const foe = (kind: CommonKind, x: number, z: number, more: Partial<Foe> = {}): Foe => ({
  id: ids++, group: 0, kind, x, z, vx: 0, vz: 0, facing: Math.PI, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: 0, action: { kind: 'daze', t: 0, time: 1e9 }, ...more,
})
function play(run: Run, seconds: number, input: (i: number) => Input, each?: () => void) {
  const events: RunEvent[] = []
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(run, [input(i), ...run.heroes.slice(1).map(() => still())], tune); events.push(...run.events); each?.() }
  return events
}
/** One heavy attack, pressed at the first step, by somebody with a full bar. */
function release(run: Run, seconds = 2, each?: () => void) {
  run.heroes[0].dust = 1
  return play(run, seconds, (i) => still({ heavy: i === 0 }), each)
}
const names = (events: RunEvent[]) => events.flatMap((e) => (e.type === 'swing' ? [`swing ${e.n}`] : ['signature', 'unready', 'down', 'dead', 'dash'].includes(e.type) ? [e.type] : []))
const partsOf = (events: RunEvent[]) => events.flatMap((e) => (e.type === 'part' ? [e.part] : []))
const struck = (events: RunEvent[]) => events.filter((e) => (e.type === 'hit' || e.type === 'kill') && (e.blow === 'signature' || e.blow === 'echo'))
/** Seconds from the press to where nothing more of it can be taken away. */
const lands = (id: SignatureId) => { const s = signatureOf(id); return s.at + (s.kind === 'through' ? s.runs : 0) }

test('one press is one heavy attack, at once, and takes its share of the bar', () => {
  for (const id of IDS) {
    const run = alone(id)
    run.heroes[0].dust = 1
    step(run, [still({ heavy: true })], tune)
    assert.deepEqual(names(run.events), ['signature'], id)
    assert.ok(Math.abs(run.heroes[0].dust - (1 - signatureOf(id).costs)) < 1e-9, id)
    assert.deepEqual(names(play(run, 2, () => still())), [], id)
  }
})

test('what a full bar holds: four quick ones or two heavy ones, and then a soft no that breaks nothing off', () => {
  for (const id of IDS) {
    const run = alone(id)
    run.heroes[0].dust = 1
    const many = 1 / signatureOf(id).costs
    const events = play(run, 7, (i) => still({ heavy: i % 150 === 0 && i / 150 < many + 1 }))
    assert.deepEqual(names(events), [...Array(many).fill('signature'), 'unready'], id)
    const cut = play(run, 0.1, (i) => still({ attack: i === 0, heavy: i === 6 }))
    assert.deepEqual([names(cut), run.heroes[0].action.kind, run.heroes[0].dust < 1e-6], [['swing 0', 'unready'], 'swing', true], id)
  }
})

test('it comes straight out of a cut or a shot, and the chain begins again soon after it lands', () => {
  for (const id of IDS) {
    const run = alone(id)
    run.heroes[0].dust = 1
    assert.deepEqual(names(play(run, 1.3, (i) => still({ attack: i === 0 || i > 40, heavy: i === 10 }))).slice(0, 3), ['swing 0', 'signature', 'swing 0'], id)
    const shooting = alone(id)
    shooting.heroes[0].dust = 1
    assert.ok(names(play(shooting, 0.3, (i) => still({ shoot: true, heavy: i === 20 }))).includes('signature'), id)
  }
})

test('nothing hurts them from the press until it has landed, and everything does after that', () => {
  const strike = (run: Run) => hurtHero(run, run.heroes[0], { x: 1, z: 9 }, 5, tune)
  for (const id of IDS) {
    const run = alone(id)
    run.heroes[0].dust = 1
    const until = lands(id)
    let hurt = 0
    play(run, until - STEP * 1.5, (i) => still({ heavy: i === 0 }), () => { hurt += Number(strike(run)) })
    assert.deepEqual([hurt, run.heroes[0].action.kind], [0, 'signature'], id)
    play(run, STEP * 3, () => still())
    assert.ok(strike(run), `${id} can be hurt once it is over`)
  }
})

test('a press just before they can is kept, one long before is not, and a dash gets them away soon after it lands', () => {
  for (const id of IDS) {
    const kept = alone(id)
    kept.heroes[0].dust = 1
    kept.heroes[0].action = { kind: 'hurt', t: 0 }
    assert.ok(names(play(kept, 1, (i) => still({ heavy: i === 0 }))).includes('signature'), `${id} out of a stagger`)
    const run = alone(id)
    run.heroes[0].dust = 1
    let away = NaN
    play(run, 1.5, (i) => still({ heavy: i === 0, dash: i > 0, move: { x: 1, z: 0 } }), () => { if (run.events.some((e) => e.type === 'dash') && Number.isNaN(away)) away = run.time })
    const s = signatureOf(id)
    assert.ok(away >= lands(id) - 1e-6 && away <= s.time, `${id} dashes at ${away.toFixed(2)}`)
  }
})

test('quick ones land in about a tenth of a second and heavy ones in three', () => {
  for (const id of IDS) {
    const s = signatureOf(id)
    const first = s.kind === 'drag' ? s.pulls : s.at
    assert.ok(s.costs < 0.5 ? first >= 0.1 && first <= 0.15 : first >= 0.28 && first <= 0.36, `${id}: ${first}`)
  }
})

test('one is worth a bit more than a slam to whoever it hits, once each, and stops a wind-up', () => {
  for (const id of IDS) {
    const run = alone(id)
    const { swings } = WEAPONS[heldBy(id)]
    const f = foe('acolyte', 0, 1.5, { hp: 99, action: { kind: 'windup', t: 0 } })
    run.foes = [f]
    const events = release(run)
    const worth = (99 - f.hp) / swings.at(-1)!.damage
    // A Headsman is all for one, so to that one it is worth more.
    assert.ok(id === 'headsman' ? worth > 1.7 && worth < 2.3 : worth > 1.2 && worth <= 1.51, `${id}: ${worth.toFixed(2)} slams`)
    assert.equal(struck(events).length, id === 'undertow' ? 2 : id === 'millstone' ? 3 : 1, id)
    // This one is ready between two turns of a Millstone.
    if (id !== 'millstone') assert.ok(!events.some((e) => e.type === 'strike'), `${id} lets it strike`)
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
  const events = release(run, 2, () => { const [s] = run.strikes; if (s?.kind === 'cuts') hung = Math.max(hung, s.hit.length) })
  assert.ok(dist(run.heroes[0], { x: 0, z: SIGNATURES.line.far }) < 0.5, `they end ${run.heroes[0].z.toFixed(1)} m on`)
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
  run.heroes[0].dust = 1
  play(run, lands('line') + 0.02, (i) => still({ heavy: i === 0 }))
  hurtHero(run, run.heroes[0], { x: 1, z: 9 }, 5, tune)
  assert.equal(run.heroes[0].action.kind, 'hurt')
  const events = play(run, 1, () => still())
  assert.equal(struck(events).length, 1)
})

test('Undertow drags everyone round the hero into a heap, and rips through it', () => {
  const run = alone('undertow')
  run.foes = Array.from({ length: 8 }, (_, i) => foe('husk', Math.sin(i * 0.785) * 4.6, Math.cos(i * 0.785) * 4.6))
  let near = 0
  const events = release(run, 2, () => { if (partsOf(run.events).includes('rip')) near = run.events.filter((e) => e.type === 'kill' || e.type === 'hit').length })
  assert.deepEqual(partsOf(events), ['pull', 'rip'])
  assert.equal(near, 8, 'the second turn reaches all it gathered')
  assert.equal(run.kills, SIGNATURES.undertow.full)
})

test('a blow does all its harm to the nearest few, and throws the rest for a share of it', () => {
  for (const id of ['line', 'undertow', 'wings', 'upheaval', 'millstone'] as const) for (const targets of [3, 40]) {
    const run = alone(id)
    run.heroes[0].dust = 1
    const crowd = Array.from({ length: 10 }, (_, i) => foe('husk', (i % 2) - 0.5, 1.2 + i * 0.2, { hp: 99, full: 99 }))
    run.foes = [...crowd].reverse()
    const events: RunEvent[] = []
    // Only its first blow, because each has a few of its own.
    const mine = { ...tune, [`${id}Targets`]: targets }
    for (let i = 0; i < 2 / STEP && crowd.every((f) => 99 - f.hp < 1); i++) { step(run, [still({ heavy: !i })], mine); events.push(...run.events) }
    for (let i = 0; i < 0.3 / STEP && id !== 'millstone'; i++) step(run, [still()], mine)
    const took = crowd.map((f) => Math.round((99 - f.hp - (id === 'undertow' ? SIGNATURES.undertow.tug : 0)) * 100) / 100)
    const whole = SIGNATURES[id].damage
    assert.equal(took.filter((n) => n === whole).length, Math.min(targets, crowd.length), `${id}: ${took}`)
    assert.ok(took.every((n) => n === whole || n === Math.round(whole * tune.pastTargets * 100) / 100), `${id}: ${took}`)
  }
})

test('a skill costs what its slider says', () => {
  const run = alone('upheaval')
  run.heroes[0].dust = 0.3
  assert.deepEqual(names(play(run, 1, (i) => still({ heavy: !i }))), ['unready'])
  const cheap = { ...tune, upheavalCost: 0.2 }
  step(run, [still({ heavy: true })], cheap)
  assert.deepEqual([names(run.events), Math.round(run.heroes[0].dust * 100)], [['signature'], 10])
})

test('Oathwings fly out through a long line, wider as they go, and Upheaval comes up tooth by tooth', () => {
  for (const [id, last] of [['wings', 7.8], ['upheaval', 7.8]] as const) {
    const run = alone(id)
    run.foes = [foe('husk', 0, 1.5), foe('husk', 0, 4), foe('choir', 0, last, { hp: 1 }), foe('husk', 3.4, 1), foe('husk', 2.4, last - 0.6), foe('husk', 0, -4), foe('husk', 0, 12)]
    const times = new Map<number, number>()
    const events = release(run, 2, () => { for (const e of run.events) if (e.type === 'kill') times.set(e.id, run.time) })
    const [a, b, c, wideNear, wideFar] = [...run.foes, ...events.filter((e) => e.type === 'kill')].map(({ id }) => id).sort((x, y) => x - y)
    assert.ok(times.get(a)! < times.get(b)! && times.get(b)! < times.get(c)!, `${id} takes them one after another`)
    assert.ok(!times.has(wideNear) && times.has(wideFar), `${id} is wider at its end`)
    assert.equal(run.kills, 4)
    assert.deepEqual(partsOf(events), id === 'wings' ? ['fly'] : ['land', ...Array(7).fill('tooth')])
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
    if (id === 'undertow' || SIGNATURES[id].for === 'heavy' && id !== 'upheaval') continue // which only do so as they land
    play(run, 0.4, () => still())
    assert.equal(run.shots.length, 0, id)
  }
})

test('aiming one turns the hero and slows them, costs nothing, and gives way to everything else', () => {
  for (const id of IDS) {
    const run = alone(id)
    const [h] = run.heroes
    h.dust = 1
    const east = { move: { x: 1, z: 0 }, aim: { x: 99, z: 0 } }
    const events = play(run, 1, () => still({ ...east, readies: true }))
    assert.deepEqual([names(events), h.dust, h.readies], [[], 1, { x: 99, z: 0 }], id)
    assert.ok(Math.abs(h.facing - Math.PI / 2) < 0.05 && h.x > 1 && h.x < tune.moveSpeed * 0.45, `${id} walked ${h.x.toFixed(1)} m`)
    play(run, STEP, () => still({ ...east, readies: true, attack: true }))
    assert.deepEqual([h.action.kind, h.readies], ['swing', null], id)
    play(run, 2, () => still())
    h.dust = 0
    play(run, STEP, () => still({ readies: true }))
    assert.equal(h.readies, null, `${id} without dust`)
  }
})

test('the floor shows what a heavy attack reaches', () => {
  // What follows it at higher levels is not drawn, so that only what the attack itself reaches counts.
  const parted = (events: RunEvent[]) => { const end = events.findIndex((e) => e.type === 'part' && ['back', 'across', 'after'].includes(e.part)); return end < 0 ? events : events.slice(0, end) }
  for (const id of IDS) for (const level of id === 'undertow' ? SKILL_LEVELS : id === 'upheaval' ? [1, 2] as const : [1] as const) for (let a = 0; a < 12; a++) for (const d of [1.2, 2.4, 3.6, 5, 6.5, 8, 10]) {
    const run = alone(id, OPEN, heldBy(id), level)
    const at = { x: Math.sin(a * Math.PI / 6) * d, z: Math.cos(a * Math.PI / 6) * d }
    const { far, wide, round, off } = floorOf(run.area, run.heroes[0])
    const size = FOES.husk.size
    const across = wide[0] + (wide[1] - wide[0]) * Math.min(1, Math.max(0, at.z / (far || 1)))
    // How far outside the edge its middle is. Whoever stands on the edge could go either way.
    const lane = far ? Math.max(Math.abs(at.x) - across, -at.z, at.z - far) : Infinity
    const out = Math.min(lane, round ? dist(at, { x: 0, z: off }) - round : Infinity)
    if (Math.abs(out - size / 2) < size) continue
    run.foes = [foe('husk', at.x, at.z)]
    // Aimed, so that a leap comes down where it is pointed.
    run.heroes[0].readies = { x: 0, z: 99 }
    const [f] = run.foes, { hp } = f
    // Whoever is only thrown back as a Headsman lands is hardly hurt, and is not shown.
    const hit = struck(parted(release(run))).length > 0
    assert.equal(id === 'headsman' ? hp - f.hp > 1 : hit, out < 0, `${id} ${level} at ${at.x.toFixed(1)}, ${at.z.toFixed(1)}`)
  }
})

test('among pillars and walls, it is drawn as far as it really goes', () => {
  for (const id of ['line', 'wings', 'upheaval'] as const) for (let i = 0; i < 80; i++) {
    const run = alone(id, ARENAS.crypt)
    const [h] = run.heroes
    const r = 1 + 8 * ((i * 0.618) % 1)
    Object.assign(h, { x: Math.sin(i * 2.4) * r, z: Math.cos(i * 2.4) * r, dust: 1 })
    const way = { x: Math.sin(i * 1.7), z: Math.cos(i * 1.7) }
    const input = (more: Partial<Input>) => still({ aim: { x: h.x + way.x * 99, z: h.z + way.z * 99 }, ...more })
    play(run, 0.4, () => input({ readies: true }))
    const from = { x: h.x, z: h.z }
    const along = (p: { x: number; z: number }) => (p.x - from.x) * way.x + (p.z - from.z) * way.z
    const { far } = floorOf(run.area, h)
    let went = 0
    play(run, 1.6, (k) => input({ heavy: k === 0 }), () => {
      if (id === 'line') went = Math.max(went, along(h) + 1)
      for (const s of run.strikes) if (s.kind === 'front') went = Math.max(went, along(s) + s.gone)
    })
    assert.ok(Math.abs(went - far) < 0.9, `${id} ${i}: drawn ${far.toFixed(1)} m, went ${went.toFixed(1)}`)
  }
})

/** The same heavy attack at some level, into people who can take it all. */
const at = (id: SignatureId, level: SkillLevel, foes: Foe[], seconds = 3) => {
  const run = alone(id, OPEN, heldBy(id), level)
  run.foes = foes
  const events = release(run, seconds)
  assert.equal(run.strikes.length, 0, `${id} ${level} comes to an end`)
  return { run, events, times: (f: Foe) => struck(events).filter((e) => 'id' in e && e.id === f.id).length }
}
const tough = (x: number, z: number) => foe('husk', x, z, { hp: 999, full: 999 })

test('each level of a heavy attack does more, and one of them still stops what it stopped', () => {
  for (const id of IDS) {
    const done = SKILL_LEVELS.map((level) => { const all = [tough(0, 1.9), tough(0.6, 2.6), tough(-3.8, 1), tough(0.4, -3.4)]; at(id, level, all); return all.reduce((n, f) => n + 999 - f.hp, 0) })
    assert.ok(done[0] <= done[1] && done[1] <= done[2] && done[0] < done[2], `${id}: ${done.map((n) => n.toFixed(0))}`)
  }
})

test('the shadow of a Clean Line runs back through them, and a last cut crosses it', () => {
  const [ahead, beside] = [tough(0, 2.4), tough(2.8, 2.4)]
  const two = at('line', 2, [ahead, beside])
  assert.deepEqual([partsOf(two.events), two.times(ahead), two.times(beside)], [['stop', 'open', 'back'], 2, 0])
  assert.ok(dist(two.run.heroes[0], { x: 0, z: SIGNATURES.line.far }) < 0.5, 'the hero stays where they ran to')
  const [middle, side, other] = [tough(0, 2.4), tough(2.8, 2.4), tough(-2.8, 2.4)]
  const three = at('line', 3, [middle, side, other])
  assert.deepEqual([partsOf(three.events), three.times(side), three.times(other)], [['stop', 'open', 'back', 'across'], 1, 1])
  assert.ok(three.times(middle) >= 2)
})

test('an Undertow reaches further and stuns whoever is left, and then comes in again by itself', () => {
  const far = tough(0, 5.4)
  assert.equal(at('undertow', 1, [far]).times(far), 0)
  const awake = foe('husk', 0, 5.4, { hp: 999, full: 999, action: { kind: 'move', t: 0 } })
  const run = alone('undertow', OPEN, 'sword', 2)
  run.foes = [awake]
  release(run, 0.8)
  assert.equal(awake.action.kind, 'daze')
  const all = Array.from({ length: 6 }, (_, i) => tough(Math.sin(i) * 4, Math.cos(i) * 4))
  const { events, times } = at('undertow', 3, all)
  assert.deepEqual([partsOf(events), all.map(times)], [['pull', 'rip', 'pull', 'rip'], all.map(() => 4)])
})

test('Oathwings turn and fly back to wherever the hero is, and a second pair flies out behind', () => {
  const [ahead, behind] = [tough(0, 5), tough(0, -5)]
  const two = at('wings', 2, [ahead, behind])
  assert.deepEqual([two.times(ahead), two.times(behind)], [2, 0])
  const three = at('wings', 3, [tough(0, 5), tough(0, -5)])
  assert.deepEqual(three.run.foes.map(three.times), [2, 2])
  // They come to the hero, who has got away to the side meanwhile.
  const run = alone('wings', OPEN, 'sword', 2)
  run.heroes[0].dust = 1
  let last = { x: 0, z: 0 }
  play(run, 2, (i) => still({ heavy: i === 0 }), () => { if (run.time > 0.4) run.heroes[0].x = 3; for (const s of run.strikes) if (s.kind === 'front' && s.as === 'back') last = { x: s.x + Math.sin(s.facing) * s.gone, z: s.z + Math.cos(s.facing) * s.gone } })
  assert.ok(last.x > 2.4 && Math.abs(last.z) < 0.8, `they end at ${last.x.toFixed(1)}, ${last.z.toFixed(1)}`)
})

test('an Upheaval comes up all round as well, and then a second row follows the first', () => {
  const [ahead, back] = [tough(0, 3), tough(0, -4)]
  const one = at('upheaval', 1, [tough(0, 3), tough(0, -4)])
  assert.deepEqual(one.run.foes.map(one.times), [1, 0])
  const two = at('upheaval', 2, [ahead, back])
  assert.deepEqual([two.times(ahead), two.times(back)], [1, 1])
  const three = at('upheaval', 3, [tough(0, 3), tough(0, -4)])
  assert.deepEqual([three.run.foes.map(three.times), partsOf(three.events).filter((p) => p === 'tooth').length], [[2, 1], 14])
})

test('a Millstone goes round three times as the hero walks, hurts everyone near, and its first and last turns stop an attack', () => {
  const all = Array.from({ length: 6 }, (_, i) => tough(Math.sin(i) * 2.4, Math.cos(i) * 2.4))
  const one = at('millstone', 1, all)
  assert.deepEqual([partsOf(one.events), all.map(one.times)], [['turn', 'turn', 'turn'], all.map(() => 3)])
  const walker = alone('millstone')
  walker.heroes[0].dust = 1
  play(walker, 1, (i) => still({ heavy: i === 0, move: { x: 1, z: 0 } }))
  assert.ok(walker.heroes[0].x > 2 && walker.heroes[0].x < tune.moveSpeed * 0.6, `walked ${walker.heroes[0].x.toFixed(1)} m`)
  // It shows red through the second turn, and not after the last.
  const run = alone('millstone')
  release(run, 0.55)
  const brute = foe('brute', 0, 2, { hp: 999, action: { kind: 'windup', t: FOES.brute.windup * tune.warning * tune.flinch + 0.01 } })
  run.foes = [brute]
  play(run, 0.2, () => still())
  assert.deepEqual([brute.action.kind, brute.hp < 999], ['windup', true])
  const acolyte = foe('acolyte', 0, 2, { hp: 999, action: { kind: 'windup', t: 0 } })
  run.foes = [acolyte]
  let stopped = false
  play(run, 0.6, () => still(), () => { stopped ||= acolyte.action.kind === 'stagger' })
  assert.ok(stopped)
  // Pulled in, they are still there for the wheel of light.
  const near = Array.from({ length: 6 }, (_, i) => tough(Math.sin(i) * 3.4, Math.cos(i) * 3.4))
  const three = at('millstone', 3, near)
  assert.deepEqual([partsOf(three.events).length, near.map(three.times)], [4, near.map(() => 4)])
})

test('once its first turn has landed, a wound in a Millstone hurts and does not end it', () => {
  const run = alone('millstone')
  release(run, 0.4)
  assert.ok(hurtHero(run, run.heroes[0], { x: 1, z: 9 }, 5, tune))
  assert.equal(run.heroes[0].action.kind, 'signature')
})

test('a Headsman leaps over whoever is between to the greatest enemy near, unless it was aimed', () => {
  const crowd = () => [tough(0, 2), tough(0.8, 2.4), foe('brute', 1.2, 4.6, { hp: 999, full: 999 }), tough(-3, 1)]
  const tapped = at('headsman', 1, crowd())
  const hurt = (r: Run) => r.foes.map((f) => 999 - f.hp > 1)
  assert.deepEqual(hurt(tapped.run), [false, false, true, false])
  const run = alone('headsman')
  run.foes = crowd()
  Object.assign(run.heroes[0], { readies: { x: -3, z: 1 }, dust: 1 })
  play(run, 1.5, (i) => still({ heavy: i === 0, aim: { x: -3, z: 1 } }))
  assert.deepEqual(hurt(run), [false, false, false, true])
  // Nobody there: as far as they point, and no further than it goes.
  const empty = alone('headsman')
  release(empty)
  assert.ok(Math.abs(empty.heroes[0].z - (SIGNATURES.headsman.far - SIGNATURES.headsman.ahead)) < 0.3, `${empty.heroes[0].z}`)
})

test('a boss stops the leap of a Headsman, and still takes the blow', () => {
  const run = alone('headsman')
  const boss = { ...foe('husk', 0, 4), kind: 'doorkeeper', hp: 200, full: 200, action: { kind: 'stuck', t: 0, time: 1e9, attack: 'wedge' } } as Foe
  run.foes = [boss]
  const events = release(run, 1)
  assert.equal(struck(events).length, 1)
  assert.ok(run.heroes[0].z < boss.z)
})

test('the crack of a Headsman runs on through whoever is behind, and a kill gives half its dust back', () => {
  const [struckAlone, behind] = [tough(0, 3), tough(0, 6.5)]
  const two = at('headsman', 2, [struckAlone, behind])
  assert.deepEqual([two.times(struckAlone), two.times(behind)], [1, 1])
  for (const [hp, back] of [[1, 0.25], [999, 0]] as const) {
    const run = alone('headsman', OPEN, 'heavy', 3)
    run.foes = [foe('mite', 0, 3, { hp, full: 999 })]
    const own = FOES.mite.hp / tune.healthToFill
    release(run, 1)
    assert.ok(Math.abs(run.heroes[0].dust - 0.5 - back - (back && own)) < 1e-6, `${run.heroes[0].dust}`)
  }
})
