import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as THREE from 'three'
import type { Run, RunEvent, Shot } from '../src/sim/run.ts'
import { ARSENAL, barrelOf, type Case, Flights, play, wield } from './hero.ts'

const NORTH = { x: 0, z: 1 }
const GUNS = Object.keys(ARSENAL.gun) as (keyof typeof ARSENAL.gun)[]
const armed = (gun: string, more: Partial<Case> = {}): Case => ({ way: 'b', gun, ...more })
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

test('the end of the barrel is at the end of each gun', () => {
  for (const gun of GUNS) {
    const at = new THREE.Group()
    const mover = (to: THREE.Group) => { const g = new THREE.Group(); to.add(g); return g }
    wield({ hand: new THREE.Group(), gun: at, move: mover } as unknown as Parameters<typeof wield>[0], { weapon: 'worn', gun })
    at.updateMatrixWorld(true)
    const [end, p] = [barrelOf({ weapon: 'worn', gun }, null), new THREE.Vector3()]
    const corners: THREE.Vector3[] = []
    at.traverse((o) => { if (o instanceof THREE.Mesh) for (let i = 0; i < o.geometry.attributes.position.count; i++) corners.push(p.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld).clone()) })
    // The metal round the mouth, on both sides of its middle, and nothing across the barrel's line beyond it.
    const rim = corners.filter((c) => Math.abs(c.z - end.z) < .03 && Math.hypot(c.x, c.y - end.y) < .14)
    assert.ok(rim.some((c) => c.x > .01) && rim.some((c) => c.x < -.01), `${gun}: nothing round its mouth`)
    const beyond = corners.filter((c) => c.z > end.z + .05 && Math.hypot(c.x, c.y - end.y) < .015)
    assert.equal(beyond.length, 0, `${gun}: its barrel goes on past the end`)
  }
})

test('a shot is first seen at the end of the barrel, and is on its true path well before it is far off', () => {
  for (const gun of GUNS) for (const way of ['now', 'a', 'b'] as const) for (const acts of [[[.8, { shoot: true }]], [[.4, { move: NORTH }], [.8, { shoot: true, move: { x: 1, z: 0 }, aim: NORTH }]]] as Parameters<typeof play>[1][]) {
    const frames = play({ way, gun }, acts)
    const first = frames.findIndex((f) => f.shots.fired.length)
    const { shots, barrel } = frames[first]
    assert.ok(shots.flights[0].at.distanceTo(barrel) < 1e-6, `${gun}: starts ${shots.flights[0].at.distanceTo(barrel).toFixed(2)} away`)
    const { id, x, z } = shots.true[0]
    let was = -1
    for (const f of frames.slice(first)) {
      const i = f.shots.true.findIndex((s) => s.id === id)
      if (i < 0) break
      const [s, drawn] = [f.shots.true[i], f.shots.flights[i].at]
      if (flat(s, { x, z }) >= 1.6) assert.ok(flat(drawn, s) < 1e-6, `${gun}: still off its path`)
      assert.ok(drawn.z > was, `${gun}: goes backwards`)
      was = drawn.z
    }
  }
})

test('a shot at arm\'s length is still seen to reach what it hits', () => {
  for (const gun of ['old', 'scent', 'spur']) for (const foe of [.9, 1.2, 1.6, 2]) {
    const frames = play(armed(gun, { foe }), [[.3, { shoot: true }]])
    const f = frames.find((o) => o.shots.fired.length)!
    const [{ at, way, long, hit }] = f.shots.flights
    // Either it is on its way from the barrel, or it is the whole line from there to the enemy.
    const ends = way.clone().normalize().multiplyScalar(hit ? long / 2 : 0)
    assert.ok(at.clone().sub(ends).distanceTo(f.barrel) < 1e-6, `${gun} at ${foe}: does not start at the barrel`)
    if (hit) assert.ok(flat(at.clone().add(ends), f.foe!) < .6, `${gun} at ${foe}: falls short`)
  }
})

test('everyone\'s shots leave their own gun', () => {
  const flights = new Flights()
  const shot = (id: number, by: number): Shot => ({ id, by, x: by * 10, z: 1, vx: 0, vz: 24, life: .4, from: 'pistol' })
  const said = (hero: number): RunEvent => ({ type: 'shot', hero, gun: 'pistol', facing: 0, x: hero * 10, z: .9 })
  flights.hear([said(1), said(0)])
  const barrels = [new THREE.Vector3(.2, 1.5, 1.2), new THREE.Vector3(10.2, 1.4, 1.3)]
  const { flights: drawn } = flights.draw({ shots: [shot(1, 1), shot(2, 0), { ...shot(3, 0), z: 9 }] } as Run, 1 / 60, (i) => barrels[i])
  assert.deepEqual(drawn.map((d) => d.at.toArray()), [barrels[1].toArray(), barrels[0].toArray(), [0, 1.6, 9]])
})
