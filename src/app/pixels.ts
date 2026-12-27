/** Small pictures of the page's own pixels, painted afresh each frame, for what CSS has no shapes for. */

const inks = new Map<string, number>()
const ink = (hex: string) => {
  let v = inks.get(hex)
  if (v === undefined) { const n = parseInt(hex.slice(1), 16); inks.set(hex, (v = (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0)) }
  return v
}
export const NIGHT = '#0b0814'
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
/** A colour some way along a ramp, mixed from its two nearest as the game's own picture is. */
export const shade = (ramp: readonly string[], v: number, x: number, y: number) => ramp[clamp(Math.floor(v * (ramp.length - 1) + BAYER[(y & 3) * 4 + (x & 3)]), 0, ramp.length - 1)]

export class Sheet {
  private g: CanvasRenderingContext2D
  private image: ImageData
  private px: Uint32Array
  private was: Uint32Array
  constructor(canvas: HTMLCanvasElement, readonly wide: number, readonly high: number) {
    ;[canvas.width, canvas.height] = [wide, high]
    this.g = canvas.getContext('2d')!
    this.image = this.g.createImageData(wide, high)
    this.px = new Uint32Array(this.image.data.buffer)
    this.was = new Uint32Array(this.px.length)
  }
  clear() { this.px.fill(0) }
  box(x: number, y: number, w: number, h: number, c: string) {
    const v = ink(c)
    ;[x, y] = [Math.floor(x), Math.floor(y)]
    for (let j = Math.max(0, y); j < Math.min(this.high, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.wide, x + w); i++) this.px[j * this.wide + i] = v
  }
  /** `f` gives the colour of each pixel, from its row and how far along the bar it is from 0 to 1. */
  bar(x: number, y: number, w: number, h: number, f: (along: number, row: number, x: number, y: number) => string) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.box(x + i, y + j, 1, 1, f(i / w, j, x + i, y + j))
  }
  /** A dark line round everything so far, so that it reads over any floor. */
  outline(thick: number) {
    const { px, was, wide, high } = this, night = ink(NIGHT)
    for (let n = 0; n < thick; n++) {
      was.set(px)
      for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i++) if (!was[i] && ((x && was[i - 1]) || (x < wide - 1 && was[i + 1]) || (y && was[i - wide]) || (y < high - 1 && was[i + wide]))) px[i] = night
    }
  }
  show() { this.g.putImageData(this.image, 0, 0) }
}

type Mote = { x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; size: number; colours: readonly string[] }
/** Sparks, embers and splinters. Each goes through its colours in the time it has. */
export class Motes {
  private all: Mote[] = []
  add(n: number, x: number, y: number, colours: readonly string[], { speed = 30, up = 0, g = 60, life = 0.7, wide = 0, size = 1 } = {}) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = speed * (0.3 + Math.random() * 0.7); this.all.push({ x: x + (Math.random() - 0.5) * wide, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, life: 0, max: life * (0.5 + Math.random() * 0.5), size, colours }) }
  }
  draw(sheet: Sheet, dt: number) {
    this.all = this.all.filter((m) => (m.life += dt) < m.max)
    for (const m of this.all) { m.vy += m.g * dt; m.x += m.vx * dt; m.y += m.vy * dt; sheet.box(m.x, m.y, m.size, m.size, m.colours[Math.floor((m.life / m.max) * m.colours.length)]) }
  }
}
