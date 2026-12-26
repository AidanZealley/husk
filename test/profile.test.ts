import assert from 'node:assert/strict'
import { test } from 'node:test'
import { costOf, ECONOMY, givesBack, MATERIALS } from '../src/profile/economy.ts'
import { damageOf, GIFTS, type Item, ITEMS, nameOf, type Place, PLACES, piecesOf, placeOf, takenWith, worthOf } from '../src/profile/items.ts'
import { apply, armour, atCamp, canPay, carriedOf, diveOf, equipped, everything, type Find, forgeable, giftOf, having, isHaul, kindsOf, newProfile, nextTemper, type Profile, type ProfileEvent, type Thing, thingOf, unseen, wornOf, worthForging } from '../src/profile/profile.ts'
import { FIRST_ARMS, HANDS } from '../src/render/arms/catalogue.ts'
import { type Level, LEVELS, SLOTS, TOP } from '../src/render/gear/look.ts'
import { begin } from '../src/sim/dive.ts'
import { random } from '../src/sim/math.ts'
import { NO_GEAR } from '../src/sim/strength.ts'
import { defaultTune } from '../src/sim/tune.ts'

const dive = (seed: number) => begin('rooms', seed, defaultTune())
const find = (n: number, item: Item, temper?: number, seed = 7): ProfileEvent & { find: Find } => ({ type: 'find', find: { id: `${seed}:hall:${n}`, item, ...(temper && { temper }) } })
const ore = (n: number, much: number): ProfileEvent => ({ type: 'find', find: { id: `7:hall:ore-${n}`, item: 'ore', n: much } })
const from = (p: Profile, ...events: ProfileEvent[]) => events.reduce(apply, p)
const after = (...events: ProfileEvent[]) => from(newProfile(), { type: 'begin', dive: dive(7) }, ...events)
/** The same profile, standing in the camp. */
const camping = (p: Profile): Profile => ({ ...p, now: { kind: 'camp' } })
const refuses = (p: Profile, e: ProfileEvent) => assert.equal(apply(p, e), p)
/** The carried thing of a kind. */
const loose = (p: Profile, kind: Item) => p.carried.find((t) => t.kind === kind)!
const everyThing = (p: Profile) => [...Object.values(p.worn).filter((t): t is Thing => !!t), ...p.carried]

test('a new player has a worn sword, an old pistol and no armour, and nothing makes them stronger', () => {
  const p = newProfile()
  const { look, arms, strength } = equipped(p)
  assert.ok(SLOTS.every((slot) => look[slot] === 'bare'))
  assert.deepEqual([look.level, arms, strength, armour(p), giftOf(p)], [1, FIRST_ARMS, NO_GEAR, 0, null])
})

test('the first thing for a bare place puts itself on, and nothing after it does', () => {
  const p = after(find(0, 'helm/leather'), find(1, 'helm/hound'), find(2, 'weapon/houndstooth'))
  const { look, arms } = equipped(p)
  assert.deepEqual([look.helm, look.chest, arms.weapon], ['leather', 'bare', 'worn'])
  assert.deepEqual(p.carried.map((t) => t.kind), ['helm/hound', 'weapon/houndstooth'])
  // Whoever bared a place with something to put there meant it.
  const bare = apply(p, { type: 'takeOff', place: 'helm' })
  assert.equal(apply(bare, find(3, 'helm/leather')).worn.helm, null)
})

test('a suit made to be worn without a cloak is left as it is by whatever is found', () => {
  const all = [...piecesOf('leather'), ...piecesOf('hound')]
  for (const set of ['thorn', 'kestrel', 'rook', 'leather'] as const) {
    const suit = having(piecesOf(set), 1)
    const p = all.reduce((now, item, n) => apply(now, find(n, item)), apply(suit, { type: 'begin', dive: dive(7) }))
    assert.deepEqual(equipped(p), equipped(suit), set)
  }
  assert.equal(equipped(after(find(0, 'helm/leather'), find(1, 'cloak/hound'))).look.cloak, 'hound', 'but one piece is no suit')
})

test('every find is a thing of its own, once, however often it is handed in', () => {
  const p = after(find(0, 'helm/hound'), find(1, 'helm/hound'), find(2, 'helm/hound', 3))
  assert.deepEqual([p.worn.helm, p.carried], [{ id: 2, kind: 'helm/hound', temper: 1, fresh: true }, [{ id: 3, kind: 'helm/hound', temper: 1, fresh: true }, { id: 4, kind: 'helm/hound', temper: 3, fresh: true }]])
  assert.deepEqual(diveOf(p)!.found, [0, 1].map((n) => find(n, 'helm/hound').find).concat(find(2, 'helm/hound', 3).find))
  refuses(p, find(0, 'helm/hound'))
  // Nor does it come back once it is taken apart.
  refuses(apply(p, { type: 'dismantle', ids: [3] }), find(1, 'helm/hound'))
  refuses(from(p, { type: 'end' }, { type: 'begin', dive: dive(8) }), find(0, 'helm/hound'))
  refuses(apply(p, { type: 'end' }), find(1, 'helm/hound'))
})

test('a thing is new until it has been looked at, wherever it is', () => {
  const p = after(find(0, 'helm/hound'), find(1, 'helm/hound'))
  assert.deepEqual(unseen(p).map((t) => t.id), [2, 3])
  const seen = from(p, { type: 'seen', id: 2 }, { type: 'seen', id: 3 })
  assert.deepEqual([unseen(seen), seen.worn.helm, seen.carried], [[], { id: 2, kind: 'helm/hound', temper: 1 }, [{ id: 3, kind: 'helm/hound', temper: 1 }]])
  for (const id of [2, 99]) refuses(seen, { type: 'seen', id })
})

test('being at the camp and being on a dive leave no room for each other', () => {
  const p = after(find(0, 'helm/hound'), ore(1, 9))
  const home = apply(p, { type: 'camp' })
  assert.deepEqual([atCamp(p), atCamp(home), diveOf(home)], [false, true, null])
  assert.deepEqual(home, { ...apply(p, { type: 'end' }), now: { kind: 'camp' } }, 'going to the camp ends a dive as giving it up does')
  refuses(home, { type: 'camp' })
  refuses(home, find(2, 'helm/hound'))
  refuses(home, { type: 'enter', dive: dive(7) })
  assert.deepEqual(apply(home, { type: 'leave' }).now, { kind: 'away' })
  refuses(p, { type: 'leave' })
  assert.equal(diveOf(apply(home, { type: 'begin', dive: dive(8) }))!.at.seed, 8)
})

test('whoever goes home and then back into a dive is given only what they have not had from it', () => {
  const [helm, some] = [find(0, 'helm/hound'), ore(5, 4)]
  const home = apply(after(helm, some), { type: 'end' })
  for (const between of [[], [{ type: 'begin', dive: dive(8) }, find(1, 'gun/scent', 1, 8)], [{ type: 'begin', dive: dive(8) }, { type: 'end' }]] as ProfileEvent[][]) {
    const back = from(home, ...between, { type: 'begin', dive: dive(7) })
    refuses(back, helm)
    refuses(back, some)
    const more = from(back, find(2, 'gun/scent'), ore(6, 3))
    assert.deepEqual([more.ore, diveOf(more)!.found.map((f) => f.id)], [7, [helm.find.id, '7:hall:ore-5', '7:hall:2', '7:hall:ore-6']])
    const again = from(more, { type: 'end' }, { type: 'begin', dive: dive(7) })
    refuses(again, helm)
    refuses(again, find(2, 'gun/scent'))
  }
  // Nor does the trader fill the counter again.
  const bought = { ...home, stall: { ...home.stall, taken: [1] } }
  assert.deepEqual(from(bought, { type: 'begin', dive: dive(7) }, { type: 'end' }).stall, bought.stall)
  // It remembers a fair number of dives, and not every one for ever.
  let p = home
  for (let seed = 100; seed < 160; seed++) p = from(p, { type: 'begin', dive: dive(seed) }, find(0, 'helm/hound', 1, seed), { type: 'end' })
  assert.equal(p.past.length, 20)
})

test('materials count at once, once, and are nothing to wear', () => {
  const p = after(ore(0, 4), ore(1, 6), { type: 'find', find: { id: '7:hall:cores-1', item: 'cores', n: 1 } }, { type: 'find', find: { id: '7:hall:scrap-1', item: 'scrap', n: 2 } })
  assert.deepEqual([p.ore, p.cores, p.scrap, p.carried, diveOf(p)!.found.length], [10, 1, 2, [], 4])
  refuses(p, ore(0, 4))
  refuses(apply(p, { type: 'end' }), ore(5, 4))
})

test('putting something on swaps it with what was there, and taking off leaves a place bare but never a hand empty', () => {
  const p = after(find(0, 'helm/leather'), find(1, 'helm/hound'), find(2, 'weapon/houndstooth'))
  const [snout, sword] = [loose(p, 'helm/hound'), loose(p, 'weapon/houndstooth')]
  const on = from(p, { type: 'equip', id: snout.id }, { type: 'equip', id: sword.id })
  assert.deepEqual([on.worn.helm, on.worn.weapon, on.carried.map((t) => t.kind)], [snout, sword, ['helm/leather', 'weapon/worn']])
  refuses(on, { type: 'equip', id: snout.id })
  refuses(on, { type: 'equip', id: 99 })
  const off = apply(on, { type: 'takeOff', place: 'helm' })
  assert.deepEqual([off.worn.helm, off.carried.at(-1)], [null, snout])
  refuses(off, { type: 'takeOff', place: 'helm' })
  for (const hand of HANDS) refuses(on, { type: 'takeOff', place: hand } as never)
})

test('dismantling takes only what is carried, all of it or none, and pays for each', () => {
  const p = after(find(0, 'helm/leather'), find(1, 'helm/leather'), find(2, 'helm/leather', 3), find(3, 'gun/old', 5))
  const [plain, good, gun] = p.carried
  refuses(p, { type: 'dismantle', ids: [p.worn.helm!.id] })
  refuses(p, { type: 'dismantle', ids: [plain.id, p.worn.weapon.id] })
  refuses(p, { type: 'dismantle', ids: [plain.id, 99] })
  refuses(p, { type: 'dismantle', ids: [] })
  const { made } = ECONOMY.dismantled
  const next = apply(p, { type: 'dismantle', ids: [plain.id, good.id, gun.id] })
  assert.deepEqual([next.carried, next.worn, next.ore, next.scrap, next.cores, next.hearts], [[], p.worn, made * 2 + 25, made + (10 + 40 + 60 + 150) / 2, 2, 0])
  assert.equal(apply(next, find(4, 'helm/leather')).carried[0].id, p.made, 'and a number is never used again')
})

test('nothing comes out of tempering or buying something and then dismantling it', () => {
  const lost = (cost: Record<string, number | undefined>, back: Record<string, number | undefined>) => MATERIALS.every((m) => (back[m] ?? 0) <= (cost[m] ?? 0)) && MATERIALS.some((m) => (back[m] ?? 0) < (cost[m] ?? 0))
  for (const kind of ITEMS) for (const to of [2, 3, 4, 5] as const) {
    const [was, is] = [givesBack({ kind, temper: (to - 1) as Level }), givesBack({ kind, temper: to })]
    assert.ok(lost(costOf(kind, to)!, Object.fromEntries(MATERIALS.map((m) => [m, (is[m] ?? 0) - (was[m] ?? 0)]))), `${kind} ${to}`)
  }
  assert.ok(lost(ECONOMY.trade.piece, givesBack({ kind: 'helm/hound', temper: 1 })))
  // A gun out of a sealed find gives scrap, which is worth no more than the ore was.
  for (const kind of ['helm/hound', 'gun/scent'] as const) assert.ok(MATERIALS.reduce((n, m) => n + (givesBack({ kind, temper: 3 })[m] ?? 0), 0) < ECONOMY.trade.sealed.ore!)
})

test('tempering checks the cost, pays it and raises the thing in one go, worn or carried', () => {
  const rich = (ore: number, cores = 0): Profile => camping({ ...newProfile(), ore, cores })
  const sword = (to: number) => ({ type: 'temper', id: 0, to }) as ProfileEvent
  const cost = (...tos: number[]) => tos.reduce((n, to) => n + costOf('weapon/worn', to)!.ore!, 0)
  refuses({ ...rich(cost(2) - 1, 9), scrap: 99 }, sword(2))
  let p = rich(cost(2, 3, 4), 1)
  for (const to of [2, 3, 4]) { p = apply(p, sword(to)); refuses({ ...p, ore: 999, cores: 9 }, sword(to)); assert.equal(p.worn.weapon.temper, to) }
  assert.deepEqual([p.ore, p.cores], [0, 0])
  refuses({ ...p, ore: 999, cores: 99 }, sword(5))
  p = apply({ ...p, ...costOf('weapon/worn', 5)! }, sword(5))
  assert.deepEqual([p.worn.weapon.temper, p.ore, p.cores, p.hearts], [TOP, 0, 0, 0])
  for (const to of [5, 6]) refuses({ ...p, ore: 999, cores: 99, hearts: 9 }, sword(to))
  refuses(rich(99), { type: 'temper', id: 7, to: 2 })
  // A gun takes scrap.
  refuses(rich(99), { type: 'temper', id: 1, to: 2 })
  assert.deepEqual(((q) => [q.worn.gun.temper, q.scrap])(apply({ ...rich(0), scrap: 11 }, { type: 'temper', id: 1, to: 2 })), [2, 1])
  const spare = camping({ ...after(find(0, 'helm/leather'), find(1, 'helm/leather')), ore: 10 })
  const raised = apply(spare, { type: 'temper', id: spare.carried[0].id, to: 2 })
  assert.deepEqual([raised.carried[0].temper, raised.worn.helm!.temper], [2, 1])
  // The hero has one temper, and the first thing raised past the rest shows.
  assert.equal(equipped(apply(camping({ ...having(piecesOf('leather'), 1), ore: cost(2) }), sword(2))).look.level, 2)
})

test('six core fragments make a heart, at the camp and never with fewer', () => {
  const p = camping({ ...newProfile(), cores: 13 })
  refuses({ ...p, cores: 5 }, { type: 'heart' })
  refuses(apply(p, { type: 'begin', dive: dive(7) }), { type: 'heart' })
  const two = from(p, { type: 'heart' }, { type: 'heart' })
  assert.deepEqual(two, { ...p, cores: 1, hearts: 2 })
  refuses(two, { type: 'heart' })
})

test('the smith works at the camp and nowhere else, and says what is worth bringing', () => {
  const p = { ...after(ore(0, 50)), cores: 6, scrap: 10 }
  const [sword, heart] = [{ type: 'temper', id: 0, to: 2 }, { type: 'heart' }] as const
  for (const away of [p, apply(p, { type: 'end' }), from(p, { type: 'camp' }, { type: 'leave' })]) {
    refuses(away, sword)
    refuses(away, heart)
    assert.ok(forgeable(away, away.worn.weapon), 'but anywhere can say that he could')
    assert.deepEqual(worthForging(away).map((t) => t.kind), ['weapon/worn', 'gun/old'])
  }
  const home = apply(p, { type: 'camp' })
  assert.equal(apply(home, sword).ore, 40)
  assert.equal(apply(home, heart).hearts, 1)
  assert.deepEqual(worthForging({ ...newProfile(), ore: 9 }), [])
})

test('what is worn protects, and nothing else does', () => {
  const p = from(having(piecesOf('leather'), 1), { type: 'begin', dive: dive(7) }, find(0, 'helm/drake'))
  assert.equal(armour(p), 5)
  assert.deepEqual([worthOf('helm/leather', 4), worthOf('helm/hound', 1)], [4, 5], 'a new set is a step up from the one before at temper 4')
  const on = apply(p, { type: 'equip', id: p.carried[0].id })
  assert.equal(armour(on), 4 + worthOf('helm/drake', 1))
  assert.ok(equipped(on).strength.taken < equipped(p).strength.taken)
  assert.equal(armour(apply(on, { type: 'takeOff', place: 'helm' })), 4)
})

test('every 15 armour halves how hard blows hurt, so a whole set at temper 3 halves it', () => {
  assert.deepEqual([0, 15, 30].map(takenWith), [1, 0.5, 0.25])
  assert.equal(armour(having(piecesOf('leather'), 3)), 15)
})

test('a set gives its gift while all of it is worn', () => {
  const pieces = piecesOf('hound')
  const p = after(...pieces.map((item, n) => find(n, item)))
  const gives = (p: Profile) => { const { gunOnHurt, dashWait } = equipped(p).strength; return [gunOnHurt, dashWait] }
  assert.deepEqual([giftOf(p), gives(p)], ['hound', [GIFTS.hound.gives!.gunOnHurt, 1]])
  assert.deepEqual([giftOf(apply(p, { type: 'takeOff', place: 'boots' })), gives(apply(p, { type: 'takeOff', place: 'boots' }))], [null, [1, 1]])
  // Any cloak goes with a set that has none.
  const leather = from(having(piecesOf('leather'), 1), { type: 'begin', dive: dive(7) }, find(0, 'cloak/hound'))
  assert.deepEqual([giftOf(leather), giftOf(apply(leather, { type: 'equip', id: leather.carried[0].id }))], ['leather', 'leather'])
})

test('temper on a weapon helps only while it is in hand, and the look follows what is worn', () => {
  const p = everything(TOP)
  assert.ok(equipped(p).strength.weapon > 1)
  assert.equal(equipped(p).look.level, TOP)
  const one = after(find(0, 'weapon/houndstooth', 3))
  assert.equal(equipped(one).strength.weapon, 1)
  assert.equal(equipped(apply(one, { type: 'equip', id: one.carried[0].id })).strength.weapon, damageOf('weapon/houndstooth', 3))
})

test('things from another build are kept, but count for nothing and are never put on', () => {
  const p = newProfile()
  const gone = (id: number, kind: string, temper: Level): Thing => ({ id, kind: kind as Item, temper })
  const old: Profile = { ...p, made: 9, carried: [gone(5, 'helm/gone', 4)], worn: { ...p.worn, helm: gone(6, 'helm/lost', 5), gun: gone(7, 'gun/gone', 5) } }
  assert.deepEqual([equipped(old), armour(old), carriedOf(old)], [equipped(p), 0, []])
  for (const e of [{ type: 'equip', id: 5 }, { type: 'dismantle', ids: [5] }, { type: 'temper', id: 5, to: 5 }] as ProfileEvent[]) refuses(camping({ ...old, ore: 999, cores: 9, hearts: 9 }), e)
  const found = from(old, { type: 'begin', dive: dive(7) }, find(0, 'gun/old'))
  assert.deepEqual(apply(found, { type: 'equip', id: 9 }).carried.map((t) => t.id), [5, 7])
})

test('everything has a name, and no two share one', () => {
  assert.equal(new Set(ITEMS.map(nameOf)).size, ITEMS.length)
})

test('no sequence of events loses or copies a thing, empties a hand or makes anything out of nothing', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = { rng: seed }
    const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
    let p = after()
    for (let i = 0; i < 400; i++) {
      const any = pick(everyThing(p)).id
      const event = pick<() => ProfileEvent>([
        () => find(Math.floor(random(s) * 80), pick(ITEMS), pick(LEVELS), pick([7, 7, 7, 99])),
        () => ({ type: 'find', find: { id: `7:hall:${pick(MATERIALS)}-${Math.floor(random(s) * 60)}`, item: pick(MATERIALS), n: 1 + Math.floor(random(s) * 9) } }),
        () => ({ type: 'seen', id: any }),
        () => ({ type: 'equip', id: any }),
        () => ({ type: 'takeOff', place: pick(PLACES) } as ProfileEvent),
        () => ({ type: 'dismantle', ids: random(s) < 0.5 ? [any] : p.carried.filter(() => random(s) < 0.2).map((t) => t.id) }),
        () => ({ type: 'temper', id: any, to: pick(LEVELS) }),
        () => ({ type: 'temper', id: any, to: nextTemper(thingOf(p, any)!)?.to ?? 5 }),
        () => ({ type: 'heart' }),
        () => ({ type: 'camp' }),
        () => (random(s) < 0.4 ? { type: pick(['leave', 'end'] as const) } : { type: pick(['begin', 'enter'] as const), dive: dive(7) }),
      ])()
      // Frozen, so changing a profile in place would throw.
      for (const o of [p, p.worn, p.carried, p.now, diveOf(p)?.found, ...everyThing(p)]) Object.freeze(o)
      const next = apply(p, event)
      const [had, has] = [everyThing(p), everyThing(next)]
      assert.equal(new Set(has.map((t) => t.id)).size, has.length, 'every number once')
      assert.ok(has.every((t) => t.id < next.made) && HANDS.every((hand) => next.worn[hand]) && PLACES.every((place: Place) => !next.worn[place] || placeOf(next.worn[place]!.kind) === place))
      assert.ok(MATERIALS.every((m) => next[m] >= 0))
      const more = has.length - had.length
      if (event.type === 'dismantle') {
        const back = had.filter((t) => !has.some((h) => h.id === t.id)).map(givesBack)
        for (const m of MATERIALS) assert.equal(next[m] - p[m], back.reduce((n, c) => n + (c[m] ?? 0), 0))
      } else {
        assert.equal(more, event.type === 'find' && next !== p && !isHaul(event.find) ? 1 : 0, event.type)
        for (const t of had) assert.ok(has.find((h) => h.id === t.id)!.temper >= t.temper, event.type)
      }
      if (event.type === 'temper') {
        const thing = thingOf(p, event.id)
        const step = thing && nextTemper(thing)
        if (step?.to !== event.to || !atCamp(p) || !canPay(p, step.cost)) assert.equal(next, p)
        else assert.deepEqual([thingOf(next, event.id)!.temper, ...MATERIALS.map((m) => p[m] - next[m])], [event.to, ...MATERIALS.map((m) => step.cost[m] ?? 0)])
      } else if (event.type === 'heart') assert.deepEqual([p.cores - next.cores, next.hearts - p.hearts], atCamp(p) && p.cores >= 6 ? [6, 1] : [0, 0])
      p = next
    }
    const found = diveOf(p)?.found ?? []
    assert.equal(new Set(found.map((f) => f.id)).size, found.length)
  }
})

test('beating a region opens the next one, once, and only a dive in it can', () => {
  const p = after({ type: 'beaten' })
  assert.deepEqual(p.open, ['crypt', 'works'])
  refuses(p, { type: 'beaten' })
  const home = apply(p, { type: 'end' })
  assert.deepEqual(home.open, ['crypt', 'works'], 'and it stays open')
  refuses(home, { type: 'beaten' })
  refuses(apply(home, { type: 'begin', dive: { ...dive(8), region: 'works' } }), { type: 'beaten' })
})

test('Thorn, Kestrel and Rook mix freely and leave the starter weapons and abilities alone', () => {
  for (const set of ['thorn', 'kestrel', 'rook'] as const) {
    const p = having(piecesOf(set), 1)
    const { look, arms } = equipped(p)
    assert.deepEqual([arms, armour(p), giftOf(p)], [FIRST_ARMS, 5, null])
    for (const slot of SLOTS) assert.equal(look[slot], slot === 'cloak' ? 'bare' : set)
  }
  const full = everything(3)
  assert.equal(Object.keys(kindsOf(full)).length, ITEMS.length)
  const mixed = from(full, { type: 'equip', id: loose(full, 'helm/rook').id }, { type: 'equip', id: loose(full, 'chest/thorn').id })
  assert.deepEqual([equipped(mixed).look.helm, equipped(mixed).look.chest, armour(mixed)], ['rook', 'thorn', armour(full)])
})
