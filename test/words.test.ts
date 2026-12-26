import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bareOf, piecesOf } from '../src/profile/items.ts'
import { apply, having, newProfile, type Profile } from '../src/profile/profile.ts'
import { changes, setSoFar } from '../src/profile/words.ts'

const owning = (p: Profile, more: Profile['owned']): Profile => ({ ...p, owned: { ...p.owned, ...more } })

test('what putting something on changes is said against what is worn', () => {
  const p = owning(having(piecesOf('leather'), 1), { 'helm/hound': 1, 'boots/hound': 1, 'boots/leather': 5, 'weapon/houndstooth': 1, 'cloak/hound': 1 })
  assert.deepEqual(changes(p, 'helm/hound'), ['Only your look changes. Your armour stays 18.6.', 'It is the best you own for this place, so it protects you even when you wear another.'])
  assert.deepEqual(changes(p, 'helm/leather'), ['You are wearing it.', 'Your Hound helm, temper 1, protects you here, whatever you wear.'])
  assert.equal(changes(p, 'boots/leather')[1], 'It is the best you own for this place, so it protects you even when you wear another.', 'of two that are as good, the one that shows')
  assert.deepEqual(changes(p, 'weapon/houndstooth'), ['Hits 2.4 times as hard as the Worn sword in your hand.'])
  const armed = apply(p, { type: 'show', items: ['weapon/houndstooth'] })
  assert.deepEqual([changes(armed, 'weapon/worn'), changes(armed, 'weapon/houndstooth')], [['Hits 59% softer than the Houndstooth in your hand.'], ['It is in your hand. Damage +144%.']])
  assert.deepEqual([changes(p, bareOf('cloak')), changes(apply(p, { type: 'show', items: ['cloak/hound'] }), bareOf('cloak'))], [['Your back is bare.'], ['Your back is bared. Only your look changes.']])
})

test('a set says what is missing of it and where that turns up', () => {
  const { name, own, of, missing, where } = setSoFar(owning(newProfile(), { 'helm/hound': 1 }), 'helm/hound')
  assert.deepEqual([name, own, of, missing.length, where], ['Hound', 1, 6, 5, 'the Overgrown Works'])
  assert.equal(setSoFar(having(piecesOf('hound'), 1), 'helm/hound').where, undefined)
})
