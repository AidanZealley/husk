import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type Item, ITEMS, piecesOf, placeOf, worthOf } from '../src/profile/items.ts'
import { apply, carriedOf, given, having, newProfile, type Profile, strengthOf, type Thing, trying, wornOf } from '../src/profile/profile.ts'
import { spareOf, verdictOn } from '../src/profile/spare.ts'
import { classOf } from '../src/profile/words.ts'
import type { Level } from '../src/render/gear/look.ts'

type Named = [Item, Level]
const carrying = (p: Profile, ...things: Named[]) => things.reduce((q, [kind, temper]) => given(q, kind, temper), p)
const leather = (level: Level) => having(piecesOf('leather'), level)
/** What is spare of these beside what is worn, and what is said of each of them. */
const sorted = (p: Profile, ...things: Named[]) => { const q = carrying(p, ...things); return carriedOf(q).map((t) => { const { spare, why } = verdictOn(q, t); return `${spare ? '-' : '+'} ${why}` }) }

test('what is spare says which other thing does its job', () => {
  assert.deepEqual(sorted(leather(3), ['helm/leather', 1], ['helm/leather', 3], ['weapon/worn', 1]), ['- The one you wear is at temper 3.', '- Same as the one you wear.', '- Same as the one you hold.'])
  assert.deepEqual(sorted(having(piecesOf('hound'), 1), ['helm/leather', 4], ['helm/leather', 5]), ['- Your Hound helm is better, now and later.', '- Your Hound helm is as good, and can get better.'])
  assert.deepEqual(sorted(leather(1), ['helm/hound', 1], ['helm/leather', 4]), ['+ Stronger than the one you wear.', '- Your Hound helm is better, now and later.'], 'also one that is only carried')
})

test('what can become more than anything else is worth keeping, however little it is now', () => {
  assert.deepEqual(sorted(leather(5), ['helm/hound', 1]), ['+ As good today, stronger than the one you wear once tempered.'])
  assert.deepEqual(sorted(newProfile(), ['helm/leather', 1]), [], 'the first for a bare place is put on')
  const bare = apply(leather(1), { type: 'takeOff', place: 'helm' })
  assert.equal(verdictOn(bare, bare.carried[0]).why, 'You wear nothing there.')
})

test('the best of each way of fighting stays, and one of copies that are all alike', () => {
  assert.deepEqual(sorted(newProfile(), ['weapon/houndstooth', 1], ['weapon/houndstooth', 2], ['gun/scent', 1]), ['- The one you keep is at temper 2.', '+ Your best heavy sword.', '+ Your best piercer.'].map((s) => s.replace('piercer', 'piercing gun')))
  assert.deepEqual(sorted(leather(1), ['helm/leather', 2], ['helm/leather', 2]), ['+ Stronger than the one you wear.', '- You keep another just like it.'])
})

test('nothing counts on something that is about to go', () => {
  const p = carrying(leather(1), ['helm/hound', 1], ['helm/leather', 4])
  const [hound, old] = p.carried
  assert.equal(verdictOn(p, old).spare, true)
  assert.deepEqual(verdictOn(p, old, new Set([hound.id, old.id])), { spare: false, why: 'Stronger than the one you wear.' })
})

test('whatever is owned, clearing out leaves something for each that is no worse now or later, and nothing more to clear', () => {
  let seed = 7
  const roll = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n }
  const same = (a: Thing, b: Thing) => placeOf(a.kind) === placeOf(b.kind) && (!/^weapon|^gun/.test(a.kind) || classOf(a.kind) === classOf(b.kind))
  for (let n = 0; n < 300; n++) {
    let p = newProfile()
    for (let i = roll(5); i > 0; i--) p = trying(p, { kind: ITEMS[roll(ITEMS.length)], temper: (1 + roll(5)) as Level })
    p = { ...p, worn: Object.fromEntries(Object.entries(p.worn).map(([place, t], i) => [place, t && { ...t, id: 1000 + i }])) as Profile['worn'] }
    p = carrying(p, ...Array.from({ length: roll(14) }, (): Named => [ITEMS[roll(ITEMS.length)], (1 + roll(5)) as Level]))
    const gone = spareOf(p)
    assert.deepEqual(gone, carriedOf(p).filter((t) => verdictOn(p, t).spare))
    const left = gone.length ? apply(p, { type: 'dismantle', ids: gone.map((t) => t.id) }) : p
    const stay = [...wornOf(left), ...carriedOf(left)]
    for (const t of gone) assert.ok(stay.some((s) => same(s, t) && strengthOf(s) >= strengthOf(t) && worthOf(s.kind, 5) >= worthOf(t.kind, 5)), `${n}: ${t.kind} ${t.temper}`)
    assert.deepEqual(spareOf(left), [])
  }
})
