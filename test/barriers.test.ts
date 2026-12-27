import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import { type Plan } from '../src/sim/area.ts'
import { ARENAS } from '../src/sim/arenas.ts'
import { edges } from '../src/sim/levels.ts'
import { render } from './render.ts'

const { Barriers } = await render<typeof import('../src/render/barriers.ts')>('barriers')
const area = ARENAS.terrace, plan = area.shape as Plan

test('a whole round can break and rebuild even before the solver loads', () => {
  const pool = () => new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 400)
  const rails = pool(), loose = pool()
  for (const mesh of [rails, loose]) mesh.setColorAt(0, new THREE.Color())
  const barriers = new Barriers(rails, loose, '#ffffff', plan, pool(), new THREE.Mesh())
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
