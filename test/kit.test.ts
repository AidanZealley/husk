import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { CELL, type Plan } from '../src/sim/area.ts'
import { ZONE } from '../src/sim/places.ts'
import { FLAT } from '../src/render/kit/kit.ts'
import { lay, PLACES } from '../src/render/kit/lay.ts'
import { isNear, MOST, patches } from '../src/render/kit/patches.ts'

const { cols, rows, solid } = ZONE.shape as Plan
const isFloor = (x: number, z: number) => {
  const [i, j] = [Math.floor(x / CELL + cols / 2), Math.floor(z / CELL + rows / 2)]
  return i >= 0 && j >= 0 && i < cols && j < rows && !solid[j * cols + i]
}
/** Points all over a piece, worked out from its matrix alone. */
const points = (p: ReturnType<typeof lay>['pieces'][number]) => [-0.5, -0.17, 0.17, 0.5].flatMap((x) => [-0.5, 0, 0.5].flatMap((y) => [-0.5, -0.17, 0.17, 0.5].map((z) => new Vector3(x, y, z).applyMatrix4(p.at))))
/** Where somebody's middle can be: on floor, and further than this from any wall. */
const BODY = 0.32
const canStand = (x: number, z: number) => [0, -BODY, BODY].every((a) => [0, -BODY, BODY].every((b) => isFloor(x + a, z + b)))
/** From the camera's side, a point covers the floor this far behind it for each metre it is high. */
const BEHIND = 1 / Math.tan((35 * Math.PI) / 180) / Math.SQRT2
/** What the lowest walls may cover: a strip no wider than a boot. */
const BOOT = 0.45

const kit = lay(ZONE)
/** Half of what a 16:9 screen shows at play size, in metres. */
const [HALF_WIDE, HALF_HIGH] = [11.5, 6.5]
/** A step or two brings this much more into view. */
const JUST_OFF = 1
const stone = kit.pieces.filter((p) => p.layer !== 'slab')

test('scenery never hides floor that somebody could stand on', () => {
  for (const p of stone) for (const { x, y, z } of points(p)) {
    const by = Math.max(0, y - BOOT) * BEHIND
    if (y <= BOOT) continue
    assert.ok(!canStand(x - by, z - by), `${p.layer} at ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`)
  }
})

test('what looks solid stands on wall, and floor holds only what can be walked over', () => {
  for (const p of stone) for (const { x, z } of points(p)) assert.ok(!canStand(x, z), `${p.layer} over floor at ${x.toFixed(1)},${z.toFixed(1)}`)
  for (const p of kit.pieces.filter((p) => p.layer === 'slab')) for (const { y } of points(p)) assert.ok(y <= FLAT + 1e-6)
})

test('every cell of wall that borders floor has stone on it', () => {
  const built = new Set(stone.map((p) => { const { 12: x, 14: z } = p.at.elements; return Math.floor(z / CELL + rows / 2) * cols + Math.floor(x / CELL + cols / 2) }))
  const bare: string[] = []
  solid.forEach((s, c) => { if (s && [1, -1, cols, -cols].some((d) => solid[c + d] === false) && !built.has(c)) bare.push(`${c % cols},${Math.floor(c / cols)}`) })
  assert.deepEqual(bare, [])
})

test('there is always room for the pieces near the view', () => {
  const all = patches(kit.pieces)
  solid.forEach((s, c) => {
    if (s) return
    const at = { x: ((c % cols) + 0.5 - cols / 2) * CELL, z: (Math.floor(c / cols) + 0.5 - rows / 2) * CELL }
    const near = all.filter((p) => isNear(p, at))
    for (const [layer, most] of Object.entries(MOST) as [keyof typeof MOST, number][]) {
      const n = near.reduce((sum, p) => sum + p.at[layer].length / 16, 0)
      assert.ok(n <= most, `${n} pieces of ${layer}`)
    }
  })
})

test('the same drawing always gives the same scenery', () => assert.deepEqual(lay(ZONE).pieces, kit.pieces))

test('from everywhere along the way on, the next fire or its light is on the screen or just off it', () => {
  const way = kit.land.spine.map((c) => kit.land.middle(c))
  const fires = kit.fires.filter((f) => f.size).map((f) => {
    const far = way.map((p) => Math.hypot(p.x - f.x, p.z - f.z))
    return { ...f, step: far.indexOf(Math.min(...far)), light: f.great ? 7 : 3.6 }
  }).filter((f) => f.step < way.length - 1)
  const last = Math.max(...fires.map((f) => f.step))
  way.slice(0, last).forEach((p, step) => {
    const [i, j] = [Math.floor(p.x / CELL + cols / 2), Math.floor(p.z / CELL + rows / 2)]
    if (!PLACES.zone.finished.some(([l, t, r, b]) => i >= l && i <= r && j >= t && j <= b)) return
    const seen = fires.some((f) => {
      const [x, z] = [f.x - p.x, f.z - p.z]
      const [right, up] = [(x - z) * Math.SQRT1_2, -(x + z) * Math.SQRT1_2 * Math.sin((35 * Math.PI) / 180) + f.y * Math.cos((35 * Math.PI) / 180)]
      return f.step > step && Math.abs(right) < HALF_WIDE + f.light + JUST_OFF && Math.abs(up) < HALF_HIGH + f.light * 0.57 + JUST_OFF
    })
    assert.ok(seen, `nothing leads on from ${i},${j}`)
  })
})
