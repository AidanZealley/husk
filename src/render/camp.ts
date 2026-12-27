import type * as THREE from 'three'
import type { Run } from '../sim/run'
import { peopleIn, type Person } from '../sim/camp'
import { FACES } from '../sim/foes'
import type { Vec } from '../sim/math'
import { type Model, person } from './people/person'
import { smith } from './people/smith'
import { teacher } from './people/teacher'
import { trader } from './people/trader'

export { ANVIL, rang } from './people/smith'

const MODELS: Record<Person, Model> = { smith, trader, teacher }

/** Build everyone with the stage, including the teacher who can appear as a way opens. */
export class CampMark {
  private people = new Map<Person, ReturnType<typeof person>>()
  heroes: readonly Vec[] = []

  constructor(private scene: THREE.Scene) {
    for (const id of Object.keys(MODELS) as Person[]) {
      const p = person(scene, MODELS[id])
      this.people.set(id, p)
      // The teacher faces the camera. The others look over their counters.
      p.root.rotation.y = id === 'teacher' ? FACES : 0
    }
  }

  show(run: Run, height?: (at: Vec) => number) {
    const here = peopleIn(run)
    for (const [id, { root }] of this.people) {
      const spot = here.find((p) => p.id === id)
      if (!spot) {
        root.removeFromParent()
        continue
      }
      const { at } = spot
      root.position.set(at.x, height?.(at) ?? 0, at.z)
      if (!root.parent) this.scene.add(root)
    }
  }

  /** A piece on the anvil drives the hammer. Otherwise the smith has work of their own. */
  tick(time: number, hammer: number | null = null) {
    for (const p of this.people.values()) if (p.root.parent) p.tick(time, hammer, this.heroes)
  }
}
