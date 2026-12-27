import * as THREE from 'three'
import type { Vec } from '../sim/math'
import type { Run } from '../sim/run'
import { peopleIn, type Person } from '../sim/camp'
import { FACES } from '../sim/foes'
import { neon, toon } from './materials'
import { type Model, person } from './people/person'
import { smith } from './people/smith'

export { ANVIL, rang } from './people/smith'

/** Sideways, up and toward the counter from the person's feet, then width, height, depth, colour, and how it is turned about the way they look. */
type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn?: number]
type Blocks = { solid: Box[]; glow: Box[] }

const [SKIN, LEATHER, CLOTH, WOOD, ROBE] = ['#b98a66', '#5c3d2a', '#3f6d73', '#4a3426', '#6f5fa6']
const MODELS: Record<Person, Model | Blocks> = {
  smith,
  trader: {
    solid: [
      [0, 0.75, 0, 0.72, 1.5, 0.56, CLOTH], [0, 0.32, 0.04, 0.86, 0.64, 0.68, CLOTH], [0, 1.72, -0.02, 0.5, 0.52, 0.5, '#2f5157'], [0, 1.66, 0.22, 0.32, 0.32, 0.1, '#17131f'],
      [-0.42, 1.05, 0.3, 0.2, 0.2, 0.6, CLOTH], [0.42, 1.05, 0.3, 0.2, 0.2, 0.6, CLOTH],
      // The pack.
      [0, 1.35, -0.56, 1.24, 1.3, 0.56, LEATHER], [0, 2.1, -0.56, 1.5, 0.3, 0.34, '#a98f63'], [0, 1.5, -0.27, 1.28, 0.12, 0.08, '#c0a25c'],
      [-0.9, 0.62, 1.42, 0.4, 0.32, 0.36, '#7f766f'], [-0.6, 0.56, 1.55, 0.26, 0.22, 0.26, '#8d7f78'], [0.95, 0.66, 1.42, 0.46, 0.44, 0.4, WOOD],
    ],
    glow: [[-0.09, 1.7, 0.28, 0.07, 0.06, 0.03, '#ffd98a'], [0.09, 1.7, 0.28, 0.07, 0.06, 0.03, '#ffd98a'], [0.1, 0.7, 1.45, 0.24, 0.42, 0.24, '#4fc9ea', Math.PI / 4]],
  },
  teacher: {
    solid: [
      [0, 0.3, 0, 0.92, 0.6, 0.8, ROBE], [0, 0.95, 0, 0.7, 0.8, 0.56, ROBE], [0, 1.28, 0.02, 0.86, 0.26, 0.62, '#b7a680'], [0, 0.72, 0.29, 0.2, 1.1, 0.06, '#b7a680'],
      [0, 1.62, 0.02, 0.34, 0.36, 0.34, SKIN], [0, 1.48, 0.2, 0.26, 0.3, 0.12, '#cfc6b4'],
      // The hat.
      [0, 1.8, 0, 1.12, 0.09, 1.12, '#463a72', Math.PI / 4], [0, 1.96, -0.03, 0.46, 0.26, 0.46, '#463a72'], [0.03, 2.16, -0.1, 0.26, 0.24, 0.26, '#463a72'],
      // One arm out to the staff, and the other behind the back.
      [0.5, 1.12, 0.24, 0.22, 0.24, 0.62, ROBE], [-0.44, 1.02, -0.08, 0.22, 0.56, 0.32, ROBE], [0.52, 1.1, 0.56, 0.16, 0.16, 0.16, SKIN],
      [0.52, 1.2, 0.58, 0.09, 2.4, 0.09, WOOD], [0.52, 2.4, 0.48, 0.09, 0.09, 0.3, WOOD], [0.52, 2.58, 0.36, 0.09, 0.4, 0.09, WOOD], [0.52, 2.76, 0.48, 0.09, 0.09, 0.3, WOOD],
    ],
    glow: [[0.52, 2.58, 0.55, 0.17, 0.2, 0.17, '#f6ecd0', Math.PI / 4]],
  },
}
/** Which way each looks. Whoever is behind a counter looks over it, and out in the open that is toward whoever plays. */
const LOOKS: Partial<Record<Person, number>> = { teacher: FACES }
const [M, C, UP, P, S, Q] = [new THREE.Matrix4(), new THREE.Color(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]
/** Room for one of everybody. */
const count = (part: keyof Blocks) => Object.values(MODELS).reduce((n, m) => typeof m === 'function' ? n : n + m[part].length, 0)

/** The old figures share two pools until they have models of their own. */
export class CampMark {
  private solid: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  private glow: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  private people = new Map<Person, ReturnType<typeof person>>()
  heroes: readonly Vec[] = []
  private shown = ''

  constructor(private scene: THREE.Scene) {
    for (const [id, model] of Object.entries(MODELS)) {
      if (typeof model === 'function') this.people.set(id as Person, person(scene, model))
    }
    const pool = (material: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, n)
      m.setColorAt(0, C.set('#ffffff'))
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    this.solid = pool(toon(), count('solid'))
    this.glow = pool(neon('#ffffff', 1), count('glow'))
    this.solid.castShadow = this.solid.receiveShadow = true
  }

  /** Who is here, whenever that changes. Outside a camp that is the teacher, once they come. */
  show(run: Run) {
    const people = peopleIn(run), now = `${run.area.id} ${people.map((p) => p.id)}`
    if (now === this.shown) return
    this.shown = now
    this.place(people, (p) => run.area.terrain?.height(p) ?? 0)
  }

  place(people: ReturnType<typeof peopleIn>, height: (p: Vec) => number = () => 0) {
    this.solid.visible = this.glow.visible = people.length > 0
    // Keep idle skeletons out of the scene graph while away from camp.
    for (const p of this.people.values()) p.root.removeFromParent()
    let [solid, glow] = [0, 0]
    for (const { id, at } of people) {
      const model = MODELS[id]
      if (typeof model === 'function') {
        const { root } = this.people.get(id)!
        root.position.set(at.x, height(at), at.z)
        root.rotation.y = LOOKS[id] ?? 0
        this.scene.add(root)
        continue
      }
      const [looks, feet] = [LOOKS[id] ?? 0, new THREE.Vector3(at.x, height(at), at.z)]
      const put = (mesh: THREE.InstancedMesh, i: number, [x, y, z, w, h, d, color, turn = 0]: Box, power = 1) => {
        mesh.setMatrixAt(i, M.compose(P.set(x, y, z).applyAxisAngle(UP, looks).add(feet), Q.setFromAxisAngle(UP, turn + looks), S.set(w, h, d)))
        mesh.setColorAt(i, C.set(color).multiplyScalar(power))
      }
      for (const b of model.solid) put(this.solid, solid++, b)
      for (const b of model.glow) put(this.glow, glow++, b, 1.7)
    }
    this.solid.count = solid
    this.glow.count = glow
    for (const mesh of [this.solid, this.glow]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
  }

  /** A piece on the anvil drives the hammer. Otherwise the smith has work of their own. */
  tick(time: number, hammer: number | null = null) {
    for (const p of this.people.values()) if (p.root.parent) p.tick(time, hammer, this.heroes)
  }
}
