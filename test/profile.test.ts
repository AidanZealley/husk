import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apply, equipped, findId, ITEM_SLOTS, type Item, itemsOf, might, newProfile, ownsLook, type Profile, type ProfileEvent } from '../src/profile/profile.ts'
import { BUILT, type BuiltId } from '../src/render/gear/catalogue.ts'
import { type Level, LEVELS, PLAIN } from '../src/render/gear/look.ts'
import { random } from '../src/sim/math.ts'
import { STARTER } from '../src/sim/weapons.ts'

const item = (set: BuiltId, slot: Item['slot'], temper: Level = 1) => ({ set, slot, temper })
const find = (id: string, found: ReturnType<typeof item> | { ore: number }): ProfileEvent => ({ type: 'find', id, found })
const after = (...events: ProfileEvent[]) => events.reduce(apply, newProfile())
/** Checks that an event is refused. */
const refuses = (p: Profile, e: ProfileEvent) => assert.equal(apply(p, e), p)

test('a new player wears the plain outfit', () => {
  assert.deepEqual(equipped(newProfile()), { look: PLAIN, loadout: STARTER })
  assert.equal(might(newProfile()), 0)
})

test('the same find twice changes nothing, even once it is used up', () => {
  const [helm, spare, ore] = [find(findId(7, 'hall', 0), item('cinder', 'helm')), find(findId(7, 'hall', 1), item('cinder', 'helm')), find(findId(7, 'hall', 2), { ore: 5 })]
  const p = after(helm, spare, ore)
  assert.equal(p.ore, 5)
  for (const e of [helm, spare, ore]) refuses(p, e)
  const spent = apply(p, { type: 'temper', id: '7:hall:0', spend: '7:hall:1' })
  assert.equal(itemsOf(spent).filter((i) => i.set === 'cinder').length, 1)
  for (const e of [helm, spare, ore]) refuses(spent, e)
})

test('tempering uses up a duplicate, never one that is worn, better or the last', () => {
  const p = after(find('a', item('cinder', 'helm')), find('b', item('cinder', 'helm')), find('good', item('cinder', 'helm', 3)), find('chest', item('cinder', 'chest')), find('other', item('null', 'helm')))
  const temper = (id: string, spend: string): ProfileEvent => ({ type: 'temper', id, spend })
  assert.deepEqual(apply(p, temper('a', 'b')).finds.a, item('cinder', 'helm', 2))
  for (const spend of ['a', 'good', 'chest', 'other', 'missing']) refuses(p, temper('a', spend))
  refuses(apply(p, { type: 'wear', id: 'b' }), temper('a', 'b'))
  assert.equal(might(apply(p, temper('good', 'a'))), might(p) + 1)
  const top = after(find('a', item('cinder', 'helm', 5)), find('b', item('cinder', 'helm')))
  refuses(top, temper('a', 'b'))
})

test('what is worn decides how the hero looks and fights', () => {
  const p = after(find('hammer', item('bellows', 'weapon', 4)), find('storm', item('stormglass', 'offhand', 2)), { type: 'wear', id: 'hammer' }, { type: 'wear', id: 'storm' })
  const { look, loadout } = equipped(p)
  assert.deepEqual(loadout, { weapon: 'hammer', offhand: 'catalyst' })
  assert.deepEqual([look.arms.hammer, look.arms.catalyst, look.arms.blade, look.helm, look.level], ['bellows', 'stormglass', 'warden', 'warden', 1])
  refuses(p, { type: 'wear', id: 'hammer' })
  refuses(p, { type: 'wear', id: 'missing' })
})

test('the hero is as tempered as the least tempered piece', () => {
  const events = ITEM_SLOTS.flatMap((slot): ProfileEvent[] => [find(slot, item('paradox', slot, slot === 'cloak' ? 3 : 5)), { type: 'wear', id: slot }])
  assert.equal(equipped(after(...events)).look.level, 3)
})

test('the look of any owned piece covers what is worn, and changes nothing else', () => {
  const plain = newProfile()
  refuses(plain, { type: 'show', slot: 'helm', set: 'cinder' })
  const p = after(find('helm', item('cinder', 'helm')), { type: 'show', slot: 'helm', set: 'cinder' })
  assert.equal(equipped(p).look.helm, 'cinder')
  assert.deepEqual([equipped(p).loadout, p.worn], [STARTER, plain.worn])
  refuses(p, { type: 'show', slot: 'chest', set: 'cinder' })
  assert.equal(equipped(apply(p, { type: 'show', slot: 'helm', set: null })).look.helm, 'warden')
})

test('a weapon only takes a look of its own class', () => {
  const p = after(find('blade', item('cinder', 'weapon')), find('hammer', item('bellows', 'weapon')), { type: 'show', slot: 'weapon', set: 'cinder' })
  assert.equal(equipped(p).look.arms.blade, 'cinder')
  const { look, loadout } = equipped(apply(p, { type: 'wear', id: 'hammer' }))
  assert.deepEqual([loadout.weapon, look.arms.hammer], ['hammer', 'bellows'])
})

test('an item from a set that is gone stays, but cannot be worn, shown or tempered', () => {
  const p = newProfile()
  const gone = { set: 'gone', slot: 'weapon', temper: 4 } as const
  const old: Profile = { ...p, finds: { ...p.finds, x: gone, y: gone }, worn: { ...p.worn, weapon: 'x' }, shown: { helm: 'gone' } }
  assert.deepEqual(equipped(old), { look: PLAIN, loadout: STARTER })
  assert.equal(might(old), 0)
  refuses(old, { type: 'wear', id: 'y' })
  refuses(old, { type: 'show', slot: 'weapon', set: 'gone' })
  refuses(old, { type: 'temper', id: 'x', spend: 'y' })
  assert.deepEqual(apply(old, { type: 'wear', id: 'start:weapon' }).finds, old.finds)
})

test('no sequence of events loses a piece, lowers might or takes what is worn', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = { rng: seed }
    const pick = <T>(all: readonly T[]) => all[Math.floor(random(s) * all.length)]
    let p = newProfile()
    let tempered = 0
    for (let i = 0; i < 400; i++) {
      // Few sets and few places, so that duplicates and repeated finds are common.
      const ids = Object.keys(p.finds)
      const sets = BUILT.slice(0, 3)
      const event = pick<() => ProfileEvent>([
        () => find(findId(seed, 'hall', Math.floor(random(s) * 200)), random(s) < 0.2 ? { ore: 3 } : item(pick(sets), pick(ITEM_SLOTS), pick(LEVELS))),
        () => ({ type: 'wear', id: pick(ids) }),
        () => ({ type: 'show', slot: pick(ITEM_SLOTS), set: pick([...sets, null]) }),
        () => {
          const id = pick(ids)
          const same = itemsOf(p).filter((o) => { const i = p.finds[id]; return i !== 'used' && o.set === i.set && o.slot === i.slot })
          return { type: 'temper', id, spend: random(s) < 0.7 && same.length ? pick(same).id : pick(ids) }
        },
      ])()
      // Frozen, so changing a profile in place would throw.
      for (const o of [p, p.finds, p.worn, p.shown]) Object.freeze(o)
      const next = apply(p, event)
      for (const o of itemsOf(p)) assert.ok(ownsLook(next, o.slot, o.set), `${event.type} lost ${o.set} ${o.slot}`)
      assert.ok(might(next) >= might(p), `${event.type} lowered might`)
      for (const slot of ITEM_SLOTS) assert.equal(itemsOf(next).find((o) => o.id === next.worn[slot])?.slot, slot)
      const gone = itemsOf(p).length - itemsOf(next).length
      if (gone > 0) { assert.deepEqual([event.type, gone], ['temper', 1]); tempered++ }
      p = next
    }
    assert.ok(tempered > 0, 'the sequence spent something')
  }
})
