import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BEFORE, KEY, openSave, read, Save } from '../src/app/save.ts'
import { piecesOf } from '../src/profile/items.ts'
import { apply, newProfile, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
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
const events: ProfileEvent[] = [
  { type: 'begin', dive }, find(0), find(1), { type: 'keep', ids: ['7:hall:0'] }, { type: 'show', items: ['helm/hound'] },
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
  const good = JSON.stringify({ version: 7, profile: newProfile() })
  const bad = ['', '{"version":2,"prof', 'null', good.replace('"version":7', '"version":99'), good.replace('"weapon/worn":1', '"weapon/worn":9'), good.replace('"bag":[]', '"bag":[{}]'), good.replace('"helm":"bare",', ''), good.replace('"ore":0', '"ore":-1'), good.replace('"cores":0,', ''), good.replace('"hearts":0,', ''), good.replace('"taken":[]', '"taken":[-1]'), good.replace('"past":[]', '"past":[{}]'), good.replace('"open":["crypt"]', '"open":["nowhere"]'), good.replace('"region":"crypt"', '"region":"nowhere"')]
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
  assert.deepEqual([s.getItem(KEY), save.keeping, save.profile.dive?.at], ['broken', 'never', dive])
})

test('things from a set that is gone survive a load and a write, and so does everything else when a room is gone', () => {
  const p = newProfile()
  const bag = [{ id: '7:hall:0', item: 'helm/gone' }]
  const s = shelf(JSON.stringify({ version: 2, profile: { ...p, owned: { ...p.owned, 'helm/gone': 3 }, bag, dive: { at: { ...dive, where: { ...dive.where, path: ['gone'] } }, found: bag } } }))
  assert.equal(open(s).profile.dive, null)
  open(s).apply(events[0])
  const now = open(s).profile
  assert.deepEqual([now.owned['helm/gone'], now.bag, now.dive?.at], [3, bag, dive])
})

test('a save from before there were dungeons keeps everything, its dive included', () => {
  const p = apply(newProfile(), find(0))
  for (const at of [null, first]) {
    const s = shelf(JSON.stringify({ version: 1, profile: { ...p, dive: at && { at, found: p.bag } } }))
    assert.deepEqual(open(s).profile, { ...p, dive: at && { at: dive, found: p.bag } })
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
})

test('a save from before there were materials keeps everything, and starts with none', () => {
  const { ore, cores, hearts, stall, ...before } = events.slice(0, 6).reduce(apply, { ...newProfile(), owned: { ...newProfile().owned, 'gun/old': 5 } } as Profile)
  const s = shelf(JSON.stringify({ version: 2, profile: before }))
  assert.deepEqual(open(s).profile, { ...before, ore: 0, cores: 0, hearts: 0, stall })
  const { stall: _, hearts: none, ...third } = { ...newProfile(), ore: 7, cores: 2 }
  assert.deepEqual(open(shelf(JSON.stringify({ version: 3, profile: third }))).profile, { ...third, hearts: 0, stall }, 'nor does one from before there was a trader')
  const { hearts: __, ...fourth } = { ...newProfile(), ore: 1600, cores: 41, owned: { ...newProfile().owned, 'weapon/worn': 4 as const }, stall: { seed: 9, region: 'crypt' as const, taken: [1] } }
  assert.deepEqual(open(shelf(JSON.stringify({ version: 4, profile: fourth }))).profile, { ...fourth, hearts: 0 }, 'nor from before there were hearts')
  assert.equal(s.getItem(`${KEY}.aside.1`), null)
})

test('a save from before there were regions keeps everything, and has the second open if the first was beaten', () => {
  const { open: _, ...before } = { ...newProfile(), ore: 3, dive: { at: dive, found: [] } }
  const hound = Object.fromEntries(piecesOf('hound').map((item) => [item, 1 as const]))
  const { 'cloak/hound': __, ...most } = hound
  const { region: ___, ...at } = dive
  for (const [owned, bag, regions] of [
    [{}, [], ['crypt']], [most, [], ['crypt']], [most, [{ id: '1:a:0', item: 'cloak/hound' }], ['crypt', 'second']], [hound, [], ['crypt', 'second']],
    [{ 'gloves/drake': 2 }, [], ['crypt', 'second']], [{}, [{ id: '1:a:0', item: 'weapon/hookfang' }], ['crypt', 'second']],
  ] as const) {
    const old = { ...before, owned: { ...before.owned, ...owned }, bag, stall: { seed: 4, taken: [2] }, dive: { at, found: [] } }
    assert.deepEqual(read(JSON.stringify({ version: 5, profile: old })), { ...old, open: regions, stall: { seed: 4, region: 'crypt', taken: [2] }, dive: before.dive })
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
    const s = shelf(JSON.stringify({ version: 4, profile: { ...newProfile(), bag: [helm], ore: 2, dive: { at: left, found } } }))
    const { profile } = open(s)
    assert.deepEqual([profile.dive, profile.bag, profile.ore], [null, [helm], 2])
    // Home from a dive that brought ore, so the trader has new wares.
    assert.deepEqual(profile.stall, { seed: 5, region: 'crypt', taken: [] })
    assert.equal(s.getItem(`${KEY}.aside.1`), null)
  }
  const now = JSON.stringify({ version: 4, profile: { ...newProfile(), dive: { at, found: [] } } })
  assert.deepEqual(open(shelf(now)).profile.dive?.at, at, 'and one from this edition goes on')
})

test('where a dive was left is told before the save is read, and nothing is read until that is dealt with', async () => {
  const locks = { request: (_: string, f: () => Promise<never>) => { void f(); return new Promise(() => {}) } } as unknown as LockManager
  const told = async (s: Shelf) => {
    const seen: unknown[] = []
    const save = await openSave(async (left) => { seen.push(left); await null; seen.push('ready') }, s as unknown as Storage, locks)
    return [...seen, save.profile.dive?.at.seed]
  }
  const s = shelf()
  assert.deepEqual(await told(s), [null, 'ready', undefined])
  open(s).apply(events[0])
  assert.deepEqual(await told(s), [dive, 'ready', 7])
  assert.deepEqual(await told(shelf('{"version":2,"prof')), [null, 'ready', undefined])
})

test('without storage or locks the game still has a profile, and nothing is written', async () => {
  const s = shelf()
  const refused = { request: () => Promise.reject(new DOMException('no', 'SecurityError')) } as unknown as LockManager
  for (const save of [new Save(null), await openSave(undefined, s as unknown as Storage, refused)]) {
    save.apply(events[0])
    assert.deepEqual([save.keeping, save.profile.dive?.at, s.getItem(KEY)], ['never', dive, null])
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
