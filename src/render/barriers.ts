import * as THREE from 'three'
import { CELL, type Plan } from '../sim/area'
import { edges, HIGH } from '../sim/levels'
import type { Vec } from '../sim/math'
import type { Moment } from './crowd'

/**
 * The brittle barriers along a drop, stone by stone. A broken one tumbles to the floor below and fades. When it is built again the same stones
 * appear where they lay and go back up the way they came, one length of barrier after another. So there is one path for each stone, and it is
 * followed one way or the other. The simulation only says which are broken. What moves here, and since when, is only seen.
 */

/** The stones of one length: how far along it, how high, and how long. Two courses, the upper one set over the joints. */
const STONES = [[-0.5, 0.17, 0.44], [0, 0.17, 0.44], [0.5, 0.17, 0.44], [-0.62, 0.5, 0.2], [-0.25, 0.52, 0.46], [0.25, 0.5, 0.46], [0.62, 0.52, 0.2]] as const
const [TALL, THICK] = [0.31, 0.3]
/** Seconds that a stone lies on the floor before it fades, that fading takes, that going back up takes, and between one length and the next. */
const [LIES, FADES, RISES, APART] = [0.7, 0.5, 0.95, 0.09]
/** A stone waits this much longer than the one before it in its length, and glows for so long once it is in place. */
const [NEXT, GLOWS] = [0.045, 0.3]
const GRAVITY = 15

type Length = {
  id: number
  at: Vec
  out: Vec
  /** What is happening to it, and for how long. */
  now: { kind: 'stands' | 'gone' | 'falls' | 'rises'; t: number }
}
const chance = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
const [M, P, Q, SIZE, AXIS] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()]
const [COLOR, HOT] = [new THREE.Color(), new THREE.Color('#ffdc8e').multiplyScalar(1.7)]
const smooth = (t: number) => t * t * (3 - 2 * t)

export class Barriers {
  private lengths: Length[] = []
  private stale = true

  constructor(private stones: THREE.InstancedMesh, private color: string) {}

  enter(plan: Plan) {
    this.lengths = edges(plan).map((e) => ({ ...e, now: { kind: 'stands', t: 0 } }))
    this.stale = true
    this.draw([], 0)
  }

  draw(broken: readonly number[], dt: number, tell?: (m: Moment) => void) {
    let turn = 0
    for (const l of this.lengths) {
      const down = broken.includes(l.id)
      const was = l.now.kind
      if (down && (was === 'stands' || was === 'rises')) l.now = { kind: 'falls', t: 0 }
      else if (!down && (was === 'gone' || was === 'falls')) l.now = { kind: 'rises', t: -APART * turn++ }
      if (l.now.kind === 'stands' || l.now.kind === 'gone') continue
      this.stale = true
      const before = l.now.t
      l.now.t += dt
      const { kind, t } = l.now
      if (kind === 'rises') {
        // The first of its stones and then the last knock into place.
        for (const at of [RISES, RISES + NEXT * (STONES.length - 1)]) if (before < at && t >= at) tell?.({ type: 'land', ...l.at, dx: 0, dz: 0 })
        if (t > RISES + NEXT * STONES.length + GLOWS) l.now = { kind: 'stands', t: 0 }
      } else if (t > 2.4) l.now = { kind: 'gone', t: 0 }
    }
    if (!this.stale) return
    this.stale = false
    this.stones.count = 0
    for (const l of this.lengths) {
      // A line of light stone along every drop, so that nobody has to guess where it is.
      this.put(l, P.set(l.at.x - l.out.x * 0.09, HIGH + 0.02, l.at.z - l.out.z * 0.09), Q.identity(), CELL, 0.05, 0.18, 1, 0)
      STONES.forEach((_, i) => this.stone(l, i))
    }
    this.stones.visible = this.stones.count > 0
    this.stones.instanceMatrix.needsUpdate = this.stones.instanceColor!.needsUpdate = true
  }

  private stone(l: Length, i: number) {
    const { at, out, now, id } = l
    if (now.kind === 'gone') return
    const [along, up, long] = STONES[i]
    const [a, b, c] = [chance(id + i * 13), chance(id * 3 + i * 7), chance(id * 5 + i)]
    const way = { out: 1.6 + 2.6 * a, along: (b - 0.5) * 2.4, up: 0.8 + 2.2 * c }
    const high = HIGH + up - TALL / 2
    // When it meets the floor, on its side.
    const lands = (way.up + Math.sqrt(way.up ** 2 + 2 * GRAVITY * high)) / GRAVITY
    let [s, scale, glow] = [0, 1, 0]
    if (now.kind === 'falls') {
      s = Math.min(lands, now.t)
      scale = 1 - smooth(Math.min(1, Math.max(0, (now.t - lands - LIES) / FADES)))
    } else if (now.kind === 'rises') {
      const t = now.t - NEXT * i
      s = lands * (1 - smooth(Math.min(1, Math.max(0, t / RISES))))
      scale = smooth(Math.min(1, Math.max(0, t / (RISES * 0.35))))
      glow = t < RISES ? 0.55 * scale : Math.max(0, 1 - (t - RISES) / GLOWS)
    }
    if (scale <= 0) return
    const u = along * CELL * 0.94 + way.along * s
    P.set(at.x - out.x * 0.17 + out.x * way.out * s + (out.z ? u : 0), HIGH + up + way.up * s - (GRAVITY * s * s) / 2, at.z - out.z * 0.17 + out.z * way.out * s + (out.x ? u : 0))
    Q.setFromAxisAngle(AXIS.set(a - 0.5, (b - 0.5) * 0.6, c - 0.5).normalize(), s * (5 + 5 * b))
    this.put(l, P, Q, long * CELL * 0.62, TALL, THICK, scale, glow, 0.86 + 0.22 * c)
  }

  private put({ out }: Length, at: THREE.Vector3, turned: THREE.Quaternion, long: number, tall: number, thick: number, scale: number, glow: number, shade = 1) {
    const n = this.stones.count++
    this.stones.setMatrixAt(n, M.compose(at, turned, SIZE.set(out.x ? thick : long, tall, out.x ? long : thick).multiplyScalar(scale)))
    this.stones.setColorAt(n, COLOR.set(this.color).multiplyScalar(shade).lerp(HOT, glow))
  }
}
