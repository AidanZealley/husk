import * as THREE from 'three'
import { CELL, type Area } from '../sim/area'
import { edges, HIGH } from '../sim/levels'
import { dist, type Vec } from '../sim/math'
import type { RunEvent } from '../sim/run'
import type { Moment } from './crowd'
import type { Fire } from './kit/kit'
import { clutter, masonry, type Piece } from './cut'
import { debris } from './debris'
import { smooth } from './rig'
import type { Rubble } from './rubble'

const [RISES, APART, NEXT, GLOWS] = [0.95, 0.09, 0.045, 0.3]
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
const [M, P, Q, SIZE] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()]
const [COLOR, HOT] = [new THREE.Color(), new THREE.Color('#ffdc8e').multiplyScalar(1.7)]
type Impact = Extract<RunEvent, { type: 'smash' }>
type Length = ReturnType<typeof edges>[number] & {
  stones: Piece[]
  material?: Impact['material']
  fire?: Fire
  now: { kind: 'stands' } | { kind: 'broken' } | { kind: 'rises'; t: number }
}

/** Loose pieces test depth against scenery but leave it clear for bodies, finds and warnings. */
export function barrierMeshes(scene: THREE.Scene, material: () => THREE.Material, scenery: THREE.Object3D[]) {
  const pool = () => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material(), 400)
    mesh.setColorAt(0, new THREE.Color())
    mesh.frustumCulled = false
    mesh.castShadow = true
    mesh.count = 0
    scene.add(mesh)
    return mesh
  }
  const rails = pool(), loose = pool()
  for (const mesh of [...scenery, rails]) mesh.renderOrder = -2
  loose.renderOrder = -1
  loose.material.depthWrite = false
  return [rails, loose] as const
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
      const stones = masonry(e.id, at, out, color)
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
    for (const { id, at, material } of plan.clutter ?? []) {
      const floor = area.terrain!.height(at)
      const stones = clutter[material](id, at, floor)
      const fire = material === 'wood' ? { ...at, y: floor + 1.47, color: '#ffb545', size: 0.23, power: 4 } : undefined
      this.lengths.push({ id, at, material, stones, fire, out: { x: 0, z: 1 }, now: { kind: 'stands' } })
    }
    if (this.lengths.length && typeof WebAssembly !== 'undefined') {
      import('./rubble').then(({ Rubble }) => {
        this.engine = Rubble
      }).catch(() => {}) // Without the chunk, leave stones at the foot of the drop.
    }
    this.draw([], 0)
  }

  fires() {
    return this.lengths.flatMap(l => l.fire && l.now.kind === 'stands' ? [l.fire] : [])
  }

  dispose() { this.physics?.dispose() }

  smash(e: Impact) { this.impacts.push(e) }
  /** A heavy blow throws up what lies near it. */
  stir(at: Vec, size: number, speed: number) { this.physics?.stir(P.set(at.x, this.area.terrain!.height(at), at.z), size, speed) }

  private scatter(l: Length) {
    const hit = this.impacts.filter(e => e.material === l.material).reduce<Impact | undefined>((best, e) => !best || dist(l.at, e) < dist(l.at, best) ? e : best, undefined)
    l.now = { kind: 'broken' }
    l.stones.forEach((stone, i) => {
      const { at, turn, home } = stone
      const a = chance(l.id + i * 13), b = chance(l.id * 3 + i * 7), c = chance(l.id * 5 + i)
      at.copy(home)
      turn.copy(stone.rest)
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
        at.y = (this.area.terrain?.height(at) ?? 0) + stone.size.y / 2
      }
    })
  }

  draw(broken: readonly number[], dt: number, tell?: (m: Moment) => void) {
    // Only a scene still being drawn can allocate a world, even if loading outlasts the scene.
    if (this.engine) this.physics ??= new this.engine(this.area, this.high)
    let turn = 0
    let relight = false
    for (const l of this.lengths) {
      if (broken.includes(l.id)) {
        if (l.now.kind !== 'broken') { this.scatter(l); this.stale = true; relight ||= !!l.fire }
        continue
      }
      if (l.now.kind === 'stands') continue
      if (l.now.kind === 'broken') {
        for (const s of l.stones) this.physics?.remove(s)
        l.now = { kind: 'rises', t: -Math.min(APART, 1.1 / this.lengths.length) * turn++ }
      }
      this.stale = true
      const before = l.now.t
      l.now.t += dt
      for (const at of [RISES, RISES + NEXT * (l.stones.length - 1)]) if (before < at && l.now.t >= at) tell?.({ type: 'land', ...l.at, dx: 0, dz: 0 })
      if (l.now.t > RISES + NEXT * l.stones.length + GLOWS) { l.now = { kind: 'stands' }; relight ||= !!l.fire }
    }
    this.impacts.length = 0
    if (!this.physics?.step(dt) && !this.stale) return
    this.stale = false
    this.rails.count = this.loose.count = 0
    for (const { out, at, now, stones, id, material } of this.lengths) {
      if (!material) this.put(this.rails, P.set(at.x - out.x * 0.09, HIGH + 0.02, at.z - out.z * 0.09), Q.identity(), SIZE.set(out.x ? 0.18 : CELL, 0.05, out.x ? CELL : 0.18), 1, 0)
      stones.forEach((s, i) => {
        const shade = 0.86 + 0.22 * chance(id * 5 + i)
        if (now.kind === 'stands') return this.put(this.rails, s.home, s.rest, s.size, shade, 0, s.color)
        if (now.kind === 'broken') return this.put(this.loose, s.at, s.turn, s.size, shade, 0, s.color)
        const t = now.t - NEXT * i
        const k = smooth(Math.min(1, Math.max(0, t / RISES)))
        P.lerpVectors(s.at, s.home, k)
        P.y += 4 * k * (1 - k) * 1.6
        Q.copy(s.rest).slerp(s.turn, 1 - k)
        this.put(this.loose, P, Q, s.size, shade, t < RISES ? 0.55 * k : Math.max(0, 1 - (t - RISES) / GLOWS), s.color)
      })
    }
    for (const mesh of [this.rails, this.loose]) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
    }
    return relight
  }

  private put(mesh: THREE.InstancedMesh, at: THREE.Vector3, turned: THREE.Quaternion, size: THREE.Vector3, shade: number, glow: number, color = this.color) {
    const n = mesh.count++
    mesh.setMatrixAt(n, M.compose(at, turned, size))
    mesh.setColorAt(n, COLOR.set(color).multiplyScalar(shade).lerp(HOT, glow))
  }
}
