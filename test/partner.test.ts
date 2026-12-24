import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { ARENAS } from '../src/sim/arenas.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter } from '../src/sim/dive.ts'
import { FOES, specOf } from '../src/sim/foes.ts'
import { dist } from '../src/sim/math.ts'
import { makePartner } from '../src/sim/partner.ts'
import { carry, type Foe, type FoeKind, type Input, isOver, join, newRun, type Run, stands, STEP } from '../src/sim/run.ts'
import { hurtFoe, hurtHero } from '../src/sim/harm.ts'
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
/** One blow too many, as an enemy would land it. */
const fell = (run: Run, i: number) => {
  Object.assign(run.heroes[i], { safe: 0 })
  assert.ok(hurtHero(run, run.heroes[i], { x: 0, z: 0 }, 1e9, tune))
  // Stays where the test put them.
  Object.assign(run.heroes[i], { vx: 0, vz: 0, held: 0 })
}
const hash = (runs: unknown[]) => createHash('sha256').update(JSON.stringify(runs)).digest('hex')

test('two heroes: the same seed and the same inputs give the same run', () => {
  const both = together(tune)
  const start = () => join(enter(begin('zone', 21, both), both), both, undefined, { gathers: false })
  const run = start()
  const [me, friend] = [makeBot(3, 0.6), makePartner(4, () => 0.55)]
  const pressed: Input[][] = []
  const seen: string[] = []
  for (let i = 0; i < 60 / STEP && !isOver(run); i++) {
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
  fell(run, 1)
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

/** The first hero is down, and the second stands by a brute that does nothing and takes any number of blows. */
function rescue(more: Partial<Foe> = {}) {
  const run = pair([6, 4], [-6, 4], [foe(1, -6, 5.6, { hp: 1e6, quarry: 1, wait: 1e9, ...more }, 'brute')])
  wait(run, STEP)
  fell(run, 0)
  return run
}
const strike = [still(), still({ aim: { x: -6, z: 9 }, attack: true })]
const events = (run: Run, type: string, seen: number[]) => () => { for (const e of run.events) if (e.type === type && 'hero' in e) seen.push(e.hero!) }

test('down: harm done from the other end of the map gets them up where they fell', () => {
  const run = rescue({ elite: true })
  const [me] = run.heroes
  assert.equal(me.action.kind, 'down')
  const over = foe(2, 6, 5)
  run.foes.push(over)
  const seen: number[] = []
  let t = 0
  while (!stands(me) && t < 20) {
    // Someone light stands over them all the while.
    Object.assign(over, { x: 6, z: 5 })
    step(run, strike, tune)
    t += STEP
    events(run, 'up', seen)()
    Object.assign(run.heroes[1], { x: -6, z: 4, hp: 100 })
    Object.assign(run.foes[0], { x: -6, z: 5.6 })
  }
  assert.deepEqual(seen, [0])
  assert.ok(t > 3 && t < 12, `took ${t} seconds`)
  assert.equal(me.hp, tune.health / 2)
  assert.ok(me.safe > 0 && Math.hypot(me.x - 6, me.z - 4) < 0.5)
  assert.ok(over.vz > 2 && over.action.kind === 'stagger', 'enemies are thrown back')
  assert.equal(run.lives, tune.lives)
})

test('only harm there was health for counts, from anyone but the fallen, and an elite is worth more', () => {
  const filled = (more: Partial<Foe>, hero: number) => {
    const run = rescue(more)
    hurtFoe(run, run.foes[0], { x: 0, z: 1 }, 1e4, 0, 0, 'heave', 1, hero)
    const { action } = run.heroes[0]
    return action.kind === 'down' ? action.done : null
  }
  assert.equal(filled({ hp: 7 }, 1), 7)
  assert.equal(filled({ hp: 7 }, 0), 0)
  assert.ok(filled({ hp: 7, elite: true }, 1)! > 7)
})

test('each fall in the same fight, by either of them, makes the next one half as hard again, and a new fight starts afresh', () => {
  const run = rescue()
  const need = (i: number) => { const { action } = run.heroes[i]; return action.kind === 'down' ? action.need : null }
  const save = () => { for (const { action } of run.heroes) if (action.kind === 'down') action.done = action.need; wait(run, STEP) }
  assert.equal(need(0), tune.harmToSave)
  // A fall is counted by the step it happens in, and this one happened between two.
  run.fight!.falls = 1
  save()
  fell(run, 1)
  assert.equal(need(1), tune.harmToSave * 1.5)
  run.fight!.falls = 2
  save()
  fell(run, 0)
  assert.equal(need(0), tune.harmToSave * 2.25)
  save()
  run.groups = [{ kind: 'clear' }]
  run.foes = []
  wait(run, STEP)
  run.groups = [{ kind: 'lull', wave: 1, t: 1e9 }]
  wait(run, STEP)
  fell(run, 0)
  assert.equal(need(0), tune.harmToSave)
})

test('an enemy that fells someone counts towards the next fall', () => {
  const run = pair([6, 4], [-6, 4], [foe(1, 6, 5, { action: { kind: 'windup', t: 0 } })])
  run.heroes[0].hp = 1
  wait(run, 2)
  assert.equal(run.heroes[0].action.kind, 'down')
  assert.equal(run.fight!.falls, 1)
})

test('down with nothing left to fight: they get up at once', () => {
  const run = rescue()
  wait(run, 2)
  assert.equal(run.heroes[0].action.kind, 'down')
  run.foes = []
  run.groups = [{ kind: 'clear' }]
  wait(run, 2 * STEP)
  assert.ok(stands(run.heroes[0]))
  assert.equal(run.lives, tune.lives)
})

test('time runs out: a life is lost, and they come back beside the other after the wait', () => {
  const run = rescue()
  const [me, friend] = run.heroes
  wait(run, tune.secondsDown - 0.1)
  assert.equal(me.action.kind, 'down')
  const [lost, up]: number[][] = [[], []]
  wait(run, 0.2, undefined, events(run, 'lost', lost))
  assert.deepEqual([me.action.kind, run.lives, lost], ['dead', tune.lives - 1, [0]])
  // The end of the fight makes no difference now.
  run.foes = []
  run.groups = [{ kind: 'clear' }]
  wait(run, tune.secondsDead - 0.3, undefined, events(run, 'up', up))
  assert.equal(me.action.kind, 'dead')
  Object.assign(friend, { x: 5, z: -5 })
  wait(run, 0.4, undefined, events(run, 'up', up))
  assert.deepEqual(up, [0])
  assert.ok(stands(me) && me.hp === tune.health / 2 && me.safe > 0 && dist(me, friend) < 2)
  assert.ok(!isOver(run) && run.lives === tune.lives - 1)
})

test('nobody standing: the delve is over, whatever time or lives are left', () => {
  for (const dead of [false, true]) {
    const run = rescue()
    if (dead) wait(run, tune.secondsDown + 1)
    assert.ok(!isOver(run))
    fell(run, 1)
    assert.ok(isOver(run) && run.lives > 0)
    assert.equal(run.heroes[1].action.kind, 'dead', 'there is nobody to save them')
    const { lives } = run
    wait(run, tune.secondsDown + tune.secondsDead)
    assert.ok(isOver(run) && !run.heroes.some(stands))
    assert.equal(run.lives, lives)
  }
})

test('the third life: the delve is over though one still stands, and what was found is kept', () => {
  const run = rescue()
  run.area = { ...run.area, finds: [{ at: { x: 5, z: -5 }, after: 0 }] as Run['area']['finds'] }
  run.heroes.forEach((h) => { h.gathers = h === run.heroes[0] })
  run.finds = [{ id: 'a', item: 'a', now: { kind: 'lying', x: 0, z: -8, vx: 0, vz: 0, t: 9 } }]
  for (let n = 1; n <= tune.lives; n++) {
    assert.ok(!isOver(run))
    wait(run, tune.secondsDown + 0.1)
    assert.equal(run.lives, tune.lives - n)
    if (n === tune.lives) break
    wait(run, tune.secondsDead + 0.1)
    fell(run, 0)
  }
  assert.ok(isOver(run) && stands(run.heroes[1]))
  assert.equal(run.finds[0].now.kind, 'taken')
  assert.ok(!hurtHero(run, run.heroes[1], { x: 0, z: 0 }, 1e9, tune), 'nothing more can happen to whoever is left')
  wait(run, tune.secondsDead + 1)
  assert.equal(run.heroes[0].action.kind, 'dead')
})

test('nobody leaves while someone is down, and the dead are taken along with their time as it was', () => {
  const run = join(enter(begin('rooms', 3, tune), tune), tune)
  run.groups = run.groups.map(() => ({ kind: 'clear' }))
  run.groups[0] = { kind: 'lull', wave: 1, t: 1e9 }
  run.area = { ...run.area, exits: [{ ...run.area.exits[0], needs: [] }] }
  wait(run, STEP)
  fell(run, 0)
  Object.assign(run.heroes[1], run.area.exits[0].at)
  wait(run, 1)
  assert.equal(run.left, null)
  wait(run, tune.secondsDown)
  assert.ok(run.left)
  const next = carry(join(newRun(ARENAS.crypt, 1, tune), tune), run)
  next.groups = [{ kind: 'lull', wave: 1, t: 1e9 }]
  assert.deepEqual([next.heroes[0].action, next.lives], [run.heroes[0].action, tune.lives - 1])
  wait(next, tune.secondsDead / 2)
  assert.equal(next.heroes[0].action.kind, 'dead')
  wait(next, tune.secondsDead)
  assert.ok(stands(next.heroes[0]) && dist(next.heroes[0], next.heroes[1]) < 2)
})

test('two heroes who fall, are saved and die: the same inputs give the same run', () => {
  const hard = { ...together(tune), enemyDamage: 2.5, harmToSave: 200, secondsDown: 8, secondsDead: 6, lives: 6 }
  const [me, friend] = [makeBot(3, 0.2), makePartner(4, () => 0.3)]
  const start = () => join(enter(begin('zone', 33, hard), hard), hard, undefined, { gathers: false })
  const run = start()
  const pressed: Input[][] = []
  const seen = new Set<string>()
  for (let i = 0; i < 120 / STEP && !isOver(run) && !run.left; i++) {
    pressed.push(structuredClone([me(run), friend(run)]))
    // Kept going by hand the same way both times, so that all of it is seen.
    for (const h of run.heroes) if (seen.size < 3 && stands(h) && run.heroes.some((o) => !stands(o))) h.safe = 1
    step(run, pressed[i], hard)
    for (const e of run.events) if (['down', 'lost', 'up'].includes(e.type)) seen.add(e.type)
  }
  assert.deepEqual([...seen].sort(), ['down', 'lost', 'up'])
  const again = start()
  const twice = new Set<string>()
  for (const inputs of pressed) {
    for (const h of again.heroes) if (twice.size < 3 && stands(h) && again.heroes.some((o) => !stands(o))) h.safe = 1
    step(again, inputs, hard)
    for (const e of again.events) if (['down', 'lost', 'up'].includes(e.type)) twice.add(e.type)
  }
  assert.equal(hash([again]), hash([run]))
})

test('enemies leave the fallen alone and turn on whoever is left, no more at once than before', () => {
  const run = pair([6, 4], [-6, 4], Array.from({ length: 60 }, (_, i) => foe(i + 1, 3 + Math.sin(i) * 3, 4 + Math.cos(i) * 3, { wait: 0 })))
  wait(run, STEP)
  fell(run, 0)
  wait(run, 5, undefined, () => {
    run.heroes[1].hp = 1e6
    const busy = run.foes.filter((f) => f.action.kind === 'windup' || f.action.kind === 'strike')
    assert.ok(busy.length <= tune.attackers)
  })
  assert.ok(run.foes.every((f) => f.quarry === 1))
})

test('the partner fights to save whoever is down, and does it in time', () => {
  const run = pair([6, 4], [-6, 4], Array.from({ length: 14 }, (_, i) => foe(i + 1, -4 + (i % 7), 1 + (i > 6 ? 6 : 0), { wait: 0, hp: 12 })))
  const friend = makePartner(1, () => 0.55)
  wait(run, STEP)
  fell(run, 0)
  for (let i = 0; i < 20 / STEP && !stands(run.heroes[0]) && !isOver(run); i++) step(run, [still(), friend(run)], tune)
  assert.ok(stands(run.heroes[0]) && run.lives === tune.lives)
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
