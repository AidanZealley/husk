import assert from 'node:assert/strict'
import { test } from 'node:test'
import { arena as hall, type Hall, type Roster } from '../src/sim/area.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { FOES, specOf } from '../src/sim/foes.ts'
import { hurtFoe, hurtHero, restore, STUCK_HARM } from '../src/sim/harm.ts'
import { dist } from '../src/sim/math.ts'
import { type Blow, type CommonKind, type Input, newRun, type Run, STEP } from '../src/sim/run.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { endless, partOf } from '../src/sim/rounds.ts'
import { landing, step } from '../src/sim/step.ts'
import { defaultTune } from '../src/sim/tune.ts'
import { type GunId, GUNS, WEAPONS, type WeaponId } from '../src/sim/weapons.ts'
import { botRun, waveOf } from './bots.ts'

const tune = defaultTune()
const place = (blockers: Hall['blockers'] = [], roster: Roster = { husk: 1 }) => hall('test', 'crypt', 'Test', { radius: 30, front: 30, blockers }, roster)
const arena = place()
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 9, z: 3.1 }, attack: false, shoot: false, dash: false, ...o })

function duel(kind: CommonKind, x = 5): Run {
  const run = newRun(arena, 1, tune)
  run.foes = [{ id: 99, group: 0, kind, x, z: 3.1, vx: 0, vz: 0, facing: 0, hp: FOES[kind].hp, full: FOES[kind].hp, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'move', t: 0 } }]
  return run
}
function play(run: Run, seconds: number, input: (i: number) => Input = () => idle()) {
  const events = []
  for (let i = 0; i < seconds / STEP; i++) {
    step(run, [input(i)], tune)
    events.push(...run.events)
  }
  return events
}
test('the same seed and inputs give the same run', () => {
  assert.deepEqual(botRun(7, 0.7, 'crypt', 1), botRun(7, 0.7, 'crypt', 1))
})

test('every enemy hurts a hero who stands still', () => {
  for (const kind of Object.keys(FOES) as CommonKind[]) {
    const run = duel(kind)
    play(run, 6)
    assert.ok(run.heroes[0].hp < tune.health, kind)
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
  assert.equal(run.heroes[0].hp, tune.health)
})

test('a run can start at a later wave', () => {
  const run = newRun(arena, 1, { ...tune, startingWave: 9 })
  play(run, 1.5)
  assert.equal(waveOf(run), 9)
})

test('one press is one swing, and an early second press is remembered', () => {
  const run = duel('brute', 20)
  const swings = play(run, 1.2, (i) => idle({ attack: i === 0 || i === 20 })).filter((e) => e.type === 'swing')
  assert.deepEqual(swings.map((e) => e.type === 'swing' && e.n), [0, 1])
})

test('a dash cancels a swing', () => {
  const run = duel('brute', 20)
  play(run, 0.1, (i) => idle({ attack: i === 0, dash: i === 8 }))
  assert.equal(run.heroes[0].action.kind, 'dash')
})

test('sword hits refill the gun', () => {
  const run = duel('brute', 4.6)
  run.heroes[0].ammo = 0
  play(run, 0.3, (i) => idle({ attack: i === 0 }))
  assert.equal(run.heroes[0].ammo, tune.ammoPerHit)
})

test('a piercing bolt goes through one enemy and stops in the second', () => {
  const run = duel('brute', 6)
  run.heroes[0].loadout = { weapon: 'sword', gun: 'piercer', signature: { id: 'line', level: 1 }, spell: null }
  run.foes.push({ ...run.foes[0], id: 98, x: 8 }, { ...run.foes[0], id: 97, x: 10 })
  const hits = play(run, 0.35, (i) => idle({ shoot: i === 0 })).filter((e) => e.type === 'hit')
  assert.deepEqual(hits.map((e) => e.type === 'hit' && e.id), [99, 98])
})

test('a mortar shell flies over what is close and hurts everything where it lands', () => {
  const run = duel('brute', 5)
  run.heroes[0].loadout = { weapon: 'sword', gun: 'mortar', signature: { id: 'line', level: 1 }, spell: null }
  run.foes = [5, 9.5, 11].map((x, i) => ({ ...run.foes[0], id: i, x, action: { kind: 'daze' as const, t: 0, time: 9 } }))
  const events = play(run, 0.9, (i) => idle({ shoot: i === 0, aim: { x: 10.1, z: 3.1 } }))
  assert.deepEqual(events.flatMap((e) => (e.type === 'hit' ? [e.id] : [])), [1, 2])
  assert.equal(run.heroes[0].ammo, tune.ammo - 4)
})

test('a gun without enough ammo only clicks', () => {
  const run = duel('brute', 20)
  run.heroes[0].loadout = { weapon: 'sword', gun: 'mortar', signature: { id: 'line', level: 1 }, spell: null }
  run.heroes[0].ammo = 3
  const events = play(run, 0.5, (i) => idle({ shoot: i === 0 }))
  assert.deepEqual(events.map((e) => e.type), ['empty'])
  assert.equal(run.heroes[0].action.kind, 'free')
})

test('a new weapon waits until the swing in progress is over', () => {
  const run = duel('brute', 20)
  const equip = { weapon: 'heavy', gun: 'piercer', signature: { id: 'line', level: 1 }, spell: null } as const
  play(run, 0.1, (i) => idle({ attack: i === 0, equip: i > 0 ? equip : undefined }))
  assert.equal(run.heroes[0].loadout.weapon, 'sword')
  play(run, 1, () => idle({ equip }))
  assert.equal(run.heroes[0].loadout.weapon, 'heavy')
})

test('a heavy swing carries on through a hit, and a quick one does not', () => {
  for (const [weapon, after] of [['heavy', 'swing'], ['sword', 'hurt']] as const) {
    const run = duel('brute', 20)
    run.heroes[0].loadout = { weapon, gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null }
    play(run, 0.05, (i) => idle({ attack: i === 0 }))
    run.shots.push({ id: 1, x: run.heroes[0].x, z: run.heroes[0].z, vx: 0.01, vz: 0, life: 1, from: 'foe' })
    play(run, STEP)
    assert.equal(run.heroes[0].action.kind, after)
    assert.ok(run.heroes[0].hp < tune.health)
  }
})

test('a thrust hits harder with the point, and only in a line', () => {
  const hurt = (x: number, z: number) => {
    const run = duel('brute', x)
    run.foes[0].z = z
    run.heroes[0].loadout = { weapon: 'staff', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null }
    play(run, 0.25, (i) => idle({ attack: i === 0 }))
    return FOES.brute.hp - (run.foes[0]?.hp ?? 0)
  }
  assert.ok(hurt(7, 3.1) > hurt(4.6, 3.1) && hurt(4.6, 3.1) > 0)
  assert.equal(hurt(4.6, 5.6), 0)
})

test('a heavy swing can still be turned until the hero steps into it', () => {
  const run = duel('brute', 20)
  run.heroes[0].loadout = { weapon: 'heavy', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null }
  play(run, 0.5, (i) => idle({ attack: i === 0, aim: i < 5 ? { x: 9, z: 3.1 } : { x: 3.1, z: 9 } }))
  assert.ok(Math.abs(run.heroes[0].facing) < 0.1, `faces ${run.heroes[0].facing}`)
})

test('no more enemies attack at once than allowed', () => {
  const run = newRun(arena, 3, tune)
  run.foes = Array.from({ length: 12 }, (_, i) => ({ ...duel('husk').foes[0], id: i + 100, x: 3 + Math.sin(i) * 2, z: 3 + Math.cos(i) * 2 }))
  for (let i = 0; i < 600; i++) {
    step(run, [idle()], tune)
    assert.ok(run.foes.filter((f) => f.action.kind === 'windup' || f.action.kind === 'strike').length <= tune.attackers)
  }
})

test('click to move walks around the fire basin', () => {
  const run = newRun({ ...ARENAS.crypt, groups: [] }, 1, tune)
  const goal = { x: -3.2, z: -3.2 }
  for (let i = 0; i < 4 / STEP; i++) step(run, [idle({ goto: goal })], tune)
  assert.ok(dist(run.heroes[0], goal) < 0.4)
})

test('a ram charges past where the hero stood, then stands open', () => {
  const run = duel('ram', 9)
  // Steps aside only once its aim has locked.
  const locked = () => run.foes[0].action.kind === 'windup' && run.foes[0].action.t > FOES.ram.windup * tune.warning * 0.55
  const events = play(run, 2, () => idle({ move: locked() ? { x: 0, z: 1 } : { x: 0, z: 0 } }))
  assert.ok(events.some((e) => e.type === 'strike'))
  assert.equal(run.heroes[0].hp, tune.health)
  assert.ok(run.foes[0].x < 2, 'it overshoots')
  assert.equal(run.foes[0].action.kind, 'recover')
})

test('a ram that charges into a pillar is stuck there, and takes twice the harm until it comes loose', () => {
  for (const elite of [undefined, true] as const) {
    const run = duel('ram', 9)
    const [f] = run.foes
    Object.assign(f, { elite, hp: 1e3, full: 1e3 })
    run.area = place([{ x: 5.6, z: 3.1, r: 0.6 }])
    const events: string[] = []
    for (let i = 0; i < 4 / STEP && f.action.kind !== 'stuck'; i++) { step(run, [idle()], tune); events.push(...run.events.map((e) => e.type)) }
    assert.ok(events.includes('crash'))
    // A blow does not shake it loose.
    hurtFoe(run, f, { x: 1, z: 0 }, 1, 0, 0, 'cut', tune)
    assert.equal(f.hp, 1e3 - STUCK_HARM)
    assert.equal(f.action.kind, 'stuck')
    play(run, 2)
    assert.notEqual(f.action.kind, 'stuck')
    const was = f.hp
    f.action = { kind: 'recover', t: 0 }
    hurtFoe(run, f, { x: 1, z: 0 }, 1, 0, 0, 'cut', tune)
    assert.equal(f.hp, was - 1)
  }
})

test('mites arrive as a pack', () => {
  const run = newRun(place([], { husk: 1, mite: 2 }), 1, { ...tune, startingWave: 2 })
  for (let i = 0; i < 1.5 / STEP; i++) step(run, [idle()], tune)
  assert.ok(run.foes.filter((f) => f.kind === 'mite').length >= FOES.mite.pack)
})

/** One blow from the hero's side, straight at the enemy. */
const strike = (run: Run, blow: Blow, from: 1 | -1, damage = 1) => { run.events = []; hurtFoe(run, run.foes[0], { x: from, z: 0 }, damage, 1, 0, blow, tune); return run.events.map((e) => e.type) }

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

test('any blow lights a bloat, going on striking it does not hold it up, and the blast hurts its own side', () => {
  const run = duel('bloat', 12)
  const near = { ...duel('husk', 13.5).foes[0], id: 100 }
  const far = { ...duel('husk', 25).foes[0], id: 101 }
  run.foes.push(near, far)
  for (const blow of ['cut', 'slam', 'heave', 'bolt', 'zap'] as const) assert.deepEqual(strike(duel('bloat', 12), blow, 1, 0.1), ['hit', 'windup'], blow)
  const events = []
  for (let t = 0; t < FOES.bloat.windup + 0.05; t += 0.1) {
    if (run.foes[0].kind === 'bloat') strike(run, 'cut', 1, 0.1)
    events.push(...play(run, 0.1))
  }
  assert.deepEqual(events.filter((e) => e.type === 'kill').map((e) => e.type === 'kill' && e.foe), ['bloat', 'husk'])
  assert.deepEqual(run.foes.map((f) => f.id), [101])
  assert.equal(run.kills, 2)
})

test('staying near a bloat lights it, and backing away in time cools it', () => {
  const close = (seconds: number, then: number) => {
    const run = duel('bloat', 2)
    const events = play(run, seconds)
    run.heroes[0].x -= 12
    return { bloat: run.foes[0], events: [...events, ...play(run, then)].map((e) => e.type).filter((t) => ['prime', 'cool', 'windup'].includes(t)) }
  }
  const left = close(1, 2)
  assert.deepEqual(left.events, ['prime', 'cool'])
  assert.equal(left.bloat.heat?.at, 0)
  assert.deepEqual(close(1.8, 0.2).events, ['prime', 'windup'], 'too late')
})

test('a choir gives one great enemy the whole song, which nothing gets through, and hides behind it', () => {
  const run = duel('choir', 12)
  const brute = { ...duel('brute', 14).foes[0], id: 100 }
  const husk = { ...duel('husk', 13).foes[0], id: 101 }
  run.foes.push(husk, brute)
  play(run, 0.1)
  assert.deepEqual(run.foes[0].holds, [100])
  for (const blow of ['cut', 'slam', 'burst'] as const) {
    run.events = []
    hurtFoe(run, brute, { x: 1, z: 0 }, 9, 9, 0, blow, tune)
    assert.deepEqual(run.events.map((e) => e.type), ['ward'])
  }
  assert.equal(brute.hp, FOES.brute.hp)
  play(run, 1.5)
  const [choir] = run.foes
  assert.ok(dist(choir, run.heroes[0]) > dist(brute, run.heroes[0]) + 1, 'it stands behind')
  strike(run, 'cut', 1, 99)
  assert.equal(brute.action.kind, 'daze')
  hurtFoe(run, brute, { x: 1, z: 0 }, 1, 1, 0, 'cut', tune)
  assert.equal(brute.hp, FOES.brute.hp - 1)
})

test('with nobody great near, a choir sings to three others until it dies, which stuns them', () => {
  const run = duel('choir', 12)
  const others = [13, 14, 15, 16].map((x, i) => ({ ...duel('husk', x).foes[0], id: 100 + i }))
  run.foes.push(...others)
  play(run, 0.1)
  assert.deepEqual(run.foes[0].holds, [100, 101, 102])
  hurtFoe(run, others[0], { x: 1, z: 0 }, 1, 1, 0, 'cut', tune)
  assert.equal(others[0].hp, FOES.husk.hp - 0.5)
  assert.equal(others[0].action.kind, 'move', 'it does not flinch')
  strike(run, 'cut', 1, 99)
  assert.deepEqual(others.map((f) => f.action.kind), ['daze', 'daze', 'daze', 'move'])
})

test('once an attack has begun only a slam or a blast stops it, unless the slider says otherwise', () => {
  const hit = (blow: Blow, flinch = 0) => {
    const run = duel('husk')
    const [f] = run.foes
    f.action = { kind: 'windup', t: 0.1 }
    hurtFoe(run, f, { x: 1, z: 0 }, 1, 9, 0, blow, { ...tune, flinch })
    return [f.action.kind, ...run.events.map((e) => e.type)]
  }
  for (const blow of ['cut', 'back', 'bolt', 'thrust', 'heave'] as const) assert.deepEqual(hit(blow), ['windup', 'hit', 'resist'], blow)
  for (const blow of ['slam', 'blast', 'burst'] as const) assert.deepEqual(hit(blow), ['stagger', 'hit'], blow)
  assert.deepEqual(hit('cut', 1), ['stagger', 'hit'])
})

test('a round is a crowd, a mix, a harder mix and then crowns, of which there are more every round', () => {
  const crowned = (wave: number) => {
    const run = newRun(arena, 3, { ...tune, startingWave: wave })
    play(run, 1.5)
    return run.foes.filter((f) => f.elite).length
  }
  assert.deepEqual([1, 2, 3, 4, 7, 8, 12, 16, 20].map(crowned), [0, 0, 0, 1, 0, 3, 3, 6, 9])
  let seed = 1
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const { groups: [{ waves }] } of Object.values(ARENAS)) for (let wave = 1; wave <= 40; wave++) {
    const { endless: roster } = waves as { endless: Roster }
    const { elites, trios, ...kinds } = endless(roster, wave, 1, roll)
    const all = Object.entries(kinds) as [CommonKind, number][]
    assert.ok([...elites, ...trios.map((t) => t.kind)].every((k) => FOES[k]), `crowns in wave ${wave}`)
    assert.ok(all.length && all.reduce((n, [, m]) => n + m, 0) + elites.length + trios.length * 3 <= 40, `wave ${wave}`)
    for (const kind of [...all.map(([k]) => k), ...elites, ...trios.map((t) => t.kind)]) assert.ok(roster[kind]! <= wave, `${kind} in wave ${wave}`)
    if (partOf(wave) === 'crowd') assert.ok(all.every(([k]) => FOES[k].cost <= 1), `only small ones in wave ${wave}`)
    // Whoever is new since the last mix is sure to be in this one.
    if (partOf(wave) === 'mix' || partOf(wave) === 'harder') for (const [k, first] of Object.entries(roster) as [CommonKind, number][]) if (first === wave) assert.ok(kinds[k], `${k} in wave ${wave}`)
  }
})

test('every loadout can beat a raised shield from the front', () => {
  const beats = (weapon: WeaponId, gun: GunId, input: Partial<Input>) => {
    const run = duel('bulwark')
    run.heroes[0].loadout = { weapon, gun, signature: { id: 'line', level: 1 }, spell: null }
    // Never turned, dazed or given a moment to lower it.
    const events = play(run, 3, () => { Object.assign(run.foes[0] ?? {}, { facing: -Math.PI / 2, wait: 9 }); return idle({ aim: { x: 5, z: 3.1 }, ...input }) })
    return events.some((e) => e.type === 'break') || (run.foes[0]?.hp ?? 0) < FOES.bulwark.hp
  }
  for (const weapon of Object.keys(WEAPONS) as WeaponId[]) assert.ok(beats(weapon, 'pistol', { attack: true }), weapon)
  for (const gun of ['piercer', 'mortar'] as const) assert.ok(beats('sword', gun, { shoot: true }), gun)
  assert.ok(!beats('sword', 'pistol', { shoot: true }), 'a pistol alone does not')
})

test('a shell comes down exactly where the mark said it would, near, far and against the edge', () => {
  for (const [arena, reach] of [[place(), 1], [place(), 6], [ARENAS.crypt, 40]] as const) {
    const run = newRun(arena, 1, tune, { weapon: 'sword', gun: 'mortar', signature: { id: 'line', level: 1 }, spell: null })
    const aim = { x: run.heroes[0].x + reach, z: run.heroes[0].z }
    const booms: { x: number; z: number }[] = []
    let said = { x: 0, z: 0 }
    for (let i = 0; i < 1 / STEP; i++) {
      const before = landing(run.heroes[0], Math.PI / 2, aim, arena)
      step(run, [idle({ aim, shoot: i === 0 })], tune)
      if (run.events.some((e) => e.type === 'shot')) said = before
      const shell = run.shots.find((s) => s.from === 'mortar')
      if (shell) booms.push({ x: shell.x + shell.vx * shell.life, z: shell.z + shell.vz * shell.life })
    }
    assert.ok(booms.length > 0)
    for (const b of booms) assert.ok(dist(b, said) < 0.15, `${dist(b, said)} off`)
  }
})

test('every enemy knows the health it came with, and two pistol shots or one piercing one break a husk', () => {
  const run = newRun(arena, 1, tune)
  for (let i = 0; i < 900; i++) step(run, [idle()], tune)
  assert.ok(run.foes.length > 3)
  for (const f of run.foes) assert.equal(f.full, specOf(f).hp * tune.enemyHealth)
  assert.ok(GUNS.pistol.damage * 2 >= FOES.husk.hp && GUNS.piercer.damage >= FOES.husk.hp)
})

test('however many a swing hits and kills, it holds the hero for one short beat', () => {
  for (const weapon of ['sword', 'heavy'] as const) for (const n of WEAPONS[weapon].swings.keys()) {
    const run = newRun(arena, 1, tune, { weapon, gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null })
    run.groups[0] = { kind: 'lull', wave: 1, t: 1e9 }
    const h = run.heroes[0]
    Object.assign(h, { x: 0, z: 0, facing: 0, action: { kind: 'swing', n, t: 0, hit: [] } })
    let [held, id] = [0, 500]
    // Somebody new walks into it on every step, and half of them die of it.
    while (h.action.kind === 'swing' && run.time < 3) {
      const hp = id++ % 2 ? 0.1 : 99
      run.foes.push({ id, group: 0, kind: 'husk', x: h.x, z: h.z + 1.5, vx: 0, vz: 0, facing: 0, hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 99, phase: 0, action: { kind: 'move', t: 0 } })
      step(run, [idle({ aim: { x: 0, z: 90 } })], tune)
      if (h.held > 0) held += STEP
    }
    assert.ok(run.kills > 0 && held > 0 && held < tune.hitstop + 2 * STEP, `${weapon} blow ${n + 1} held for ${held.toFixed(2)} s`)
  }
})

test('health given back is worth the same number of blows in any armour and any region', () => {
  const blows = (taken: number, region: 'crypt' | 'works') => {
    const run = duel('husk')
    const [h] = run.heroes
    run.harder = REGIONS[region].foes
    h.strength = { ...h.strength, taken }
    hurtHero(run, h, { x: 0, z: 0 }, 10, tune)
    const lost = tune.health - h.hp
    h.hp = 10
    restore(run, h, 5, tune)
    return (h.hp - 10) / lost
  }
  for (const region of ['crypt', 'works'] as const) for (const taken of [0.5, 0.25]) assert.ok(Math.abs(blows(taken, region) - blows(1, 'crypt')) < 1e-9, `${region} ${taken}`)
})
