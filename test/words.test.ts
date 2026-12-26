import assert from 'node:assert/strict'
import { test } from 'node:test'
import { say, wordFor } from '../src/profile/economy.ts'
import { type Item, piecesOf } from '../src/profile/items.ts'
import { apply, armour, given, having, newProfile, type Profile, tempered, trying, wornOf } from '../src/profile/profile.ts'
import { against, breaks, changes, fells, picked, regrets } from '../src/profile/words.ts'
import { damageOf } from '../src/profile/items.ts'
import { WEAPONS } from '../src/sim/weapons.ts'
import { specOf } from '../src/sim/foes.ts'
import { type Level } from '../src/render/gear/look.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()
const carrying = (p: Profile, ...things: [Item, Level][]) => things.reduce((q, [kind, temper]) => given(q, kind, temper), p)
const texts = (a: Profile, b: Profile) => changes(a, b, tune).map(({ text, way }) => `${way === 'better' ? '+' : way === 'worse' ? '-' : ' '} ${text}`)
const wearing = (levels: Level[]) => piecesOf('leather').reduce((p, kind, i) => trying(p, { kind, temper: levels[i] }), newProfile())

test('a change of armour says how many blows of the boss it is worth, and only then how much blows hurt', () => {
  const p = wearing([3, 1, 3, 3, 3])
  assert.equal(armour(p), 13)
  assert.deepEqual(texts(p, trying(p, { kind: 'chest/leather', temper: 3 })), ['+ The Doorkeeper fells you in 4 blows, not 3.', '+ Blows hurt 9% less.'])
  assert.deepEqual(texts(trying(p, { kind: 'chest/leather', temper: 3 }), p), ['- The Doorkeeper fells you in 3 blows, not 4.', '- Blows hurt 10% more.'])
  const low = wearing([1, 1, 1, 1, 1])
  assert.equal(texts(low, trying(low, { kind: 'helm/leather', temper: 2 }))[0], '+ The Doorkeeper fells you in 3 blows, not 2.')
  const mid = wearing([2, 1, 1, 1, 2])
  assert.deepEqual(texts(mid, trying(mid, { kind: 'chest/leather', temper: 2 })), ['+ Blows hurt 5% less.'], 'and where the number stays, the other leads')
  assert.deepEqual(texts(p, p), [])
})

test('a change of sword or gun says how many blows an ordinary enemy takes, and otherwise the damage', () => {
  let p = newProfile()
  const said: string[] = []
  for (let to = 2; to <= 5; to++) { const next = tempered(p, p.worn.weapon.id); said.push(texts(p, next)[0]); p = next }
  assert.ok(said.some((t) => /^\+ A husk falls to (one blow|\d blows), not \d\.$/.test(t)), said.join())
  for (const t of said) assert.match(t, /falls to|damage/)
  const heavy = texts(newProfile(), trying(newProfile(), { kind: 'weapon/houndstooth', temper: 1 }))
  assert.match(heavy[0], /^ {2}It fights as a heavy sword/)
  assert.ok(heavy.every((t) => !/Each blow/.test(t)) && heavy.some((t) => /^\+ Swung without a pause/.test(t)), 'one blow of a slow weapon is no measure')
  assert.match(texts(newProfile(), trying(newProfile(), { kind: 'gun/old', temper: 5 }))[0], /shot/)
  const works: Profile = { ...newProfile(), open: ['crypt', 'works'] }
  assert.match(texts(works, trying(works, { kind: 'weapon/worn', temper: 5 }))[0], /A briarling falls to/)
})

test('so many blows really fell a husk', () => {
  const swings = WEAPONS.sword.swings
  for (const temper of [1, 2, 3, 4, 5] as const) {
    const p = trying(newProfile(), { kind: 'weapon/worn', temper })
    const n = fells('weapon', p, tune)
    const { hp } = specOf({ kind: 'husk' })
    const dealt = (k: number) => Array.from({ length: k }, (_, i) => swings[i % swings.length].damage * tune.damage * damageOf('weapon/worn', temper)).reduce((a, b) => a + b, 0)
    assert.ok(dealt(n) >= hp - 1e-6 && dealt(n - 1) < hp, `${temper}: ${n}`)
  }
})

test('a gift that is won or lost by a change is said', () => {
  const p = carrying(having(piecesOf('leather'), 1), ['helm/hound', 1])
  const next = apply(p, { type: 'equip', id: p.carried[0].id })
  assert.equal(texts(p, next).at(-1), '- You no longer wear all of Leather, and lose its gift: your dash comes back sooner.')
  assert.equal(texts(next, p).at(-1), '+ You wear all of Leather. Your dash comes back sooner.')
})

test('quick picks mark what is weaker, and never what would break up a whole set', () => {
  const p = carrying(having(piecesOf('leather'), 3), ['helm/leather', 1], ['helm/leather', 3], ['helm/leather', 4], ['gloves/leather', 2], ['weapon/worn', 1], ['weapon/houndstooth', 1])
  const kinds = (pick: Parameters<typeof picked>[1]) => picked(p, pick).map((id) => p.carried.find((t) => t.id === id)!).map((t) => `${t.kind} ${t.temper}`)
  assert.deepEqual(kinds('weaker'), ['helm/leather 1', 'gloves/leather 2'])
  assert.deepEqual(kinds('copies'), ['helm/leather 1', 'helm/leather 3', 'gloves/leather 2', 'weapon/worn 1'])
  assert.deepEqual(kinds('none'), [])
  assert.equal(against(p, p.carried.find((t) => t.kind === 'weapon/houndstooth')!), null, 'a heavy sword is not a weaker everyday one')

  // In Hound, with all of Leather carried, some of it twice.
  const both = carrying(having(piecesOf('hound'), 1), ...piecesOf('leather').map((kind): [Item, Level] => [kind, 2]), ['boots/leather', 1], ['boots/leather', 3])
  assert.deepEqual(picked(both, 'copies').map((id) => both.carried.find((t) => t.id === id)!).map((t) => `${t.kind} ${t.temper}`), ['boots/leather 2', 'boots/leather 1'], 'the best of each piece stays')
  assert.deepEqual(breaks(both, picked(both, 'copies')), [])
  const boots = both.carried.filter((t) => t.kind === 'boots/leather').map((t) => t.id)
  assert.deepEqual([breaks(both, boots.slice(1)), breaks(both, boots)], [[], ['leather']])
  assert.deepEqual(regrets(apply(both, { type: 'dismantle', ids: boots.slice(1) }), both.carried.find((t) => t.id === boots[0])!), ['It is at temper 2.', 'This breaks up Leather, whose gift is: your dash comes back sooner.'])
  // Whatever is worn is out of reach, so no worn set can be broken up.
  assert.deepEqual(breaks(both, both.carried.map((t) => t.id)), ['leather'])
})

test('only something plain that is no better than what is worn goes without a question', () => {
  const p = carrying(having(piecesOf('leather'), 1), ['helm/leather', 1], ['helm/leather', 2], ['helm/hound', 1], ['weapon/houndstooth', 1])
  assert.deepEqual(p.carried.map((t) => regrets(p, t)), [[], ['It is at temper 2.', 'It is stronger than what you wear.'], ['It is stronger than what you wear.'], ['It fights in another way than what you hold.']])
  assert.equal(wornOf(p).length, 7)
})

test('one core fragment is one', () => {
  assert.deepEqual([say({ cores: 1 }), say({ ore: 150, cores: 3, hearts: 1 }), wordFor('scrap', 1), wordFor('cores', 0)], ['1 core fragment', '150 ore, 3 core fragments and 1 heart', 'scrap', 'core fragments'])
})
