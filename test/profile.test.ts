import assert from 'node:assert/strict'
import { test } from 'node:test'
import { armourOf, BARE, GIFTS, HEART, type Item, ITEMS, MATERIALS, nameOf, piecesOf, TEMPERS } from '../src/profile/items.ts'
import { apply, armour, equipped, everything, canPay, type Find, gainOf, isHaul, isHome, isWhole, might, newProfile, nextTemper, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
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

const ore = (n: number, much: number): ProfileEvent => ({ type: 'find', find: { id: `7:hall:ore-${n}`, item: 'ore', n: much } })

test('each copy kept raises temper by one, up to 3, and melts into 10 ore after that', () => {
  const p = after(...[0, 1, 2, 3, 4, 5, 6].map((n) => find(n, 'gun/scent')))
  assert.deepEqual(p.bag.map((f) => gainOf(p, f)).map(({ from, to, ore }) => [from, to, ore]), [[0, 1, 0], [1, 2, 0], [2, 3, 0], [3, 3, 10], [3, 3, 10], [3, 3, 10], [3, 3, 10]])
  let now = p
  for (const [i, want] of [1, 2, 3, 3, 3, 3, 3].entries()) {
    now = apply(now, { type: 'keep', ids: [id(i)] })
    assert.deepEqual([now.owned['gun/scent'], now.ore], [want, Math.max(0, i - 2) * 10])
  }
  assert.deepEqual(apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }), now)
})

test('a find that is already tempered counts as that many copies', () => {
  const tempered = { type: 'find', find: { id: id(0), item: 'gun/scent', temper: 3 } } as const
  const [first, over] = [after(tempered), after(...[1, 2, 3].map((n) => find(n, 'gun/scent')), tempered)]
  assert.deepEqual([gainOf(first, first.bag[0]), gainOf(over, over.bag[3])], [{ from: 0, to: 3, ore: 0 }, { from: 3, to: 3, ore: 30 }])
  assert.deepEqual([first, over].map((p) => apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }).owned['gun/scent']), [3, 3])
  // One found hotter than copies can make it is not cooled down by them, and nothing already past 3 is.
  const high = apply(after({ type: 'find', find: { id: id(0), item: 'gun/old', temper: 4 } }), { type: 'keep', ids: [id(0)] })
  assert.deepEqual([high.owned['gun/old'], high.ore], [4, 10])
})

test('materials count at once, once, and never go in the bag', () => {
  const p = after(ore(0, 4), ore(1, 6), { type: 'find', find: { id: '7:hall:cores-1', item: 'cores', n: 1 } })
  assert.deepEqual([p.ore, p.cores, p.bag, p.dive!.found.length], [10, 1, [], 3])
  refuses(p, ore(0, 4))
  refuses(apply(p, { type: 'end' }), ore(5, 4))
})

test('tempering checks the cost, pays it and raises the item in one go', () => {
  const rich = (ore: number, cores = 0): Profile => ({ ...newProfile(), ore, cores })
  const sword = { type: 'temper', item: 'weapon/worn' } as const
  refuses(rich(9, 9), sword)
  let p = rich(10 + 20 + 30, 2)
  for (const to of [2, 3, 4]) { p = apply(p, sword); assert.equal(p.owned['weapon/worn'], to) }
  assert.deepEqual([p.ore, p.cores], [0, 0])
  refuses({ ...p, ore: 999, cores: 99 }, sword)
  p = apply({ ...p, ...TEMPERS[5]! }, sword)
  assert.deepEqual([p.owned['weapon/worn'], p.ore, p.cores, p.hearts], [TOP, 0, 0, 0])
  refuses({ ...p, ore: 999, cores: 99, hearts: 9 }, sword)
  refuses(rich(30 + 30, 1), { type: 'temper', item: 'helm/hound' })
  refuses({ ...rich(99, 1), owned: { ...newProfile().owned, 'weapon/worn': 3 } }, sword)
  assert.ok(equipped(apply(rich(10), sword)).strength.weapon > equipped(rich(10)).strength.weapon)
  assert.equal(equipped(apply(rich(10), sword)).look.level, 2, 'the first thing raised is seen at once')
})

test('six cores make a heart, at home and never with fewer', () => {
  const p = { ...newProfile(), cores: 13 }
  refuses({ ...p, cores: 5 }, { type: 'heart' })
  refuses(apply(p, { type: 'begin', dive: dive(7) }), { type: 'heart' })
  const two = apply(apply(p, { type: 'heart' }), { type: 'heart' })
  assert.deepEqual(two, { ...p, cores: 1, hearts: 2 })
  refuses(two, { type: 'heart' })
})

test('nothing can be tempered with a dive in progress', () => {
  const p = after(ore(0, 50))
  refuses(p, { type: 'temper', item: 'weapon/worn' })
  assert.equal(apply(apply(p, { type: 'end' }), { type: 'temper', item: 'weapon/worn' }).ore, 40)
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

test('no sequence of events loses a find or material, or lowers temper, armour or might', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = { rng: seed }
    const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
    let p = apply(newProfile(), { type: 'begin', dive: dive(seed) })
    /** Everything handed over so far, counted in ore: a copy or a step of temper is worth ten, however it was paid for. Cores are counted apart, and a heart as the six it is made from. */
    const steps = (level: number) => 10 + (level > 1 ? 10 : 0) + (level > 2 ? 10 : 0)
    const total = (q: Profile) => Object.values(q.owned).reduce((a, b) => a + steps(b), 0) + q.bag.length * 10 + q.ore
    const cored = (q: Profile) => q.cores + q.hearts * HEART.cores!
    for (let i = 0; i < 400; i++) {
      const event = pick<() => ProfileEvent>([
        // Few places, so that repeated finds are common.
        () => find(Math.floor(random(s) * 40), pick(ITEMS), pick([seed, seed, seed, 99])),
        () => ({ type: 'keep', ids: p.bag.filter(() => random(s) < 0.3).map((f) => f.id) }),
        () => ({ type: 'show', items: [pick(ITEMS), pick(ITEMS)] }),
        () => ({ type: 'gift', set: pick(['leather', 'hound', 'drake', 'wyrm'] as const) }),
        () => ({ type: 'enter', dive: dive(seed) }),
        () => ({ type: 'find', find: { id: `${seed}:hall:${pick(MATERIALS)}-${Math.floor(random(s) * 60)}`, item: pick(MATERIALS), n: 1 + Math.floor(random(s) * 9) } }),
        () => ({ type: 'temper', item: pick(ITEMS) }),
        () => ({ type: 'heart' }),
        () => ({ type: 'temper', item: pick(ITEMS.filter((item) => p.owned[item])) }),
        () => (random(s) < 0.8 ? { type: 'temper', item: 'weapon/worn' } : { type: random(s) < 0.5 ? 'end' : 'begin', dive: dive(seed) } as ProfileEvent),
      ])()
      // Frozen, so changing a profile in place would throw.
      for (const o of [p, p.owned, p.bag, p.shown, p.dive?.found]) Object.freeze(o)
      const next = apply(p, event)
      if (event.type === 'find') {
        assert.equal(total(next) + next.cores + next.hearts, total(p) + p.cores + p.hearts + (next === p ? 0 : isHaul(event.find) ? event.find.n : 10))
      } else if (event.type === 'heart') assert.deepEqual([total(next), cored(next), next === p], [total(p), cored(p), !isHome(p) || p.cores < 6])
      else if (event.type === 'temper') {
        const step = nextTemper(p, event.item)
        if (!step || !isHome(p) || !canPay(p, step.cost)) assert.equal(next, p)
        else assert.deepEqual([p.ore - next.ore, p.cores - next.cores, p.hearts - next.hearts, next.owned[event.item]], [TEMPERS[step.to]!.ore ?? 0, TEMPERS[step.to]!.cores ?? 0, TEMPERS[step.to]!.hearts ?? 0, p.owned[event.item] + 1])
      } else assert.equal(total(next), total(p), 'keeping moves or melts, and never drops')
      assert.ok(MATERIALS.every((m) => next[m] >= 0))
      for (const [item, level] of Object.entries(p.owned)) assert.ok(next.owned[item] >= level && LEVELS.includes(next.owned[item]), event.type)
      assert.ok(might(next) >= might(p) && armour(next) >= armour(p), event.type)
      p = next
    }
    if (p.dive) assert.equal(new Set(p.dive.found.map((f) => f.id)).size, p.dive.found.length)
  }
})

test('beating a region opens the next one, once, and only a dive in it can', () => {
  const p = after({ type: 'beaten' })
  assert.deepEqual(p.open, ['crypt', 'second'])
  assert.equal(apply(p, { type: 'beaten' }), p)
  const home = apply(p, { type: 'end' })
  assert.deepEqual(home.open, ['crypt', 'second'], 'and it stays open')
  assert.equal(apply(home, { type: 'beaten' }), home)
  const later = apply(home, { type: 'begin', dive: { ...dive(8), region: 'second' } })
  assert.equal(apply(later, { type: 'beaten' }), later, 'nothing comes after the last')
})

test('starting over leaves nothing behind', () => {
  assert.deepEqual(apply(after({ type: 'find', find: { id: '7:hall:0', item: 'helm/hound' } }, { type: 'beaten' }), { type: 'restart' }), newProfile())
})
