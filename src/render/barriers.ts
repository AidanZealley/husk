import * as THREE from 'three'
import { CELL, type Area } from '../sim/area'
import { edges, HIGH } from '../sim/levels'
import { dist } from '../sim/math'
import type { RunEvent } from '../sim/run'
import type { Moment } from './crowd'
import { debris } from './debris'
import { smooth } from './rig'
import type { Rubble } from './rubble'

/** The stones of one length: how far along it, how high, and how long. Two courses, the upper one set over the joints. */
const STONES = [[-0.5, 0.17, 0.44], [0, 0.17, 0.44], [0.5, 0.17, 0.44], [-0.62, 0.5, 0.2], [-0.25, 0.52, 0.46], [0.25, 0.5, 0.46], [0.62, 0.52, 0.2]] as const
const [TALL, THICK] = [0.31, 0.3]
const [RISES, APART, NEXT, GLOWS] = [0.95, 0.09, 0.045, 0.3]
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
const [M, P, Q, SIZE] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
const [COLOR, HOT] = [new THREE.Color(), new THREE.Color('#ffdc8e').multiplyScalar(1.7)]
type Impact = Extract<RunEvent, { type: 'smash' }>
export type Stone = {
  home: THREE.Vector3
  size: THREE.Vector3
  at: THREE.Vector3
  turn: THREE.Quaternion
}
type Length = ReturnType<typeof edges>[number] & {
  stones: Stone[]
  now: { kind: 'stands' } | { kind: 'broken' } | { kind: 'rises'; t: number }
}

export class Barriers {
  private readonly lengths: Length[]
  private impacts: Impact[] = []
  private physics?: Rubble
  private engine?: typeof Rubble
  private stale = true

  constructor(private rails: THREE.InstancedMesh, private loose: THREE.InstancedMesh, private color: string, private area: Area, private high: number[]) {
    const plan = area.shape
    if (plan.kind !== 'plan') throw new Error('Barriers need a plan')
    this.lengths = edges(plan).map(e => {
      const { at, out } = e
      const stones = STONES.map(([along, up, long]) => {
        const u = along * CELL * 0.94, w = long * CELL * 0.62
        const home = new THREE.Vector3(at.x - out.x * 0.17 + out.z * u, HIGH + up, at.z - out.z * 0.17 + out.x * u)
        const size = new THREE.Vector3(out.x ? THICK : w, TALL, out.x ? w : THICK)
        return { home, size, at: home.clone(), turn: new THREE.Quaternion() }
      })
      return { ...e, stones, now: { kind: 'stands' } }
    })
    // Bind an end cap to the course across the joint. Losing either neighbour
    // leaves a tooth or an overhang, with the whole lower course still legible.
    for (const l of this.lengths) {
      const { at, out } = l
      const next = this.lengths.find(n => n.out === out && n.at.x === at.x + CELL * out.z && n.at.z === at.z + CELL * out.x)
      if (!next) continue
      const [from, to, sign] = chance(l.id) < 0.5 ? [l, next, 1] as const : [next, l, -1] as const
      const cap = from.stones.findIndex(s => (s.home.x - from.at.x) * out.z * sign + (s.home.z - from.at.z) * out.x * sign > 0.55 && s.home.y > HIGH + 0.4)
      to.stones.push(...from.stones.splice(cap, 1))
    }
    if (this.lengths.length && typeof WebAssembly !== 'undefined') {
      import('./rubble').then(({ Rubble }) => {
        this.engine = Rubble
      }).catch(() => {}) // Without the chunk, leave stones at the foot of the drop.
    }
    this.draw([], 0)
  }

  dispose() { this.physics?.dispose() }

  smash(e: Impact) { this.impacts.push(e) }

  private scatter(l: Length) {
    const hit = this.impacts.reduce<Impact | undefined>((best, e) => !best || dist(l.at, e) < dist(l.at, best) ? e : best, undefined)
    l.now = { kind: 'broken' }
    l.stones.forEach((stone, i) => {
      const { at, turn, home } = stone
      const a = chance(l.id + i * 13), b = chance(l.id * 3 + i * 7), c = chance(l.id * 5 + i)
      at.copy(home)
      turn.identity()
      const impact = hit ?? l.at
      const power = Math.min(24, hit?.speed ?? 12) / (3 + 2.5 * dist(home, impact))
      const side = debris.scatter * ((b - 0.5) * 4 + ((home.x - impact.x) * l.out.z + (home.z - impact.z) * l.out.x) * 1.4)
      const speed = (0.4 + 1.1 * a) * power
      const v = new THREE.Vector3((hit?.dx ?? l.out.x) * speed + l.out.z * side, (0.15 + c * 0.85) * power, (hit?.dz ?? l.out.z) * speed + l.out.x * side)
      const spin = new THREE.Vector3(c - 0.5, a - 0.5, b - 0.5).multiplyScalar(12 + power * 2)
      if (this.physics) this.physics.add(stone, v.multiplyScalar(debris.force), spin.multiplyScalar(debris.spin))
      else {
        at.x += l.out.x * (0.6 + a)
        at.z += l.out.z * (0.6 + a)
        at.y = TALL / 2
      }
    })
  }

  draw(broken: readonly number[], dt: number, tell?: (m: Moment) => void) {
    // Only a scene still being drawn can allocate a world, even if loading outlasts the scene.
    if (this.engine) this.physics ??= new this.engine(this.area, this.high)
    let turn = 0
    for (const l of this.lengths) {
      if (broken.includes(l.id)) {
        if (l.now.kind !== 'broken') { this.scatter(l); this.stale = true }
        continue
      }
      if (l.now.kind === 'stands') continue
      if (l.now.kind === 'broken') {
        for (const s of l.stones) this.physics?.remove(s)
        l.now = { kind: 'rises', t: -APART * turn++ }
      }
      this.stale = true
      const before = l.now.t
      l.now.t += dt
      for (const at of [RISES, RISES + NEXT * (l.stones.length - 1)]) if (before < at && l.now.t >= at) tell?.({ type: 'land', ...l.at, dx: 0, dz: 0 })
      if (l.now.t > RISES + NEXT * l.stones.length + GLOWS) l.now = { kind: 'stands' }
    }
    this.impacts.length = 0
    if (!this.physics?.step(dt) && !this.stale) return
    this.stale = false
    this.rails.count = this.loose.count = 0
    for (const { out, at, now, stones, id } of this.lengths) {
      this.put(this.rails, P.set(at.x - out.x * 0.09, HIGH + 0.02, at.z - out.z * 0.09), Q.identity(), SIZE.set(out.x ? 0.18 : CELL, 0.05, out.x ? CELL : 0.18), 1, 0)
      stones.forEach((s, i) => {
        const shade = 0.86 + 0.22 * chance(id * 5 + i)
        if (now.kind === 'stands') return this.put(this.rails, s.home, Q.identity(), s.size, shade, 0)
        if (now.kind === 'broken') return this.put(this.loose, s.at, s.turn, s.size, shade, 0)
        const t = now.t - NEXT * i
        const k = smooth(Math.min(1, Math.max(0, t / RISES)))
        P.lerpVectors(s.at, s.home, k)
        P.y += 4 * k * (1 - k) * 1.6
        Q.identity().slerp(s.turn, 1 - k)
        this.put(this.loose, P, Q, s.size, shade, t < RISES ? 0.55 * k : Math.max(0, 1 - (t - RISES) / GLOWS))
      })
    }
    for (const mesh of [this.rails, this.loose]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    }
  }

  private put(mesh: THREE.InstancedMesh, at: THREE.Vector3, turned: THREE.Quaternion, size: THREE.Vector3, shade: number, glow: number) {
    const n = mesh.count++
    mesh.setMatrixAt(n, M.compose(at, turned, size))
    mesh.setColorAt(n, COLOR.set(this.color).multiplyScalar(shade).lerp(HOT, glow))
  }
}
