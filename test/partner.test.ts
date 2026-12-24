import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { ARENAS } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { FOES, specOf } from '../src/sim/foes.ts'
import { dist } from '../src/sim/math.ts'
import { makePartner } from '../src/sim/partner.ts'
import { allDown, type Foe, type FoeKind, type Hero, type Input, isDown, join, newRun, type Run, STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune, together } from '../src/sim/tune.ts'

const tune = defaultTune()
const still = (more: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 9 }, attack: false, shoot: false, dash: false, ...more })
const foe = (id: number, x: number, z: number, more: Partial<Foe> = {}, kind: FoeKind = 'husk'): Foe =>
  ({ id, group: 0, kind, x, z, vx: 0, vz: 0, facing: 0, hp: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 99, phase: 0, action: { kind: 'move', t: 0 }, ...more })
/** Two heroes in the crypt, alone unless `foes` says otherwise. */
function pair(at: [number, number], other: [number, number], foes: Foe[] = []) {
  const run = join(newRun(ARENAS.crypt, 1, tune), tune)
  run.groups = [{ kind: 'lull', wave: 1, t: 1e9 }]
  Object.assign(run.heroes[0], { x: at[0], z: at[1] })
  Object.assign(run.heroes[1], { x: other[0], z: other[1] })
  run.foes = foes
  return run
}
const wait = (run: Run, seconds: number, inputs = [still(), still()], each: () => void = () => {}) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) { step(run, inputs, tune); each() }
}
const fall = (h: Hero) => Object.assign(h, { hp: 0, action: { kind: 'dead', t: 0 } })
const hash = (runs: unknown[]) => createHash('sha256').update(JSON.stringify(runs)).digest('hex')

test('two heroes: the same seed and the same inputs give the same run', () => {
  const both = together(tune)
  const start = () => join(enter(begin('zone', 21, both), both), both, undefined, { gathers: false })
  const run = start()
  const [me, friend] = [makeBot(3, 0.6), makePartner(4, () => 0.55)]
  const pressed: Input[][] = []
  const seen: string[] = []
  for (let i = 0; i < 60 / STEP && !allDown(run); i++) {
    // Only what would go over a network: no part of the run itself.
    pressed.push(structuredClone([me(run), friend(run)]))
    step(run, pressed[i], both)
    if (i % 120 === 0) seen.push(hash([run]))
  }
  assert.ok(run.kills > 20, `only ${run.kills} kills`)
  const again = start()
  pressed.forEach((inputs, i) => {
    step(again, inputs, both)
    if (i % 120 === 0) assert.equal(hash([again]), seen[i / 120], `differs after ${i} steps`)
  })
})

/**
 * What the code for one hero gave before there could be two (commit 8416f54), with its hit pauses taken out, because those changed on
 * purpose. Each is every step of ninety seconds of a bot's play. Once some other number is meant to change, these have done their job
 * and can go.
 */
const BEFORE: [string, string, () => Run][] = [
  ['crypt', '397774a72eab8a55', () => newRun(ARENAS.crypt, 7, { ...tune, startingWave: 6 })],
  ['wilds', 'e9bec4230320f959', () => newRun(ARENAS.wilds, 8, tune, { weapon: 'heavy', gun: 'mortar' })],
  ['reliquary', '65a8227624688489', () => newRun(ARENAS.reliquary, 9, tune, { weapon: 'staff', gun: 'piercer' })],
  ['zone', 'ad9e29b69dc5035c', () => enter(begin('zone', 11, tune), tune)],
  ['rooms', '82bc7b0274f7ff75', () => enter(begin('rooms', 12, tune), tune)],
]
for (const [name, digest, make] of BEFORE) test(`one hero plays as before, hit pauses apart: ${name}`, () => {
  const run = make()
  const unheld = () => { for (const o of [...run.heroes, ...run.foes]) Object.defineProperty(o, 'held', { get: () => 0, set() {}, configurable: true }) }
  // What there was no word for then.
  const bare = ({ held, quarry, gathers, by, ...o }: any) => (o.action?.kind === 'dead' ? { ...o, action: { kind: 'dead', t: o.action.t } } : o)
  const bot = makeBot(5, 0.7)
  const all = createHash('sha256')
  unheld()
  for (let i = 0; i < 90 / STEP && !run.left; i++) {
    const { action } = run.heroes[0]
    step(run, [{ ...bot(run), rise: action.kind === 'dead' && action.t > 1 }], tune)
    unheld()
    const { rng, time, heroes, foes, shots, orbs, finds, groups, kills, nextId, left, pit } = run
    all.update(JSON.stringify([rng, time, bare(heroes[0]), foes.map(bare), shots.map(bare), orbs, finds.map((f) => f.now), groups, kills, nextId, left, pit]))
  }
  assert.equal(all.digest('hex').slice(0, 16), digest)
})

test('an enemy goes for the nearest hero, and does not flicker between two', () => {
  const run = pair([-3, 0], [3, 0], [foe(1, 1, 0)])
  wait(run, STEP)
  assert.equal(run.foes[0].quarry, 1)

  // Halfway between them, pushed to and fro across the middle.
  const near = pair([-3, 0], [3, 0], [foe(1, 0, 0)])
  let changes = 0
  let was = near.foes[0].quarry
  for (let i = 0; i < 10 / STEP; i++) {
    Object.assign(near.foes[0], { x: Math.sin(i / 20) * 0.6, z: 0 })
    step(near, [still(), still()], tune)
    if (near.foes[0].quarry !== was) changes++
    was = near.foes[0].quarry
  }
  assert.equal(changes, 0)
  // One much nearer is worth turning for.
  Object.assign(near.foes[0], { x: was ? -2.4 : 2.4, z: 0 })
  step(near, [still(), still()], tune)
  assert.notEqual(near.foes[0].quarry, was)
})

test('an enemy finishes the attack it has begun, then leaves a hero who fell', () => {
  const run = pair([-3, 0], [3, 0], [foe(1, 2, 0, { quarry: 1, action: { kind: 'windup', t: 0 } })])
  fall(run.heroes[1])
  step(run, [still(), still()], tune)
  assert.equal(run.foes[0].quarry, 1)
  wait(run, 3)
  assert.equal(run.foes[0].quarry, 0)
})

test('the limit on attackers counts for each hero apart', () => {
  const ring = (x: number, id: number) => Array.from({ length: 9 }, (_, i) => foe(id + i, x + Math.sin(i * 0.7) * 1.6, Math.cos(i * 0.7) * 1.6, { wait: 0, hp: 1e6 }))
  const run = pair([-4, 0], [4, 0], [...ring(-4, 1), ...ring(4, 20)])
  let both = 0
  wait(run, 6, undefined, () => {
    const busy = [0, 1].map((hero) => run.foes.reduce((n, f) => n + (f.quarry === hero && (f.action.kind === 'windup' || f.action.kind === 'strike') ? Math.min(1, specOf(f).cost) : 0), 0))
    assert.ok(busy.every((n) => n <= tune.attackers), `${busy} attack at once`)
    both = Math.max(both, busy[0] + busy[1])
    for (const h of run.heroes) h.hp = 1e6
  })
  assert.ok(both > tune.attackers, `never more than ${both} at once`)
})

test('a hit pause holds only who struck and who was struck', () => {
  const run = pair([4, 4], [-5, 4], [foe(1, 4, 5.5, { hp: 99 }), foe(2, -5, 8, { quarry: 1 })])
  const inputs = [still({ aim: { x: 4, z: 9 }, attack: true }), still({ move: { x: 1, z: 0 } })]
  while (!run.events.some((e) => e.type === 'hit')) step(run, inputs, tune)
  const [me, friend] = run.heroes
  const [hit, other] = run.foes
  assert.ok(me.held > 0 && hit.held > 0 && !friend.held && !other.held)
  const [mine, theirs, struck, free, time] = [{ ...me }, friend.x, { ...hit }, other.z, run.time]
  step(run, inputs, tune)
  assert.deepEqual([me.x, me.z, hit.x, hit.z], [mine.x, mine.z, struck.x, struck.z])
  assert.ok(friend.x > theirs && other.z !== free && run.time > time)
})

test('a fallen hero gets up where they fell, if the other lasts that long', () => {
  // Clear of the fire in the middle, and out of reach of each other.
  const run = pair([6, 4], [-6, 4])
  const [me] = run.heroes
  fall(me)
  wait(run, tune.secondsDown - 0.1)
  assert.ok(isDown(me) && !allDown(run))
  // Someone light stands over them, and is about to strike.
  run.foes = [foe(1, 6, 5, { action: { kind: 'windup', t: 0 }, quarry: 1 })]
  let up = 0
  wait(run, 0.2, undefined, () => { up += run.events.filter((e) => e.type === 'up' && e.hero === 0).length })
  assert.equal(up, 1)
  assert.ok(!isDown(me) && me.safe > 0 && Math.hypot(me.x - 6, me.z - 4) < 0.5)
  assert.equal(me.hp, tune.health / 2)
  assert.ok(run.foes[0].vz > 2 && run.foes[0].action.kind === 'stagger', 'enemies are thrown back')
})

test('the delve is over once nobody is up, however little time was left', () => {
  const run = pair([6, 4], [-6, 4])
  fall(run.heroes[0])
  wait(run, tune.secondsDown - 0.05)
  assert.ok(!allDown(run))
  fall(run.heroes[1])
  assert.ok(allDown(run))
  wait(run, tune.secondsDown * 2)
  assert.ok(allDown(run))
})

test('enemies leave the fallen alone and turn on whoever is left, no more at once than before', () => {
  const run = pair([6, 4], [-6, 4], Array.from({ length: 12 }, (_, i) => foe(i + 1, 6 + Math.sin(i) * 2, 4 + Math.cos(i) * 2, { wait: 0 })))
  fall(run.heroes[0])
  wait(run, 5, undefined, () => {
    run.heroes[1].hp = 1e6
    const busy = run.foes.filter((f) => f.action.kind === 'windup' || f.action.kind === 'strike')
    assert.ok(busy.length <= tune.attackers)
  })
  assert.ok(run.foes.every((f) => f.quarry === 1))
})

test('the partner lasts, when nobody else is left to', () => {
  const run = pair([6, 4], [-6, 4], Array.from({ length: 5 }, (_, i) => foe(i + 1, i - 2, 4, { wait: 0 })))
  const friend = makePartner(1, () => 0.55)
  fall(run.heroes[0])
  for (let i = 0; i < 9 / STEP && isDown(run.heroes[0]) && !allDown(run); i++) step(run, [still(), friend(run)], tune)
  assert.ok(!isDown(run.heroes[0]))
})

test('finds are left for whoever gathers them', () => {
  const run = pair([-5, 0], [5, 0])
  run.area = { ...run.area, finds: [{ at: { x: 5, z: 0 } }] as Run['area']['finds'] }
  run.finds = [{ id: 'a', item: 'a', now: { kind: 'lying', x: 5, z: 0, vx: 0, vz: 0, t: 9 } }]
  run.heroes[1].gathers = false
  wait(run, 1)
  assert.equal(run.finds[0].now.kind, 'lying')
  Object.assign(run.heroes[0], { x: 5, z: 0.3 })
  wait(run, 1)
  assert.equal(run.finds[0].now.kind, 'taken')
  assert.ok(dist(run.heroes[1], { x: 5, z: 0 }) < 1)
})
