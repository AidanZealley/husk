import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Vector3 } from 'three'
import { CELL, type Plan } from '../src/sim/area.ts'
import { ZONE } from '../src/sim/places.ts'
import { FLAT } from '../src/render/kit/kit.ts'
import { lay } from '../src/render/kit/lay.ts'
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
