import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import type { Area, Plan } from '../src/sim/area.ts'
import { CHARTS, narrow } from '../src/sim/layout.ts'
import { areasOf, DEEP, deepFrom, knownOf, learnAreas, LEVELS, type Places, ROOMS, ZONE, zoneFrom } from '../src/sim/places.ts'
import { dressed, isDressed, learnDressing } from '../src/render/kit/dressed.ts'
import { checkDungeon, checkZone } from './layout-rules.ts'

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const each = (n: number, check: (seed: number) => unknown) => () => { for (const seed of seeds(n)) try { check(seed) } catch (e) { (e as Error).message = `seed ${seed}: ${(e as Error).message}`; throw e } }

// `pnpm layouts` asks the same of thousands.
test('every zone from a seed keeps the rules', each(200, checkZone))
test('every dungeon from a seed keeps the rules', each(200, checkDungeon))

test('in every chart one passage leads to the hall, and none through it', () => {
  for (const { name, links } of CHARTS) assert.equal(links.split(' ').filter((l) => l.includes('K')).length, 1, name)
})

test('no way in a drawing is too narrow for the widest', () => {
  for (const a of [...ROOMS, ZONE, ...Object.values(DEEP).flat()]) assert.deepEqual(narrow(a.shape as Plan), [], a.id)
})

test('the same seed always gives the same zone, and others differ', () => {
  for (const seed of seeds(5)) { assert.deepEqual(zoneFrom(seed), zoneFrom(seed)); assert.deepEqual(deepFrom(seed, 'high'), deepFrom(seed, 'high')) }
  assert.equal(new Set(seeds(40).map((seed) => (zoneFrom(seed).zone.shape as Plan).solid.map(Number).join(''))).size, 40)
  assert.ok(new Set(seeds(40).map((seed) => zoneFrom(seed).zone.name)).size > 5, 'every kind of shape comes up')
})

test('what a worker drew is what the page would have, and never takes the place of an area in use', () => {
  const of: Places = { id: 'delve', seed: 777, grade: 'middle' }
  for (const level of LEVELS) {
    assert.equal(knownOf(level, of), undefined)
    const own = level === 'above' ? [zoneFrom(of.seed).zone] : deepFrom(of.seed, of.grade)
    // As the browser sends it.
    const sent = structuredClone(own.map((area) => ({ area, dressing: dressed(area) })))
    const areas = learnAreas(level, of, sent.map((s) => s.area))
    areas.forEach((area, i) => learnDressing(area, sent[i].dressing))
    assert.deepEqual(areas, own)
    assert.ok(areas.every(isDressed))
    assert.deepEqual(dressed(areas[0]), dressed(own[0]))
    assert.equal(areasOf(level, of), areas)
    assert.equal(learnAreas(level, of, own), areas, 'a late answer changes nothing')
  }
})

/** What the seeds gave when `EDITION` in `places.ts` was last raised. */
const LAST = { edition: 2, sum: '784f572fd2de' }
test('a change to what seeds give raises the edition, so that nobody carries on in a place that has changed', () => {
  const all: Area[] = seeds(12).flatMap((seed) => [zoneFrom(seed).zone, ...deepFrom(seed, 'high')])
  const sum = createHash('sha256').update(JSON.stringify(all.map(({ shape, start, groups, exits, finds, orbs, pit }) => [shape, start, [...groups, ...exits, ...finds].map((g) => g.at), orbs, pit]))).digest('hex').slice(0, 12)
  assert.ok(all[0].id.endsWith(`-${LAST.edition}`), 'write the new edition and sum here')
  assert.equal(sum, LAST.sum, 'seeds give something else than before: raise EDITION in places.ts, and write it and the new sum here')
})
