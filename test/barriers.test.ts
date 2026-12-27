import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { type Plan } from '../src/sim/area.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { edges } from '../src/sim/levels.ts'
import { render } from './render.ts'

const { Barriers } = await render<typeof import('../src/render/barriers.ts')>('barriers')
const area = ARENAS.terrace, plan = area.shape as Plan

function pool() {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 400)
  mesh.setColorAt(0, new THREE.Color())
  return mesh
}

test('a whole round can break and rebuild even before the solver loads', () => {
  const rails = pool(), loose = pool()
  const barriers = new Barriers(rails, loose, '#ffffff', area, [])
  const broken = edges(plan).map(e => e.id)
  const whole = rails.instanceMatrix.array.slice()
  barriers.draw(broken, 1 / 60)
  assert.equal(loose.count, 126)
  const down = loose.instanceMatrix.array.slice()
  barriers.draw([], 0)
  assert.deepEqual(loose.instanceMatrix.array, down)
  for (let i = 0; i < 200; i++) barriers.draw([], 1 / 60)
  assert.equal(loose.count, 0)
  assert.deepEqual(rails.instanceMatrix.array, whole)
})

test('a candle goes dark on impact and lights again only when the post is whole', () => {
  const gallery = ARENAS.gallery
  const barriers = new Barriers(pool(), pool(), '#fff', gallery, [])
  const { id } = (gallery.shape as Plan).clutter!.find(c => c.material === 'wood')!
  const n = barriers.fires().length
  assert.ok(n > 0)
  assert.equal(barriers.draw([id], 1 / 60), true)
  assert.equal(barriers.fires().length, n - 1)
  barriers.draw([], 0)
  assert.equal(barriers.fires().length, n - 1)
  for (let i = 0; i < 150; i++) barriers.draw([], 1 / 60)
  assert.equal(barriers.fires().length, n)
})

test('the entire Gallery fits in the standing and moving meshes and returns before the next wave', () => {
  const gallery = ARENAS.gallery, plan = gallery.shape as Plan
  const rails = pool(), loose = pool()
  const barriers = new Barriers(rails, loose, '#fff', gallery, [])
  const broken = [...edges(plan), ...plan.clutter!].map(e => e.id)
  assert.ok(rails.count <= rails.instanceMatrix.count)
  const before = rails.count
  barriers.draw(broken, 1 / 60)
  assert.equal(loose.count, 326)
  assert.ok(loose.count <= loose.instanceMatrix.count)
  assert.equal(barriers.fires().length, 0)
  for (let i = 0; i < 3.2 * 60; i++) barriers.draw([], 1 / 60)
  assert.equal(rails.count, before)
  assert.equal(barriers.fires().length, 4)
})
