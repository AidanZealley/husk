import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ARENAS } from '../src/sim/arenas.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtFoe } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type Arena, type Blow, type FoeKind, type Input, newRun, type Run, STEP } from '../src/sim/run.ts'
import { landing, step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { botRun } from './bots.ts'

const tune = defaultTune()
const arena: Arena = { radius: 30, front: 30, blockers: [], roster: { husk: 1 } }
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 9, z: 3.1 }, attack: false, shoot: false, dash: false, ...o })

function duel(kind: FoeKind, x = 5): Run {
  const run = newRun(1, tune)
  run.foes = [{ id: 99, kind, x, z: 3.1, vx: 0, vz: 0, facing: 0, hp: FOES[kind].hp, flash: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 } }]
  return run
}
function play(run: Run, seconds: number, input: (i: number) => Input = () => idle()) {
  const events = []
  for (let i = 0; i < seconds / STEP; i++) {
    step(run, input(i), arena, tune)
    events.push(...run.events)
  }
  return events
}
test('the same seed and inputs give the same run', () => {
  assert.deepEqual(botRun(7, 0.7, 'crypt', 1), botRun(7, 0.7, 'crypt', 1))
})

test('every enemy hurts a hero who stands still', () => {
  for (const kind of Object.keys(FOES) as FoeKind[]) {
    const run = duel(kind)
    play(run, 6)
    assert.ok(run.hero.hp < tune.health, kind)
  }
})

test('dashing as the strike lands avoids it', () => {
  const run = duel('brute')
  let dashed = false
  const events = play(run, 2.2, () => {
    const f = run.foes[0]
    const now = !dashed && f.action.kind === 'windup' && f.action.t > FOES.brute.windup * tune.warning - 0.2
    if (now) dashed = true
    return idle({ dash: now, move: now ? { x: -1, z: 0 } : { x: 0, z: 0 } })
  })
  assert.ok(events.some((e) => e.type === 'strike'))
  assert.equal(run.hero.hp, tune.health)
})

test('a run can start at a later wave', () => {
  const run = newRun(1, { ...tune, startingWave: 9 })
  play(run, 1.5)
  assert.equal(run.wave, 9)
})

test('one press is one swing, and an early second press is remembered', () => {
  const run = duel('brute', 20)
  const swings = play(run, 1.2, (i) => idle({ attack: i === 0 || i === 20 })).filter((e) => e.type === 'swing')
  assert.deepEqual(swings.map((e) => e.type === 'swing' && e.n), [0, 1])
})

test('a dash cancels a swing', () => {
  const run = duel('brute', 20)
  play(run, 0.1, (i) => idle({ attack: i === 0, dash: i === 8 }))
  assert.equal(run.hero.action.kind, 'dash')
})

test('blade hits refill the gun', () => {
  const run = duel('brute', 4.6)
  run.hero.ammo = 0
  play(run, 0.3, (i) => idle({ attack: i === 0 }))
  assert.equal(run.hero.ammo, tune.ammoPerHit)
})

test('a rifle bolt goes through one enemy and stops in the second', () => {
  const run = duel('brute', 6)
  run.hero.loadout = { weapon: 'blade', offhand: 'rifle' }
  run.foes.push({ ...run.foes[0], id: 98, x: 8 }, { ...run.foes[0], id: 97, x: 10 })
  const hits = play(run, 0.35, (i) => idle({ shoot: i === 0 })).filter((e) => e.type === 'hit')
  assert.deepEqual(hits.map((e) => e.type === 'hit' && e.id), [99, 98])
})

test('a launcher shell flies over what is close and hurts everything where it lands', () => {
  const run = duel('brute', 5)
  run.hero.loadout = { weapon: 'blade', offhand: 'launcher' }
  run.foes = [5, 9.5, 11].map((x, i) => ({ ...run.foes[0], id: i, x, action: { kind: 'daze' as const, t: 0, time: 9 } }))
  const events = play(run, 0.9, (i) => idle({ shoot: i === 0, aim: { x: 10.1, z: 3.1 } }))
  assert.deepEqual(events.flatMap((e) => (e.type === 'hit' ? [e.id] : [])), [1, 2])
  assert.equal(run.hero.ammo, tune.ammo - 4)
})

test('a gun without enough ammo only clicks', () => {
  const run = duel('brute', 20)
  run.hero.loadout = { weapon: 'blade', offhand: 'launcher' }
  run.hero.ammo = 3
  const events = play(run, 0.5, (i) => idle({ shoot: i === 0 }))
  assert.deepEqual(events.map((e) => e.type), ['empty'])
  assert.equal(run.hero.action.kind, 'free')
})

test('a new weapon waits until the swing in progress is over', () => {
  const run = duel('brute', 20)
  const equip = { weapon: 'hammer', offhand: 'rifle' } as const
  play(run, 0.1, (i) => idle({ attack: i === 0, equip: i > 0 ? equip : undefined }))
  assert.equal(run.hero.loadout.weapon, 'blade')
  play(run, 1, () => idle({ equip }))
  assert.equal(run.hero.loadout.weapon, 'hammer')
})

test('a hammer swing carries on through a hit, and a blade swing does not', () => {
  for (const [weapon, after] of [['hammer', 'swing'], ['blade', 'hurt']] as const) {
    const run = duel('brute', 20)
    run.hero.loadout = { weapon, offhand: 'sidearm' }
    play(run, 0.05, (i) => idle({ attack: i === 0 }))
    run.shots.push({ id: 1, x: run.hero.x, z: run.hero.z, vx: 0.01, vz: 0, life: 1, from: 'foe' })
    play(run, STEP)
    assert.equal(run.hero.action.kind, after)
    assert.ok(run.hero.hp < tune.health)
  }
})

test('a thrust hits harder with the point, and only in a line', () => {
  const hurt = (x: number, z: number) => {
    const run = duel('brute', x)
    run.foes[0].z = z
    run.hero.loadout = { weapon: 'polearm', offhand: 'sidearm' }
    play(run, 0.25, (i) => idle({ attack: i === 0 }))
    return FOES.brute.hp - (run.foes[0]?.hp ?? 0)
  }
  assert.ok(hurt(7, 3.1) > hurt(4.6, 3.1) && hurt(4.6, 3.1) > 0)
  assert.equal(hurt(4.6, 5.6), 0)
})

test('a heavy swing can still be turned until the hero steps into it', () => {
  const run = duel('brute', 20)
  run.hero.loadout = { weapon: 'hammer', offhand: 'sidearm' }
  play(run, 0.5, (i) => idle({ attack: i === 0, aim: i < 5 ? { x: 9, z: 3.1 } : { x: 3.1, z: 9 } }))
  assert.ok(Math.abs(run.hero.facing) < 0.1, `faces ${run.hero.facing}`)
})

test('no more enemies attack at once than allowed', () => {
  const run = newRun(3, tune)
  run.foes = Array.from({ length: 12 }, (_, i) => ({ ...duel('husk').foes[0], id: i + 100, x: 3 + Math.sin(i) * 2, z: 3 + Math.cos(i) * 2 }))
  for (let i = 0; i < 600; i++) {
    step(run, idle(), arena, tune)
    assert.ok(run.foes.filter((f) => f.action.kind === 'windup' || f.action.kind === 'strike').length <= tune.attackers)
  }
})

test('click to move walks around the fire basin', () => {
  const run = newRun(1, tune)
  run.lull = 1e9
  const goal = { x: -3.2, z: -3.2 }
  for (let i = 0; i < 4 / STEP; i++) step(run, idle({ goto: goal }), ARENAS.crypt, tune)
  assert.ok(dist(run.hero, goal) < 0.4)
})

test('a ram charges past where the hero stood, then stands open', () => {
  const run = duel('ram', 9)
  // Steps aside only once its aim has locked.
  const locked = () => run.foes[0].action.kind === 'windup' && run.foes[0].action.t > FOES.ram.windup * tune.warning * 0.55
  const events = play(run, 2, () => idle({ move: locked() ? { x: 0, z: 1 } : { x: 0, z: 0 } }))
  assert.ok(events.some((e) => e.type === 'strike'))
  assert.equal(run.hero.hp, tune.health)
  assert.ok(run.foes[0].x < 2, 'it overshoots')
  assert.equal(run.foes[0].action.kind, 'recover')
})

test('a ram that charges into a pillar is dazed', () => {
  const run = duel('ram', 9)
  const pillar = { ...arena, blockers: [{ x: 5.6, z: 3.1, r: 0.6 }] }
  const events = []
  for (let i = 0; i < 2 / STEP; i++) { step(run, idle(), pillar, tune); events.push(...run.events) }
  assert.ok(events.some((e) => e.type === 'crash'))
  assert.equal(run.foes[0].action.kind, 'daze')
})

test('mites arrive as a pack', () => {
  const run = newRun(1, { ...tune, startingWave: 2 })
  for (let i = 0; i < 1.5 / STEP; i++) step(run, idle(), { ...arena, roster: { husk: 1, mite: 2 } }, tune)
  assert.ok(run.foes.filter((f) => f.kind === 'mite').length >= FOES.mite.pack)
})

/** One blow from the hero's side, straight at the enemy. */
const strike = (run: Run, blow: Blow, from: 1 | -1, damage = 1) => { run.events = []; hurtFoe(run, run.foes[0], { x: from, z: 0 }, damage, 1, 0, blow); return run.events.map((e) => e.type) }

test('a shield stops light blows from the front, but not from behind and not heavy ones', () => {
  const run = duel('bulwark')
  run.foes[0].facing = -Math.PI / 2 // toward the hero
  assert.deepEqual(strike(run, 'cut', 1), ['block'])
  assert.deepEqual(strike(run, 'bolt', 1), ['block'])
  assert.equal(run.foes[0].hp, FOES.bulwark.hp)
  assert.deepEqual(strike(run, 'thrust', 1, 1.8), ['block'])
  assert.equal(run.foes[0].hp, FOES.bulwark.hp - 0.9, 'half of a strong blow gets through')
  assert.deepEqual(strike(run, 'cut', -1), ['hit'])
  run.foes[0].action = { kind: 'move', t: 0 }
  for (const heavy of ['slam', 'heave', 'blast'] as const) {
    run.foes[0].action = { kind: 'move', t: 0 }
    assert.deepEqual(strike(run, heavy, 1), ['hit', 'break'])
    assert.equal(run.foes[0].action.kind, 'daze')
  }
})

test('killing a bloat lights its fuse, and the blast hurts its own side', () => {
  const run = duel('bloat', 12)
  const near = { ...duel('husk', 13.5).foes[0], id: 100 }
  const far = { ...duel('husk', 25).foes[0], id: 101 }
  run.foes.push(near, far)
  strike(run, 'cut', 1, 99)
  assert.equal(run.foes.length, 3, 'still there while the fuse burns')
  const events = play(run, FOES.bloat.windup)
  assert.deepEqual(events.filter((e) => e.type === 'kill').map((e) => e.type === 'kill' && e.foe), ['bloat', 'husk'])
  assert.deepEqual(run.foes.map((f) => f.id), [101])
  assert.equal(run.kills, 2)
})

test('a choir shields three others until it dies, which stuns them', () => {
  const run = duel('choir', 12)
  const others = [13, 14, 15, 16].map((x, i) => ({ ...duel('husk', x).foes[0], id: 100 + i }))
  run.foes.push(...others)
  play(run, 0.1)
  assert.deepEqual(run.foes[0].holds, [100, 101, 102])
  hurtFoe(run, others[0], { x: 1, z: 0 }, 1, 1, 0, 'cut')
  assert.equal(others[0].hp, FOES.husk.hp - 0.5)
  assert.equal(others[0].action.kind, 'move', 'it does not flinch')
  strike(run, 'cut', 1, 99)
  assert.deepEqual(others.map((f) => f.action.kind), ['daze', 'daze', 'daze', 'move'])
})

test('elites arrive one at a time, and only in later waves', () => {
  for (const wave of [4, 14]) {
    const crowned = Array.from({ length: 12 }, (_, seed) => {
      const run = newRun(seed, { ...tune, startingWave: wave })
      play(run, 1.5)
      return run.foes.filter((f) => f.elite).length
    })
    assert.equal(Math.max(...crowned), wave === 4 ? 0 : 1)
  }
})

test('a catalyst cannot be cast yet, and a run still works', () => {
  const run = duel('husk', 20)
  run.hero.loadout = { weapon: 'polearm', offhand: 'catalyst' }
  const { ammo } = run.hero
  const events = play(run, 0.5, (i) => idle({ shoot: i === 0 }))
  assert.ok(events.some((e) => e.type === 'empty'))
  assert.equal(run.shots.length, 0)
  assert.equal(run.hero.ammo, ammo)
  assert.equal(run.hero.action.kind, 'free')
})

test('a shell comes down exactly where the mark said it would, near, far and against the edge', () => {
  for (const [arena, reach] of [[{ radius: 30, front: 30, blockers: [], roster: { husk: 1 } }, 1], [{ radius: 30, front: 30, blockers: [], roster: { husk: 1 } }, 6], [ARENAS.crypt, 40]] as [Arena, number][]) {
    const run = newRun(1, tune)
    run.hero.loadout = { weapon: 'blade', offhand: 'launcher' }
    const aim = { x: run.hero.x + reach, z: run.hero.z }
    const booms: { x: number; z: number }[] = []
    let said = { x: 0, z: 0 }
    for (let i = 0; i < 1 / STEP; i++) {
      const before = landing(run.hero, Math.PI / 2, aim, arena)
      step(run, idle({ aim, shoot: i === 0 }), arena, tune)
      if (run.events.some((e) => e.type === 'shot')) said = before
      const shell = run.shots.find((s) => s.from === 'launcher')
      if (shell) booms.push({ x: shell.x + shell.vx * shell.life, z: shell.z + shell.vz * shell.life })
    }
    assert.ok(booms.length > 0)
    for (const b of booms) assert.ok(dist(b, said) < 0.15, `${dist(b, said)} off`)
  }
})
