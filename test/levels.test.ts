import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Plan, middle } from '../src/sim/area.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { FOES } from '../src/sim/foes.ts'
import { burst, hurtFoe } from '../src/sim/harm.ts'
import { edges, HIGH, moveBarriers } from '../src/sim/levels.ts'
import type { Vec } from '../src/sim/math.ts'
import { type CommonKind, type Foe, type Input, join, newRun, type Run, type RunEvent, STEP } from '../src/sim/run.ts'
import { lullBefore } from '../src/sim/rounds.ts'
import { parted, sees, steer, walk } from '../src/sim/space.ts'
import { SIGNATURES, type SignatureId } from '../src/sim/weapons.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { begin } from '../src/sim/dive.ts'
import { Page, World, TUNE, still } from './two.ts'
import { readSay, sent } from '../src/net/wire.ts'

/** Ground on two levels: stairs lead between them, barriers keep everyone on top until they break, and then people fall. */

/** The rule of force against toughness is told in its own numbers, whatever the slider starts at. */
const tune = { ...defaultTune(), brittleness: 1 }
const area = ARENAS.terrace
const plan = area.shape as Plan
const height = (p: Vec) => area.terrain!.height(p)
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 9, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const foe = (kind: CommonKind, at: Vec, more: Partial<Foe> = {}): Foe =>
  ({ id: 99, group: 0, kind, ...at, vx: 0, vz: 0, facing: 0, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 9, phase: 0, action: { kind: 'move', t: 0 }, ...more })
function meet(hero: Vec, ...foes: Foe[]): Run {
  const run = newRun(area, 1, tune)
  Object.assign(run.heroes[0], hero)
  run.groups = [{ kind: 'awake', wave: 1 }]
  run.foes = foes
  return run
}
function play(run: Run, seconds: number, input: () => Input = idle) {
  const events: RunEvent[] = []
  for (let i = 0; i < seconds / STEP; i++) { step(run, [input()], tune); events.push(...run.events) }
  return events
}
/** The right hand edge of the terrace, away from its ends and the stairs. */
const edge = edges(plan).find(({ at, out }) => out.x === 1 && height({ x: at.x + 0.3, z: at.z }) === 0 && at.x < 0 && Math.abs(at.z - middle(plan, 6 * plan.cols).z) < 0.1)!
const on = (far: number): Vec => ({ x: edge.at.x - far, z: edge.at.z })

test('there is a way between any two places, and it takes the stairs', () => {
  const [top, below] = [on(1), on(-1)]
  assert.ok(parted(area, top, below) && sees(area, top, below))
  assert.ok(walk(area, below, top) > 6 && walk(area, below, top) < 40)
  assert.notDeepEqual(steer(below, top, area, 0.45), { x: -1, z: 0 })
  for (const [cell, solid] of plan.solid.entries()) if (!solid) assert.ok(walk(area, middle(plan, cell), top) < 90, `cell ${cell}`)
})

test('stairs climb a little at a time, all the way', () => {
  const stairs = plan.level!.flatMap((l, cell) => (l === 0.5 ? [middle(plan, cell)] : []))
  const all = new Set(stairs.flatMap((p) => [-0.6, -0.2, 0.2, 0.6].flatMap((d) => [height({ x: p.x + d, z: p.z }), height({ x: p.x, z: p.z + d })])).map((h) => h.toFixed(2)))
  assert.equal(all.size, 12)
  assert.ok(Math.min(...[...all].map(Number)) > 0 && Math.max(...[...all].map(Number)) < HIGH)
})

test('nobody walks over a drop, whole or broken, and a dash goes over a broken one', () => {
  const run = meet(on(1))
  const right = () => idle({ move: { x: 1, z: 0 } })
  play(run, 1, right)
  assert.equal(height(run.heroes[0]), HIGH)
  play(run, 0.5, () => idle({ move: { x: 1, z: 0 }, dash: true }))
  assert.equal(height(run.heroes[0]), HIGH, 'a barrier stops a dash')
  run.broken = edges(plan).map(({ id }) => id)
  Object.assign(run.heroes[0], on(1), { dashWait: 9, action: { kind: 'free' }, buffer: null })
  play(run, 1, right)
  assert.equal(height(run.heroes[0]), HIGH)
  const { hp } = run.heroes[0]
  run.heroes[0].dashWait = 0
  const events = play(run, 0.7, () => idle({ move: { x: 1, z: 0 }, dash: true }))
  assert.ok(events.some((e) => e.type === 'fall'))
  assert.equal(height(run.heroes[0]), 0)
  assert.ok(run.heroes[0].hp < hp && run.heroes[0].hp > hp * 0.7)
  run.heroes[0].hp = 3
  Object.assign(run.heroes[0], on(0.5), { dashWait: 0, action: { kind: 'free' } })
  play(run, 0.7, () => idle({ move: { x: 1, z: 0 }, dash: true }))
  assert.equal(run.heroes[0].hp, 1, 'a fall never kills')
  play(run, 0.6)
  assert.equal(run.heroes[0].action.kind, 'free')
})

test('a strong blow throws them through the barrier, and a light one does not', () => {
  for (const [blow, through] of [['cut', false], ['slam', true]] as const) {
    const run = meet(on(3), foe('ram', on(0.9)), foe('husk', { ...on(0.9), z: on(0).z + 1 }, { id: 98, hp: 0.5 }))
    const [ram, husk] = run.foes
    hurtFoe(run, ram, { x: 1, z: 0 }, 1, 14, 0, blow, tune)
    hurtFoe(run, husk, { x: 1, z: 0 }, 1, 14, 0, blow, tune)
    // As at the end of the step they were struck in.
    moveBarriers(run, tune)
    assert.equal(run.broken.length > 0, through, blow)
    const all = play(run, 0.9)
    assert.equal(all.some((e) => e.type === 'fall'), through, blow)
    assert.equal(height(ram), through ? 0 : HIGH, blow)
    if (through) assert.ok(ram.action.kind === 'thrown' && ram.hp < ram.full * 0.7)
  }
})

test('a charge goes through the barrier, and one from below runs into the wall', () => {
  const out = { facing: Math.PI / 2, action: { kind: 'strike' as const, t: 0 } }
  for (const far of [2, 2.03, 2.06, 3]) {
    const run = meet({ x: 8, z: 12 }, foe('ram', on(far), out))
    const events = play(run, 0.8)
    assert.ok(events.some((e) => e.type === 'smash') && height(run.foes[0]) === 0 && run.foes[0].action.kind === 'thrown', `from ${far} m`)
  }
  const up = meet({ x: 8, z: 12 }, foe('ram', on(-3), { ...out, facing: -Math.PI / 2 }))
  assert.ok(play(up, 0.8).some((e) => e.type === 'crash'))
  assert.equal(height(up.foes[0]), 0)
})

test('a charge sails on, rolls to a stop, knocks down whoever is there, and gets up', () => {
  const ram = foe('ram', on(2), { facing: Math.PI / 2, action: { kind: 'strike', t: 0 } })
  const run = meet({ x: 12, z: 12 }, ram, foe('husk', on(-5.6), { id: 98, held: 0.55 }))
  const [, husk] = run.foes
  let [landed, away, most] = [0, 0, 0]
  for (let i = 0, last = ram.x; i < 1.4 / STEP; i++) {
    for (const e of play(run, STEP * 0.6)) if (e.type === 'fall') landed = ram.x - edge.at.x
    most = Math.max(most, Math.abs(ram.x - last))
    last = ram.x
    away = ram.x - edge.at.x
  }
  assert.ok(landed > 3.5 && landed < 7, `lands ${landed} m out`)
  assert.ok(away > landed + 0.4, `and rolls on to ${away}`)
  assert.ok(most < 13.5 * STEP, `never faster than it flies: ${most}`)
  assert.equal(husk.action.kind, 'thrown')
  assert.equal(husk.hp, husk.full, 'being knocked over does no harm')
  play(run, 1.6)
  for (const f of [ram, husk]) assert.ok(f.action.kind !== 'thrown' && height(f) === 0)
})

test('nobody strikes across a drop, casters begin on high ground, and barriers are built again before a round', () => {
  const run = meet(on(0.5), foe('brute', on(-1), { wait: 0 }))
  const { hp } = run.heroes[0]
  play(run, 1)
  assert.equal(run.heroes[0].hp, hp)
  const fresh = newRun(area, 5, tune)
  fresh.heroes[0].hp = 1e6
  // Not between the waves of one.
  fresh.groups = [{ kind: 'lull', wave: 3, t: lullBefore(4) }]
  fresh.broken = [edge.id]
  play(fresh, lullBefore(4) + 0.1)
  assert.deepEqual(fresh.broken, [edge.id])
  fresh.foes = []
  fresh.groups = [{ kind: 'lull', wave: 4, t: lullBefore(5) }]
  assert.equal(play(fresh, lullBefore(5) - 1).filter((e) => e.type === 'mend').length, 1)
  assert.deepEqual([fresh.broken, fresh.foes], [[], []])
  play(fresh, 1.1)
  for (const f of fresh.foes) if (f.kind === 'acolyte') assert.equal(height(f), HIGH)
})

test('whoever waits on the terrace is come for up the stairs', () => {
  const run = meet(middle(plan, 6 * plan.cols + 8), ...[-6, -4, -2, 0, 2, 4, 6, 8].map((x, i) => foe('husk', { x, z: 8 }, { id: i + 1, hp: 1e6, full: 1e6 })))
  const ways = new Set<string>()
  for (let i = 0; i < 14 / STEP; i++) {
    run.heroes[0].hp = tune.health
    step(run, [idle()], tune)
    for (const f of run.foes) if (height(f) > 0 && height(f) < HIGH) ways.add(f.x < -12 ? 'left' : 'right')
  }
  assert.ok(ways.size > 0, 'nobody came')
  assert.ok(run.foes.filter((f) => height(f) === HIGH).length >= 6)
})

test('bots play it for minutes without anyone getting stuck, and everyone stays on ground', () => {
  for (const seed of [1, 2, 3, 4]) {
    const run = newRun(area, seed, tune)
    const bot = makeBot(seed, 0.9)
    for (let i = 0; i < 240 / STEP; i++) {
      run.heroes[0].hp = tune.health
      step(run, [bot(run)], tune)
    }
    const [g] = run.groups
    assert.ok('wave' in g && g.wave > 8, `seed ${seed} is at ${JSON.stringify(g)}`)
    for (const o of [run.heroes[0], ...run.foes]) assert.ok(Number.isFinite(o.x + o.z) && Math.abs(o.x) < 18 && Math.abs(o.z) < 16.5)
  }
})

test('a glancing skill sends a crowd through the rail even if it kills them all', () => {
  for (const damage of [1, 100]) {
    const run = meet(on(3), ...[-1, 0, 1].map((offset, id) => foe('husk', { ...on(1.1), z: edge.at.z + offset }, { id })))
    for (const f of run.foes) hurtFoe(run, f, { x: 0, z: 1 }, damage, 12, 0.05, 'signature', tune)
    moveBarriers(run, tune)
    const impact = run.events.find(e => e.type === 'smash')
    assert.ok(impact && impact.dx > 0 && impact.dz > 0 && impact.speed === 12)
    assert.equal(impact.x, edge.at.x)
    assert.equal(impact.z, edge.at.z - 1)
    assert.deepEqual(run.broken, [edge.id - 4 * plan.cols])
    if (damage === 1) assert.ok(play(run, 0.8).some(e => e.type === 'fall'))
    else assert.equal(run.foes.length, 0)
  }
})

test('a blow away from the drop leaves the rail standing', () => {
  const run = meet(on(3), foe('husk', on(0.7)))
  hurtFoe(run, run.foes[0], { x: -1, z: 0 }, 1, 12, 0, 'signature', tune)
  moveBarriers(run, tune)
  assert.deepEqual(run.broken, [])
  assert.ok(run.foes[0].vx < 0)
})

test('two online sessions agree on the gap after a charge over a delayed line', () => {
  const a = new Page(0, () => still, TUNE)
  const b = new Page(1, () => still, TUNE)
  const run = meet(on(4), foe('ram', on(3), { facing: Math.PI / 2, action: { kind: 'strike', t: 0 } }))
  // The multiplayer menu offers dives. Give both sessions the Terrace for this fight.
  a.net.open(join(run, TUNE), begin('delve', 7, TUNE), TUNE, [])
  const start = readSay(sent(a.net.tell(0, a.me, 0)!))
  b.net.hear(start, 0)
  b.net.join(start.world!, area)
  const line = new World([a, b], { trip: 80, jitter: 10, loss: 0.02 })
  line.run(1.5)
  assert.ok(a.events.some(e => e.type === 'smash'))
  assert.ok(run.broken.includes(edge.id))
  assert.deepEqual(b.net.run!.broken, run.broken)
})

test('the sword cuts through three advancing husks and takes the barrier with them', () => {
  const run = meet({ x: -4.6, z: -6.7 }, ...[-7.8, -6.7, -5.6].map((z, i) =>
    foe('husk', { x: i === 1 ? -2.5 : -2.4, z }, { id: i + 1, facing: -Math.PI / 2, wait: 0 })))
  Object.assign(run.heroes[0], { facing: Math.PI / 2, dust: 1 })
  run.groups = [{ kind: 'awake', wave: 4 }]
  let tick = 0
  const fight = play(run, 1, () => idle({ aim: { x: 0, z: -6.7 }, heavy: tick++ === 20 }))
  assert.equal(run.kills, 3)
  assert.ok(fight.some(e => e.type === 'smash'))
  assert.equal(run.broken.length, 1)
  assert.ok(play(run, 2).some(e => e.type === 'mend'))
})

test('the strongest contact wins once', () => {
  for (const blow of ['slam', 'blast'] as const) {
    const run = meet(on(3), foe('husk', { ...on(1), z: edge.at.z - 1.5 }), foe('husk', on(1), { id: 3 }))
    for (const [i, f] of run.foes.entries()) hurtFoe(run, f, { x: 1, z: 0 }, 1, 10 + 3 * i, 0, blow, tune)
    moveBarriers(run, tune)
    assert.equal(run.events.filter(e => e.type === 'smash').length, 1)
    assert.equal(run.broken[0], edge.id)
    assert.equal(run.broken.length, 1)
  }
})

test('brittleness decides whether the same blow breaks a rail, and how much of it', () => {
  for (const [brittleness, lengths] of [[0.5, 0], [1, 1], [2.5, 3]]) {
    const run = meet(on(3), foe('husk', on(1)))
    hurtFoe(run, run.foes[0], { x: 1, z: 0 }, 1, 12, 0, 'slam', tune)
    moveBarriers(run, { ...tune, brittleness })
    assert.equal(run.broken.length, lengths)
  }
})

test('the Ash Gallery has two broad flights and a route from every cell', () => {
  const gallery = ARENAS.gallery
  const p = gallery.shape as Plan
  assert.equal(edges(p).length, 12)
  assert.equal(p.level!.filter(v => v === 0.5).length, 2 * 4 * 3)
  for (const [c, solid] of p.solid.entries()) if (!solid) assert.ok(walk(gallery, middle(p, c), gallery.start) < 90, 'cell ' + c)
})

test('a cut shatters an urn once without a target or a reward, and a new round restores it', () => {
  const run = newRun(ARENAS.gallery, 1, tune)
  const { id, at } = (run.area.shape as Plan).clutter!.find(c => c.material === 'clay')!
  Object.assign(run.heroes[0], { x: at.x, z: at.z - 1.2, facing: 0 })
  run.groups = [{ kind: 'awake', wave: 4 }]
  run.foes = [foe('husk', { x: 4, z: 9 })]
  const events = play(run, 0.35, () => idle({ attack: true, aim: at }))
  assert.ok(run.broken.includes(id))
  assert.equal(events.filter(e => e.type === 'smash' && e.material === 'clay' && e.x === at.x && e.z === at.z).length, 1)
  assert.deepEqual([run.kills, run.finds.length], [0, 0])
  run.groups = [{ kind: 'lull', wave: 4, t: 1 }]
  moveBarriers(run, tune)
  assert.deepEqual(run.broken, [])
})

test('a charging ram takes a pot with it, and a thrown body can do the same', () => {
  for (const action of [{ kind: 'strike', t: 0 }, { kind: 'thrown', t: 0.5, free: 0, way: 0 }] as const) {
    const run = newRun(ARENAS.gallery, 1, tune)
    const { id, at } = (run.area.shape as Plan).clutter!.find(c => c.material === 'clay')!
    run.foes = [foe('ram', { ...at, z: at.z - 0.45 }, { action })]
    moveBarriers(run, tune)
    assert.deepEqual(run.broken, [id])
  }
})

test('two online sessions see the same broken clutter after a volley', () => {
  const a = new Page(0, () => still, TUNE)
  const b = new Page(1, () => still, TUNE)
  const gallery = ARENAS.gallery
  const run = newRun(gallery, 1, TUNE)
  const objects = (gallery.shape as Plan).clutter!
  for (const { at } of objects) run.shots.push({ ...at, id: run.nextId++, from: 'pistol', by: 0, vx: 0, vz: 24, life: 0.1 })
  a.net.open(join(run, TUNE), begin('delve', 7, TUNE), TUNE, [])
  const start = readSay(sent(a.net.tell(0, a.me, 0)!))
  b.net.hear(start, 0)
  b.net.join(start.world!, gallery)
  new World([a, b], { trip: 80, jitter: 10, loss: 0.02 }).run(1.5)
  assert.deepEqual(run.broken, objects.map(o => o.id))
  assert.deepEqual(b.net.run!.broken, run.broken)
})

test('a brute wider than one length clears it before walls take over', () => {
  const brute = foe('brute', on(1), { vx: 8, action: { kind: 'stagger', t: 0 } })
  const run = meet(on(4), brute)
  run.broken = [edge.id]
  assert.ok(play(run, 0.8).some(e => e.type === 'fall'))
  assert.equal(height(brute), 0)
  assert.ok(brute.x >= edge.at.x + FOES.brute.size)
})

test('a great blow beside a corner leaves both faces of the corner intact', () => {
  const run = meet(on(4), foe('husk', { ...on(1), z: edge.at.z + 1.5 }))
  hurtFoe(run, run.foes[0], { x: 1, z: 0 }, 1, 26, 0, 'slam', tune)
  moveBarriers(run, tune)
  assert.deepEqual(run.broken, [edge.id + plan.cols * 4, edge.id])
})

test('a swing that catches another enemy on a later tick still has only one breach', () => {
  const run = meet(on(3), foe('husk', on(1)), foe('husk', { ...on(1), z: edge.at.z + 1.5 }, { id: 3 }))
  const hit: number[] = []
  run.heroes[0].action = { kind: 'swing', n: 2, t: 0.5, hit }
  for (const f of run.foes) {
    run.events = []
    hit.push(f.id)
    hurtFoe(run, f, { x: 1, z: 0 }, 1, 18, 0, 'slam', tune, 1, 0)
    moveBarriers(run, tune)
  }
  assert.deepEqual(run.broken, [edge.id])
})

/** Nobody near enough to be thrown at anything. */
const alone = (x: number) => meet(on(x), foe('husk', { x: 9, z: 9 }))
test('a heavy swing breaks the barrier it reaches with nobody there, once, and a light one does not', () => {
  for (const [n, lengths] of [[0, 0], [2, 1]]) {
    const run = alone(1.5)
    run.heroes[0].action = { kind: 'swing', n, t: 0, hit: [] }
    run.heroes[0].facing = Math.PI / 2
    const said = play(run, 0.6, () => idle({ aim: { x: 1, z: 0 } }))
    assert.equal(said.filter((e) => e.type === 'smash').length, lengths)
    assert.equal(run.broken.length, lengths)
  }
})

test('every heavy attack breaks a barrier that stands in its way, and one out of reach stays', () => {
  for (const id of Object.keys(SIGNATURES) as SignatureId[]) for (const near of [true, false]) {
    const run = near ? alone(1.2) : meet({ x: edge.at.x - 7.4, z: edge.at.z - 4 }, foe('husk', { x: 9, z: 9 }))
    Object.assign(run.heroes[0], { facing: near ? Math.PI / 2 : -Math.PI / 2, dust: 1 })
    run.heroes[0].action = { kind: 'signature', signature: id, level: 1, t: 0, to: { x: run.heroes[0].x, z: run.heroes[0].z } }
    play(run, 1.4)
    assert.equal(run.broken.length > 0, near, `${id} ${near ? 'beside it' : 'far off'}`)
  }
})

test('an explosion takes the barrier within its reach, from above and from below, and no further', () => {
  for (const [x, breaks] of [[1, true], [-1, true], [FOES.bloat.reach + 0.6, false]] as const) {
    const run = meet(on(5), foe('bloat', on(x)))
    burst(run, run.foes[0], tune)
    assert.equal(run.broken.length > 0, breaks, String(x))
    assert.ok(run.events.filter((e) => e.type === 'smash').length <= 1)
  }
})

test('a brute brings its fists down on the barrier too', () => {
  const run = meet(on(1.5), foe('brute', on(1.6)))
  run.events = [{ type: 'strike', ...on(1.6), foe: 'brute', facing: 0 }]
  moveBarriers(run, tune)
  assert.equal(run.broken.length, 1)
})

test('a dash off an edge carries somewhat further than any other, and never across the arena, whichever way it goes over', () => {
  for (const degrees of [0, 45, 75]) {
    const run = meet(on(0.9)), [h] = run.heroes, way = (degrees * Math.PI) / 180
    run.broken = edges(plan).map(({ id }) => id)
    const from = { x: h.x, z: h.z }
    let first = true
    play(run, 0.9, () => { const go = first; first = false; return idle(go ? { move: { x: Math.cos(way), z: Math.sin(way) }, dash: true } : {}) })
    const far = Math.hypot(h.x - from.x, h.z - from.z)
    assert.ok(height(h) === 0 && far > 4.5 && far < 7.5, `${degrees} degrees: ${far} m`)
  }
})
