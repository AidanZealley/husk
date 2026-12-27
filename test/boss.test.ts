import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOpen } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { atBoss, beforeBoss, enter, halve } from '../src/sim/dive.ts'
import { ATTACKS_OF, ATTACKS, BOSS, bodyOf, guarding, isBoss, middleOf, threatens } from '../src/sim/foes.ts'
import { breaks, MOVES } from '../src/sim/boss.ts'
import { hurtFoe, STUCK_HARM } from '../src/sim/harm.ts'
import { dist, type Vec, wrap } from '../src/sim/math.ts'
import { type DiveId, DIVES, placesOf, wayTo } from '../src/sim/places.ts'
import { type AttackId, type Foe, type Input, join, type Run, STEP } from '../src/sim/run.ts'
import { BAND, covers, inGap, rolls } from '../src/sim/shocks.ts'
import { stops } from '../src/sim/space.ts'
import { step } from '../src/sim/step.ts'
import { REGIONS } from '../src/sim/regions.ts'
import { defaultTune, together, type Tune } from '../src/sim/tune.ts'
import { STARTER } from '../src/sim/weapons.ts'

const tune = defaultTune()
const IDS: AttackId[] = ATTACKS_OF.doorkeeper
/** What it only does once its door is broken. */
const LATER = MOVES.doorkeeper[2].flatMap(({ does }) => does)
const still = (more: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...more })
const bossOf = (run: Run) => run.foes.find(isBoss)!
const go = (run: Run, seconds: number, each: (f: Foe) => void = () => {}, inputs: () => Input[] = () => run.heroes.map(() => still()), t = tune) => {
  for (let i = 0; i < Math.round(seconds / STEP) && !run.left; i++) { step(run, inputs(), t); if (bossOf(run)) each(bossOf(run)) }
}
const start = (id: DiveId, seed: number, t: Tune) => { const dive = atBoss(id, seed, t); return enter(dive, t, undefined, beforeBoss(dive)) }
/** The boss awake in the middle of its hall with the hero ahead of it, about to begin whatever `action` says. */
function facing(far: number, action: Foe['action'] = { kind: 'move', t: 0 }, pair = false) {
  const t = pair ? together(tune) : tune
  const run = start('zone', 3, t)
  if (pair) join(run, t, STARTER)
  go(run, 0.1, undefined, undefined, t)
  const f = bossOf(run)
  run.groups[f.group] = { kind: 'awake', wave: 1 }
  // The clear circle in the hall, so nothing here is about its walls.
  const middle = middleOfHall(run)
  Object.assign(f, { ...middle, facing: 0, wait: 99, action, stage: 'attack' in action && action.attack && LATER.includes(action.attack) ? 2 : 1 })
  run.heroes.forEach((h, i) => Object.assign(h, { x: middle.x + i * 3, z: middle.z + far, safe: 0, hp: 1e6 }))
  return { run, f, h: run.heroes[0] }
}
const middleOfHall = (run: Run): Vec => {
  const { cols, rows } = (run.area.shape as { cols: number; rows: number })
  return { x: (8.5 - cols / 2) * 1.5, z: (9 - rows / 2) * 1.5 }
}
const wind = (attack: AttackId, t = 0): Foe['action'] => ({ kind: 'windup', t, attack })

test('there is one boss at the end of each dive, and it sleeps until its crowd is beaten or somebody strikes it', () => {
  for (const areas of DIVES.map((id) => placesOf(wayTo(id, 3, 'crypt', id === 'delve' ? 2 : 0)).above)) assert.equal(areas.flatMap((a) => a.groups).filter(({ waves }) => Array.isArray(waves) && waves.some((w) => w.doorkeeper)).length, 1)
  for (const struck of [false, true]) {
    const run = start('zone', 3, tune)
    const boss = run.area.groups.findIndex((g) => g.after !== undefined)
    run.groups[run.area.groups[boss].after!] = { kind: 'waiting' }
    go(run, 0.1)
    const f = bossOf(run)
    Object.assign(run.heroes[0], { x: f.x, z: f.z + 3, hp: 1e6 })
    go(run, 0.5)
    assert.equal(run.groups[boss].kind, 'asleep')
    if (struck) hurtFoe(run, f, { x: 0, z: -1 }, 1, 0, 0, 'cut', tune)
    else run.groups[run.area.groups[boss].after!] = { kind: 'clear' }
    // What was struck between two steps is gone from the list by the next, so the blow has to come from inside one.
    go(run, 0.2, undefined, () => [still({ aim: f, attack: true })])
    assert.equal(run.groups[boss].kind, 'awake')
  }
})

test('every warning follows the hero and then holds still, and only what was red can hurt', () => {
  for (const attack of IDS) for (const from of [2.4, 4.2, 6]) {
    let shocked = false
    const { run, f, h } = facing(from, wind(attack))
    const spec = ATTACKS[attack]
    let held: { facing: number; x: number; z: number; since: number } | null = null
    let red: ((p: Vec) => boolean) | null = null
    let hurt = false
    go(run, spec.windup * tune.warning + spec.strike + spec.sticks + spec.recover, () => {
      const { action } = f
      if (action.kind === 'windup') {
        const at = middleOf(f)
        if (!held || Math.abs(wrap(held.facing - f.facing)) > 1e-6 || dist(held, at) > 0.06) held = { facing: f.facing, ...at, since: action.t }
        const was = { ...f, action }
        red = (p) => threatens(was, p, 0.25)
        assert.equal(h.hp, 1e6, 'a warning never hurts')
      } else if (h.hp < 1e6 && !hurt && !shocked) {
        // A shockwave is red by itself, and has a test of its own.
        if (run.shocks.some((s) => covers(s, h, 1))) { shocked = true; return }
        hurt = true
        assert.equal(action.kind === 'strike' || action.kind === 'recover' || action.kind === 'stuck', true)
        assert.ok(red!(h), `${attack} hurt somebody who was not in the red`)
      }
    }, () => [still({ move: { x: f.action.kind === 'windup' && f.action.t < 0.5 ? 0.6 : 0, z: 0 } })])
    assert.ok(spec.windup * tune.warning - held!.since > 0.25, `${attack} holds still for only ${spec.windup * tune.warning - held!.since} s`)
  }
})

test('every attack can be walked out of once it holds still, or dashed out of', () => {
  for (const attack of IDS) for (const from of [2.4, 4.2]) {
    const lane = ATTACKS[attack].warn === 'lane'
    const { run, f, h } = facing(from, wind(attack))
    const spec = ATTACKS[attack]
    go(run, spec.windup * tune.warning + spec.strike + 0.1, undefined, () => {
      const late = f.action.kind !== 'windup' || f.action.t > spec.windup * tune.warning * spec.locks + 0.15
      const away = lane ? { x: 1, z: 0 } : { x: 0, z: 1 }
      return [still(late ? { move: away, dash: h.dashWait <= 0 } : {})]
    })
    assert.equal(h.hp, 1e6, `${attack} from ${from} m`)
  }
})

test('the door stops blows from the front until it is overhead or stuck, and being stuck doubles the harm', () => {
  const struck = (action: Foe['action'], from: 1 | -1) => {
    const { run, f } = facing(3, action)
    run.events = []
    hurtFoe(run, f, { x: 0, z: -from }, 1, 0, 0, 'cut', tune)
    return [run.events.find((e) => e.type !== 'dust')!.type, f.full - f.hp]
  }
  const stuck: Foe['action'] = { kind: 'stuck', t: 0, time: 1, attack: 'wedge' }
  assert.deepEqual(struck({ kind: 'move', t: 0 }, 1), ['block', 0])
  assert.deepEqual(struck(wind('charge'), 1), ['block', 0])
  assert.deepEqual(struck({ kind: 'move', t: 0 }, -1), ['hit', 1])
  // Once the door is gone there is nothing to hide behind.
  for (const attack of ['knock', 'wedge', 'sweep', ...LATER] as const) assert.deepEqual(struck(wind(attack), 1), ['hit', 1])
  for (const from of [1, -1] as const) assert.deepEqual(struck(stuck, from), ['hit', STUCK_HARM])
  // Nothing knocks it aside either.
  const { run, f } = facing(3)
  hurtFoe(run, f, { x: 0, z: -1 }, 3, 20, 0, 'slam', tune)
  assert.ok(f.action.kind === 'move' && guarding(f) && Math.abs(f.vz) < 3)
})

test('a wedge always sticks, and so does a charge that meets a wall. Both come loose by themselves', () => {
  const wedge = facing(4, wind('wedge'))
  const seen: string[] = []
  const note = ({ action: { kind } }: Foe) => { if (seen.at(-1) !== kind) seen.push(kind) }
  go(wedge.run, 5, note)
  assert.deepEqual(seen.slice(0, 5), ['windup', 'strike', 'stuck', 'recover', 'move'])
  const charge = facing(4, wind('charge', 1))
  // Right behind the hero.
  Object.assign(charge.h, { x: charge.f.x + 6, z: charge.f.z })
  charge.f.facing = Math.PI
  charge.f.z -= 2
  seen.length = 0
  const events: string[] = []
  go(charge.run, 5, (f) => { note(f); events.push(...charge.run.events.map((e) => e.type)) })
  assert.ok(events.includes('crash'))
  assert.deepEqual(seen.slice(0, 5), ['windup', 'strike', 'stuck', 'recover', 'move'])
})

test('nobody is ever left inside its body or the wedged door, or pushed into a wall', () => {
  for (const seed of [1, 2, 3]) {
    const run = start('zone', seed, tune)
    const bot = makeBot(seed, 0.4)
    go(run, 40, (f) => {
      const [h] = run.heroes
      assert.ok(!stops(run.area, h))
      // Against a wall there may be no room left, and the wall wins.
      if (h.action.kind !== 'dead') for (const o of bodyOf(f)) assert.ok(dist(o, h) > o.r - 0.35, `${dist(o, h)} m from something ${o.r} m wide`)
    }, () => [{ ...bot(run), rise: true }])
  }
})

test('beaten, it can neither hurt nor be hurt, and the way out opens once it is gone', () => {
  const { run, f, h } = facing(2, { kind: 'strike', t: 0, attack: 'knock' })
  h.safe = 0.05
  const exit = run.area.exits[0]
  hurtFoe(run, f, { x: 0, z: 1 }, 1e4, 0, 0, 'cut', tune)
  assert.equal(f.action.kind, 'dying')
  go(run, 1.5)
  assert.equal(h.hp, 1e6)
  assert.equal(f.hp, 0)
  assert.ok(!isOpen(run, exit))
  hurtFoe(run, f, { x: 0, z: 1 }, 5, 0, 0, 'cut', tune)
  assert.equal(f.action.kind, 'dying')
  go(run, 0.6)
  assert.equal(bossOf(run), undefined)
  assert.ok(isOpen(run, exit))
  assert.equal(run.kills, 1)
})

test('it never does the same thing twice running, and does everything it can in both stages', () => {
  const seen = new Set<AttackId>()
  for (const stage of [1, 2] as const) for (const rng of [1, 2, 3, 4]) {
    const { run, f, h } = facing(4)
    run.rng = rng
    f.wait = 0
    f.stage = stage
    const done: AttackId[] = []
    go(run, 40, () => {
      for (const e of run.events) if (e.type === 'windup') done.push(e.attack!)
      // Someone who comes back to it each time, up close and from further off.
      if (f.action.kind === 'recover') { Object.assign(f, middleOfHall(run)); Object.assign(h, { x: f.x, z: f.z + [2, 3.5, 5.5][done.length % 3] }) }
    })
    assert.ok(done.length > 6)
    done.forEach((id, i) => { seen.add(id); assert.notEqual(id, done[i - 1]) })
  }
  assert.deepEqual([...seen].sort(), IDS.filter((id) => id !== 'shatter').sort())
})

test('two heroes take turns, whoever is standing, and it has twice the health', () => {
  const { run, f } = facing(4, undefined, true)
  assert.equal(f.full, BOSS.hp * 2)
  assert.equal(run.foes.length, 1)
  f.wait = 0
  const whom: number[] = []
  // What follows in a chain is for the same one, and what is for anyone at its feet is nobody's turn.
  let last = ''
  go(run, 30, () => {
    for (const e of run.events) if (e.type === 'windup' && last !== 'strike') whom.push(f.quarry)
    last = f.action.kind
    // Back to the middle of the hall, so that no pillar hides anyone.
    if (f.action.kind === 'recover') { Object.assign(f, middleOfHall(run)); run.heroes.forEach((h, i) => Object.assign(h, { x: f.x + i * 4 - 2, z: f.z + 4 })) }
  })
  assert.ok(whom.length > 4)
  whom.forEach((q, i) => { if (i) assert.notEqual(q, whom[i - 1]) })
  // Someone who is down is left alone.
  run.heroes[1].action = { kind: 'down', t: 0, done: 0, need: 1e9 }
  whom.length = 0
  go(run, 10, () => { for (const e of run.events) if (e.type === 'windup') whom.push(f.quarry) })
  assert.ok(whom.length && whom.slice(1).every((q) => q === 0))
})

test('starting at the boss brings nothing along but what it guards', () => {
  const run = start('zone', 3, tune)
  go(run, 0.1)
  assert.ok(!run.events.some((e) => e.type === 'drop'))
  const boss = run.area.groups.findIndex((g) => g.after !== undefined)
  assert.deepEqual(run.finds.filter((f) => f.now.kind === 'guarded').map((f) => f.after), run.finds.filter((f) => f.after === boss).map((f) => f.after))
  assert.ok(run.finds.some((f) => f.after === boss && f.item === 'cores'))
})

test('a lost fight starts again whole, and the same fight always goes the same way', () => {
  const { run, f, h } = facing(3)
  f.hp = 40
  f.stage = 2
  run.shocks = [{ x: f.x, z: f.z, id: 999, by: f.id, kind: f.kind, attack: 'quake', from: 2, r: 3, turned: 0 }]
  h.hp = 1
  h.action = { kind: 'dead', t: 9 }
  go(run, 0.1, undefined, () => [still({ rise: true })])
  assert.equal(h.action.kind, 'free')
  assert.ok(!bossOf(run) || (bossOf(run).hp === BOSS.hp && bossOf(run).stage === 1))
  assert.deepEqual(run.shocks, [])
  const fight = () => {
    const run = start('rooms', 8, tune)
    const bot = makeBot(8, 0.7)
    go(run, 25, undefined, () => [bot(run)])
    return { ...run, area: null }
  }
  assert.deepEqual(fight(), fight())
})

test('it breaks its door once, at half its health, and never cuts an opening short to do it', () => {
  const { run, f } = facing(9, { kind: 'stuck', t: 0, time: 1, attack: 'wedge' })
  f.hp = f.full * 0.4
  const seen: string[] = []
  let broke = 0
  go(run, 40, () => {
    const { action } = f
    const now = `${action.kind}${'attack' in action && action.attack ? ` ${action.attack}` : ''}`
    if (seen.at(-1) !== now) seen.push(now)
    broke += run.events.filter((e) => e.type === 'strike' && e.attack === 'shatter').length
    // Its door is there until the instant the smash lands, and gone from then on.
    assert.equal(f.stage, broke ? 2 : 1)
    assert.equal(breaks(f), !broke)
  })
  assert.deepEqual(seen.slice(0, 7), ['stuck wedge', 'recover wedge', 'move', 'windup shatter', 'strike shatter', 'recover shatter', 'move'])
  assert.equal(broke, 1)
  assert.ok(seen.length > 14)
  for (const now of seen.slice(7)) if (now.includes(' ')) assert.ok(LATER.includes(now.split(' ')[1] as AttackId), now)
  // Only its health decides, not how it got there.
  const whole = facing(9)
  whole.f.hp = whole.f.full * 0.51
  whole.f.wait = 0
  go(whole.run, 1, (o) => assert.notEqual('attack' in o.action && o.action.attack, 'shatter'))
})

test('whoever is near as the door breaks is thrown clear', () => {
  const { run, f, h } = facing(3, wind('shatter', 1.5))
  go(run, 1.2)
  assert.ok(h.hp < 1e6 && dist(f, h) > 6, `${dist(f, h)} m off`)
})

test('a chain ends with it open, and every move has at least two others to follow it wherever it stands', () => {
  for (const stage of [1, 2] as const) {
    for (const { does } of MOVES.doorkeeper[stage]) {
      const last = ATTACKS[does.at(-1)!]
      assert.ok(last.sticks + last.recover > 0.7, does.join())
      does.forEach((id, i) => assert.notEqual(id, does[i - 1]))
    }
    for (let far = 0.5; far < 12; far += 0.5) assert.ok(new Set(MOVES.doorkeeper[stage].filter((m) => far >= (m.from ?? 0) && far < m.to).map((m) => m.does[0])).size >= (far < 7 ? 2 : 1), `stage ${stage} at ${far} m`)
  }
  const { run } = facing(3, { kind: 'windup', t: 0, attack: 'cleave', then: ['backhand', 'quake'] })
  const kinds: string[] = []
  go(run, 7, ({ action }) => { if (kinds.at(-1) !== action.kind) kinds.push(action.kind) })
  assert.deepEqual(kinds.slice(0, 9), ['windup', 'strike', 'windup', 'strike', 'windup', 'strike', 'stuck', 'recover', 'move'])
})

test('standing at its feet and hitting it always loses, and is always answered soon', () => {
  for (const seed of [1, 2, 3]) {
    const { run, f, h } = facing(2.2)
    run.rng = seed
    f.wait = 0
    h.hp = 100
    let since = 0
    go(run, 40, () => {
      since = run.events.some((e) => e.type === 'hurt') ? 0 : since + STEP
      if (h.action.kind !== 'dead' && f.action.kind !== 'stuck') assert.ok(since < 7.5, `left alone for ${since} s`)
    }, () => [still({ aim: f, attack: dist(f, h) < 3, move: dist(f, h) < 2.6 ? { x: 0, z: 0 } : { x: (f.x - h.x) / dist(f, h), z: (f.z - h.z) / dist(f, h) } })])
    assert.equal(h.action.kind, 'dead')
    assert.ok(f.hp > f.full * 0.2)
  }
})

test('a shockwave hurts whoever it rolls over, once, but not in its gaps, nor anyone who dashes through', () => {
  const { gaps, gap, damage } = ATTACKS.stamp.shock!
  const every = (Math.PI * 2) / gaps
  /** Somebody 6 m off as one comes, this far round from the middle of a gap. */
  const met = (round: number, dashes = false) => {
    const { run, f, h } = facing(6)
    f.wait = 99
    run.shocks = [{ x: f.x, z: f.z, id: 999, by: f.id, kind: f.kind, attack: 'stamp', from: 3, r: 2.9, turned: 0 }]
    Object.assign(h, { x: f.x + Math.sin(round) * 6, z: f.z + Math.cos(round) * 6 })
    const s = run.shocks[0]
    // It is not on the floor yet, so nothing is red and nothing hurts.
    assert.ok(!rolls(s) && !covers(s, { x: f.x, z: f.z + 2.5 }))
    f.action = { kind: 'stuck', t: 0, time: 9, attack: 'quake' }
    let red = false
    go(run, 1.6, () => {
      if (covers(s, h, 0.12)) red = true
      if (h.hp < 1e6) assert.ok(red)
    }, () => [still(dashes && s.r > 5 ? { move: { x: f.x - h.x, z: f.z - h.z }, dash: true } : {})])
    return 1e6 - h.hp
  }
  assert.equal(met(0), 0)
  assert.equal(met(gap - 0.05), 0)
  for (const round of [every / 2, gap + 0.08]) assert.ok(Math.abs(met(round) - damage * tune.enemyDamage * REGIONS.crypt.foes.damage) < 1e-6)
  assert.equal(met(every / 2, true), 0)
  assert.ok(BAND < 1 && inGap({ x: 0, z: 0, id: 1, by: 1, kind: 'doorkeeper', attack: 'stamp', from: 0, r: 5, turned: 1 }, { x: Math.sin(1) * 5, z: Math.cos(1) * 5 }))
})

test('the shockwaves of a quake leave time to dash again after dashing out of it', () => {
  for (const attack of ['shatter', 'stamp', 'quake'] as const) {
    const { wait, apart, rings, speed } = ATTACKS[attack].shock!
    const again = tune.dashTime + tune.dashCooldown - 0.1
    assert.ok(wait / speed > again * 0.8, `${attack}: ${wait / speed} s`)
    if (rings > 1) assert.ok(apart / speed > 0.45)
  }
})

test('no shockwave outlives whoever sent it', () => {
  const { run, f } = facing(9, { kind: 'strike', t: 0, attack: 'quake' })
  run.shocks = [{ x: f.x, z: f.z, id: 999, by: f.id, kind: f.kind, attack: 'quake', from: 2, r: 3, turned: 0 }]
  go(run, 0.05)
  assert.equal(run.shocks.length, 1)
  hurtFoe(run, f, { x: 0, z: 1 }, 1e4, 0, 0, 'cut', tune)
  go(run, 0.05)
  assert.deepEqual(run.shocks, [])
})

test('for trying it out, a boss nobody has met can be left half its health, and nobody else', () => {
  const run = start('zone', 3, tune)
  go(run, 0.02)
  const f = bossOf(run)
  run.groups[f.group] = { kind: 'asleep' }
  halve(run)
  halve(run)
  assert.equal(f.hp, f.full / 2)
  run.groups[f.group] = { kind: 'awake', wave: 1 }
  f.hp = f.full
  halve(run)
  assert.equal(f.hp, f.full)
})
