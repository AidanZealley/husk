import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isItem, isMaterial, TEMPERS } from '../src/profile/items.ts'
import { apply, equipped, isHaul, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, findsOf, onward } from '../src/sim/dive.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtFoe, hurtHero } from '../src/sim/harm.ts'
import { TROVES } from '../src/sim/loot.ts'
import { DEEP, type DiveId, DIVES } from '../src/sim/places.ts'
import { spoilsOf, spoilsOn } from '../src/sim/spoils.ts'
import type { Foe, Input, Run, RunEvent } from '../src/sim/run.ts'
import { STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { dist } from '../src/sim/math.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const LAYOUTS = Object.keys(DIVES) as DiveId[]
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const foe = (o: Partial<Foe>): Foe => ({ id: 1, group: 0, kind: 'husk', x: 0, z: 0, vx: 0, vz: 0, facing: 0, hp: 3, full: 3, flash: 0, held: 0, quarry: 0, wait: 9, phase: 0, action: { kind: 'move', t: 0 }, ...o })
const items = (id: DiveId, seed: number) => DIVES[id].flatMap((area) => findsOf({ id, seed, grade: 'low' })[area.id])
/** Without the materials. */
const gear = (id: DiveId, seed: number) => items(id, seed).filter((f) => !f.n)
type Found = Extract<RunEvent, { type: 'find' }>

/** Plays on for a while, and gives back every pick-up. */
function play(run: Run, seconds: number, input = idle()) {
  const found: Found[] = []
  for (let i = 0; i < seconds / STEP; i++) { step(run, [input], tune); found.push(...run.events.filter((e) => e.type === 'find')) }
  return found
}
/** The first room with one enemy left, this far to the hero's side, and a shot already inside it. */
function lastOne(away: number) {
  const run = enter(begin('rooms', 5, tune), tune)
  Object.assign(run.heroes[0], run.area.groups[0].at)
  run.groups[0] = { kind: 'awake', wave: 4 }
  const at = { x: run.heroes[0].x + away, z: run.heroes[0].z }
  run.foes = [foe({ ...at, hp: 0.1 })]
  run.shots = [{ id: 9, ...at, vx: 0.01, vz: 0, life: 1, from: 'pistol', hit: [] }]
  return run
}

test('everything that can drop exists', () => {
  for (const item of Object.values(TROVES).flat()) assert.ok(isItem(item), item)
})

test('the same seed always gives the same finds, and one dive never gives the same thing twice', () => {
  for (const id of LAYOUTS)
    for (let seed = 1; seed < 60; seed++) {
      const all = gear(id, seed)
      assert.deepEqual(gear(id, seed), all)
      assert.equal(new Set(all.map((f) => f.item)).size, all.length)
      assert.equal(new Set(all.map((f) => f.id)).size, all.length)
      assert.ok(all[0].item.endsWith('/hound'), 'a piece of Hound first')
      assert.equal(all.filter((f) => f.item.endsWith('/drake')).length, 1)
    }
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => items('rooms', seed)[0].item)).size > 2, 'seeds differ')
})

test('every camp leaves ore, one with an elite leaves a core too, and a dungeon only its prize', () => {
  for (const id of LAYOUTS) for (const area of DIVES[id]) {
    const all = spoilsOf(area)
    assert.ok(all.every((f) => isMaterial(f.item) && f.n! > 0))
    area.groups.forEach((g, i) => assert.deepEqual(all.filter((f) => f.after === i).map((f) => f.item), (g.waves as { elite?: string }[]).some((w) => w.elite) ? ['ore', 'cores'] : ['ore']))
  }
  const sum = (item: string) => spoilsOf(DIVES.zone[0]).reduce((n, f) => n + (f.item === item ? f.n! : 0), 0)
  assert.ok(sum('ore') > 80 && sum('ore') < 100 && sum('cores') === 2)
  const camps = spoilsOf(DIVES.zone[0]).filter((f) => f.item === 'ore').map((f) => f.n!).sort((a, b) => a - b)
  assert.ok(camps[0] + camps[1] + camps[2] >= TEMPERS[2]!.ore!, 'any three camps pay for a first upgrade')
  for (const area of Object.values(DEEP).flat()) assert.deepEqual(spoilsOf(area), [])
})

test('a boss leaves a core, and now and then a heart that moves nothing else in the list', () => {
  const zone = DIVES.zone[0]
  const plain = spoilsOf(zone)
  const n = zone.groups.length - 2
  // By name, because the boss itself is still to come to this list of enemies.
  const area = { ...zone, groups: zone.groups.map((g, i) => (i === n ? { ...g, waves: [{ doorkeeper: 1 } as object] } : g)) }
  const all = spoilsOf(area)
  assert.deepEqual(all.filter((f) => f.after === n).map((f) => [f.item, f.n]), [['ore', 4], ['cores', 1], ['hearts', 1]])
  assert.deepEqual(all.slice(0, plain.length), plain)
  let hearts = 0
  for (let seed = 1; seed <= 400; seed++) {
    const on = spoilsOn(area, seed)
    assert.deepEqual(on, spoilsOn(area, seed))
    assert.deepEqual(on.slice(0, plain.length), plain)
    hearts += on.length - plain.length
  }
  assert.ok(hearts > 70 && hearts < 130, `${hearts} hearts in 400 dives`)
})

test('a find springs from the last to fall, and comes to a hero who is near', () => {
  const run = lastOne(1.5)
  assert.equal(run.finds[0].now.kind, 'guarded')
  step(run, [idle()], tune)
  assert.deepEqual(run.events.filter((e) => e.type === 'drop').map((e) => Math.round((e.x - run.heroes[0].x) * 10) / 10), [1.5, 1.5], 'the piece and the ore')
  const found = play(run, 0.5)
  assert.equal(found.length, 0, 'it is in the air first')
  const then = play(run, 2)
  assert.deepEqual(then.map((e) => e.item).sort(), [items('rooms', 5)[0].item, 'ore'].sort())
  assert.equal(play(run, 2).length, 0, 'only once')
})

test('the first fight of either dive gives a Hound piece', () => {
  for (const id of ['rooms', 'zone'] as const) {
    const run = enter(begin(id, 5, tune), tune)
    const first = run.area.groups.reduce((a, g, i, all) => (dist(g.at, run.heroes[0]) < dist(all[a].at, run.heroes[0]) ? i : a), 0)
    assert.match(run.finds[run.area.finds.findIndex((f) => f.after === first)].item, /hound$/)
  }
})

test('once the way out is open, what was left behind comes from anywhere', () => {
  const run = enter(begin('zone', 5, tune), tune)
  assert.equal(run.finds.filter((f) => f.now.kind === 'lying').length, 1, 'one lies in plain sight')
  assert.equal(play(run, 1).length, 0)
  run.foes = []
  run.groups = run.groups.map(() => ({ kind: 'clear' }))
  assert.equal(play(run, 6).length, run.finds.length)
})

test('falling or leaving hands over what was won, and nothing else', () => {
  for (const end of ['fall', 'leave'] as const) {
    const run = lastOne(3)
    step(run, [idle()], tune)
    run.heroes[0].held = 0
    if (end === 'fall') run.heroes[0].action = { kind: 'dead', t: 0 }
    else Object.assign(run.heroes[0], run.area.exits[0].at)
    assert.equal(play(run, 2 * STEP).length, 2, end)
  }
  const run = enter(begin('zone', 5, tune), tune)
  run.heroes[0].action = { kind: 'dead', t: 0 }
  assert.equal(play(run, 1).length, 0, 'what was never reached stays')
})

/** A bot plays a dive through the profile, as the game does. With `reload`, the tab is closed that many seconds into each area. */
function journey(id: DiveId, seed: number, reload?: number) {
  let p = newProfile()
  const tell = (e: ProfileEvent) => { p = JSON.parse(JSON.stringify(apply(p, e))) as Profile }
  tell({ type: 'begin', dive: begin(id, seed, tune) })
  while (p.dive) {
    let left = reload
    for (let playing = true; playing;) {
      const { strength } = equipped(p)
      const run = enter(p.dive!.at, tune, undefined, p.dive!.found)
      const bot = makeBot(seed, 0.9)
      for (let i = 0; i < (15 * 60) / STEP && !run.left; i++) {
        step(run, [{ ...bot(run), rise: true, strength }], tune)
        for (const e of run.events) if (e.type === 'find') tell({ type: 'find', find: { id: e.id, item: e.item as never, ...(e.n && { n: e.n }) } })
        if (left !== undefined && run.time > left) break
      }
      if (!run.left && left !== undefined) { left = undefined; continue }
      assert.ok(run.left, `${run.area.id} was never finished`)
      playing = false
      const next = onward(p.dive!.at, run)
      if (next) tell({ type: 'enter', dive: next })
      else return p
    }
  }
  return p
}
for (const id of LAYOUTS)
  test(`a bot brings home everything on its way through the ${id}, even when the tab is closed on the way`, () => {
    const p = journey(id, 4)
    const all = gear(id, 4)
    const passed = all.filter((f) => p.dive!.at.where.path.includes(f.id.split(':')[1]))
    const sorted = (finds: readonly { id: string }[]) => finds.map((f) => f.id).sort()
    assert.deepEqual(sorted(p.bag), sorted(passed))
    assert.ok(p.bag.length >= 4)
    for (const f of p.bag) assert.equal(f.item, all.find((o) => o.id === f.id)!.item)
    const again = journey(id, 4, id === 'rooms' ? 30 : 150)
    assert.equal(new Set(again.bag.map((f) => f.id)).size, again.bag.length, 'nothing twice')
    for (const f of again.bag) assert.equal(f.item, all.find((o) => o.id === f.id)!.item, 'the same things')
    assert.deepEqual(again.dive!.found.filter((f) => !isHaul(f)), again.bag)
    const sum = (item: string) => items(id, 4).reduce((n, f) => n + (f.item === item && p.dive!.at.where.path.includes(f.id.split(':')[1]) ? f.n! : 0), 0)
    assert.deepEqual([p.ore, p.cores], [sum('ore'), sum('cores')])
    if (id === 'zone') assert.deepEqual(sorted(again.bag), sorted(p.bag))
    assert.deepEqual([again.ore, again.cores], [p.ore, p.cores])
  })

test('gear softens blows and adds to damage, but never changes what a shield stops', () => {
  const strong = { ...NO_GEAR, taken: 0.8, weapon: 1.4, gun: 1.4, gunOnHurt: 1.35 }
  const lost = (strength: typeof NO_GEAR) => { const run = enter(begin('rooms', 1, tune), tune); run.heroes[0].strength = strength; hurtHero(run, run.heroes[0], { x: 0, z: 0 }, 20, tune); return tune.health - run.heroes[0].hp }
  assert.equal(lost(strong), lost(NO_GEAR) * 0.8)
  const dealt = (kind: Foe['kind'], strength: typeof NO_GEAR) => {
    const run = enter(begin('rooms', 1, tune), tune)
    run.foes = [foe({ kind, hp: FOES[kind].hp, facing: Math.PI })]
    hurtFoe(run, run.foes[0], { x: 0, z: 1 }, 1.2, 0, 0, 'back', strength.weapon)
    return FOES[kind].hp - (run.foes[0]?.hp ?? 0)
  }
  assert.ok(Math.abs(dealt('brute', strong) - dealt('brute', NO_GEAR) * 1.4) < 1e-9)
  assert.deepEqual([dealt('bulwark', strong), dealt('bulwark', NO_GEAR)], [0, 0])
})
