import * as THREE from 'three'
import { isOpen } from '../sim/area.ts'
import { dist } from '../sim/math.ts'
import type { Run } from '../sim/run.ts'
import { additive } from './materials.ts'

/** How near a hero comes before a door opens to them and says its name. */
export const NEAR_DOOR = 6
/** How long one takes to open, and to shut behind whoever walks off again. */
const [OPENS, SHUTS] = [1.1, 0.7]
/** An area never has more than this. */
const MOST = 5

/**
 * The leaves of a door that is a way out, and all that moves on it. What stands round it is scenery and belongs to whoever builds the place.
 * `x`, `y` and `z` are the foot of the leaves in the middle, `yaw` turns it to face out, and `exit` is which of the area's ways out it is.
 */
export type Door = { x: number; y: number; z: number; yaw: number; w: number; h: number; style: DoorStyle; light: string; exit: number }
export type DoorStyle = 'stone' | 'iron' | 'jaw'

/** Part of a door, `u` along it, `v` up and `n` out of it. `lit` is how brightly it glows when the door is shut, and when it is open. */
type Bit = { on: string; u: number; v: number; n: number; w: number; h: number; d: number; lean: number; color: string; lit?: readonly [number, number] }
/** Where a part is when its door is `t` open, from 0 to 1: moved, turned round `about`, or folded towards it. */
type Pose = { u?: number; v?: number; turn?: number; about?: readonly [number, number]; wide?: number; high?: number }
type Style = { bits(w: number, h: number, light: string): Bit[]; pose(on: string, t: number, w: number, h: number): Pose }

const { PI } = Math
/** The share of the way from `a` to `b` that is done, starting and stopping gently. */
const during = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b)
const bit = (on: string, u: number, v: number, n: number, w: number, h: number, d: number, color: string, lean = 0, lit?: Bit['lit']): Bit => ({ on, u, v, n, w, h, d, lean, color, lit })
const sides = [-1, 1] as const
const sideOf = (s: number) => (s < 0 ? 'left' : 'right')

const STYLES: Record<DoorStyle, Style> = {
  // Two slabs behind a lock with an eye in it. The eye opens, the lock turns and lets go of its bolts, and the slabs grind down into the floor one after the other.
  stone: {
    bits(w, h, light) {
      const [half, mid, brass, slab] = [w / 2, h * 0.5, '#a8793c', '#5d5262']
      return [
        ...sides.flatMap((s) => [
          bit(sideOf(s), s * half * 0.5, h / 2, 0.1, half - 0.03, h, 0.2, slab),
          bit(sideOf(s), s * half * 0.5, h * 0.88, 0.2, half * 0.72, h * 0.1, 0.08, '#756a78'),
          bit(sideOf(s), s * half * 0.5, h * 0.24, 0.2, half * 0.62, h * 0.24, 0.08, '#4a4156'),
          ...[0.07, 0.42, 0.76].map((v) => bit(sideOf(s), s * half * 0.5, h * v, 0.24, half - 0.03, 0.15, 0.1, brass)),
          bit(`${sideOf(s)} bolt`, s * half * 0.5, mid, 0.33, half * 0.86, 0.17, 0.13, '#c99a4e'),
          bit(`${sideOf(s)} bolt`, s * half * 0.84, mid, 0.36, 0.17, 0.36, 0.15, brass),
        ]),
        bit('lock', 0, mid, 0.4, 0.92, 0.92, 0.18, brass, PI / 4),
        bit('lock', 0, mid, 0.46, 0.68, 0.68, 0.14, '#3a2c33', PI / 4),
        bit('eye', 0, mid, 0.55, 0.42, 0.42, 0.08, light, PI / 4, [0.5, 2.4]),
        bit('eye', 0, mid, 0.6, 0.12, 0.3, 0.06, '#1b0d08', 0, [1, 1]),
      ]
    },
    pose(on, t, _w, h) {
      const [wake, turn] = [during(t, 0, 0.18), during(t, 0.1, 0.38)]
      const down = { left: during(t, 0.36, 0.9), right: during(t, 0.46, 1) }
      if (on === 'eye') return { high: 0.14 + 0.86 * wake, about: [0, h * 0.5], v: -down.left * h * 1.12 }
      if (on === 'lock') return { turn: turn * PI, about: [0, h * 0.5], v: -down.left * h * 1.12 }
      const side = on.startsWith('left') ? 'left' : 'right'
      // It catches on the way.
      const grind = down[side] > 0 && down[side] < 1 ? 0.018 * Math.sin(t * 190) : 0
      const s = side === 'left' ? -1 : 1
      return { u: grind + (on.endsWith('bolt') ? s * turn * 0.3 : 0), v: -down[side] * h * 1.12 }
    },
  },
  // A folding shutter that roots have grown across. The roots let go, the wheel turns, and both sides fold away.
  iron: {
    bits(w, h, light) {
      const [half, mid, iron, pale, bark] = [w / 2, h * 0.5, '#3d5452', '#b9c2a4', '#6b4a34']
      const ribs = 5
      return [
        ...sides.flatMap((s) => [
          bit(sideOf(s), s * half * 0.5, h / 2, 0.08, half - 0.02, h, 0.16, '#26383a'),
          ...Array.from({ length: ribs }, (_, i) => bit(sideOf(s), (s * half * (i + 0.5)) / ribs, h / 2, 0.17 + (i % 2) * 0.06, (half / ribs) * 0.8, h * 0.98, 0.1, i % 2 ? iron : '#4b665f')),
          ...[0.16, 0.84].map((v) => bit(sideOf(s), s * half * 0.5, h * v, 0.27, half * 0.98, 0.15, 0.08, pale)),
          // Each root comes in from the frame and thins out over the middle.
          ...[[0.24, 0.3], [0.56, -0.24], [0.8, 0.22]].flatMap(([v, rise], i) => [0, 1, 2].map((j) => {
            const [a, b] = [1.06 - j * 0.38, 1.06 - (j + 1) * 0.38]
            const [y0, y1] = [v + rise * (j / 3) ** 1.5 * (s > 0 ? 1 : 0.7), v + rise * ((j + 1) / 3) ** 1.5 * (s > 0 ? 1 : 0.7)]
            const [du, dv] = [s * (b - a) * half, (y1 - y0) * h]
            return bit(`${sideOf(s)} root ${i}`, (s * (a + b) * half) / 2, ((y0 + y1) * h) / 2, 0.4, Math.hypot(du, dv) + 0.08, 0.25 - j * 0.055, 0.24 - j * 0.05, bark, Math.atan2(dv * -s, Math.abs(du)))
          })),
          ...[[0.24, 0.6], [0.8, 0.5]].map(([v, u], i) => bit(`${sideOf(s)} root ${i * 2}`, s * half * u, h * v + 0.2, 0.52, 0.13, 0.13, 0.1, light, PI / 4, [0.25, 2])),
        ]),
        ...Array.from({ length: 8 }, (_, i) => { const a = (i * PI) / 4; return bit('wheel', Math.sin(a) * 0.42, mid + Math.cos(a) * 0.42, 0.42, 0.38, 0.15, 0.16, pale, -a) }),
        ...[0, PI / 2].map((a) => bit('wheel', 0, mid, 0.4, 0.84, 0.09, 0.1, '#8b9a86', a)),
        bit('wheel', 0, mid, 0.5, 0.28, 0.28, 0.1, light, PI / 4, [0.4, 2.4]),
      ]
    },
    pose(on, t, w, h) {
      const s = on.startsWith('left') ? -1 : 1
      const fold = during(t, 0.4, 1)
      if (on === 'wheel') return { turn: -during(t, 0.12, 0.7) * PI * 1.25, about: [0, h * 0.5], wide: 1 - during(t, 0.62, 0.86), high: 1 - during(t, 0.62, 0.86) }
      const edge = (s * w) / 2
      if (!on.includes('root')) return { wide: 1 - 0.88 * fold, about: [edge, 0] }
      const i = Number(on.at(-1)), off = during(t, i * 0.09, 0.42 + i * 0.09)
      return { wide: 1 - 0.86 * off, turn: s * off * (i === 1 ? -0.5 : 0.5), about: [edge, h * [0.24, 0.56, 0.8][i]] }
    },
  },
  // Under the Works a door is a mouth. The teeth part, and the upper jaw folds away as the lower goes into the floor.
  jaw: {
    bits(w, h, light) {
      const [mid, hide, horn] = [h * 0.5, '#3a4644', '#c2b48c'], teeth = 5
      return [
        ...([['up', 1], ['down', -1]] as const).flatMap(([on, s]) => [
          bit(on, 0, mid + (s * h) / 4, 0.1, w, h / 2, 0.2, hide),
          ...[0.14, 0.3].map((v) => bit(on, 0, mid + s * h * v, 0.22, w * 0.98, 0.17, 0.1, '#55615a')),
          bit(on, 0, mid + s * 0.17, 0.24, w * 0.98, 0.22, 0.16, '#6f4a48'),
        ]),
        ...Array.from({ length: teeth * 2 }, (_, i) => {
          const up = i % 2 === 0
          return bit(up ? 'up' : 'down', ((i + 0.5) / (teeth * 2) - 0.5) * w * 0.96, mid + (up ? 0.06 : -0.06), 0.34, w * 0.085, w * 0.085, 0.16, horn, PI / 4)
        }),
        bit('gleam', 0, mid, 0.21, w * 0.94, 0.08, 0.05, light, 0, [0.5, 2.2]),
      ]
    },
    pose(on, t, _w, h) {
      // It gapes a little, and then all the way.
      const wide = 0.12 * during(t, 0, 0.25) + 0.88 * during(t, 0.34, 1)
      if (on === 'gleam') return { high: 1 + 5 * during(t, 0, 0.3), about: [0, h * 0.5], wide: 1 - during(t, 0.35, 0.6) }
      return on === 'up' ? { high: 1 - 0.86 * wide, about: [0, h] } : { v: -wide * h * 0.62 }
    },
  },
}

/** Bars of light on the floor before a door, one after another as it opens. */
const BARS = 4
const spill = (w: number, light: string): Bit[] => Array.from({ length: BARS }, (_, i) => bit(`bar ${i}`, 0, 0.115, 0.85 + 0.42 * i, w * (0.62 - i * 0.1), 0.03, 0.08, light, 0, [1, 1.6]))
const bar = (i: number, t: number): Pose => ({ wide: during(t, 0.3 + i * 0.14, 0.58 + i * 0.14) })

type Hung = Door & { bits: Bit[]; frame: THREE.Matrix4; open: number; shown: number }
const [M, N, C] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Color()]

/**
 * Every door of the area that is shown. How far each is open lives here and nowhere else, and follows from who is near and whether its way is
 * open, so nothing has to tell a door anything.
 */
export class Doors {
  readonly meshes: THREE.InstancedMesh[]
  private solid: THREE.InstancedMesh
  private lit: THREE.InstancedMesh
  private inside: THREE.InstancedMesh
  private glow: THREE.InstancedMesh
  private hung: Hung[] = []

  /** `solid` and `lit` are what the world draws its own stone and lights with, so that a door is lit, fogged and worn as they are. */
  constructor(scene: THREE.Scene, solid: THREE.Material, lit: THREE.Material) {
    const pool = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => {
      const mesh = new THREE.InstancedMesh(g, m, n)
      mesh.setColorAt(0, C.setRGB(0, 0, 0))
      mesh.count = 0
      mesh.frustumCulled = false
      scene.add(mesh)
      return mesh
    }
    const [box, sheet] = [new THREE.BoxGeometry(1, 1, 1), new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0)]
    this.solid = pool(box, solid, MOST * 60)
    this.lit = pool(box, lit, MOST * 12)
    this.solid.castShadow = this.solid.receiveShadow = true
    // Dark overhead, with mist drifting up out of a light far below.
    const deep = additive(`void main(){ float y=vUv.y, x=1.-abs(vUv.x*2.-1.);
      float mist=vn(vec2(vUv.x*3.,y*3.5-uTime*.5))*.6+vn(vec2(vUv.x*7.+4.,y*8.-uTime*.9))*.4;
      float a=(1.-y)*(1.-y)*(.35+1.1*mist)*smoothstep(0.,.35,x);
      gl_FragColor=vec4(vI*(.02+a*.85),1.); }`)
    deep.blending = THREE.NoBlending
    deep.transparent = false
    deep.depthWrite = true
    this.inside = pool(sheet, deep, MOST)
    this.glow = pool(sheet, additive(`void main(){ float x=1.-abs(vUv.x*2.-1.); float dust=.75+.5*vn(vec2(vUv.x*7.,vUv.y*9.-uTime*.35));
      gl_FragColor=vec4(vI*dust,smoothstep(0.,.55,x)*(1.-vUv.y)*(1.-vUv.y*.5)); }`), MOST)
    this.meshes = [this.solid, this.lit, this.inside, this.glow]
  }

  enter(doors: readonly Door[]) {
    this.hung = doors.map((d) => ({
      ...d, bits: [...STYLES[d.style].bits(d.w, d.h, d.light), ...spill(d.w, d.light)], open: 0, shown: NaN,
      frame: new THREE.Matrix4().makeRotationY(d.yaw).setPosition(d.x, d.y, d.z),
    }))
  }

  /** How far the door of a way out is open, from 0 to 1. */
  openness = (exit: number) => this.hung.find((d) => d.exit === exit)?.open ?? 0

  /** `swings` is told of each as it begins to open. */
  follow(run: Run, dt: number, swings?: (d: Door) => void) {
    let moved = false
    for (const d of this.hung) {
      const exit = run.area.exits[d.exit]
      const way = !!exit && isOpen(run, exit)
      const near = way && run.heroes.some((h) => dist(h, exit.at) < NEAR_DOOR)
      if (near && !d.open) swings?.(d)
      d.open = THREE.MathUtils.clamp(d.open + (near ? dt / OPENS : -dt / SHUTS), 0, 1)
      // One that is still locked is dark.
      const shows = way ? d.open : -1
      moved ||= shows !== d.shown
      d.shown = shows
    }
    if (moved) this.draw()
  }

  private draw() {
    for (const m of this.meshes) m.count = 0
    const put = (mesh: THREE.InstancedMesh, at: THREE.Matrix4, color: THREE.Color) => { mesh.setMatrixAt(mesh.count, at); mesh.setColorAt(mesh.count++, color) }
    for (const { frame, bits, style, open, shown, w, h, light } of this.hung) {
      const locked = shown < 0
      for (const b of bits) {
        const { u = 0, v = 0, turn = 0, about = [0, 0], wide = 1, high = 1 } = b.on.startsWith('bar') ? bar(Number(b.on.slice(4)), open) : STYLES[style].pose(b.on, open, w, h)
        if (wide < 0.01 || high < 0.01) continue
        M.copy(frame).multiply(N.makeTranslation(about[0] + u, about[1] + v, 0)).multiply(N.makeRotationZ(turn)).multiply(N.makeScale(wide, high, 1))
          .multiply(N.makeTranslation(b.u - about[0], b.v - about[1], b.n)).multiply(N.makeRotationZ(b.lean)).multiply(N.makeScale(b.w, b.h, b.d))
        C.set(b.color)
        if (b.lit) C.multiplyScalar(locked ? b.lit[0] * 0.15 : THREE.MathUtils.lerp(b.lit[0], b.lit[1], during(open, 0, 0.3)))
        put(b.lit ? this.lit : this.solid, M, C)
      }
      const through = during(open, 0.3, 0.9)
      put(this.inside, M.copy(frame).multiply(N.makeTranslation(0, 0, -0.02)).multiply(N.makeScale(w, h, 1)), C.set(light).multiplyScalar(0.1 + 1.1 * through))
      if (!locked) put(this.glow, M.copy(frame).multiply(N.makeTranslation(0, 0, 0.75)).multiply(N.makeScale(w * 0.98, h * (0.45 + 0.6 * through), 1)), C.set(light).multiplyScalar(0.06 + 0.34 * through))
    }
    for (const m of this.meshes) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true }
  }
}
