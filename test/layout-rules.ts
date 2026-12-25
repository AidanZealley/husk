import assert from 'node:assert/strict'
import { type Area, CELL, cellAt, middle, type Part, type Plan } from '../src/sim/area.ts'
import { fightsIn, GRADES } from '../src/sim/dungeon.ts'
import { flaws, LANDS, narrow } from '../src/sim/layout.ts'
import { PARTS } from '../src/sim/lineups.ts'
import { dist, type Vec } from '../src/sim/math.ts'
import type { RegionId } from '../src/sim/regions.ts'
import { dealOf, deepFrom, TRIES, ZONE, zoneFrom } from '../src/sim/places.ts'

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
/** The cells of the shortest way from the start to each of these. */
function ways(plan: Plan, start: Vec, to: Vec[]) {
  const { cols, solid } = plan
  const by = new Map([[cellAt(plan, start), -1]])
  for (const c of by.keys()) for (const n of [1, -1, cols, -cols]) if (solid[c + n] === false && !by.has(c + n)) by.set(c + n, c)
  return to.map((p) => { const way = []; for (let c = cellAt(plan, p); c >= 0; c = by.get(c)!) way.push(c); return way })
}
/** Nothing but floor within this many metres. */
function open(plan: Plan, { x, z }: Vec, metres: number) {
  for (let a = 0; a < 48; a++) for (let r = 0; r <= metres; r += 0.25) if (plan.solid[cellAt(plan, { x: x + Math.sin((a * Math.PI) / 24) * r, z: z + Math.cos((a * Math.PI) / 24) * r })] !== false) return false
  return true
}
/** Who is in the camps of a part, whichever is where. */
const peopleIn = (a: Area, part: Part) => a.groups.filter((g) => g.part === part && g.after === undefined).map((g) => JSON.stringify(g.waves)).sort()

export function checkZone(seed: number, region: RegionId = 'crypt', drawn = zoneFrom(seed, region)) {
  const { zone, tries } = drawn
  assert.ok(tries <= TRIES, 'fell back on the hand-drawn zone')
  assert.deepEqual([...flaws(zone, LANDS[region])], [])
  const plan = zone.shape as Plan
  const been = reach(plan, zone.start)
  for (const [name, all] of Object.entries({ camp: zone.groups, find: zone.finds, 'way out': zone.exits, 'way down': [{ at: zone.pit! }], health: zone.orbs.map((at) => ({ at })) }))
    for (const { at } of all) assert.ok(been.has(cellAt(plan, at)), `no way for the widest to a ${name} at ${at.x},${at.z}`)
  // As many camps in each part as in the hand-drawn zone, with one line-up from the table in them. Only the Crypt has a boss.
  const parts = (a: Area) => a.groups.filter((g) => region === 'crypt' || g.after === undefined).map((g) => g.part)
  assert.deepEqual(parts(zone), parts(ZONE))
  const dealt = dealOf(seed, region)
  for (const part of PARTS) assert.deepEqual(peopleIn(zone, part), dealt[part].camps.map((c) => JSON.stringify(c.waves)).sort(), part)
  assert.deepEqual([zone.finds.length, zone.orbs.length > 9], [ZONE.finds.length, true])
  // The last fight is in the middle of the last hall, has room, and has to be won.
  const last = zone.groups.flatMap((g, i) => (g.part === 'doorkeeper' ? [i] : []))
  assert.deepEqual([...zone.exits[0].needs].sort(), last)
  const crowd = zone.groups[last.find((i) => zone.groups[i].after === undefined)!]
  assert.ok(open(plan, crowd.at, 5), 'the last fight has 10 m of open floor')
  // That hall is the end, so the way to anywhere else never leads through it.
  const others = [zone.pit!, ...zone.groups.filter((g) => g.part !== 'doorkeeper').map((g) => g.at), ...zone.finds.filter((f) => !last.includes(f.after!)).map((f) => f.at)]
  assert.ok(ways(plan, zone.start, others).flat().every((c) => dist(middle(plan, c), crowd.at) > 5), 'a way leads through the hall')
  // A boss stands before the way out and wakes once his crowd is beaten.
  const boss = zone.groups.find((g) => g.after !== undefined)
  if (region === 'crypt') assert.ok(boss && zone.groups[boss.after!] === crowd && dist(boss.at, zone.exits[0].at) < 6, 'the boss keeps the way out')
  if (region === 'crypt') return assert.ok(!plan.mire)
  // The hall has a wall for its landmark: four cells facing the camera, three of rock behind, two to either side, and none of the gate's three.
  const { cols, rows } = plan
  const rock = (i: number, j: number) => i < 0 || j < 0 || i >= cols || j >= rows || plan.solid[j * cols + i]
  const exit = cellAt(plan, zone.exits[0].at)
  const [ei, ej] = [exit % cols, Math.floor(exit / cols)]
  const gate = rock(ei, ej - 1) && [-1, 0, 1].every((n) => !rock(ei + n, ej) && rock(ei + n, ej - 1)) ? [-1, 0, 1].map((n) => [ei + n, ej - 1]) : [-1, 0, 1].map((n) => [ei - 1, ej + n])
  const heart = cellAt(plan, crowd.at)
  const [hi, hj] = [heart % cols, Math.floor(heart / cols)]
  assert.ok(plan.solid.some((_, c) => {
    const [i, j] = [c % cols, Math.floor(c / cols)]
    return [false, true].some((side) => {
      /** `u` along the wall, `n` out of it. */
      const at = (u: number, n: number) => (side ? [i + n, j + u] : [i + u, j + n]) as [number, number]
      const [a, b] = at(1.5, 0)
      // Nearer than any passage or other place has room for one.
      if (Math.hypot(a - hi, b - hj) > 12) return false
      for (let u = -2; u < 6; u++) for (let n = -4; n <= 0; n++) {
        const [a, b] = at(u, n)
        if (n < 0 ? !rock(a, b) || gate.some(([x, z]) => x === a && z === b) : u >= 0 && u < 4 && rock(a, b)) return false
      }
      return true
    })
  }), 'no wall for the landmark of the hall')
  // Mire lies by most camps and in nobody's only way, and never where somebody stands or something lies.
  const { solid, mire } = plan
  assert.ok(mire!.every((m, c) => !m || !solid[c]))
  for (const { at } of [...zone.groups, ...zone.finds, ...zone.exits, { at: zone.start }, { at: zone.pit! }]) assert.ok(!mire![cellAt(plan, at)], 'something in the mire')
  const near = (p: Vec) => mire!.some((m, c) => m && dist(middle(plan, c), p) < 12)
  assert.ok(zone.groups.filter((g) => near(g.at)).length > zone.groups.length / 2, 'hardly any mire')
}

export function checkDungeon(seed: number, region: RegionId = 'crypt') {
  for (const grade of GRADES) {
    const rooms = deepFrom(seed, grade, region)
    const table = fightsIn(region, grade)
    assert.equal(rooms.length, table.length)
    assert.equal(new Set(rooms.map((r) => (r.shape as Plan).solid.map(Number).join(''))).size, rooms.length, 'no shape comes twice')
    for (const [i, r] of rooms.entries()) {
      const plan = r.shape as Plan
      const [fight] = r.groups
      assert.ok(table[i].some((f) => f === fight.waves), 'a fight from the table')
      assert.deepEqual(narrow(plan), [], 'too narrow')
      const been = reach(plan, r.start)
      for (const at of [fight.at, r.exits[0].at]) assert.ok(been.has(cellAt(plan, at)), 'no way through')
      assert.ok(dist(r.start, fight.at) > 9, 'a fight on top of the hero')
      assert.equal(r.exits[0].to, rooms[i + 1]?.id ?? null)
      assert.ok(plan.solid.filter((s, c) => !s && dist(middle(plan, c), fight.at) < 6 * CELL).length > 42, 'no room to dodge')
    }
  }
}
