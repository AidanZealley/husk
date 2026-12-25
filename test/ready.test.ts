import assert from 'node:assert/strict'
import { test } from 'node:test'
import { piecesOf } from '../src/profile/items.ts'
import { apply, everything, having, newProfile } from '../src/profile/profile.ts'
import { madeFor, readyFor } from '../src/profile/ready.ts'
import { TROVES } from '../src/sim/loot.ts'
import { FIRST_REGION, opensAfter, REGION_IDS, REGIONS } from '../src/sim/regions.ts'
import { defaultTune } from '../src/sim/tune.ts'

const tune = defaultTune()

test('the regions open one after another, each with gear of its own', () => {
  assert.deepEqual(REGION_IDS.filter((id) => !REGIONS[id].after), [FIRST_REGION])
  REGION_IDS.slice(1).forEach((id, i) => assert.deepEqual([REGIONS[id].after, opensAfter(REGION_IDS[i])], [REGION_IDS[i], [id]]))
  const all = REGION_IDS.flatMap((id) => Object.values(REGIONS[id].troves)).flatMap((trove) => TROVES[trove] as readonly string[])
  assert.equal(new Set(all).size, all.length)
})

test('it says what to do next until there is nothing left to do, and more gear never makes anyone less ready', () => {
  const said = [newProfile(), having(piecesOf('leather').slice(1), 5), having(piecesOf('leather'), 2), having(piecesOf('leather'), 3), madeFor('crypt'), everything(5)].map((p) => readyFor(p, 'crypt', tune)!)
  assert.deepEqual(said.map((r) => r.next), ['Find all of Leather first. You have 0 of 5', null, 'Temper your Leather to 3 first', null, null, null].map((s, i) => (i === 1 || i === 3 ? 'Temper your sword to 3 first' : s)))
  const same = [said[0], said[2], said[4], said[5]]
  same.slice(1).forEach((r, i) => assert.ok(r.armour >= same[i].armour && r.sword >= same[i].sword && r.blows >= same[i].blows))
  assert.ok(said[0].blows <= 2 && said[4].blows >= 3, `${said[0].blows} and ${said[4].blows} blows`)
})

test('a harder setting is said, and a region without a boss says nothing', () => {
  const p = madeFor('crypt')
  assert.ok(readyFor(p, 'crypt', { ...tune, enemyDamage: 3 })!.blows < readyFor(p, 'crypt', tune)!.blows)
  assert.equal(readyFor(apply(p, { type: 'end' }), 'second', tune) === null, !REGIONS.second.boss)
})
