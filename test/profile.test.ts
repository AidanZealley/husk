import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bareOf, COPIED, damageOf, GIFTS, HEART, type Item, ITEMS, MATERIALS, nameOf, piecesOf, takenWith, TEMPERS, worthOf } from '../src/profile/items.ts'
import { apply, armour, equipped, everything, canPay, type Find, gainOf, giftOf, having, isHaul, isHome, isWhole, newProfile, nextTemper, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { FIRST_ARMS } from '../src/render/arms/catalogue.ts'
import { LEVELS, SLOTS, TOP } from '../src/render/gear/look.ts'
import { begin } from '../src/sim/dive.ts'
import { random } from '../src/sim/math.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { defaultTune } from '../src/sim/tune.ts'

const dive = (seed: number) => begin('rooms', seed, defaultTune())
const find = (n: number, item: Item, seed = 7): ProfileEvent & { find: Find } => ({ type: 'find', find: { id: `${seed}:hall:${n}`, item } })
const id = (n: number) => `7:hall:${n}`
const after = (...events: ProfileEvent[]) => [{ type: 'begin', dive: dive(7) } as ProfileEvent, ...events].reduce(apply, newProfile())
const refuses = (p: Profile, e: ProfileEvent) => assert.equal(apply(p, e), p)

test('a new player has a worn sword, an old pistol and no armour, and nothing makes them stronger', () => {
  const p = newProfile()
  const { look, arms, strength } = equipped(p)
  assert.ok(SLOTS.every((slot) => look[slot] === 'bare'))
  assert.deepEqual([look.level, arms, strength, armour(p), giftOf(p)], [1, FIRST_ARMS, NO_GEAR, 0, null])
})

test('the first thing kept for a place is put on by itself, and nothing after it is', () => {
  const p = apply(after(find(0, 'helm/leather'), find(1, 'helm/hound'), find(2, 'weapon/houndstooth')), { type: 'keep', ids: [0, 1, 2].map(id) })
  const { look, arms } = equipped(p)
  assert.deepEqual([look.helm, look.chest, arms.weapon], ['leather', 'bare', 'worn'])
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

test('whoever goes home and then back into a dive is given only what they have not had from it', () => {
  const [helm, some] = [find(0, 'helm/hound'), ore(5, 4)]
  const home = apply(after(helm, some, { type: 'keep', ids: [id(0)] }), { type: 'end' })
  for (const between of [[], [{ type: 'begin', dive: dive(8) }, find(1, 'gun/scent', 8)], [{ type: 'begin', dive: dive(8) }, { type: 'end' }]] as ProfileEvent[][]) {
    const back = [...between, { type: 'begin', dive: dive(7) } as const].reduce(apply, home)
    refuses(back, helm)
    refuses(back, some)
    const more = [find(2, 'gun/scent'), ore(6, 3)].reduce(apply, back)
    assert.deepEqual([more.ore, more.bag.at(-1)!.id, more.dive!.found.length], [7, id(2), 4])
    const again = [{ type: 'end' } as const, { type: 'begin', dive: dive(7) } as const].reduce(apply, more)
    refuses(again, helm)
    refuses(again, find(2, 'gun/scent'))
  }
  // Nor does the trader fill the counter again.
  const bought = { ...home, stall: { ...home.stall, taken: [1] } }
  assert.deepEqual([{ type: 'begin', dive: dive(7) } as const, { type: 'end' } as const].reduce(apply, bought).stall, bought.stall)
  // It remembers a fair number of dives, and not every one for ever.
  let p = home
  for (let seed = 100; seed < 160; seed++) p = [{ type: 'begin', dive: dive(seed) } as const, find(0, 'helm/hound', seed), { type: 'end' } as const].reduce(apply, p)
  assert.equal(p.past.length, 20)
})

const ore = (n: number, much: number): ProfileEvent => ({ type: 'find', find: { id: `7:hall:ore-${n}`, item: 'ore', n: much } })

test('each copy kept raises temper by one, up to 2, and melts into 10 ore after that', () => {
  const p = after(...[0, 1, 2, 3, 4, 5, 6].map((n) => find(n, 'gun/scent')))
  assert.deepEqual(p.bag.map((f) => gainOf(p, f)).map(({ from, to, ore }) => [from, to, ore]), [[0, 1, 0], [1, 2, 0], ...Array(5).fill([2, 2, 10])])
  let now = p
  for (const [i, want] of [1, 2, 2, 2, 2, 2, 2].entries()) {
    now = apply(now, { type: 'keep', ids: [id(i)] })
    assert.deepEqual([now.owned['gun/scent'], now.ore], [want, Math.max(0, i - 1) * 10])
  }
  assert.deepEqual(apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }), now)
})

test('a find that is already tempered counts as that many copies', () => {
  const tempered = { type: 'find', find: { id: id(0), item: 'gun/scent', temper: 3 } } as const
  const [first, over] = [after(tempered), after(...[1, 2, 3].map((n) => find(n, 'gun/scent')), tempered)]
  assert.deepEqual([gainOf(first, first.bag[0]), gainOf(over, over.bag[3])], [{ from: 0, to: 3, ore: 0 }, { from: 2, to: 3, ore: 20 }])
  assert.deepEqual([first, over].map((p) => apply(p, { type: 'keep', ids: p.bag.map((f) => f.id) }).owned['gun/scent']), [3, 3])
  // One found hotter than copies can make it is not cooled down by them, and nothing already past that is.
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
  const cost = (...tos: (2 | 3 | 4)[]) => tos.reduce((n, to) => n + TEMPERS[to]!.ore!, 0)
  refuses(rich(cost(2) - 1, 9), sword)
  let p = rich(cost(2, 3, 4), 1)
  for (const to of [2, 3, 4]) { p = apply(p, sword); assert.equal(p.owned['weapon/worn'], to) }
  assert.deepEqual([p.ore, p.cores], [0, 0])
  refuses({ ...p, ore: 999, cores: 99 }, sword)
  p = apply({ ...p, ...TEMPERS[5]! }, sword)
  assert.deepEqual([p.owned['weapon/worn'], p.ore, p.cores, p.hearts], [TOP, 0, 0, 0])
  refuses({ ...p, ore: 999, cores: 99, hearts: 9 }, sword)
  refuses(rich(99, 1), { type: 'temper', item: 'helm/hound' })
  refuses({ ...rich(999, 0), owned: { ...newProfile().owned, 'weapon/worn': 3 } }, sword)
  assert.ok(equipped(apply(rich(cost(2)), sword)).strength.weapon > equipped(rich(0)).strength.weapon)
  assert.equal(equipped(apply({ ...having(piecesOf('leather'), 1), ore: cost(2) }, sword)).look.level, 2, 'the first thing raised is seen at once')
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
  assert.equal(apply(apply(p, { type: 'end' }), { type: 'temper', item: 'weapon/worn' }).ore, 50 - TEMPERS[2]!.ore!)
})

test('the best piece owned for each place protects, whatever is shown, and the rest add a tenth', () => {
  const p = apply({ ...having(piecesOf('leather'), 1), dive: { at: dive(7), found: [] }, bag: [{ id: id(0), item: 'helm/drake' }] }, { type: 'keep', ids: [id(0)] })
  assert.ok(Math.abs(armour(p) - (4 + worthOf('helm/drake', 1) + 0.1)) < 1e-9)
  assert.deepEqual([worthOf('helm/leather', 4), worthOf('helm/hound', 1)], [4, 5], 'a new set is a step up from the one before at temper 4')
  assert.equal(equipped(p).look.helm, 'leather')
  const shown = apply(p, { type: 'show', items: ['helm/drake'] })
  assert.equal(equipped(shown).look.helm, 'drake')
  assert.deepEqual(equipped(shown).strength, equipped(p).strength)
})

test('every 15 armour halves how hard blows hurt, so a whole set at temper 3 halves it', () => {
  assert.deepEqual([0, 15, 30].map(takenWith), [1, 0.5, 0.25])
  assert.equal(armour(having(piecesOf('leather'), 3)), 15)
})

test('only what is owned can be shown, or a bare back', () => {
  const p = after(find(0, 'cloak/hound'))
  refuses(p, { type: 'show', items: ['cloak/hound'] })
  const on = [{ type: 'keep', ids: [id(0)] }, { type: 'show', items: ['cloak/hound', 'helm/wyrm'] }].reduce((now, e) => apply(now, e as ProfileEvent), p)
  assert.deepEqual([equipped(on).look.cloak, equipped(on).look.helm], ['hound', 'bare'])
  assert.equal(equipped(apply(on, { type: 'show', items: [bareOf('cloak')] })).look.cloak, 'bare')
  assert.equal(equipped(p, 'cloak/hound').look.cloak, 'hound', 'but anything can be tried on')
})

test('a gift needs the whole set, and only one is in use', () => {
  const pieces = piecesOf('hound')
  const p = after(...pieces.map((item, n) => find(n, item)), { type: 'keep', ids: pieces.slice(1).map((_, n) => id(n)) })
  refuses(p, { type: 'gift', set: 'hound' })
  const all = apply(p, { type: 'keep', ids: [id(pieces.length - 1)] })
  assert.ok(isWhole(all, 'hound'))
  const gives = (p: Profile) => { const { gunOnHurt, dashWait } = equipped(p).strength; return [gunOnHurt, dashWait] }
  assert.deepEqual(gives(all), [GIFTS.hound.gives!.gunOnHurt, 1], 'and is in use as soon as the set is whole')
  const both = { ...all, owned: { ...all.owned, ...having(piecesOf('leather'), 1).owned } }
  assert.equal(giftOf(both), 'hound', 'the highest, until one is chosen')
  assert.deepEqual(gives(apply(both, { type: 'gift', set: 'leather' })), [1, GIFTS.leather.gives!.dashWait])
})

test('temper on a weapon helps only while it is in hand, and the look follows what shows', () => {
  const p = everything(TOP)
  assert.ok(equipped(p).strength.weapon > 1)
  assert.equal(equipped(p).look.level, TOP)
  const one = { ...newProfile(), owned: { ...newProfile().owned, 'weapon/houndstooth': 3 as const } }
  assert.equal(equipped(one).strength.weapon, 1)
  assert.equal(equipped(apply(one, { type: 'show', items: ['weapon/houndstooth'] })).strength.weapon, damageOf('weapon/houndstooth', 3))
})

test('things from another build are kept, but count for nothing and are never worn', () => {
  const p = newProfile()
  const old: Profile = { ...p, owned: { ...p.owned, 'helm/gone': 4 }, shown: { ...p.shown, helm: 'gone', gun: 'gone' }, gift: 'gone' }
  assert.deepEqual([equipped(old).look, equipped(old).arms, armour(old)], [equipped(p).look, equipped(p).arms, armour(p)])
  assert.equal(apply(old, { type: 'show', items: ['helm/leather'] }).owned['helm/gone'], 4)
})

test('everything has a name, and no two share one', () => {
  assert.equal(new Set(ITEMS.map(nameOf)).size, ITEMS.length)
})

test('no sequence of events loses a find or material, or lowers temper or armour', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = { rng: seed }
    const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
    let p = apply(newProfile(), { type: 'begin', dive: dive(seed) })
    /** Everything handed over so far, counted in ore: a copy or a step of temper is worth ten, however it was paid for. Cores are counted apart, and a heart as the six it is made from. */
    const steps = (level: number) => 10 * Math.min(level, COPIED)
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
      assert.ok(armour(next) >= armour(p), event.type)
      p = next
    }
    if (p.dive) assert.equal(new Set(p.dive.found.map((f) => f.id)).size, p.dive.found.length)
  }
})

test('beating a region opens the next one, once, and only a dive in it can', () => {
  const p = after({ type: 'beaten' })
  assert.deepEqual(p.open, ['crypt', 'works'])
  assert.equal(apply(p, { type: 'beaten' }), p)
  const home = apply(p, { type: 'end' })
  assert.deepEqual(home.open, ['crypt', 'works'], 'and it stays open')
  assert.equal(apply(home, { type: 'beaten' }), home)
  const later = apply(home, { type: 'begin', dive: { ...dive(8), region: 'works' } })
  assert.equal(apply(later, { type: 'beaten' }), later, 'nothing comes after the last')
})

test('Thorn, Kestrel and Rook mix freely and leave the starter weapons and abilities alone', () => {
  for (const set of ['thorn', 'kestrel', 'rook'] as const) {
    const p = having(piecesOf(set), 1)
    const { look, arms } = equipped(p)
    assert.deepEqual(arms, FIRST_ARMS)
    assert.equal(armour(p), 5)
    assert.equal(giftOf(p), null)
    for (const slot of SLOTS) assert.equal(look[slot], slot === 'cloak' ? 'bare' : set)
  }
  const full = everything(3)
  const mixed = apply(full, { type: 'show', items: ['helm/rook', 'chest/thorn'] })
  assert.equal(equipped(mixed).look.helm, 'rook')
  assert.equal(equipped(mixed).look.chest, 'thorn')
  assert.deepEqual(equipped(mixed).strength, equipped(full).strength)
})
