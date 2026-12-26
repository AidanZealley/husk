import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Cost, MATERIALS } from '../src/profile/economy.ts'
import { isItem, ITEMS, placeOf } from '../src/profile/items.ts'
import { apply, everything, diveOf, given, kindsOf, newProfile, type Profile, type ProfileEvent, thingOf, nextTemper } from '../src/profile/profile.ts'
import { type Offer, offersOf } from '../src/profile/trade.ts'
import { begin } from '../src/sim/dive.ts'
import { random } from '../src/sim/math.ts'
import { defaultTune } from '../src/sim/tune.ts'

/** Someone at the camp who has only what everyone begins with, and plenty to pay with. */
const at = (seed: number): Profile => ({ ...newProfile(), ore: 500, cores: 50, now: { kind: 'camp' }, stall: { seed, region: 'crypt', taken: [] } })
const buy = (p: Profile, o: Offer) => apply(p, { type: 'buy', id: o.id })
const of = <K extends Offer['gives']['kind']>(p: Profile, kind: K) => offersOf(p).find((o) => o.gives.kind === kind) as (Offer & { gives: Extract<Offer['gives'], { kind: K }> }) | undefined

test('there are three offers, the same ones every time they are asked for', () => {
  const seen = new Set<string>()
  for (let seed = 0; seed < 60; seed++) {
    const all = offersOf(at(seed))
    assert.deepEqual(all.map((o) => o.gives.kind), ['piece', 'sealed', 'swap'])
    assert.deepEqual(offersOf(at(seed)), all)
    for (const o of all) if ('item' in o.gives) assert.ok(isItem(o.gives.item))
    seen.add(all.map((o) => o.id).join())
  }
  assert.ok(seen.size > 50)
})

test('buying pays and hands over at once, and only once', () => {
  for (let seed = 0; seed < 30; seed++) for (const o of offersOf(at(seed))) {
    const p = at(seed), next = buy(p, o)
    assert.equal(buy(next, o), next)
    assert.ok(!offersOf(next).some(({ n }) => n === o.n))
    const { gives } = o
    const back: Cost = gives.kind === 'swap' ? gives.stuff : {}
    for (const m of MATERIALS) assert.equal(next[m], p[m] - (o.cost[m] ?? 0) + (back[m] ?? 0))
    if (gives.kind === 'swap') { assert.deepEqual([next.worn, next.carried], [p.worn, p.carried]); continue }
    // A bare place is filled, and otherwise what is worn is the player's to choose.
    const got = thingOf(next, p.made)!
    assert.deepEqual([got.kind, got.temper, got.fresh], [gives.item, gives.kind === 'sealed' ? gives.temper : 1, true])
    assert.equal(next.worn[placeOf(gives.item)] === got, !p.worn[placeOf(gives.item)])
  }
})

test('nothing is sold to someone who cannot pay, is anywhere but at the camp, or saw another offer', () => {
  const p = at(5)
  for (const o of offersOf(p)) {
    const poor = { ...p, ore: (o.cost.ore ?? 0) - 1, cores: (o.cost.cores ?? 0) - 1 }
    assert.equal(buy(poor, o), poor)
    for (const e of [{ type: 'begin', dive: begin('zone', 9, defaultTune()) }, { type: 'leave' }] as const) {
      const away = apply(p, e)
      assert.equal(buy(away, o), away)
    }
    const later = { ...p, stall: { seed: 6, region: 'crypt' as const, taken: [] } }
    assert.equal(buy(later, o), later)
  }
})

test('new wares come only with a dive that brought materials, however it ended', () => {
  const p = at(5)
  const dive = (seed: number, ...found: ProfileEvent[]) => [{ type: 'begin', dive: begin('zone', seed, defaultTune()) } as const, ...found].reduce(apply, p)
  const ore = { type: 'find', find: { id: '9:zone:ore-1', item: 'ore', n: 4 } } as const
  const empty = dive(9, { type: 'find', find: { id: '9:zone:0', item: 'helm/hound' } })
  assert.equal(apply(empty, { type: 'end' }).stall, p.stall)
  assert.deepEqual(apply(dive(9, ore), { type: 'end' }).stall, { seed: 9, region: 'crypt', taken: [] })
  assert.deepEqual(apply(dive(9, ore), { type: 'begin', dive: begin('zone', 10, defaultTune()) }).stall, { seed: 9, region: 'crypt', taken: [] })
})

test('the piece on offer is always one the player lacks, and it stops once there is none', () => {
  let p: Profile = { ...at(3), ore: 1e6, cores: 1e6 }
  for (let seed = 0; of(p, 'piece'); seed++) {
    const o = of(p, 'piece')!
    assert.ok(!kindsOf(p)[o.gives.item])
    const found = given(p, o.gives.item, 1)
    assert.notEqual(of(found, 'piece')?.gives.item, o.gives.item, 'nor one found since')
    p = { ...buy(p, o), stall: { seed, region: 'crypt', taken: [] } }
    assert.ok(seed < 12, 'all of Hound and Drake in twelve')
  }
  assert.equal(offersOf(everything(3)).length, 2)
})

test('whatever is bought and tempered in whatever order, nothing owned is lost and nothing goes below zero', () => {
  const s = { rng: 77 }
  const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
  let p = at(1), bought = 0
  for (let i = 0; i < 4000; i++) {
    const all = [...Object.values(p.worn).flatMap((t) => t ?? []), ...p.carried]
    const [offer, item, thing, seed] = [pick(offersOf(p)), pick(ITEMS), pick(all), diveOf(p)?.at.seed]
    const events: (ProfileEvent | null)[] = [
      offer ? { type: 'buy', id: offer.id } : null, { type: 'temper', id: thing.id, to: nextTemper(thing)?.to ?? 5 },
      { type: 'begin', dive: begin('zone', i, defaultTune()) }, { type: 'find', find: { id: `${seed}:zone:ore-${i}`, item: 'ore', n: 30 } },
      { type: 'find', find: { id: `${seed}:zone:${i}`, item } }, { type: 'end' }, { type: 'camp' }, { type: 'camp' },
    ]
    const e = pick(events)
    if (!e) continue
    const next = apply(p, e)
    if (e.type === 'buy' && next !== p) bought++
    for (const t of all) assert.ok(thingOf(next, t.id)!.temper >= t.temper)
    assert.ok(MATERIALS.every((m) => next[m] >= 0))
    p = next
  }
  assert.ok(bought > 50, String(bought))
})
