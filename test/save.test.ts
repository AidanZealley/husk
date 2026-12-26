import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BEFORE, KEY, openSave, read, Save } from '../src/app/save.ts'
import { piecesOf } from '../src/profile/items.ts'
import { apply, diveOf, type Find, type Haul, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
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
/** The same profile as versions 2 to 7 wrote it, with a bag, and with the dive beside it. */
const before = ({ now, fresh, ...rest }: Profile, bag: readonly Find[] = [], dive: { at: unknown; found: readonly (Find | Haul)[] } | null = null) => ({ ...rest, bag, dive })
const events: ProfileEvent[] = [
  { type: 'begin', dive }, find(0), find(1), { type: 'seen', item: 'helm/hound' }, { type: 'show', items: ['helm/hound'] },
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
  const good = JSON.stringify({ version: 8, profile: newProfile() })
  const bad = ['', '{"version":2,"prof', 'null', good.replace('"version":8', '"version":99'), good.replace('"weapon/worn":1', '"weapon/worn":9'), good.replace('"fresh":[]', '"fresh":[{}]'), good.replace('"now":{"kind":"away"}', '"now":{"kind":"lost"}'), good.replace('"helm":"bare",', ''), good.replace('"ore":0', '"ore":-1'), good.replace('"cores":0,', ''), good.replace('"hearts":0,', ''), good.replace('"taken":[]', '"taken":[-1]'), good.replace('"past":[]', '"past":[{}]'), good.replace('"open":["crypt"]', '"open":["nowhere"]'), good.replace('"region":"crypt"', '"region":"nowhere"')]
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
  const p = newProfile()
  const bag = [{ id: '7:hall:0', item: 'chest/gone' }] as unknown as Find[]
  const s = shelf(JSON.stringify({ version: 2, profile: before({ ...p, owned: { ...p.owned, 'helm/gone': 3 } }, bag, { at: { ...dive, where: { ...dive.where, path: ['gone'] } }, found: bag }) }))
  assert.equal(diveOf(open(s).profile), null)
  open(s).apply(events[0])
  const now = open(s).profile
  assert.deepEqual([now.owned['helm/gone'], now.owned['chest/gone'], now.shown.chest, diveOf(now)?.at], [3, 1, 'bare', dive])
})

test('a save from before there were dungeons keeps everything, its dive included', () => {
  const p = [events[0], find(0)].reduce(apply, newProfile())
  const { find: helm } = find(0) as { find: Find }
  for (const at of [null, first]) {
    const s = shelf(JSON.stringify({ version: 1, profile: before(newProfile(), [helm], at && { at, found: [helm] }) }))
    assert.deepEqual(open(s).profile, at ? p : { ...p, now: { kind: 'away' } })
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
})

test('a save from before there were materials keeps everything, and starts with none', () => {
  const p = events.slice(0, 4).reduce(apply, { ...newProfile(), owned: { ...newProfile().owned, 'gun/old': 5 } } as Profile)
  const { ore, cores, hearts, stall, ...second } = before(p, [], { at: dive, found: diveOf(p)!.found })
  const s = shelf(JSON.stringify({ version: 2, profile: second }))
  assert.deepEqual(open(s).profile, p)
  const rich = { ...newProfile(), ore: 7, cores: 2 }
  const { stall: _, hearts: none, ...third } = before(rich)
  assert.deepEqual(open(shelf(JSON.stringify({ version: 3, profile: third }))).profile, rich, 'nor does one from before there was a trader')
  const richer = { ...newProfile(), ore: 1600, cores: 41, owned: { ...newProfile().owned, 'weapon/worn': 4 as const }, stall: { seed: 9, region: 'crypt' as const, taken: [1] } }
  const { hearts: __, ...fourth } = before(richer)
  assert.deepEqual(open(shelf(JSON.stringify({ version: 4, profile: fourth }))).profile, richer, 'nor from before there were hearts')
  assert.equal(s.getItem(`${KEY}.aside.1`), null)
})

test('a save from before there were regions keeps everything, and has the second open if the first was beaten', () => {
  const { open: _, ...fifth } = before({ ...newProfile(), ore: 3 })
  const hound = Object.fromEntries(piecesOf('hound').map((item) => [item, 1 as const]))
  const { 'cloak/hound': __, ...most } = hound
  const { region: ___, ...at } = dive
  for (const [owned, bag, regions] of [
    [{}, [], ['crypt']], [most, [], ['crypt']], [most, [{ id: '1:a:0', item: 'cloak/hound' }], ['crypt', 'works']], [hound, [], ['crypt', 'works']],
    [{ 'gloves/drake': 2 }, [], ['crypt', 'works']], [{}, [{ id: '1:a:0', item: 'weapon/hookfang' }], ['crypt', 'works']],
  ] as const) {
    const old = { ...fifth, owned: { ...fifth.owned, ...owned }, bag, stall: { seed: 4, taken: [2] }, dive: { at, found: [] } }
    const now = read(JSON.stringify({ version: 5, profile: old }))!
    assert.deepEqual([now.owned, now.ore, now.open, now.stall, now.now], [{ ...old.owned, ...Object.fromEntries(bag.map((f) => [f.item, 1])) }, 3, regions, { seed: 4, region: 'crypt', taken: [2] }, { kind: 'dive', at: dive, found: [] }])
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
    const s = shelf(JSON.stringify({ version: 4, profile: before({ ...newProfile(), ore: 2 }, [helm] as Find[], { at: left, found: found as Find[] }) }))
    const { profile } = open(s)
    assert.deepEqual([profile.now.kind, profile.owned['helm/hound'], profile.ore], ['away', 1, 2])
    // Home from a dive that brought ore, so the trader has new wares.
    assert.deepEqual(profile.stall, { seed: 5, region: 'crypt', taken: [] })
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
  const now = JSON.stringify({ version: 4, profile: before(newProfile(), [], { at, found: [] }) })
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
  assert.deepEqual(await told(shelf(JSON.stringify({ version: 7, profile: before(newProfile(), [], { at: dive, found: [] }) }))), [dive, 'ready', 7], 'and so it is in a save with a bag')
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

test('starting over sets the character aside, and it can come back', () => {
  const s = shelf()
  const save = open(s)
  for (const e of events) save.apply(e)
  const old = save.profile
  assert.ok(!save.before)
  assert.ok(save.startOver())
  assert.deepEqual(open(s).profile, newProfile())
  assert.ok(save.before)
  assert.ok(save.startOver(true))
  assert.deepEqual(open(s).profile, old)
  assert.deepEqual(read(s.getItem(BEFORE)!), newProfile())
})

test('starting over changes nothing when there is no room for it, or nothing is kept', () => {
  const s = shelf()
  const save = open(s)
  for (const e of events) save.apply(e)
  const was = s.getItem(KEY)
  s.room = [...s.all.values()].join('').length + 10
  assert.ok(!save.startOver())
  assert.equal(s.getItem(KEY), was)
  assert.equal(s.getItem(BEFORE), null)
  assert.ok(!new Save(null).startOver())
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
test('a bag full of copies is kept in the order it was found, and nothing in it is lost', () => {
  const p = open(shelf(SEVEN.replace('DIVE', JSON.stringify(dive)))).profile
  // The helm melts. The boots are new, then raised, then melt. The chest is raised by a copy, and then by one that is further on, which leaves two to melt. The snout stays at 2 and its copy melts.
  assert.deepEqual(p.owned, { 'weapon/worn': 3, 'gun/old': 1, 'helm/leather': 2, 'chest/leather': 3, 'gun/scent': 2, 'boots/leather': 2, 'helm/hound': 2 })
  assert.deepEqual([p.ore, p.cores, p.hearts], [31 + 10 + 20 + 10 + 10, 4, 1])
  assert.deepEqual(p.shown, { helm: 'leather', chest: 'leather', gloves: 'bare', legs: 'bare', boots: 'leather', cloak: 'bare', weapon: 'worn', gun: 'scent' }, 'only a bare place is filled')
  assert.deepEqual(p.fresh, ['boots/leather', 'helm/hound'])
  const { at, found } = diveOf(p)!
  assert.deepEqual(at, dive)
  assert.deepEqual(found.map((f) => ('gain' in f ? f.gain : null)), [null, null, { from: 2, to: 2, ore: 10 }, { from: 0, to: 1, ore: 0 }, { from: 1, to: 2, ore: 0 }, { from: 2, to: 3, ore: 20 }, { from: 1, to: 2, ore: 0 }, { from: 2, to: 2, ore: 10 }, { from: 0, to: 2, ore: 0 }, { from: 2, to: 2, ore: 10 }])
  assert.deepEqual([p.past.length, p.stall], [1, { seed: 3, region: 'crypt', taken: [1] }])
  for (const { id, item } of found) assert.equal(apply(p, { type: 'find', find: { id, item } as Find }), p, 'and none of it can be found again')
})
