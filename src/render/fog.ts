import * as THREE from 'three'
import { CELL, cellAt, middle, type Plan } from '../sim/area.ts'
import { dist, type Vec } from '../sim/math.ts'

/** How far a hero sees, which reaches past the edges of the screen. */
const SIGHT = 14

/** What the player has seen of a plan, and the darkness over the rest. The only writer of both. Materials read it as `seen(vW)`. */
export class Fog {
  readonly uniforms = { uFog: { value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat) as THREE.DataTexture }, uSize: { value: new THREE.Vector2(1, 1) } }
  /** GLSL. Something tall is seen along with the floor in front of it. */
  static readonly HEAD = `uniform sampler2D uFog; uniform vec2 uSize;
    float seen(vec3 p){ vec2 a=p.xz/uSize+.5; float d=min(max(p.y,0.),7.)*.8;
      return smoothstep(.12,.88,max(texture2D(uFog,a).r, d>.6?texture2D(uFog,a+d/uSize).r:0.)); }`
  private plan!: Plan
  private blocks: boolean[] = []
  /** One bit per cell, also the form kept between visits. */
  private cells = new Uint8Array(1)
  private paint?: (cell: number) => void
  /** The floor's brightness eases toward what is seen. */
  private brightening: number[] = []
  /** The cell each hero last looked from. */
  private stood: number[] = []

  /** `blocks` says which cells cannot be seen past. */
  enter(plan: Plan, blocks: boolean[]) {
    const { cols, rows } = plan
    this.plan = plan
    this.blocks = blocks
    this.cells = new Uint8Array(Math.ceil(cols * rows / 8))
    this.paint = undefined
    this.brightening = []
    this.stood = []
    this.uniforms.uFog.value.dispose()
    const t = (this.uniforms.uFog.value = new THREE.DataTexture(new Uint8Array(cols * rows), cols, rows, THREE.RedFormat))
    // One byte for each cell, blurred between cells by the graphics card.
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
    this.uniforms.uSize.value.set(cols * CELL, rows * CELL)
  }

  /** What one hero has seen, all have. */
  follow(heroes: readonly Vec[], dt: number) {
    heroes.forEach((h, i) => this.look(h, i))
    if (!this.brightening.length) return
    const t = this.uniforms.uFog.value
    const data = t.image.data as Uint8Array
    const by = Math.max(1, Math.round(dt * 700))
    this.brightening = this.brightening.filter((cell) => (data[cell] = Math.min(255, data[cell] + by)) < 255)
    t.needsUpdate = true
  }

  private seen(cell: number) { return !!(this.cells[cell >> 3] & (1 << (cell & 7))) }
  shows = (p: Vec) => this.seen(cellAt(this.plan, p))

  snapshot() { return btoa(String.fromCharCode(...this.cells)) }

  /** Light the remembered ground at once. A damaged map needn't cost the player the dive. */
  restore(saved?: string) {
    if (typeof saved !== 'string' || saved.length !== Math.ceil(this.cells.length / 3) * 4) return
    let bytes: string
    try { bytes = atob(saved) } catch { return }
    if (bytes.length !== this.cells.length) return
    for (let i = 0; i < bytes.length; i++) this.cells[i] = bytes.charCodeAt(i)
    const data = this.uniforms.uFog.value.image.data as Uint8Array
    for (let i = 0; i < data.length; i++) if (this.seen(i)) data[i] = 255
  }

  /** Paint the ground already seen, then each new cell just once. */
  chart(paint?: (cell: number) => void) {
    this.paint = paint
    if (paint) for (let i = 0; i < this.plan.solid.length; i++) if (this.seen(i)) paint(i)
  }

  private inView(a: Vec, b: Vec) {
    const n = Math.ceil(dist(a, b) / 0.7)
    for (let i = 1; i < n; i++) if (this.blocks[cellAt(this.plan, { x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })]) return false
    return true
  }

  private look(from: Vec, who: number) {
    const { plan, cells } = this
    const here = cellAt(plan, from)
    if (here === this.stood[who]) return
    this.stood[who] = here
    const reach = Math.ceil(SIGHT / CELL)
    const [ci, cj] = [here % plan.cols, Math.floor(here / plan.cols)]
    const see = (cell: number) => {
      if (this.seen(cell)) return
      cells[cell >> 3] |= 1 << (cell & 7)
      this.brightening.push(cell)
      this.paint?.(cell)
    }
    for (let j = Math.max(1, cj - reach); j <= Math.min(plan.rows - 2, cj + reach); j++)
      for (let i = Math.max(1, ci - reach); i <= Math.min(plan.cols - 2, ci + reach); i++) {
        const cell = j * plan.cols + i
        if (this.seen(cell) || plan.solid[cell] || Math.hypot(i - ci, j - cj) > reach || !this.inView(middle(plan, cell), middle(plan, here))) continue
        // The walls around a floor are seen with it.
        for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
          const next = cell + dj * plan.cols + di
          if ((!di && !dj) || plan.solid[next]) see(next)
        }
      }
  }
}
