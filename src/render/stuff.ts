import * as THREE from 'three'
import type { Dye } from './finish'
import { ball, dye, facet, gem, horn, ring, wedge } from './gear/kit'
import { part } from './parts'

/**
 * The materials as things: what lies on the floor, what their icons are drawn from, and whatever else wants to show one. They wear the hero's
 * own paints. Each is about 1 from its middle to its edge.
 */
type Bit = (at: THREE.Object3D) => void
type Stuff = {
  /** What it comes in. Something common lies about as several of these, and anything else is one. */
  bits: Bit[]
  /** All of it at once, for a picture: which bit, where, how large, and how far it is turned. */
  heap: [bit: number, x: number, y: number, z: number, size: number, turn: number][]
}

const [ROCK, DARK, VEIN] = [dye('#8d7f78', 'stone'), dye('#5f5450', 'stone'), dye('#ffb03c', 'glow')]
const [IRON, STEEL, LIGHT, CORE] = [dye('#4a4a5c', 'metal'), dye('#8a8aa2', 'metal'), dye('#57d9ff', 'glow'), dye('#2f9fd8', 'matte')]
const [CAGE, PIPE, VIOLET, DEEP] = [dye('#54506a', 'metal'), dye('#a09cba', 'metal'), dye('#c77bff', 'ember'), dye('#54506a', 'matte')]
const [PALE, ROSE, WINE, SNOW] = [dye('#f7bfe0', 'metal'), dye('#e2609f', 'metal'), dye('#8e2f70', 'matte'), dye('#fff0fa', 'glow')]
const BONE = dye('#e9dcc0', 'matte')
const [BOARD, GOLD, CHIP, COPPER, TIN, LAMP] = [dye('#128070', 'matte'), dye('#ffd873', 'metal'), dye('#191820', 'matte'), dye('#ea9c63', 'metal'), dye('#7d7c8e', 'metal'), dye('#25c8ee', 'matte')]
const block = (at: THREE.Object3D, m: Dye, [w, h, d]: [number, number, number], [x, y, z]: [number, number, number], turn?: [number, number, number]) => part(at, facet(new THREE.BoxGeometry(w, h, d)), m, x, y, z, turn)
const rod = (at: THREE.Object3D, m: Dye, from: [number, number, number], to: [number, number, number], r: number) => part(at, horn([from, from.map((v, i) => (v + to[i]) / 2) as [number, number, number], to], r, r, 5), m)

/** A broken stone, with light in the cracks. */
const lump = (dark: boolean): Bit => (at) => {
  part(at, facet(new THREE.DodecahedronGeometry(0.92, 0).scale(1.1, 0.86, 0.95)), dark ? DARK : ROCK, 0, 0, 0, [0.3, dark ? 1.1 : 0.2, 0.2])
  part(at, gem(0.42, 0.8, 1.2, 0.8), VEIN, 0.42, 0.52, 0.52, [0.7, 0.3, -0.5])
  part(at, gem(0.3), VEIN, -0.6, 0.3, 0.55, [0.4, 0, 0.6])
}

/** What is torn out of dead machines: a snapped circuit board, a coil of copper and a cell with a light still on. */
const scraps: Bit[] = [
  (at) => {
    const g = new THREE.Group()
    g.rotation.set(-0.55, 0.35, 0.16)
    at.add(g)
    // One corner is broken off.
    const shape = new THREE.Shape([[-0.95, -0.7], [0.95, -0.7], [0.95, 0.2], [0.5, 0.36], [0.42, 0.7], [-0.95, 0.7]].map(([x, y]) => new THREE.Vector2(x, y)))
    part(g, facet(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false }).rotateX(-Math.PI / 2)), BOARD)
    block(g, CHIP, [0.62, 0.2, 0.56], [-0.12, 0.2, -0.02])
    for (const z of [-0.4, 0.38]) block(g, GOLD, [0.62, 0.09, 0.12], [-0.12, 0.15, z])
    block(g, GOLD, [0.16, 0.14, 1.1], [-0.82, 0.12, 0])
    block(g, LAMP, [0.2, 0.2, 0.2], [0.62, 0.2, 0.42])
  },
  (at) => {
    // A spool, so that it is wound wire and not a cork.
    const g = new THREE.Group()
    g.rotation.z = 0.9
    at.add(g)
    for (const y of [-0.42, -0.14, 0.14, 0.42]) part(g, ring(0.42, 0.15, 9), COPPER, 0, y, 0, [Math.PI / 2, 0, 0])
    for (const y of [-0.68, 0.68]) part(g, facet(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 8)), CHIP, 0, y, 0)
    part(g, horn([[0.5, 0.3, 0.2], [1, 0.5, 0.3], [1.1, 1, 0]], 0.09, 0.07), COPPER)
  },
  (at) => {
    part(at, facet(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 7)), TIN, 0, 0, 0, [0, 0, 0.5])
    part(at, facet(new THREE.CylinderGeometry(0.43, 0.43, 0.34, 7)), BOARD, 0.16, -0.28, 0, [0, 0, 0.5])
    part(at, facet(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 6)), LAMP, -0.3, 0.58, 0, [0, 0, 0.5])
  },
]

export const STUFF = {
  ore: { bits: [lump(false), lump(true)], heap: [[0, 0, -0.1, 0, 0.86, 0], [1, 0.86, -0.42, 0.3, 0.55, 1.3], [1, -0.8, -0.45, 0.45, 0.5, 2.6], [0, 0.1, 0.72, -0.1, 0.42, 3.9]] },
  // A light held in a machined case.
  cores: {
    bits: [(at) => {
      part(at, gem(0.8, 1, 1.35, 1), LIGHT)
      part(at, gem(0.88, 0.96, 1.05, 0.96), CORE)
      for (const y of [-0.66, 0.66]) part(at, wedge(y > 0 ? [1.36, 1.36] : [1, 1], y > 0 ? [1, 1] : [1.36, 1.36], 0.24), IRON, 0, y, 0, [0, Math.PI / 4, 0])
      for (let i = 0; i < 4; i++) block(at, STEEL, [0.17, 1.5, 0.17], [Math.sin(i * 1.571) * 0.84, 0, Math.cos(i * 1.571) * 0.84])
    }],
    heap: [[0, 0, 0, 0, 1, 0.5]],
  },
  // Broken off something larger, and bright where it broke.
  splinters: {
    bits: [(at) => {
      const g = new THREE.Group()
      g.rotation.set(0.1, 0.4, -0.5)
      at.add(g)
      part(g, facet(new THREE.CylinderGeometry(0.02, 0.44, 1.15, 5)), PALE, 0, 0.62, 0)
      part(g, facet(new THREE.CylinderGeometry(0.44, 0.3, 0.75, 5)), ROSE, 0, -0.33, 0)
      part(g, facet(new THREE.CylinderGeometry(0.3, 0.04, 0.42, 5)), WINE, 0, -0.91, 0)
      part(g, gem(0.13, 1, 6, 1), SNOW, 0.02, 0.05, 0.36, [-0.1, 0, 0])
      part(g, facet(new THREE.CylinderGeometry(0.01, 0.24, 1, 4)), ROSE, 0.42, -0.22, 0.12, [0, 0.4, -0.5])
      part(g, facet(new THREE.CylinderGeometry(0.01, 0.2, 0.78, 4)), PALE, -0.38, -0.42, 0.14, [0, 0.4, 0.55])
    }],
    heap: [[0, 0, 0, 0, 1.2, 0]],
  },
  // The horn of something that wore a crown, cut off with the gold still on it.
  trophies: {
    bits: [(at) => {
      part(at, horn([[-0.82, -0.62, 0], [-0.1, -0.86, 0], [0.62, -0.3, 0], [0.86, 0.5, 0], [0.5, 1.1, 0]], 0.4, 0.05, 7), BONE)
      part(at, facet(new THREE.CylinderGeometry(0.47, 0.5, 0.34, 7)), GOLD, -0.72, -0.68, 0, [0, 0, 1.3])
      part(at, facet(new THREE.CylinderGeometry(0.36, 0.38, 0.12, 7)), GOLD, 0.24, -0.7, 0, [0, 0, 2.05])
    }],
    heap: [[0, -0.05, -0.05, 0, 1.02, 0.35]],
  },
  scrap: { bits: scraps, heap: [[0, -0.1, -0.35, 0, 1.12, 0], [1, 0.62, 0.42, -0.35, 0.68, 0.4], [2, -0.62, 0.4, -0.2, 0.66, 0]] },
} satisfies Record<string, Stuff>
export type StuffId = keyof typeof STUFF
export const isStuff = (name: string): name is StuffId => name in STUFF

/** All of one material at once, as a model of its own. */
export function heapOf(id: StuffId) {
  const { bits, heap }: Stuff = STUFF[id]
  const all = new THREE.Group()
  for (const [bit, x, y, z, size, turn] of heap) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = turn
    g.scale.setScalar(size)
    bits[bit](g)
    all.add(g)
  }
  return all
}
