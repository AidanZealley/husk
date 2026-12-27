import * as THREE from 'three'
import { CELL } from '../../sim/area.ts'
import { type Survey, SKIRT } from './survey.ts'
import { rng } from '../view.ts'
import type { Door } from '../doors.ts'

/**
 * What a piece is drawn with. `wall` is upright and only has the three sides the camera sees, `stone` may be turned any way,
 * `slab` lies on the floor and `glow` is a small light. A region where things grow has three more: `round` is a drum that may be turned any
 * way, `leaf` a clump of leaves and `blade` a patch of grass, which people walk through.
 */
export const LAYERS = ['wall', 'stone', 'slab', 'glow', 'round', 'leaf', 'blade'] as const
export type Layer = (typeof LAYERS)[number]
export type Piece = { layer: Layer; at: THREE.Matrix4; color: THREE.Color }
/** Light that is not a solid thing. `power` scales a flame, and how strongly it lights what is around it. */
export type Fire = { x: number; y: number; z: number; size: number; color: string; power: number; great?: true }
/** A sheet of light: as in a shaft falling on something. `when` ties its strength to the run: to a find still lying there, or a heart that beats faster while a group fights. */
export type Beam = { x: number; y: number; z: number; w: number; h: number; yaw: number; color: string; power: number; when?: { find: number } | { beats: number } }
/** Daylight coming down through leaves onto a point, `w` wide on the screen. */
export type Shaft = { x: number; z: number; w: number; h: number; power: number }
export type Turn = [number, number, number]

const [E, Q, P, V] = [new THREE.Euler(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()]
/** No slab is higher than this, so it can be walked over. */
export const FLAT = 0.09
/** What lies on floor instead of standing on wall, and the highest it may reach. Grass hides no more than a boot. */
export const LYING: Partial<Record<Layer, number>> = { slab: FLAT, blade: 0.45 }

/** Collects pieces. The only way to place one, so everything in the world keeps the rules in the README. */
export class Kit {
  readonly pieces: Piece[] = []
  readonly fires: Fire[] = []
  readonly beams: Beam[] = []
  readonly shafts: Shaft[] = []
  readonly doors: Door[] = []
  /** How deep water stands in each cell of the drawing, up to 255. */
  readonly wet: Uint8Array
  /** Names of parts that lost something because it would have hidden floor or stood on it. */
  readonly refused: Record<string, number> = {}
  /** The part being built, for `refused`. */
  part = ''
  readonly land: Survey
  readonly random: () => number

  constructor(land: Survey, seed: number) {
    this.land = land
    this.wet = new Uint8Array(land.plan.solid.length)
    this.random = rng(seed)
  }

  /** A box around its middle. Upright ones are cut down to the room there is. Returns whether anything was placed. */
  put(layer: Layer, x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn: Turn = [0, 0, 0], vary = 0.28, base = 0): boolean {
    Q.setFromEuler(E.set(turn[0], turn[1], turn[2], 'YXZ'))
    const upright = !turn[0] && !turn[2]
    const lying = LYING[layer]
    let least = Infinity
    let [over, top] = [false, -Infinity]
    // Looked at in enough places that no floor fits between them, the kit's own test among them.
    const across = layer === 'leaf' && Math.max(w, d) > 0.8 ? [-1, -0.78, -0.56, -0.34, -0.12, 0.12, 0.34, 0.56, 0.78, 1] : [-1, 0, 1]
    for (const a of across) for (const b of across) for (const c of upright ? [1] : [-1, 1]) {
      V.set((a * w) / 2, (c * h) / 2, (b * d) / 2).applyQuaternion(Q)
      const [px, py, pz] = [V.x + x, V.y + y, V.z + z]
      top = Math.max(top, py)
      // Upright boxes are measured at their top, and tilted ones all over.
      if (!lying) least = Math.min(least, this.land.room(px, pz) - (upright ? 0 : py) - (layer === 'leaf' ? 0.08 : 0))
      if (!lying) over ||= this.overFloor(px, pz)
    }
    let fits = lying ? top <= lying : !over
    if (fits && !lying) {
      if (!upright) fits = least >= 0
      else if (top > least) {
        const cut = h - (top - least)
        fits = cut > Math.min(0.08, h * 0.5)
        y -= (h - cut) / 2
        h = cut
      }
    }
    if (!fits) { this.refused[this.part] = (this.refused[this.part] ?? 0) + 1; return false }
    const shade = layer === 'glow' ? 1 : 1 + (this.random() - 0.5) * vary
    this.pieces.push({ layer, at: new THREE.Matrix4().compose(P.set(x, y + base, z), Q, V.set(w, h, d)), color: new THREE.Color(color).multiplyScalar(shade) })
    return true
  }

  /** Whether a point is further out over floor than stone may lean. */
  overFloor(x: number, z: number) {
    const s = SKIRT + 0.01
    for (let a = -s; a <= s; a += s) for (let b = -s; b <= s; b += s) if (!this.land.isFloor(x + a, z + b)) return false
    return true
  }

  /** A light. Its colour goes above 1, which is what makes it glow. */
  glow(x: number, y: number, z: number, w: number, h: number, d: number, color: string, power: number, turn?: Turn) {
    if (this.put('glow', x, y, z, w, h, d, color, turn)) this.pieces.at(-1)!.color.multiplyScalar(power)
  }
  fire(f: Fire) { this.fires.push(f) }
  beam(b: Beam) { this.beams.push(b) }
  shaft(s: Shaft) { this.shafts.push(s) }
  /** The leaves of a way out, which open by themselves. Its frame is built like anything else. */
  door(d: Door) { this.doors.push(d) }
}
