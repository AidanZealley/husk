import * as THREE from 'three'
import type { Area } from '../sim/area'
import type { Vec } from '../sim/math'
import { peopleIn, type Person } from '../sim/camp'
import { FACES } from '../sim/foes'
import { neon, toon } from './materials'

/** Sideways, up and toward the counter from the person's feet, then width, height, depth, colour, and how it is turned about the way they look. */
type Box = readonly [x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn?: number]
type Model = { solid: Box[]; glow: Box[]; /** Lifted and let fall, about the shoulder. */ arm: Box[] }

const [SKIN, LEATHER, IRON, CLOTH, WOOD, ROBE] = ['#b98a66', '#5c3d2a', '#4b4a5e', '#3f6d73', '#4a3426', '#6f5fa6']
/** Plain blocks for now, with one thing each to be known by: a hammer over hot iron, a pack as big as its owner, and a wide hat and a long staff with a light in its crook. */
const MODELS: Record<Person, Model> = {
  smith: {
    solid: [
      [-0.2, 0.42, 0, 0.26, 0.84, 0.32, '#2e2a38'], [0.2, 0.42, 0, 0.26, 0.84, 0.32, '#2e2a38'],
      [0, 1.2, 0, 0.92, 0.82, 0.5, SKIN], [0, 0.98, 0.27, 0.66, 1.05, 0.06, LEATHER], [0, 1.82, 0.02, 0.36, 0.38, 0.38, SKIN], [0, 1.72, 0.2, 0.4, 0.3, 0.12, '#8f8a86'],
      [-0.58, 1.12, 0.14, 0.24, 0.78, 0.28, SKIN], [-0.52, 0.86, 0.42, 0.22, 0.22, 0.6, LEATHER],
      // The anvil, on the counter.
      [0, 0.66, 1.4, 0.44, 0.46, 0.4, '#38374a'], [0, 0.98, 1.4, 1.1, 0.24, 0.52, IRON],
    ],
    glow: [[-0.12, 1.14, 1.4, 0.7, 0.08, 0.14, '#ff9a34'], [-1.5, 0.62, 1.45, 0.6, 0.12, 0.5, '#ff7a1c']],
    arm: [[0.58, -0.02, 0.3, 0.24, 0.24, 0.74, SKIN], [0.58, 0.14, 0.72, 0.08, 0.66, 0.08, WOOD], [0.58, 0.48, 0.76, 0.26, 0.26, 0.48, IRON]],
  },
  trader: {
    solid: [
      [0, 0.75, 0, 0.72, 1.5, 0.56, CLOTH], [0, 0.32, 0.04, 0.86, 0.64, 0.68, CLOTH], [0, 1.72, -0.02, 0.5, 0.52, 0.5, '#2f5157'], [0, 1.66, 0.22, 0.32, 0.32, 0.1, '#17131f'],
      [-0.42, 1.05, 0.3, 0.2, 0.2, 0.6, CLOTH], [0.42, 1.05, 0.3, 0.2, 0.2, 0.6, CLOTH],
      // The pack.
      [0, 1.35, -0.56, 1.24, 1.3, 0.56, LEATHER], [0, 2.1, -0.56, 1.5, 0.3, 0.34, '#a98f63'], [0, 1.5, -0.27, 1.28, 0.12, 0.08, '#c0a25c'],
      [-0.9, 0.62, 1.42, 0.4, 0.32, 0.36, '#7f766f'], [-0.6, 0.56, 1.55, 0.26, 0.22, 0.26, '#8d7f78'], [0.95, 0.66, 1.42, 0.46, 0.44, 0.4, WOOD],
    ],
    glow: [[-0.09, 1.7, 0.28, 0.07, 0.06, 0.03, '#ffd98a'], [0.09, 1.7, 0.28, 0.07, 0.06, 0.03, '#ffd98a'], [0.1, 0.7, 1.45, 0.24, 0.42, 0.24, '#4fc9ea', Math.PI / 4]],
    arm: [],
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
    arm: [],
  },
}
/** Which way each looks. Whoever is behind a counter looks over it, and out in the open that is toward whoever plays. */
const LOOKS: Partial<Record<Person, number>> = { teacher: FACES }
const SHOULDER = 1.42
/** The middle of the anvil's top, from the smith's feet. The first of the smith's lights is the iron that lies there. */
export const ANVIL = { y: 1.1, z: 1.4 }
/** Seconds from one blow of the smith to the next, and how far through them the hammer lands. */
const [BLOW, LANDS] = [1.5, 0.71]
/** Whether the hammer came down between two moments. */
export const rang = (before: number, now: number) => Math.floor(now / BLOW - LANDS) > Math.floor(before / BLOW - LANDS)
const [M, C, UP, P, S, Q, ACROSS] = [new THREE.Matrix4(), new THREE.Color(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 0, 0)]
/** Room for one of everybody. */
const count = (part: keyof Model) => Object.values(MODELS).reduce((n, m) => n + m[part].length, 0)

/** The people of a camp. Both meshes are made with the stage and only filled in camp, so walking into one compiles nothing. */
export class CampMark {
  private solid: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  private glow: THREE.InstancedMesh<THREE.BoxGeometry, THREE.Material>
  /** Which of the solid blocks are in the smith's raised arm, and where the shoulder is. */
  private arms: { from: number; at: THREE.Vector3; boxes: Box[] }[] = []

  /** Which of the lights is the smith's own hot iron, and whether it is on the anvil. */
  private iron = { i: 0, at: new THREE.Matrix4() }
  private own = true

  constructor(scene: THREE.Scene) {
    const pool = (material: THREE.Material, n: number) => {
      const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, n)
      m.setColorAt(0, C.set('#ffffff'))
      m.frustumCulled = false
      scene.add(m)
      return m
    }
    this.solid = pool(toon(), count('solid') + count('arm'))
    this.glow = pool(neon('#ffffff', 1), count('glow'))
    this.solid.castShadow = this.solid.receiveShadow = true
  }

  enter(area: Area) {
    this.place(peopleIn(area))
  }

  place(people: ReturnType<typeof peopleIn>, height: (p: Vec) => number = () => 0) {
    this.solid.visible = this.glow.visible = people.length > 0
    this.arms = []
    let [solid, glow] = [0, 0]
    for (const { id, at } of people) {
      const { solid: all, glow: lit, arm } = MODELS[id]
      const [looks, feet] = [LOOKS[id] ?? 0, new THREE.Vector3(at.x, height(at), at.z)]
      const put = (mesh: THREE.InstancedMesh, i: number, [x, y, z, w, h, d, color, turn = 0]: Box, power = 1) => {
        mesh.setMatrixAt(i, M.compose(P.set(x, y, z).applyAxisAngle(UP, looks).add(feet), Q.setFromAxisAngle(UP, turn + looks), S.set(w, h, d)))
        mesh.setColorAt(i, C.set(color).multiplyScalar(power))
      }
      for (const b of all) put(this.solid, solid++, b)
      if (id === 'smith') this.iron.i = glow
      for (const b of lit) put(this.glow, glow++, b, 1.7)
      if (arm.length) this.arms.push({ from: solid, at: feet.clone().setY(feet.y + SHOULDER), boxes: arm })
      for (const b of arm) put(this.solid, solid++, b)
    }
    this.glow.getMatrixAt(this.iron.i, this.iron.at)
    this.own = true
    for (const mesh of [this.solid, this.glow]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
  }

  /** `hammer` is how high the smith holds it, from 0 to 1, while there is something of the player's on the anvil. Otherwise the smith has work of their own. */
  tick(time: number, hammer: number | null = null) {
    if (!this.solid.visible) return
    const own = hammer === null
    if (own !== this.own) {
      this.own = own
      this.glow.setMatrixAt(this.iron.i, own ? this.iron.at : M.makeScale(0, 0, 0))
      this.glow.instanceMatrix.needsUpdate = true
    }
    // Slowly up, then down at once, and a moment's rest on the iron.
    const t = (time / BLOW) % 1
    const lift = hammer ?? (t < 0.62 ? Math.sin((t / 0.62) * (Math.PI / 2)) : Math.max(0, 1 - (t - 0.62) / (LANDS - 0.62)))
    Q.setFromAxisAngle(ACROSS, 0.28 - lift * 1.25)
    for (const { from, at, boxes } of this.arms) boxes.forEach(([x, y, z, w, h, d], i) => this.solid.setMatrixAt(from + i, M.compose(P.set(x, y, z).applyQuaternion(Q).add(at), Q, S.set(w, h, d))))
    this.solid.instanceMatrix.needsUpdate = true
  }
}
