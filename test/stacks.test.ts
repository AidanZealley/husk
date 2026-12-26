import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Item } from '../src/profile/items.ts'
import { having, type Profile } from '../src/profile/profile.ts'
import { stacksOf } from '../src/profile/stacks.ts'
import type { Level } from '../src/render/gear/look.ts'

const thing = (id: number, kind: Item, temper: Level = 1, fresh?: true) => ({ id, kind, temper, ...(fresh && { fresh }) })
const carrying = (...carried: Profile['carried'][number][]): Profile => ({ ...having(['helm/hound'], 1), carried })

test('only what is of one kind at one temper is one stack, and every single thing is in one', () => {
  const p = carrying(thing(10, 'helm/leather'), thing(11, 'boots/leather'), thing(12, 'helm/leather', 2), thing(13, 'helm/leather', 1, true))
  const all = stacksOf(p, p.carried)
  assert.deepEqual(all.map((s) => [...s.ids]).sort(), [[10, 13], [11], [12]].sort())
  assert.deepEqual(all.flatMap((s) => s.ids).sort(), p.carried.map((t) => t.id).sort())
  assert.ok(all.find((s) => s.ids.includes(10))!.fresh, 'one that is new makes it new')
})

test('what is stronger than what is worn comes first, and then the strongest', () => {
  // Boots of Leather beat a bare place. A helm of Leather does not beat Hound.
  const p = carrying(thing(10, 'helm/leather', 3), thing(11, 'boots/leather'), thing(12, 'helm/leather'), thing(13, 'helm/drake'))
  assert.deepEqual(stacksOf(p, p.carried).map((s) => s.thing.id), [13, 11, 10, 12])
  assert.deepEqual(stacksOf(p, p.carried.filter((t) => t.kind.startsWith('helm'))).map((s) => s.thing.id), [13, 10, 12])
})
