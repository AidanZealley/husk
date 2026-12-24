import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KEY, openSave, read, Save } from '../src/app/save.ts'
import { newProfile, type ProfileEvent } from '../src/profile/profile.ts'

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
const helm: ProfileEvent = { type: 'find', id: '7:hall:0', found: { set: 'cinder', slot: 'helm', temper: 2 } }
const events: ProfileEvent[] = [
  helm, { type: 'find', id: '7:hall:1', found: { set: 'cinder', slot: 'helm', temper: 1 } }, { type: 'find', id: '7:hall:2', found: { ore: 9 } },
  { type: 'wear', id: '7:hall:0' }, { type: 'show', slot: 'helm', set: 'cinder' }, { type: 'temper', id: '7:hall:0', spend: '7:hall:1' },
]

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
  const good = JSON.stringify({ version: 1, profile: newProfile() })
  const bad = ['', '{"version":1,"prof', 'null', good.replace('"version":1', '"version":2'), good.replace('"temper":1', '"temper":9'), good.replace('"ore":0', '"ore":null'), good.replace('"helm":"start:helm"', '"helm":"lost"')]
  const s = shelf()
  for (const [i, text] of bad.entries()) {
    assert.notEqual(text, good)
    assert.equal(read(text), null, text)
    s.setItem(KEY, text)
    const save = open(s)
    assert.deepEqual(save.profile, newProfile())
    save.apply(helm)
    assert.equal(save.keeping, 'saved')
    for (let n = 0; n <= i; n++) assert.equal(s.getItem(`${KEY}.aside.${n + 1}`), bad[n])
  }
})

test('with no room to set it aside, a save that cannot be read is left alone', () => {
  const s = shelf('broken')
  s.room = 20
  const save = open(s)
  s.room = Infinity
  save.apply(helm)
  assert.deepEqual([s.getItem(KEY), save.keeping, save.profile.finds['7:hall:0']], ['broken', 'never', helm.found])
})

test('an item from a set that is gone survives a load and a write', () => {
  const p = newProfile()
  const s = shelf(JSON.stringify({ version: 1, profile: { ...p, finds: { ...p.finds, x: { set: 'gone', slot: 'helm', temper: 3 } }, worn: { ...p.worn, helm: 'x' } } }))
  open(s).apply(helm)
  const { finds, worn } = open(s).profile
  assert.deepEqual([finds.x, worn.helm], [{ set: 'gone', slot: 'helm', temper: 3 }, 'x'])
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

test('without storage or locks the game still has a profile, and nothing is written', async () => {
  const s = shelf()
  const refused = { request: () => Promise.reject(new DOMException('no', 'SecurityError')) } as unknown as LockManager
  for (const save of [new Save(null), await openSave(s as unknown as Storage, refused)]) {
    save.apply(helm)
    assert.deepEqual([save.keeping, save.profile.finds['7:hall:0'], s.getItem(KEY)], ['never', helm.found, null])
  }
})
