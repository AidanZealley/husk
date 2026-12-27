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

test('more gear never makes anyone less ready, and nobody is ready with nothing', () => {
  const blows = [newProfile(), having(piecesOf('leather'), 2), madeFor('crypt'), everything(5)].map((p) => readyFor(p, 'crypt', tune)!.blows)
  blows.slice(1).forEach((n, i) => assert.ok(n >= blows[i]))
  assert.ok(blows[0] <= 2 && blows[2] >= 2, `${blows[0]} and ${blows[2]} blows`)
})

test('a harder setting is said, and a region without a boss says nothing', () => {
  const p = madeFor('crypt')
  assert.ok(readyFor(p, 'crypt', { ...tune, enemyDamage: 4 })!.blows < readyFor(p, 'crypt', tune)!.blows)
  assert.equal(readyFor(apply(p, { type: 'end' }), 'works', tune) === null, !REGIONS.works.boss)
})
