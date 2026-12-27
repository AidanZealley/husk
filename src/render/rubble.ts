import type * as THREE from 'three'
import { type Area, CELL, middle } from '../sim/area'
import { groundBlocks } from './ground'
import { ColliderDesc, RigidBodyDesc, World, type RigidBody } from '@dimforge/rapier3d'
import { debris } from './debris'
import type { Piece } from './cut'

// Scenery meets only stone. Stones also meet each other. No body in the fight belongs here.
const [SCENERY, STONE] = [0x00010002, 0x00020003]

/** One world per arena on two levels. Its floor, walls and treads are the boxes the player sees. */
export class Rubble {
  private world = new World({ x: 0, y: -17, z: 0 })
  private bodies = new Map<Piece, RigidBody>()
  private owed = 0

  constructor(area: Area, high: number[]) {
    this.world.timestep = 1 / 120
    const plan = area.shape
    if (plan.kind !== 'plan') return
    const box = (x: number, z: number, w: number, d: number, h: number, y = h / 2) =>
      this.world.createCollider(ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setCollisionGroups(SCENERY))
    box(0, 0, plan.cols * CELL, plan.rows * CELL, 2, -1)
    high.forEach((h, cell) => {
      if (!h) return
      const { x, z } = middle(plan, cell)
      box(x, z, CELL, CELL, h)
    })
    groundBlocks(area, (x, z, w, d, h) => box(x, z, w, d, h))
  }

  add(stone: Piece, velocity: THREE.Vector3, spin: THREE.Vector3) {
    const { at, size } = stone
    const body = this.world.createRigidBody(RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setRotation(stone.rest).setAngvel(spin).setGravityScale(debris.weight))
    this.world.createCollider(ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setRestitution(debris.bounce).setFriction(0.65).setCollisionGroups(STONE), body)
    body.applyImpulse(velocity.multiplyScalar(body.mass()), true)
    this.bodies.set(stone, body)
  }

  /** Throws up whatever lies within `size` of a blow, and wakes it. */
  stir(at: THREE.Vector3, size: number, speed: number) {
    for (const body of this.bodies.values()) {
      const p = body.translation()
      const [x, y, z] = [p.x - at.x, p.y - at.y, p.z - at.z]
      const far = Math.hypot(x, y, z)
      if (far > size) continue
      const push = speed * debris.force * (1 - (0.7 * far) / size) * body.mass()
      const flat = Math.hypot(x, z) || 1
      // No two alike, by how big they are and where they lie, or they would rise as one.
      const own = 0.6 + 0.8 * Math.abs(Math.sin(p.x * 37 + p.z * 91))
      body.applyImpulse({ x: (x / flat) * push * own * debris.scatter, y: push * (1.5 - own * 0.6), z: (z / flat) * push * own * debris.scatter }, true)
      body.setAngvel({ x: (z / flat) * 9 * own * debris.spin, y: (own - 1) * 12 * debris.spin, z: (-x / flat) * 9 * own * debris.spin }, true)
      body.setGravityScale(debris.weight, false)
    }
  }

  remove(stone: Piece) {
    const body = this.bodies.get(stone)
    if (body) this.world.removeRigidBody(body)
    this.bodies.delete(stone)
  }

  private awake() {
    for (const body of this.bodies.values()) if (!body.isSleeping()) return true
    return false
  }

  step(dt: number) {
    if (!this.awake()) return false
    this.owed += dt
    const step = this.world.timestep
    while (this.owed >= step) {
      this.world.step()
      this.owed -= step
    }
    for (const [stone, body] of this.bodies) {
      if (body.isSleeping()) continue
      body.translation(stone.at)
      body.rotation(stone.turn)
    }
    return true
  }

  dispose() { this.world.free() }
}
