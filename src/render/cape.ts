import * as THREE from 'three'
import { FINISHES } from './finish'
import type { Cut, Paint } from './gear'
import { mix } from './rig'

type V = THREE.Vector3
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const ROWS = 8
const COLS = 3
/** Squares the cloth is cut from, across and down. Each is about two pixels wide in play. */
const [WIDE, TALL] = [18, 22]
/** How far each row stays below the one above at the least, as a share of the gap between them. Streaming out flat is close to 0. */
const DROOP = 0.25
const [X, Y, Z, VEL] = [v(), v(), v(), v()]

/**
 * A cloak that hangs in world space, so it lags, swings through and settles by itself. It is a grid of bones that the hero's
 * mesh hangs from, so cloth of any shape costs nothing extra to draw and follows into shadows, reflections and ghosts.
 */
export class Cape {
  /** Row by row from the shoulders down, each row from the hero's left to right. */
  readonly bones = Array.from({ length: ROWS * COLS }, () => new THREE.Bone())
  private now = this.bones.map(() => v())
  private old = this.bones.map(() => v())
  private shown = this.bones.map(() => v())
  private cut: Cut | null = null
  private ready = false

  wear(cut: Cut) {
    this.cut = cut
  }

  /** `a` and `b` are the left and right shoulder, and `back` points away from the hero's back. */
  update(a: V, b: V, back: V, dt: number, t: number) {
    const { cut, now, old } = this
    if (!cut) return
    const link = cut.length / (ROWS - 1)
    const tops = [a, a.clone().lerp(b, 0.5).addScaledVector(back, 0.03), b]
    const out = a.clone().sub(b).setY(0).normalize()
    const rest = (p: V, r: number, i: number) => {
      p.copy(tops[i]).addScaledVector(back, r * link * cut.lean + r * 0.03)
      p.y -= r * link * Math.sqrt(1 - cut.lean * cut.lean)
      return p
    }
    if (!this.ready || now[1].distanceTo(tops[1]) > 3) {
      now.forEach((p, k) => old[k].copy(rest(p, Math.floor(k / COLS), k % COLS)))
      this.ready = true
    }
    const steps = Math.min(4, Math.max(dt > 0 ? 1 : 0, Math.round(dt * 120)))
    for (let n = 0; n < steps; n++)
      for (let i = 0; i < COLS; i++) {
        now[i].copy(tops[i])
        for (let r = 1; r < ROWS; r++) {
          const p = now[r * COLS + i]
          const o = old[r * COLS + i]
          VEL.subVectors(p, o).multiplyScalar(0.965).clampLength(0, 0.14)
          o.copy(p)
          p.add(VEL)
          p.y -= 0.0017
          p.addScaledVector(back, 0.00035 + 0.00022 * Math.sin(t * 2.6 + r * 0.7 + i))
          if (cut.stiff) p.lerp(rest(X, r, i), cut.stiff * 0.35)
        }
        for (let pass = 0; pass < 4; pass++)
          for (let r = 1; r < ROWS; r++) {
            const p = now[r * COLS + i]
            const above = now[(r - 1) * COLS + i]
            p.sub(above)
            // Cloth hangs from what is above it. Without this, a sudden drop of the shoulders leaves it standing on end.
            p.y = Math.min(p.y, -link * DROOP)
            p.normalize().multiplyScalar(link).add(above)
            // Keep it behind the body and off the floor.
            const lie = X.subVectors(p, tops[i]).dot(back)
            const min = 0.02 + r * 0.016
            if (lie < min) p.addScaledVector(back, min - lie)
            if (p.y < 0.07) p.y = 0.07
          }
      }
    this.shown.forEach((p, k) => {
      const [side, down] = [1 - (k % COLS), Math.floor(k / COLS) / (ROWS - 1)]
      p.copy(now[k]).addScaledVector(out, side * down * cut.flare).addScaledVector(back, Math.abs(side) * down * (cut.sweep ?? 0))
    })
    for (let k = 0; k < this.bones.length; k++) {
      const r = Math.floor(k / COLS)
      const i = k % COLS
      X.subVectors(this.shown[r * COLS + Math.max(0, i - 1)], this.shown[r * COLS + Math.min(COLS - 1, i + 1)]).normalize()
      Y.subVectors(this.shown[Math.max(0, r - 1) * COLS + i], this.shown[Math.min(ROWS - 1, r + 1) * COLS + i]).normalize()
      Z.crossVectors(X, Y).normalize()
      this.bones[k].matrixWorld.makeBasis(X, Y, Z).setPosition(this.shown[k])
    }
  }
}

/**
 * Cuts the cloth out of small squares. Every corner hangs between the four nearest bones, and since each bone sits on the cloth,
 * a vertex only has to say which side it faces. `first` is where the cape's bones start in the hero's skeleton.
 */
export function tailor(cut: Cut, dye: Paint, first: number) {
  const [position, normal, color, bone, weight, stuff]: number[][] = [[], [], [], [], [], []]
  const corner = (cx: number, cy: number, side: number, c: number[], finish: number, seam: number, relief = 0) => {
    const fold = cut.drape?.(2 * cx / WIDE - 1, cy / TALL)
    const [x, y] = [(fold?.across ?? cx / WIDE) * (COLS - 1), (fold?.down ?? cy / TALL) * (ROWS - 1)]
    const [i, r] = [Math.min(COLS - 2, Math.floor(x)), Math.min(ROWS - 2, Math.floor(y))]
    const [fx, fy] = [x - i, y - r]
    position.push(0, 0, side * (0.008 + relief) + (fold?.depth ?? 0))
    normal.push(side * (fold?.slope ?? 0), 0, side)
    color.push(...c)
    // The last number changes across the cloth, so its folds hang straight down.
    stuff.push(finish, 1 - cy / TALL, seam, (cx / WIDE) * 0.6)
    const k = first + r * COLS + i
    bone.push(k, k + 1, k + COLS, k + COLS + 1)
    weight.push((1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy)
  }
  for (let y = 0; y < TALL; y++)
    for (let x = 0; x < WIDE; x++) {
      const ink = cut.weave(mix(-1, 1, (x + 0.5) / WIDE), (y + 0.5) / TALL)
      if (!ink) continue
      const c = dye[ink].color.toArray()
      const { finish, seam } = dye[ink].userData
      const kind = FINISHES.indexOf(finish)
      // Bones run from the hero's left to right, so the two sides wind opposite ways.
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) corner(x + dx, y + dy, 1, c, kind, seam)
      for (const [dx, dy] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) corner(x + dx, y + dy, -1, c, kind, seam)
    }
  // Each finger follows the same bones and folds as the skin on either side of it.
  for (const u of cut.ribs ?? []) {
    for (let y = 0; y < TALL; y++) {
      const ink = y < 4 - 4 * Math.abs(u) ? dye.alloy : dye.trim
      const color = ink.color.toArray()
      const kind = FINISHES.indexOf(ink.userData.finish)
      for (const side of [-1, 1]) {
        const point = (row: number, tip: boolean) => {
          const r = 1 - row / TALL
          const x = (u + 1) * WIDE / 2 + (tip ? 0 : side * (.07 + .29 * r))
          corner(x, row, -1, color, kind, 0, tip ? .006 + .018 * r : .001)
        }
        const top = side < 0 ? y + 1 : y
        const bottom = side < 0 ? y : y + 1
        point(top, true); point(bottom, true); point(top, false)
        point(top, false); point(bottom, true); point(bottom, false)
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
    .setAttribute('stuff', new THREE.Float32BufferAttribute(stuff, 4))
    .setAttribute('skinIndex', new THREE.Uint8BufferAttribute(bone, 4))
    .setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4))
}
