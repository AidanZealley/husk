import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import type { Area, Plan, Wave } from '../src/sim/area.ts'
import { specOf } from '../src/sim/foes.ts'
import { coverOf, deal, KEEPER, linesOf, PARTS } from '../src/sim/lineups.ts'
import { REGION_IDS, REGIONS } from '../src/sim/regions.ts'
import type { FoeKind } from '../src/sim/run.ts'
import { LANDS, narrow } from '../src/sim/layout.ts'
import { areasOf, dealOf, DEEP, deepFrom, knownOf, learnAreas, LEVELS, type Places, ROOMS, ZONE, zoneFrom } from '../src/sim/places.ts'
import { dressed, isDressed, learnDressing } from '../src/render/kit/dressed.ts'
import { checkDungeon, checkZone } from './layout-rules.ts'

const seeds = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const each = (n: number, check: (seed: number) => unknown) => () => { for (const seed of seeds(n)) try { check(seed) } catch (e) { (e as Error).message = `seed ${seed}: ${(e as Error).message}`; throw e } }

// `pnpm layouts` asks the same of thousands.
for (const [region, many] of [['crypt', 200], ['works', 60]] as const) {
  for (const [floor] of REGIONS[region].floors.entries()) test(`every zone from a seed keeps the rules: ${region}, floor ${floor + 1}`, each(many, (seed) => checkZone(seed, region, floor)))
  test(`every dungeon from a seed keeps the rules: ${region}`, each(many, (seed) => checkDungeon(seed, region)))
}

test('in every chart one passage leads to the hall, and none through it', () => {
  for (const { name, links } of Object.values(LANDS).flatMap((l) => l.charts)) assert.equal(links.split(' ').filter((l) => l.includes('K')).length, 1, name)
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
  const of: Places = { id: 'delve', seed: 777, grade: 'middle', region: 'crypt', floor: 0 }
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

/** What the enemies of a camp are worth together, as the endless arenas count it. That is a rough measure of how hard they are: `pnpm pace lineups` is the real one. */
const worth = (waves: Wave[]) => waves.reduce((sum, { elite, ...kinds }) => sum + [elite ?? []].flat().reduce((n, kind) => n + specOf({ kind, elite: true }).cost, 0) + (Object.entries(kinds) as [FoeKind, number][]).reduce((n, [kind, many]) => n + many * specOf({ kind }).cost, 0), 0)

test('every line-up of a part has as many camps, pays the same and is worth about as much', () => {
  for (const region of REGION_IDS) for (const part of PARTS) {
    const [first, ...others] = linesOf(region)[part]
    if (first.camps[0].waves === KEEPER) continue
    assert.ok(others.length > 1, part)
    for (const { name, camps } of others) {
      // What a camp leaves goes by its waves and its elites.
      const pays = (all: typeof camps) => all.map((c) => [c.waves.length, c.waves.some((w) => w.elite)])
      assert.deepEqual(pays(camps), pays(first.camps), `${part}, ${name}`)
      const [has, meant] = [camps, first.camps].map((all) => worth(all.flatMap((c) => c.waves)))
      assert.ok(Math.abs(has / meant - 1) < 0.25, `${part}, ${name}: ${has} against ${meant}`)
      for (const { waves } of camps) for (const w of waves) assert.ok((w.mite ?? 0) <= 30, 'more vermin than are drawn')
    }
  }
})

test('a choir always has somebody big to keep, a bomb a crowd to go off in, and neither is met first', () => {
  for (const region of REGION_IDS) for (const part of PARTS) for (const { name, camps } of linesOf(region)[part]) for (const [i, { waves }] of camps.entries()) for (const w of waves) {
    const where = `${region}, ${part}, ${name}, camp ${i + 1}`
    const big = [w.elite ?? []].flat().length + (w.brute ?? 0) + (w.ram ?? 0) + (w.bulwark ?? 0)
    assert.ok((w.choir ?? 0) <= big, where)
    assert.ok(!w.bloat || (w.husk ?? 0) + (w.mite ?? 0) >= 12, where)
    assert.ok(part !== 'way in' || i > 1 || !(w.choir || w.bloat), where)
  }
})

test('seeds deal every line-up, and the easiest camp is always the first', () => {
  for (const region of REGION_IDS) {
    const dealt = seeds(60).map((seed) => dealOf(seed, region))
    for (const part of PARTS) assert.equal(new Set(dealt.map((d) => d[part])).size, linesOf(region)[part].length, part)
  }
  for (const seed of seeds(20)) assert.equal(zoneFrom(seed).zone.groups[0].waves, dealOf(seed)['way in'].camps[0].waves)
})

test('camps that charge stand where there is most to run into', () => {
  const charge = deal((all) => all.find((l) => l.name === 'the stampede') ?? all[0])
  for (const seed of seeds(10)) {
    const { zone } = zoneFrom(seed, 'crypt', 0, charge)
    const cover = coverOf(zone)
    const own = zone.groups.flatMap((g, i) => (g.part === 'two ways' ? [{ stone: cover[i], among: !!charge['two ways'].camps.find((c) => c.waves === g.waves)!.among }] : [])).slice(0, -1)
    assert.deepEqual(own.map((c) => c.among).sort(), [false, true, true])
    assert.ok(own.every((c) => c.among || own.every((o) => !o.among || o.stone >= c.stone)), `seed ${seed}`)
  }
})

/** What the seeds gave when `EDITION` in `places.ts` was last raised. */
const LAST = { edition: 10, sums: { crypt: '21fd8f276b30', works: '20b1977bde05' } }
test('a change to what seeds give raises the edition, so that nobody carries on in a place that has changed', () => {
  for (const region of REGION_IDS) {
    const all: Area[] = seeds(region === 'crypt' ? 12 : 6).flatMap((seed) => [...REGIONS[region].floors.map((_, floor) => zoneFrom(seed, region, floor).zone), ...deepFrom(seed, 'high', region)])
    const sum = createHash('sha256').update(JSON.stringify(all.map(({ shape, start, groups, exits, finds, orbs, pit }) => [shape, start, groups.map((g) => g.waves), [...groups, ...exits, ...finds].map((g) => g.at), orbs, pit]))).digest('hex').slice(0, 12)
    assert.ok(all[0].id.endsWith(`-${LAST.edition}-1`), 'write the new edition and sum here')
    assert.equal(sum, LAST.sums[region], `${region}: seeds give something else than before: raise EDITION in places.ts, and write it and the new sum here`)
  }
})
