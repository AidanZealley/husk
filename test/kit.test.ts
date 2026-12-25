import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Area } from '../src/sim/area.ts'
import { CAMP, campWith } from '../src/sim/camp.ts'
import { REGION_IDS } from '../src/sim/regions.ts'
import { DEEP, deepFrom, ROOMS, ZONE, zoneFrom } from '../src/sim/places.ts'
import { GRADES } from '../src/sim/dungeon.ts'
import { lay } from '../src/render/kit/lay.ts'
import { invent, mirror, turn } from '../tools/replan.ts'
import { kitRules } from './kit-rules.ts'

/** The zone, the rooms under it, a few drawn from seeds, and plans nobody has dressed: the zone the other way round and turned on its side, and some made up by dice. */
const AREAS: Record<string, Area> = {
  camp: CAMP, 'second camp': campWith(REGION_IDS), zone: ZONE, mirrored: mirror(ZONE), turned: turn(ZONE), 'mirrored and turned': turn(mirror(ZONE)),
  ...Object.fromEntries([...ROOMS, ...Object.values(DEEP).flat()].map((a) => [a.id, a])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => [`seed ${seed}`, zoneFrom(seed).zone])),
  ...Object.fromEntries(GRADES.flatMap((grade) => deepFrom(1, grade).map((a) => [a.id, a]))),
  ...Object.fromEntries([1, 2, 3, 4, 101].map((seed) => [`works ${seed}`, zoneFrom(seed, 'second').zone])),
  ...Object.fromEntries(GRADES.flatMap((grade) => deepFrom(1, grade, 'second').map((a) => [a.id, a]))),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => [`invented ${seed}`, invent(seed)])),
}

for (const [name, area] of Object.entries(AREAS)) kitRules(area, (rule, check) => test(`${name}: ${rule}`, check))

test('the same drawing always gives the same scenery', () => assert.deepEqual(lay(ZONE).pieces, lay(ZONE).pieces))

test('the hall before the way down has 10 m of open floor in its middle', () => {
  const { chambers, middle, isFloor } = lay(ZONE).land
  const { x, z } = middle(chambers.find((c) => c.exit)!.heart)
  for (let a = 0; a < 48; a++) for (let r = 0; r <= 5; r += 0.25) assert.ok(isFloor(x + Math.sin((a * Math.PI) / 24) * r, z + Math.cos((a * Math.PI) / 24) * r))
})
