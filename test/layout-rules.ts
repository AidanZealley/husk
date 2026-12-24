import assert from 'node:assert/strict'
import { type Area, CELL, cellAt, middle, type Plan } from '../src/sim/area.ts'
import { DUNGEONS, GRADES } from '../src/sim/dungeon.ts'
import { flaws, narrow } from '../src/sim/layout.ts'
import { dist, type Vec } from '../src/sim/math.ts'
import { deepFrom, TRIES, ZONE, zoneFrom } from '../src/sim/places.ts'

/** What must hold for every seed. The tests ask it of a few hundred and `pnpm layouts` of thousands. Where it can, it asks in another way than the generator does. */

/** Every cell the widest body can get to from here, going only where two cells by two are free. */
function reach(plan: Plan, from: Vec) {
  const { cols, solid } = plan
  /** By its top left cell. */
  const fits = (c: number) => [0, 1, cols, cols + 1].every((n) => solid[c + n] === false)
  const at = cellAt(plan, from)
  const queue = [0, -1, -cols, -cols - 1].map((n) => at + n).filter(fits)
  const been = new Set(queue)
  for (const c of queue) for (const n of [1, -1, cols, -cols]) if (fits(c + n) && !been.has(c + n)) { been.add(c + n); queue.push(c + n) }
  return new Set(queue.flatMap((c) => [0, 1, cols, cols + 1].map((n) => c + n)))
}
/** Nothing but floor within this many metres. */
function open(plan: Plan, { x, z }: Vec, metres: number) {
  for (let a = 0; a < 48; a++) for (let r = 0; r <= metres; r += 0.25) if (plan.solid[cellAt(plan, { x: x + Math.sin((a * Math.PI) / 24) * r, z: z + Math.cos((a * Math.PI) / 24) * r })] !== false) return false
  return true
}
const waves = (a: Area) => a.groups.map((g) => JSON.stringify([g.part, g.waves])).sort()

export function checkZone(seed: number, drawn = zoneFrom(seed)) {
  const { zone, tries } = drawn
  assert.ok(tries <= TRIES, 'fell back on the hand-drawn zone')
  assert.deepEqual([...flaws(zone)], [])
  const plan = zone.shape as Plan
  const been = reach(plan, zone.start)
  for (const [name, all] of Object.entries({ camp: zone.groups, find: zone.finds, 'way out': zone.exits, 'way down': [{ at: zone.pit! }], health: zone.orbs.map((at) => ({ at })) }))
    for (const { at } of all) assert.ok(been.has(cellAt(plan, at)), `no way for the widest to a ${name} at ${at.x},${at.z}`)
  // The same fights as in the hand-drawn zone, so only where they are differs.
  assert.deepEqual(waves(zone), waves(ZONE))
  assert.deepEqual(zone.exits[0].needs.map((n) => zone.groups[n].part), ZONE.exits[0].needs.map((n) => ZONE.groups[n].part))
  assert.deepEqual([zone.finds.length, zone.orbs.length > 9], [ZONE.finds.length, true])
  const hall = zone.groups.findLast((g) => g.part === 'doorkeeper' && open(plan, g.at, 5))
  assert.ok(hall, 'the hall before the way out has 10 m of open floor')
}

export function checkDungeon(seed: number) {
  for (const grade of GRADES) {
    const rooms = deepFrom(seed, grade)
    const { rooms: table } = DUNGEONS[grade]
    assert.equal(rooms.length, table.length)
    assert.equal(new Set(rooms.map((r) => (r.shape as Plan).solid.map(Number).join(''))).size, rooms.length, 'no shape comes twice')
    for (const [i, r] of rooms.entries()) {
      const plan = r.shape as Plan
      const [fight] = r.groups
      assert.ok(table[i].fights.some((f) => f === fight.waves), 'a fight from the table')
      assert.deepEqual(narrow(plan), [], 'too narrow')
      const been = reach(plan, r.start)
      for (const at of [fight.at, r.exits[0].at]) assert.ok(been.has(cellAt(plan, at)), 'no way through')
      assert.ok(dist(r.start, fight.at) > 9, 'a fight on top of the hero')
      assert.equal(r.exits[0].to, rooms[i + 1]?.id ?? null)
      assert.ok(plan.solid.filter((s, c) => !s && dist(middle(plan, c), fight.at) < 6 * CELL).length > 42, 'no room to dodge')
    }
  }
}
