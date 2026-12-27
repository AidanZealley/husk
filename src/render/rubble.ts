import * as THREE from 'three'
import { ColliderDesc, RigidBodyDesc, World, type RigidBody } from '@dimforge/rapier3d'
import { debris } from './debris'
import type { Stone } from './barriers'

// Scenery meets only stone. Stones also meet each other. No body in the fight belongs here.
const [SCENERY, STONE] = [0x00010002, 0x00020003]

/** One world per Terrace. Its floor, walls and treads are the boxes the player sees. */
export class Rubble {
  private world = new World({ x: 0, y: -17, z: 0 })
  private bodies = new Map<Stone, RigidBody>()
  private owed = 0

  constructor(walls: THREE.InstancedMesh, floor: THREE.Mesh) {
    this.world.timestep = 1 / 120
    this.world.createCollider(ColliderDesc.cuboid(floor.scale.x / 2, 1, floor.scale.z / 2).setTranslation(0, -1, 0).setCollisionGroups(SCENERY))
    const m = new THREE.Matrix4()
    for (let i = 0; i < walls.count; i++) {
      walls.getMatrixAt(i, m)
      const e = m.elements
      this.world.createCollider(ColliderDesc.cuboid(e[0] / 2, e[5] / 2, e[10] / 2).setTranslation(e[12], e[13], e[14]).setCollisionGroups(SCENERY))
    }
  }

  add(stone: Stone, velocity: THREE.Vector3, spin: THREE.Vector3) {
    const { at, size } = stone
    const body = this.world.createRigidBody(RigidBodyDesc.dynamic().setTranslation(at.x, at.y, at.z).setAngvel(spin))
    this.world.createCollider(ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2).setDensity(debris.weight).setRestitution(debris.bounce).setFriction(0.65).setCollisionGroups(STONE), body)
    body.applyImpulse(velocity.multiplyScalar(body.mass() / debris.weight), true)
    this.bodies.set(stone, body)
  }

  remove(stone: Stone) {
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
