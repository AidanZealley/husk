import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { type Area, CELL, type Plan } from '../src/sim/area.ts'
import { CAMP } from '../src/sim/camp.ts'
import { DEEP, ROOMS, ZONE } from '../src/sim/places.ts'
import { FLAT } from '../src/render/kit/kit.ts'
import { kindsOf } from '../src/render/kit/kinds.ts'
import { lay } from '../src/render/kit/lay.ts'
import { isNear, MOST, patches } from '../src/render/kit/patches.ts'
import { invent, mirror, turn } from '../tools/replan.ts'

/** Where somebody's middle can be: on floor, and further than this from any wall. */
const BODY = 0.32
/** From the camera's side, a point covers the floor this far behind it for each metre it is high. */
const BEHIND = 1 / Math.tan((35 * Math.PI) / 180) / Math.SQRT2
/** What the lowest walls may cover: a strip no wider than a boot. */
const BOOT = 0.45
/** Half of what a 16:9 screen shows at play size, in metres. */
const [HALF_WIDE, HALF_HIGH] = [11.5, 6.5]
/** A step or two brings this much more into view. */
const JUST_OFF = 1

/** The zone, the rooms under it, and plans nobody has dressed: the zone the other way round and turned on its side, and some made up by dice. */
const AREAS: Record<string, Area> = {
  camp: CAMP, zone: ZONE, mirrored: mirror(ZONE), turned: turn(ZONE), 'mirrored and turned': turn(mirror(ZONE)),
  ...Object.fromEntries([...ROOMS, ...Object.values(DEEP).flat()].map((a) => [a.id, a])),
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => [`invented ${seed}`, invent(seed)])),
}

/** Points all over a piece, worked out from its matrix alone. */
const points = (p: ReturnType<typeof lay>['pieces'][number]) => [-0.5, -0.17, 0.17, 0.5].flatMap((x) => [-0.5, 0, 0.5].flatMap((y) => [-0.5, -0.17, 0.17, 0.5].map((z) => new Vector3(x, y, z).applyMatrix4(p.at))))

for (const [name, area] of Object.entries(AREAS)) {
  const { cols, rows, solid } = area.shape as Plan
  const isFloor = (x: number, z: number) => {
    const [i, j] = [Math.floor(x / CELL + cols / 2), Math.floor(z / CELL + rows / 2)]
    return i >= 0 && j >= 0 && i < cols && j < rows && !solid[j * cols + i]
  }
  const canStand = (x: number, z: number) => [0, -BODY, BODY].every((a) => [0, -BODY, BODY].every((b) => isFloor(x + a, z + b)))
  const kit = lay(area)
  const stone = kit.pieces.filter((p) => p.layer !== 'slab')

  test(`${name}: scenery never hides floor that somebody could stand on`, () => {
    for (const p of stone) for (const { x, y, z } of points(p)) {
      if (y <= BOOT) continue
      const by = (y - BOOT) * BEHIND
      assert.ok(!canStand(x - by, z - by), `${p.layer} at ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`)
    }
  })

  test(`${name}: what looks solid stands on wall, and floor holds only what can be walked over`, () => {
    for (const p of stone) for (const { x, z } of points(p)) assert.ok(!canStand(x, z), `${p.layer} over floor at ${x.toFixed(1)},${z.toFixed(1)}`)
    for (const p of kit.pieces.filter((p) => p.layer === 'slab')) for (const { y } of points(p)) assert.ok(y <= FLAT + 1e-6)
  })

  test(`${name}: every cell of wall that borders floor has stone on it`, () => {
    const built = new Set(stone.flatMap((p) => points(p).map(({ x, z }) => {
      // The very edge of a piece belongs to neither cell.
      const { 12: mx, 14: mz } = p.at.elements
      return Math.floor((z + (mz - z) * 0.1) / CELL + rows / 2) * cols + Math.floor((x + (mx - x) * 0.1) / CELL + cols / 2)
    })))
    const bare: string[] = []
    solid.forEach((s, c) => { if (s && [1, -1, cols, -cols].some((d) => solid[c + d] === false) && !built.has(c)) bare.push(`${c % cols},${Math.floor(c / cols)}`) })
    assert.deepEqual(bare, [])
  })

  test(`${name}: there is always room for the pieces near the view`, () => {
    const all = patches(kit.pieces).map((p) => ({ x: p.x, z: p.z, n: Object.fromEntries(Object.entries(p.at).map(([l, a]) => [l, a.length / 16])) }))
    solid.forEach((s, c) => {
      if (s) return
      const at = kit.land.middle(c)
      const near = all.filter((p) => isNear(p, at))
      for (const [layer, most] of Object.entries(MOST)) {
        const n = near.reduce((sum, p) => sum + p.n[layer], 0)
        assert.ok(n <= most, `${n} pieces of ${layer} at ${c % cols},${Math.floor(c / cols)}`)
      }
    })
  })

  test(`${name}: from everywhere along every way, the next fire toward the way out is on the screen or just off it`, () => {
    const { ahead, trodden, trail, middle } = kit.land
    const lost: string[] = []
    for (const cell of [...trodden, ...trail]) {
      const path = ahead(cell).map(middle)
      // The way out is lit, and close enough to see.
      if (path.length < 4) continue
      const seen = kit.fires.some((f) => {
        if (!f.size) return false
        const far = path.map((p) => Math.hypot(p.x - f.x, p.z - f.z))
        const [near, light] = [Math.min(...far), f.great ? 7 : 3.6]
        const [x, z] = [f.x - path[0].x, f.z - path[0].z]
        const [right, up] = [(x - z) * Math.SQRT1_2, -(x + z) * Math.SQRT1_2 * Math.sin((35 * Math.PI) / 180) + f.y * Math.cos((35 * Math.PI) / 180)]
        return near < 12 && far.indexOf(near) > 0 && Math.abs(right) < HALF_WIDE + light + JUST_OFF && Math.abs(up) < HALF_HIGH + light * 0.57 + JUST_OFF
      })
      if (!seen) lost.push(`${cell % cols},${Math.floor(cell / cols)}`)
    }
    assert.deepEqual(lost, [])
  })

  test(`${name}: neighbours are of different kinds`, () => {
    const kinds = kindsOf(kit.land.chambers, area.kind)
    for (const [c, kind] of kinds) for (const l of c.links) assert.notEqual(kinds.get(l), kind)
  })
}

test('the same drawing always gives the same scenery', () => assert.deepEqual(lay(ZONE).pieces, lay(ZONE).pieces))

test('the hall before the way down has 10 m of open floor in its middle', () => {
  const { chambers, middle, isFloor } = lay(ZONE).land
  const { x, z } = middle(chambers.find((c) => c.exit)!.heart)
  for (let a = 0; a < 48; a++) for (let r = 0; r <= 5; r += 0.25) assert.ok(isFloor(x + Math.sin((a * Math.PI) / 24) * r, z + Math.cos((a * Math.PI) / 24) * r))
})
