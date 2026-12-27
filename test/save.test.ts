import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHOSEN, KEY, openSave, read, Save, SLOTS } from '../src/app/save.ts'
import { piecesOf } from '../src/profile/items.ts'
import { apply, diveOf, type Find, type Haul, kindsOf, newProfile, type Profile, type ProfileEvent, thingOf } from '../src/profile/profile.ts'
import type { Level } from '../src/render/gear/look.ts'
import { begin } from '../src/sim/dive.ts'
import { defaultTune } from '../src/sim/tune.ts'

/** Browser storage with a limited number of characters. */
class Shelf {
  room = Infinity
  all = new Map<string, string>()
  getItem(k: string) { return this.all.get(k) ?? null }
  removeItem(k: string) { this.all.delete(k) }
  setItem(k: string, v: string) {
    const others = [...this.all].reduce((n, [key, text]) => (key === k ? n : n + text.length), 0)
    if (others + v.length > this.room) throw new DOMException('full', 'QuotaExceededError')
    this.all.set(k, v)
  }
}
const shelf = (saved?: string) => {
  const s = new Shelf()
  s.setItem('husk.settings', '{"rows":540}')
  if (saved !== undefined) s.setItem(KEY, saved)
  return s
}
const open = (s: Shelf) => new Save(s as unknown as Storage)
const dive = begin('rooms', 7, defaultTune())
const find = (n: number): ProfileEvent => ({ type: 'find', find: { id: `7:hall:${n}`, item: 'helm/hound' } })
/** What someone had in versions 2 to 7: a temper for each kind, a bag, and the dive beside them. */
const before = (owned: Record<string, Level> = {}, bag: readonly Find[] = [], dive: { at: unknown; found: readonly (Find | Haul)[] } | null = null) => ({
  owned: { 'weapon/worn': 1, 'gun/old': 1, ...owned } as Record<string, Level>, bag, dive, ore: 0, cores: 0, hearts: 0, past: [] as Profile['past'], stall: newProfile().stall, open: newProfile().open,
  shown: { helm: 'bare', chest: 'bare', gloves: 'bare', legs: 'bare', boots: 'bare', cloak: 'bare', weapon: 'worn', gun: 'old' }, gift: null,
})
/** Everything in a profile, as "helm/hound 2", with a star before what is worn. */
const things = (p: Profile) => [...Object.values(p.worn).flatMap((t) => (t ? [`*${t.kind} ${t.temper}`] : [])), ...p.carried.map((t) => `${t.kind} ${t.temper}`)].sort()
const events: ProfileEvent[] = [
  { type: 'begin', dive }, find(0), find(1), { type: 'seen', id: 2 }, { type: 'equip', id: 3 }, { type: 'takeOff', place: 'helm' }, { type: 'dismantle', ids: [3] },
  { type: 'enter', dive: { ...dive, where: { kind: 'delve', path: ['way-in', 'first-crowd'], kept: null }, hp: 40 } }, { type: 'end' },
]
/** The same dive as version 1 wrote it. */
const { grade: _, where, ...rest } = dive
const first = { ...rest, path: where.path }


test('loading gives the profile that was saved, after every event', () => {
  const s = shelf()
  const save = open(s)
  assert.deepEqual([save.profile, s.getItem(KEY)], [newProfile(), null])
  for (const e of events) {
    save.apply(e)
    assert.deepEqual([open(s).profile, save.keeping], [save.profile, 'saved'])
  }
  assert.equal(s.getItem('husk.settings'), '{"rows":540}')
})

test('a save that cannot be read is set aside, and each one is kept', () => {
  const good = JSON.stringify({ version: 9, profile: newProfile() })
  const bad = ['', '{"version":2,"prof', 'null', good.replace('"version":9', '"version":99'), good.replace('"kind":"weapon/worn","temper":1', '"kind":"weapon/worn","temper":9'), good.replace('"carried":[]', '"carried":[{}]'), good.replace('"id":1', '"id":0'), good.replace('"id":1', '"id":2'), good.replace('"weapon":{"id":0,"kind":"weapon/worn","temper":1}', '"weapon":null'), good.replace('"kind":"gun/old"', '"kind":"helm/hound"'), good.replace('"now":{"kind":"away"}', '"now":{"kind":"lost"}'), good.replace('"helm":null,', ''), good.replace('"ore":0', '"ore":-1'), good.replace('"cores":0,', ''), good.replace('"scrap":0,', ''), good.replace('"taken":[]', '"taken":[-1]'), good.replace('"past":[]', '"past":[{}]'), good.replace('"open":["crypt"]', '"open":["nowhere"]'), good.replace('"region":"crypt"', '"region":"nowhere"')]
  const s = shelf()
  for (const [i, text] of bad.entries()) {
    assert.notEqual(text, good)
    assert.equal(read(text), null, text)
    s.setItem(KEY, text)
    const save = open(s)
    assert.deepEqual(save.profile, newProfile())
    save.apply(events[0])
    assert.equal(save.keeping, 'saved')
    for (let n = 0; n <= i; n++) assert.equal(s.getItem(`${KEY}.aside.${n + 1}`), bad[n])
  }
})

test('with no room to set it aside, a save that cannot be read is left alone', () => {
  const s = shelf('broken')
  s.room = 20
  const save = open(s)
  s.room = Infinity
  save.apply(events[0])
  assert.deepEqual([s.getItem(KEY), save.keeping, diveOf(save.profile)?.at], ['broken', 'never', dive])
})

test('things from a set that is gone survive a load and a write, and so does everything else when a room is gone', () => {
  const bag = [{ id: '7:hall:0', item: 'chest/gone' }] as unknown as Find[]
  const s = shelf(JSON.stringify({ version: 2, profile: before({ 'helm/gone': 3 }, bag, { at: { ...dive, where: { ...dive.where, path: ['gone'] } }, found: bag }) }))
  assert.equal(diveOf(open(s).profile), null)
  open(s).apply(events[0])
  const now = open(s).profile
  assert.deepEqual([things(now), now.worn.chest, diveOf(now)?.at], [['*gun/old 1', '*weapon/worn 1', 'chest/gone 1', 'helm/gone 3'], null, dive])
})

test('a save from before there were dungeons keeps everything, its dive included', () => {
  const { find: helm } = find(0) as { find: Find }
  const { ore, cores, hearts, stall, past, open: _, ...oldest } = before({}, [helm])
  for (const at of [null, first]) {
    const s = shelf(JSON.stringify({ version: 1, profile: { ...oldest, dive: at && { at, found: [helm] } } }))
    const p = open(s).profile
    assert.deepEqual([things(p), p.now], [['*gun/old 1', '*helm/hound 1', '*weapon/worn 1'], at ? { kind: 'dive', at: dive, found: [helm] } : { kind: 'away' }])
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
})

test('a save from before there were materials, a trader or hearts keeps everything, and starts with none', () => {
  const { ore, cores, hearts, stall, past, open: _, ...second } = before({ 'gun/old': 5 })
  const two = open(shelf(JSON.stringify({ version: 2, profile: second }))).profile
  assert.deepEqual([two.worn.gun.temper, two.ore, two.cores, two.scrap], [5, 0, 0, 0])
  const three = open(shelf(JSON.stringify({ version: 3, profile: { ...second, ore: 7, cores: 2 } }))).profile
  assert.deepEqual([three.ore, three.cores, three.stall], [7, 2, newProfile().stall])
  const four = open(shelf(JSON.stringify({ version: 4, profile: { ...second, ore: 1600, cores: 41, stall: { seed: 9, taken: [1] } } }))).profile
  assert.deepEqual([four.ore, four.cores, four.stall], [1600, 41, { seed: 9, region: 'crypt', taken: [1] }])
})

test('a save from before there were regions has the second open if the first was beaten', () => {
  const hound = Object.fromEntries(piecesOf('hound').map((item) => [item, 1 as const]))
  const { 'cloak/hound': __, ...most } = hound
  const { region: ___, ...at } = dive
  for (const [owned, bag, regions] of [
    [{}, [], ['crypt']], [most, [], ['crypt']], [most, [{ id: '1:a:0', item: 'cloak/hound' }], ['crypt', 'works']], [hound, [], ['crypt', 'works']],
    [{ 'gloves/drake': 2 }, [], ['crypt', 'works']], [{}, [{ id: '1:a:0', item: 'weapon/hookfang' }], ['crypt', 'works']],
  ] as const) {
    const { open: _, past, ...fifth } = before(owned, bag as readonly Find[], { at, found: [] })
    const now = read(JSON.stringify({ version: 5, profile: { ...fifth, ore: 3, stall: { seed: 4, taken: [2] } } }))!
    assert.deepEqual([kindsOf(now), now.ore, now.open, now.stall, now.now], [{ ...fifth.owned, ...Object.fromEntries(bag.map((f) => [f.item, 1])) }, 3, regions, { seed: 4, region: 'crypt', taken: [2] }, { kind: 'dive', at: dive, found: [] }])
  }
})

test('when storage fills up the last save stays, and the next change writes everything', () => {
  const s = shelf()
  const save = open(s)
  save.apply(events[0])
  const last = s.getItem(KEY)
  s.room = 0
  save.apply(events[1])
  assert.deepEqual([save.keeping, s.getItem(KEY)], ['behind', last])
  s.room = Infinity
  save.apply(events[2])
  assert.deepEqual([save.keeping, open(s).profile], ['saved', save.profile])
})

test('a dive from an edition whose places are gone ends as if it was given up, with everything found kept', () => {
  const at = begin('delve', 5, defaultTune())
  const old = { ...at, hp: 40, where: { kind: 'delve' as const, path: ['delve-1'], kept: { at: { x: 1, z: 2 }, clear: [0, 19], orbs: [], lying: [{ n: 3, x: 0, z: 0 }] } } }
  const found = [{ id: '5:delve-1:0', item: 'helm/hound' }, { id: '5:delve-1:ore-0', item: 'ore', n: 2 }]
  const [helm] = found
  const deep = { ...old, where: { ...old.where, kind: 'dungeon' as const, path: ['delve-1-low-1'], above: { path: old.where.path, kept: old.where.kept } } }
  for (const left of [old, deep]) {
    const s = shelf(JSON.stringify({ version: 4, profile: { ...before({}, [helm] as Find[], { at: left, found: found as Find[] }), ore: 2 } }))
    const { profile } = open(s)
    assert.deepEqual([profile.now.kind, profile.worn.helm?.kind, profile.ore], ['away', 'helm/hound', 2])
    // Home from a dive that brought ore, so the trader has new wares.
    assert.deepEqual(profile.stall, { seed: 5, region: 'crypt', taken: [] })
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
  const now = JSON.stringify({ version: 4, profile: before({}, [], { at, found: [] }) })
  assert.deepEqual(diveOf(open(shelf(now)).profile)?.at, at, 'and one from this edition goes on')
})

test('where a dive was left is told before the save is read, and nothing is read until that is dealt with', async () => {
  const locks = { request: (_: string, f: () => Promise<never>) => { void f(); return new Promise(() => {}) } } as unknown as LockManager
  const told = async (s: Shelf) => {
    const seen: unknown[] = []
    const save = await openSave(async (left) => { seen.push(left); await null; seen.push('ready') }, s as unknown as Storage, locks)
    return [...seen, diveOf(save.profile)?.at.seed]
  }
  const s = shelf()
  assert.deepEqual(await told(s), [null, 'ready', undefined])
  open(s).apply(events[0])
  assert.deepEqual(await told(s), [dive, 'ready', 7])
  assert.deepEqual(await told(shelf(JSON.stringify({ version: 7, profile: before({}, [], { at: dive, found: [] }) }))), [dive, 'ready', 7], 'and so it is in a save with a bag')
  assert.deepEqual(await told(shelf('{"version":2,"prof')), [null, 'ready', undefined])
})

test('without storage or locks the game still has a profile, and nothing is written', async () => {
  const s = shelf()
  const refused = { request: () => Promise.reject(new DOMException('no', 'SecurityError')) } as unknown as LockManager
  for (const save of [new Save(null), await openSave(undefined, s as unknown as Storage, refused)]) {
    save.apply(events[0])
    assert.deepEqual([save.keeping, diveOf(save.profile)?.at, s.getItem(KEY)], ['never', dive, null])
  }
})

test('several games are kept side by side, and playing one leaves the others as they are', () => {
  const s = shelf()
  const first = open(s)
  assert.deepEqual([first.all, first.free], [[], 0], 'nothing is written for somebody who has done nothing')
  for (const e of events) first.apply(e)
  assert.deepEqual([first.all.map((k) => [k.slot, k.current]), first.free], [[[0, true]], 1])
  const kept = s.getItem(KEY)
  assert.ok(first.choose(first.free!))
  // As the page does while it is on its way out.
  first.apply(find(5))
  assert.equal(s.getItem(KEY), kept, 'the one that is left writes nothing more')
  const second = open(s)
  assert.deepEqual([second.profile, second.free, second.all.map((k) => k.slot)], [newProfile(), 1, [0]])
  second.apply(events[0])
  assert.equal(s.getItem(KEY), kept)
  assert.deepEqual(second.all.map((k) => [k.slot, k.current]), [[1, true], [0, false]], 'the one that is played comes first')
  assert.ok(second.choose(0))
  assert.deepEqual(open(s).profile, read(kept!))
})

test('there are only so many places, and one that cannot be read is never written over', () => {
  const s = shelf()
  open(s).apply(events[0])
  for (const slot of [1, 2, 3]) { assert.equal(open(s).free, slot); open(s).choose(slot); open(s).apply(events[0]) }
  assert.deepEqual([open(s).free, open(s).all.length], [null, 4])
  s.setItem(SLOTS[2], 'broken')
  assert.deepEqual([open(s).free, open(s).all.map((k) => k.slot).sort()], [null, [0, 1, 3]])
})

test('a game that is deleted is gone, and the next one is played if it was this one', () => {
  const s = shelf()
  open(s).apply(events[0])
  open(s).choose(1)
  open(s).apply(events[0])
  open(s).apply(find(1))
  const two = open(s)
  assert.equal(two.remove(0), false, 'the page can stay')
  assert.deepEqual([s.getItem(KEY), two.free], [null, 0])
  two.choose(0)
  open(s).apply(events[0])
  const one = open(s)
  assert.equal(one.remove(0), true)
  one.apply(find(2))
  assert.deepEqual([s.getItem(KEY), s.getItem(CHOSEN)], [null, '1'], 'and nothing of it is written again')
  assert.equal(diveOf(open(s).profile)!.found.length, 1)
  open(s).remove(1)
  assert.deepEqual([open(s).all, open(s).profile], [[], newProfile()])
})

test('nothing is changed to when there is no room to say so, or nothing is kept', () => {
  const s = shelf()
  open(s).apply(events[0])
  s.room = [...s.all.values()].join('').length
  assert.ok(!open(s).choose(1))
  assert.equal(s.getItem(CHOSEN), null)
  const none = new Save(null)
  assert.deepEqual([none.choose(1), none.free, none.all], [false, null, []])
})

test('a save closed in the camp opens away from it, so nothing is tempered from the title', () => {
  const s = shelf()
  const save = open(s)
  save.apply({ type: 'camp' })
  assert.equal(save.profile.now.kind, 'camp')
  assert.deepEqual(open(s).profile, { ...save.profile, now: { kind: 'away' } })
})

/** A version 7 save as that version wrote it: in the middle of a dive, with a bag of copies, some with a temper of their own, and what was kept from it before. */
const SEVEN = '{"version":7,"profile":{"owned":{"weapon/worn":3,"gun/old":1,"helm/leather":2,"chest/leather":1,"gun/scent":2},"bag":[{"id":"7:hall:1","item":"helm/leather"},{"id":"7:hall:2","item":"boots/leather"},{"id":"7:hall:3","item":"chest/leather"},{"id":"7:hall:4","item":"chest/leather","temper":3},{"id":"7:hall:5","item":"boots/leather"},{"id":"7:hall:6","item":"boots/leather"},{"id":"7:hall:7","item":"helm/hound","temper":2},{"id":"7:hall:8","item":"helm/hound"}],"ore":31,"cores":4,"hearts":1,"shown":{"helm":"leather","chest":"leather","gloves":"bare","legs":"bare","boots":"bare","cloak":"bare","weapon":"worn","gun":"scent"},"gift":null,"dive":{"at":DIVE,"found":[{"id":"7:hall:0","item":"gun/scent"},{"id":"7:hall:ore-0","item":"ore","n":6},{"id":"7:hall:1","item":"helm/leather"},{"id":"7:hall:2","item":"boots/leather"},{"id":"7:hall:3","item":"chest/leather"},{"id":"7:hall:4","item":"chest/leather","temper":3},{"id":"7:hall:5","item":"boots/leather"},{"id":"7:hall:6","item":"boots/leather"},{"id":"7:hall:7","item":"helm/hound","temper":2},{"id":"7:hall:8","item":"helm/hound"}]},"past":[{"seed":3,"found":[{"id":"3:hall:0","item":"helm/leather"}]}],"stall":{"seed":3,"region":"crypt","taken":[1]},"open":["crypt"]}}'
test('a save with a bag gives every single thing in it, and the best of them are worn', () => {
  const p = open(shelf(SEVEN.replace('DIVE', JSON.stringify(dive)))).profile
  assert.deepEqual(things(p), [
    // The snout at 2 protects more than the Leather helm, and nothing else is as good as what fights the same way in each hand.
    '*boots/leather 1', '*chest/leather 3', '*gun/scent 2', '*helm/hound 2', '*weapon/worn 3',
    'boots/leather 1', 'boots/leather 1', 'chest/leather 1', 'chest/leather 1', 'gun/old 1', 'helm/hound 1', 'helm/leather 1', 'helm/leather 2',
  ])
  assert.deepEqual([p.made, p.ore, p.scrap, p.cores, p.past.length, p.stall], [15, 31, 0, 4 + 6, 1, { seed: 3, region: 'crypt', taken: [1] }], 'nothing melts')
  assert.equal([...p.carried, ...Object.values(p.worn)].filter((t) => t?.fresh).length, 8, 'and what was in the bag is new')
  const { at, found } = diveOf(p)!
  assert.deepEqual([at, found.length], [dive, 10])
  for (const { id, item } of found) assert.equal(apply(p, { type: 'find', find: { id, item } as Find }), p, 'and none of it can be found again')
})

test('hands keep what they held in an older save, unless something stronger fights the same way', () => {
  const worn = (owned: Record<string, Level>, weapon: string, gun: string) => { const old = before(owned); const p = read(JSON.stringify({ version: 7, profile: { ...old, shown: { ...old.shown, weapon, gun } } }))!; return [p.worn.weapon.kind, p.worn.gun.kind] }
  assert.deepEqual(worn({ 'weapon/houndstooth': 5 }, 'worn', 'old'), ['weapon/worn', 'gun/old'], 'a heavy sword is another way to fight')
  assert.deepEqual(worn({ 'weapon/houndstooth': 1, 'weapon/worn': 5 }, 'houndstooth', 'old'), ['weapon/houndstooth', 'gun/old'])
  // One whose hands held something that is gone.
  assert.deepEqual(worn({}, 'gone', 'gone'), ['weapon/worn', 'gun/old'])
  const p = read(JSON.stringify({ version: 7, profile: { ...before(), owned: {} } }))!
  assert.deepEqual([things(p), thingOf(p, p.worn.weapon.id)], [['*gun/old 1', '*weapon/worn 1'], p.worn.weapon])
})

test('a save from before there was a teacher knows every heavy attack there was, and uses the one its sword came with', () => {
  const nine = (weapon: string) => {
    const { known: _, chosen: __, trophies: ___, ...p } = newProfile()
    return read(JSON.stringify({ version: 9, profile: { ...p, ore: 30, worn: { ...p.worn, weapon: { id: 0, kind: weapon, temper: 3 } } } }))!
  }
  const p = nine('weapon/hookfang')
  assert.deepEqual([p.known, p.chosen, p.trophies, p.ore], [{ line: 1, undertow: 1, wings: 1, upheaval: 1 }, { sword: 'undertow', heavy: 'upheaval', spell: null }, 2, 30])
  assert.deepEqual(['weapon/oathbreaker', 'weapon/houndstooth', 'weapon/worn'].map((w) => nine(w).chosen.sword), ['wings', 'line', 'line'])
  assert.deepEqual(read(JSON.stringify({ version: 10, profile: p })), p)
  assert.equal(read(JSON.stringify({ version: 10, profile: { ...p, known: { line: 4 } } })), null, 'and there is no fourth level')
})

test('hearts become six core fragments each, and one that was found can not be found again', () => {
  const heart = (seed: number, id: string) => ({ id: `${seed}:${id}`, item: 'hearts', n: 1 })
  const eight = (over: object) => read(JSON.stringify({ version: 8, profile: { ...newProfile(), cores: 5, hearts: 2, ...over } }))
  const p = eight({ now: { kind: 'dive', at: dive, found: [heart(7, 'last-hall:hearts-3'), { id: '7:hall:cores-3', item: 'cores', n: 1 }] }, past: [{ seed: 3, found: [heart(3, 'high-4:0')] }] })!
  assert.equal(p.cores, 5 + 12)
  assert.ok(!('hearts' in p))
  assert.deepEqual(diveOf(p)!.found, [{ id: '7:last-hall:prize-3', item: 'cores', n: 6 }, { id: '7:hall:cores-3', item: 'cores', n: 1 }])
  assert.deepEqual(p.past, [{ seed: 3, found: [{ id: '3:high-4:0', item: 'cores', n: 6 }] }], 'a dungeon has its prize in the same place')
  assert.equal(apply(p, { type: 'find', find: { id: '7:last-hall:prize-3', item: 'cores', n: 6 } }), p)
  assert.equal(eight({ hearts: 0 })!.cores, 5)
  assert.equal(eight({ hearts: undefined }), null, 'and one without a count of them is not from that version')
})

test('a dive from before there were floors goes on where its place is still there', () => {
  const { floor: _, ...at } = begin('rooms', 7, defaultTune())
  const old = { ...newProfile(), now: { kind: 'dive', at, found: [] } }
  assert.equal(diveOf(open(shelf(JSON.stringify({ version: 10, profile: old }))).profile)?.at.floor, 0)
})

test('a save from before there were splinters has none of them and loses nothing', () => {
  const { splinters: _, ...old } = { ...newProfile(), cores: 7, trophies: 3 }
  const p = open(shelf(JSON.stringify({ version: 11, profile: old }))).profile
  assert.deepEqual([p.splinters, p.cores, p.trophies], [0, 7, 3])
})
