import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ECONOMY, isMaterial } from '../src/profile/economy.ts'
import { isItem } from '../src/profile/items.ts'
import { apply, diveOf, equipped, type Find, isHaul, kindsOf, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { madeFor } from '../src/profile/ready.ts'
import type { Wave } from '../src/sim/area.ts'
import { makeBot } from '../src/sim/bot.ts'
import { begin, enter, findsOf, onward } from '../src/sim/dive.ts'
import { FOES } from '../src/sim/foes.ts'
import { hurtFoe, hurtHero } from '../src/sim/harm.ts'
import { TROVES } from '../src/sim/loot.ts'
import { REGION_IDS, type RegionId, REGIONS } from '../src/sim/regions.ts'
import { DEEP, type DiveId, DIVES, placesOf, wayTo } from '../src/sim/places.ts'
import { spoilsOf, spoilsOn } from '../src/sim/spoils.ts'
import type { Foe, Input, Run, RunEvent } from '../src/sim/run.ts'
import { STEP } from '../src/sim/run.ts'
import { step } from '../src/sim/step.ts'
import { dist } from '../src/sim/math.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const idle = (o: Partial<Input> = {}): Input => ({ move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false, ...o })
const foe = (o: Partial<Foe>): Foe => ({ id: 1, group: 0, kind: 'husk', x: 0, z: 0, vx: 0, vz: 0, facing: 0, hp: 3, full: 3, flash: 0, held: 0, quarry: 0, wait: 9, phase: 0, action: { kind: 'move', t: 0 }, ...o })
/** Every floor of a dive. */
const waysOf = (id: DiveId, seed: number, region: RegionId = 'crypt') => (id === 'delve' ? REGIONS[region].floors : [null]).map((_, floor) => wayTo(id, seed, region, floor))
const items = (id: DiveId, seed: number, region: RegionId = 'crypt') => waysOf(id, seed, region).flatMap((way) => placesOf(way).above.flatMap((area) => findsOf(way)[area.id]))
/** Without the materials. */
const gear = (id: DiveId, seed: number, region: RegionId = 'crypt') => items(id, seed, region).filter((f) => !f.n)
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

test('the same seed always gives the same finds, and one floor never gives the same thing twice', () => {
  for (const id of DIVES)
    for (let seed = 1; seed < 60; seed++) {
      const region = REGION_IDS[seed % REGION_IDS.length], { set, arms } = REGIONS[region].troves
      const all = gear(id, seed, region)
      assert.deepEqual(gear(id, seed, region), all)
      for (const way of waysOf(id, seed, region)) { const here = placesOf(way).above.flatMap((a) => findsOf(way)[a.id]).filter((f) => !f.n); assert.equal(new Set(here.map((f) => f.item)).size, here.length) }
      assert.equal(new Set(all.map((f) => f.id)).size, all.length)
      const own = [...TROVES[set], ...TROVES[arms]] as string[]
      assert.ok(all.every((f) => own.includes(f.item)), 'only what belongs to its region')
      assert.ok((TROVES[set] as readonly string[]).includes(all[0].item), 'a piece of its set first')
    }
  assert.ok(new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => items('rooms', seed)[0].item)).size > 2, 'seeds differ')
})

test('every camp leaves ore and scrap, one with an elite or a boss leaves a core too, trophies follow crowns wherever they are, and a dungeon has nothing else but its prize', () => {
  for (const id of DIVES) for (const area of waysOf(id, 3).flatMap((way) => placesOf(way).above)) {
    const all = spoilsOf(area)
    assert.ok(all.every((f) => isMaterial(f.item) && f.n! > 0))
    area.groups.forEach((g, i) => assert.deepEqual(all.filter((f) => f.after === i).map((f) => f.item), (g.waves as Wave[]).some((w) => w.doorkeeper) ? ['ore', 'cores', 'cores', 'scrap', 'trophies'] : (g.waves as Wave[]).some((w) => w.elite || w.trio) ? ['ore', 'cores', 'scrap', 'trophies'] : ['ore', 'scrap']))
  }
  // The first floor has nobody with a crown, so whoever wants cores and trophies has to go down.
  const [zone] = placesOf(wayTo('zone', 1, 'crypt')).above
  const PAID = [[zone, [80, 100], 2, [5, 7]], ...Array.from({ length: 30 }, (_, i) => waysOf('delve', i + 1).map((way, floor) => [placesOf(way).above[0], [55, 65], [0, 4, 5][floor], [[0, 0], [6, 8], [16, 19]][floor]] as const)).flat()] as const
  for (const [zone, ores, cores, trophies] of PAID) {
    const sum = (item: string) => spoilsOf(zone).reduce((n, f) => n + (f.item === item && !f.prize ? f.n! : 0), 0)
    assert.ok(sum('ore') > ores[0] && sum('ore') < ores[1] && sum('cores') === cores, `${zone.id}: ${sum('ore')} ore, ${sum('cores')} cores`)
    const camps = spoilsOf(zone).filter((f) => f.item === 'ore').map((f) => f.n!).sort((a, b) => a - b)
    assert.ok(camps[0] + camps[1] + camps[2] >= ECONOMY.tempers[2]!.basic, 'any three camps pay for a first upgrade')
    for (const area of Object.values(DEEP).flat()) assert.ok(spoilsOf(area).every((f) => f.item === 'trophies'))
    // One for each crown, and four for the boss.
    assert.ok(sum('trophies') >= trophies[0] && sum('trophies') <= trophies[1], `${zone.id}: ${sum('trophies')} trophies`)
  }
})

test('a boss leaves a core, and now and then a prize of six that moves nothing else in the list', () => {
  const { above: [zone] } = placesOf(wayTo('delve', 3, 'crypt', 2))
  const all = spoilsOf(zone), prize = all.findIndex((f) => f.prize)
  const [rest, scrap] = [all.slice(0, prize), all.slice(prize + 1)]
  assert.ok(rest.length > 10 && rest.every((f) => f.item !== 'scrap' && f.item !== 'trophies') && scrap.map((f) => f.item).join().match(/^(scrap,)+(trophies,?)+$/), 'scrap and trophies are after everything a dive saved before it was there can count')
  let won = 0
  for (let seed = 1; seed <= 400; seed++) {
    const on = spoilsOn(zone, seed)
    assert.deepEqual(on, spoilsOn(zone, seed))
    assert.deepEqual(on.slice(0, rest.length), rest)
    assert.deepEqual(on.slice(-scrap.length), scrap)
    won += on.length - all.length + 1
    const ids = findsOf(wayTo('delve', seed, 'crypt', 2))[zone.id].map((f) => f.id)
    assert.equal(new Set(ids).size, ids.length, 'the prize is not taken for the core beside it')
  }
  assert.ok(won > 70 && won < 130, `${won} prizes in 400 dives`)
  assert.deepEqual([all[prize].item, all[prize].n], ['cores', 6])
})

test('a find springs from the last to fall, and comes to a hero who is near', () => {
  const run = lastOne(1.5)
  assert.equal(run.finds[0].now.kind, 'guarded')
  step(run, [idle()], tune)
  assert.deepEqual(run.events.filter((e) => e.type === 'drop').map((e) => Math.round((e.x - run.heroes[0].x) * 10) / 10), [1.5, 1.5, 1.5], 'the piece, the ore and the scrap')
  const found = play(run, 0.5)
  assert.equal(found.length, 0, 'it is in the air first')
  const then = play(run, 2)
  assert.deepEqual(then.map((e) => e.item).sort(), [items('rooms', 5)[0].item, 'ore', 'scrap'].sort())
  assert.equal(play(run, 2).length, 0, 'only once')
})

test('the first fight of every dive gives a piece of the set', () => {
  for (const id of DIVES) {
    const run = enter(begin(id, 5, tune), tune)
    const first = run.area.groups.reduce((a, g, i, all) => (dist(g.at, run.heroes[0]) < dist(all[a].at, run.heroes[0]) ? i : a), 0)
    assert.match(run.finds[run.area.finds.findIndex((f) => f.after === first)].item, /leather$/)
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
    assert.equal(play(run, 2 * STEP, idle({ use: true })).length, 3, end)
  }
  const run = enter(begin('zone', 5, tune), tune)
  run.heroes[0].action = { kind: 'dead', t: 0 }
  assert.equal(play(run, 1).length, 0, 'what was never reached stays')
})

/** A bot plays a dive through the profile, as the game does. With `reload`, the tab is closed that many seconds into each area. `won` takes the ids of all that was not left with a camp still standing. */
function journey(id: DiveId, seed: number, reload?: number, won: string[] = []) {
  // Nobody gets past the Doorkeeper in nothing.
  const { strength } = equipped(madeFor('crypt', 4))
  let p = newProfile()
  const tell = (e: ProfileEvent) => { p = JSON.parse(JSON.stringify(apply(p, e))) as Profile }
  tell({ type: 'begin', dive: begin(id, seed, tune) })
  for (let on = diveOf(p); on; on = diveOf(p)) {
    let left = reload
    for (let playing = true; playing;) {
      const run = enter(diveOf(p)!.at, tune, undefined, diveOf(p)!.found)
      const bot = makeBot(seed, 0.9)
      for (let i = 0; i < (15 * 60) / STEP && !run.left; i++) {
        step(run, [{ ...bot(run), rise: true, strength }], tune)
        for (const e of run.events) if (e.type === 'find') tell({ type: 'find', find: { id: e.id, item: e.item as never, ...(e.n && { n: e.n }) } })
        if (left !== undefined && run.time > left) break
      }
      if (!run.left && left !== undefined) { left = undefined; continue }
      assert.ok(run.left, `${run.area.id} was never finished`)
      playing = false
      won.push(...run.finds.filter((f) => f.now.kind !== 'guarded').map((f) => f.id))
      const next = onward(on.at, run)
      if (next) tell({ type: 'enter', dive: next })
      else return p
    }
  }
  return p
}
/** The gear of the dive that somebody has just played. */
const broughtBy = (p: Profile) => diveOf(p)!.found.filter((f) => !isHaul(f)) as readonly Find[]
for (const id of DIVES)
  test(`a bot brings home everything on its way through the ${id}, even when the tab is closed on the way`, () => {
    const won: string[] = []
    const p = journey(id, 4, undefined, won)
    const all = gear(id, 4)
    const passed = all.filter((f) => won.includes(f.id))
    // Where both ways meet in the boss's hall, a bot may beat him in passing and be out before it has seen the rest.
    if (id === 'zone') assert.equal(passed.length, all.length)
    const sorted = (finds: readonly { id: string }[]) => finds.map((f) => f.id).sort()
    const again = journey(id, 4, id === 'rooms' ? 30 : 150)
    const [had, more] = [p, again].map(broughtBy)
    for (const f of had) assert.ok(kindsOf(p)[f.item], 'and it is owned')
    assert.deepEqual(sorted(had), sorted(passed))
    assert.ok(had.length >= 3)
    for (const f of had) assert.equal(f.item, all.find((o) => o.id === f.id)!.item)
    assert.equal(new Set(more.map((f) => f.id)).size, more.length, 'nothing twice')
    for (const f of more) assert.equal(f.item, all.find((o) => o.id === f.id)!.item, 'the same things')
    const sum = (item: string) => items(id, 4).reduce((n, f) => n + (f.item === item && won.includes(f.id) ? f.n! : 0), 0)
    assert.deepEqual([p.ore, p.scrap, p.cores], [sum('ore'), sum('scrap'), sum('cores')])
    if (id === 'zone') assert.deepEqual(sorted(more), sorted(had))
    if (id !== 'delve') assert.deepEqual([again.ore, again.cores], [p.ore, p.cores])
  })

test('gear softens blows and adds to damage, but never changes what a shield stops', () => {
  const strong = { ...NO_GEAR, taken: 0.8, weapon: 1.4, gun: 1.4, gunOnHurt: 1.35 }
  const lost = (strength: typeof NO_GEAR) => { const run = enter(begin('rooms', 1, tune), tune); run.heroes[0].strength = strength; hurtHero(run, run.heroes[0], { x: 0, z: 0 }, 20, tune); return tune.health - run.heroes[0].hp }
  assert.ok(Math.abs(lost(strong) - lost(NO_GEAR) * 0.8) < 1e-9)
  const dealt = (kind: 'brute' | 'bulwark', strength: typeof NO_GEAR) => {
    const run = enter(begin('rooms', 1, tune), tune)
    run.foes = [foe({ kind, hp: FOES[kind].hp, facing: Math.PI })]
    hurtFoe(run, run.foes[0], { x: 0, z: 1 }, 1.2, 0, 0, 'back', tune, strength.weapon)
    return FOES[kind].hp - (run.foes[0]?.hp ?? 0)
  }
  assert.ok(Math.abs(dealt('brute', strong) - dealt('brute', NO_GEAR) * 1.4) < 1e-9)
  assert.deepEqual([dealt('bulwark', strong), dealt('bulwark', NO_GEAR)], [0, 0])
})
