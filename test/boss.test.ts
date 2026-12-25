import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isOpen } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { atBoss, beforeBoss, enter } from '../src/sim/dive.ts'
import { ATTACKS, BOSS, bodyOf, guarding, isBoss, middleOf, threatens } from '../src/sim/foes.ts'
import { hurtFoe, STUCK_HARM } from '../src/sim/harm.ts'
import { dist, type Vec, wrap } from '../src/sim/math.ts'
import { type DiveId, DIVES, placesOf } from '../src/sim/places.ts'
import { type AttackId, type Foe, type Input, join, type Run, STEP } from '../src/sim/run.ts'
import { stops } from '../src/sim/space.ts'
import { step } from '../src/sim/step.ts'
import { defaultTune, together, type Tune } from '../src/sim/tune.ts'
import { STARTER } from '../src/sim/weapons.ts'

const tune = defaultTune()
const IDS = Object.keys(ATTACKS) as AttackId[]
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
  Object.assign(f, { ...middle, facing: 0, wait: 99, action })
  run.heroes.forEach((h, i) => Object.assign(h, { x: middle.x + i * 3, z: middle.z + far, safe: 0, hp: 1e6 }))
  return { run, f, h: run.heroes[0] }
}
const middleOfHall = (run: Run): Vec => {
  const { cols, rows } = (run.area.shape as { cols: number; rows: number })
  return { x: (8.5 - cols / 2) * 1.5, z: (9 - rows / 2) * 1.5 }
}
const wind = (attack: AttackId, t = 0): Foe['action'] => ({ kind: 'windup', t, attack })

test('there is one boss at the end of each dive, and it sleeps until its crowd is beaten or somebody strikes it', () => {
  for (const areas of DIVES.map((id) => placesOf({ id, seed: 3, grade: 'low' }).above)) assert.equal(areas.flatMap((a) => a.groups).filter(({ waves }) => Array.isArray(waves) && waves.some((w) => w.doorkeeper)).length, 1)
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
    const { run, f, h } = facing(from, wind(attack))
    const spec = ATTACKS[attack]
    let held: { facing: number; x: number; z: number; since: number } | null = null
    let red: ((p: Vec) => boolean) | null = null
    let hurt = false
    go(run, spec.windup * tune.warning + spec.strike + spec.sticks + spec.recover, () => {
      const { action } = f
      if (action.kind === 'windup') {
        const at = middleOf(f)
        if (!held || Math.abs(wrap(held.facing - f.facing)) > 1e-6 || dist(held, at) > 0.02) held = { facing: f.facing, ...at, since: action.t }
        const was = { ...f, action }
        red = (p) => threatens(was, p, 0.25)
        assert.equal(h.hp, 1e6, 'a warning never hurts')
      } else if (h.hp < 1e6 && !hurt) {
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
    const { run, f, h } = facing(from, wind(attack))
    const spec = ATTACKS[attack]
    go(run, spec.windup * tune.warning + spec.strike + 0.1, undefined, () => {
      const late = f.action.kind !== 'windup' || f.action.t > spec.windup * tune.warning * spec.locks + 0.15
      const away = attack === 'charge' ? { x: 1, z: 0 } : { x: 0, z: 1 }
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
    return [run.events[0].type, f.full - f.hp]
  }
  const stuck: Foe['action'] = { kind: 'stuck', t: 0, time: 1, attack: 'wedge' }
  assert.deepEqual(struck({ kind: 'move', t: 0 }, 1), ['block', 0])
  assert.deepEqual(struck(wind('charge'), 1), ['block', 0])
  assert.deepEqual(struck({ kind: 'move', t: 0 }, -1), ['hit', 1])
  for (const attack of ['knock', 'wedge'] as const) assert.deepEqual(struck(wind(attack), 1), ['hit', 1])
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

test('it never does the same thing twice running, and does all three to someone near', () => {
  const seen = new Set<AttackId>()
  for (const rng of [1, 2, 3]) {
    const { run, f, h } = facing(4)
    run.rng = rng
    f.wait = 0
    const done: AttackId[] = []
    go(run, 40, () => {
      for (const e of run.events) if (e.type === 'windup') done.push(e.attack!)
      // Someone who fights it up close. From further off it cannot reach with the knock.
      if (f.action.kind === 'recover') { Object.assign(f, middleOfHall(run)); Object.assign(h, { x: f.x, z: f.z + 3 }) }
    })
    assert.ok(done.length > 6)
    done.forEach((id, i) => { seen.add(id); assert.notEqual(id, done[i - 1]) })
  }
  assert.equal(seen.size, 3)
})

test('two heroes take turns, whoever is standing, and it has twice the health', () => {
  const { run, f } = facing(4, undefined, true)
  assert.equal(f.full, BOSS.hp * 2)
  assert.equal(run.foes.length, 1)
  f.wait = 0
  const whom: number[] = []
  go(run, 30, () => {
    for (const e of run.events) if (e.type === 'windup') whom.push(f.quarry)
    // Back to the middle of the hall, so that no pillar hides anyone.
    if (f.action.kind === 'recover') { Object.assign(f, middleOfHall(run)); run.heroes.forEach((h, i) => Object.assign(h, { x: f.x + i * 4 - 2, z: f.z + 3 })) }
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
  h.hp = 1
  h.action = { kind: 'dead', t: 9 }
  go(run, 0.1, undefined, () => [still({ rise: true })])
  assert.equal(h.action.kind, 'free')
  assert.ok(!bossOf(run) || bossOf(run).hp === BOSS.hp)
  const fight = () => {
    const run = start('rooms', 8, tune)
    const bot = makeBot(8, 0.7)
    go(run, 25, undefined, () => [bot(run)])
    return { ...run, area: null }
  }
  assert.deepEqual(fight(), fight())
})
