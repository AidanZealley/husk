import assert from 'node:assert/strict'
import { test } from 'node:test'
import { armourOf, BARE, GIFTS, type Item, ITEMS, nameOf, piecesOf } from '../src/profile/items.ts'
import { apply, armour, equipped, everything, type Find, gainOf, isWhole, might, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { FIRST_ARMS } from '../src/render/arms/catalogue.ts'
import { LEVELS, outfit, TOP } from '../src/render/gear/look.ts'
import { begin } from '../src/sim/dive.ts'
import { random } from '../src/sim/math.ts'
import { defaultTune } from '../src/sim/tune.ts'

const dive = (seed: number) => begin('rooms', seed, defaultTune())
const find = (n: number, item: Item, seed = 7): ProfileEvent & { find: Find } => ({ type: 'find', find: { id: `${seed}:hall:${n}`, item } })
const id = (n: number) => `7:hall:${n}`
const after = (...events: ProfileEvent[]) => [{ type: 'begin', dive: dive(7) } as ProfileEvent, ...events].reduce(apply, newProfile())
const refuses = (p: Profile, e: ProfileEvent) => assert.equal(apply(p, e), p)

test('a new player wears Leather, with its gift, a worn sword and an old pistol', () => {
  const { look, arms, strength } = equipped(newProfile())
  assert.deepEqual([look, arms], [outfit('leather').look, FIRST_ARMS])
  assert.ok(strength.dashWait < 1 && strength.taken < 1)
  assert.deepEqual([strength.weapon, strength.gun], [1, 1])
})

test('a find goes in the bag once, however often it is handed in', () => {
  const p = after(find(0, 'helm/hound'))
  assert.deepEqual(p.bag, p.dive!.found)
  refuses(p, find(0, 'helm/hound'))
  const kept = apply(p, { type: 'keep', ids: [id(0)] })
  assert.deepEqual([kept.owned['helm/hound'], kept.bag], [1, []])
  refuses(kept, find(0, 'helm/hound'))
  refuses(kept, { type: 'keep', ids: [id(0)] })
  const next = apply(apply(kept, { type: 'end' }), { type: 'begin', dive: dive(8) })
  refuses(next, find(0, 'helm/hound'))
  refuses(apply(kept, { type: 'end' }), find(1, 'helm/hound'))
})

test('each copy kept raises temper by one, up to the top', () => {
  const p = after(...[0, 1, 2, 3, 4, 5, 6].map((n) => find(n, 'gun/scent')))
  assert.deepEqual(p.bag.map((f) => gainOf(p, f)).map(({ from, to }) => [from, to]), [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 5], [5, 5]])
  let now = p
  for (const [i, want] of [1, 2, 3, 4, 5, 5, 5].entries()) {
    now = apply(now, { type: 'keep', ids: [id(i)] })
    assert.equal(now.owned['gun/scent'], want)
  }
  assert.deepEqual(apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }).owned, now.owned)
})

test('a find that is already tempered counts as that many copies', () => {
  const tempered = { type: 'find', find: { id: id(0), item: 'gun/scent', temper: 3 } } as const
  const [first, over] = [after(tempered), after(...[1, 2, 3].map((n) => find(n, 'gun/scent')), tempered)]
  assert.deepEqual([gainOf(first, first.bag[0]), gainOf(over, over.bag[3])], [{ from: 0, to: 3 }, { from: 3, to: 5 }])
  assert.deepEqual([first, over].map((p) => apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }).owned['gun/scent']), [3, 5])
})

test('armour owned counts at once, whatever is shown', () => {
  const p = apply(after(find(0, 'helm/drake')), { type: 'keep', ids: [id(0)] })
  assert.equal(armour(p), armour(newProfile()) + armourOf('helm/drake', 1))
  assert.equal(equipped(p).look.helm, 'leather')
  const shown = apply(p, { type: 'show', items: ['helm/drake'] })
  assert.equal(equipped(shown).look.helm, 'drake')
  assert.deepEqual(equipped(shown).strength, equipped(p).strength)
})

test('only what is owned can be shown, or a bare back', () => {
  const p = after(find(0, 'cloak/hound'))
  refuses(p, { type: 'show', items: ['cloak/hound'] })
  const on = [{ type: 'keep', ids: [id(0)] }, { type: 'show', items: ['cloak/hound', 'helm/wyrm'] }].reduce((now, e) => apply(now, e as ProfileEvent), p)
  assert.deepEqual([equipped(on).look.cloak, equipped(on).look.helm], ['hound', 'leather'])
  assert.equal(equipped(apply(on, { type: 'show', items: [BARE] })).look.cloak, 'leather')
  assert.equal(equipped(p, 'cloak/hound').look.cloak, 'hound', 'but anything can be tried on')
})

test('a gift needs the whole set, and only one is in use', () => {
  const pieces = piecesOf('hound')
  const p = after(...pieces.map((item, n) => find(n, item)), { type: 'keep', ids: pieces.slice(1).map((_, n) => id(n)) })
  refuses(p, { type: 'gift', set: 'hound' })
  const all = apply(p, { type: 'keep', ids: [id(pieces.length - 1)] })
  assert.ok(isWhole(all, 'hound'))
  const { strength } = equipped(apply(all, { type: 'gift', set: 'hound' }))
  assert.deepEqual([strength.gunOnHurt, strength.dashWait], [GIFTS.hound.gives!.gunOnHurt, 1])
})

test('temper on a weapon helps only while it is in hand, and the look follows what shows', () => {
  const p = everything(TOP)
  assert.ok(equipped(p).strength.weapon > 1)
  assert.equal(equipped(p).look.level, TOP)
  const one = { ...newProfile(), owned: { ...newProfile().owned, 'weapon/houndstooth': 3 as const } }
  assert.equal(equipped(one).strength.weapon, 1)
  assert.equal(equipped(apply(one, { type: 'show', items: ['weapon/houndstooth'] })).strength.weapon, 1.2)
})

test('things from another build are kept, but count for nothing and are never worn', () => {
  const p = newProfile()
  const old: Profile = { ...p, owned: { ...p.owned, 'helm/gone': 4 }, shown: { ...p.shown, helm: 'gone', gun: 'gone' }, gift: 'gone' }
  assert.deepEqual([equipped(old).look, equipped(old).arms, might(old)], [equipped(p).look, equipped(p).arms, might(p)])
  assert.equal(apply(old, { type: 'show', items: ['helm/leather'] }).owned['helm/gone'], 4)
})

test('everything has a name, and no two share one', () => {
  assert.equal(new Set(ITEMS.map(nameOf)).size, ITEMS.length)
})

test('no sequence of events loses a find, or lowers temper, armour or might', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = { rng: seed }
    const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
    let p = apply(newProfile(), { type: 'begin', dive: dive(seed) })
    /** Everything handed over so far, which must always be owned or in the bag. */
    const total = (q: Profile) => Object.values(q.owned).reduce((a, b) => a + b, 0) + q.bag.length
    for (let i = 0; i < 400; i++) {
      const event = pick<() => ProfileEvent>([
        // Few places, so that repeated finds are common.
        () => find(Math.floor(random(s) * 40), pick(ITEMS), pick([seed, seed, seed, 99])),
        () => ({ type: 'keep', ids: p.bag.filter(() => random(s) < 0.3).map((f) => f.id) }),
        () => ({ type: 'show', items: [pick(ITEMS), pick(ITEMS)] }),
        () => ({ type: 'gift', set: pick(['leather', 'hound', 'drake', 'wyrm'] as const) }),
        () => ({ type: 'enter', dive: dive(seed) }),
      ])()
      // Frozen, so changing a profile in place would throw.
      for (const o of [p, p.owned, p.bag, p.shown, p.dive!.found]) Object.freeze(o)
      const next = apply(p, event)
      if (event.type === 'find') assert.equal(total(next), total(p) + (next === p ? 0 : 1))
      else if (event.type !== 'keep') assert.equal(total(next), total(p))
      else if (!Object.values(next.owned).includes(TOP)) assert.equal(total(next), total(p), 'keeping moves, and never drops')
      for (const [item, level] of Object.entries(p.owned)) assert.ok(next.owned[item] >= level && LEVELS.includes(next.owned[item]), event.type)
      assert.ok(might(next) >= might(p) && armour(next) >= armour(p), event.type)
      p = next
    }
    assert.equal(new Set(p.dive!.found.map((f) => f.id)).size, p.dive!.found.length)
  }
})
