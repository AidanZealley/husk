import * as THREE from 'three'
import { CELL } from '../../sim/area.ts'
import type { Kit, Layer, Turn } from './kit.ts'

/** The parts that every place shares. Each says what it looks like. Where they go is up to `lay.ts`, and whether they fit up to `put`. */

export const STONE = { dark: '#332d45', wall: '#575168', worn: '#6e667a', trim: '#8a8180', slab: '#48495c', earth: '#3b3b4e', smooth: '#8d8478', bone: '#a89c84' }
export const METAL = { brass: '#a8793c', dull: '#5d4a42', iron: '#2c2a3c' }
const WAX = '#e6d2ac'
export const AMBER = '#ffa23a'
export const MOON = '#9fd0ff'
/** The side of a wall that faces the camera. `u` runs along it, `n` out of it, and both are 0 in the middle of its cell's edge. */
export type Face = { x: number; z: number; out: 'x' | 'z' }
export const spot = (f: Face, u: number, n: number) => (f.out === 'z' ? [f.x + u, f.z + n] : [f.x + n, f.z - u])
const yawOf = (f: Face) => (f.out === 'z' ? 0 : Math.PI / 2)
/** A box on a face: `w` along it, `d` out of it. */
export function on(kit: Kit, layer: Layer, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, turn?: Turn) {
  const [x, z] = spot(f, u, n)
  if (!turn && f.out === 'x') return kit.put(layer, x, y, z, d, h, w, color)
  return kit.put(layer, x, y, z, w, h, d, color, turn && [turn[0], turn[1] + yawOf(f), turn[2]])
}
export const lit = (kit: Kit, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, power: number, lean = 0) => {
  const [x, z] = spot(f, u, n)
  kit.glow(x, y, z, w, h, d, color, power, [0, yawOf(f), lean])
}

/** Courses of stone up to `height`, one cell wide. `odd` cells are laid half a stone out, so joints never line up. */
export function wall(kit: Kit, f: Face, height: number, odd: boolean, from = 0) {
  kit.part = 'wall'
  if (!from) on(kit, 'wall', f, 0, 0.24, -0.68, CELL, 0.48, CELL * 0.98 + 0.14, STONE.trim)
  let [y, row] = [from || 0.48, 0]
  while (y < height - 0.2) {
    const h = Math.min(0.8, height - y)
    const top = y + h > height - 0.25
    // A worn top loses stones.
    if ((row++ % 2 === 0) !== odd) { if (!top || kit.random() < 0.75) on(kit, 'wall', f, 0, y + h / 2, -0.76 + (kit.random() - 0.5) * 0.12, CELL - 0.04, h - 0.04, CELL, STONE.wall) }
    else for (const s of [-1, 1]) if (!top || kit.random() < 0.65) on(kit, 'wall', f, s * CELL * 0.25, y + h / 2, -0.76 + (kit.random() - 0.5) * 0.12, CELL / 2 - 0.04, h - 0.04, CELL, STONE.wall)
    y += h
  }
}

/** A thick rib of the wall, taller than what it holds up. */
export function buttress(kit: Kit, f: Face, height: number) {
  kit.part = 'buttress'
  on(kit, 'wall', f, 0, 0.35, -0.2, 1.05, 0.7, 0.98, STONE.trim)
  on(kit, 'wall', f, 0, 0.7 + (height - 0.7) / 2, -0.26, 0.74, height - 0.7, 0.92, STONE.worn)
  on(kit, 'wall', f, 0, height + 0.14, -0.26, 0.96, 0.28, 1.08, STONE.trim)
  on(kit, 'wall', f, 0, height + 0.5, -0.36, 0.5, 0.44, 0.6, STONE.worn)
}

/** What still runs in the walls: lit along the way on, and dead everywhere else. */
export function vein(kit: Kit, f: Face, live: boolean) {
  kit.part = 'vein'
  on(kit, 'wall', f, 0, 1.12, 0.05, CELL, 0.2, 0.12, live ? METAL.brass : METAL.dull)
  if (live) lit(kit, f, 0, 1.12, 0.1, CELL * 0.86, 0.07, 0.06, AMBER, 1.7)
}

/** A blind arch filling the wall between two buttresses. */
export function bay(kit: Kit, f: Face, height: number) {
  kit.part = 'bay'
  const h = Math.min(3, height - 0.3)
  if (h < 2.2) return
  on(kit, 'wall', f, 0, 0.48 + (h - 1.4) / 2, 0.02, 1.9, h - 1.4, 0.04, STONE.dark)
  arch(kit, f, 2.3, h, 0.26, 0.08, STONE.trim)
}

/** A cloth hung on the wall. */
export function banner(kit: Kit, f: Face, top: number) {
  kit.part = 'banner'
  on(kit, 'wall', f, 0, top, 0.08, 1.1, 0.1, 0.14, METAL.brass)
  on(kit, 'wall', f, 0, top - 0.85, 0.05, 0.86, 1.6, 0.05, '#31427c')
  on(kit, 'wall', f, 0, top - 0.8, 0.09, 0.2, 1.1, 0.03, METAL.brass)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.26, top - 1.8, 0.05, 0.28, 0.34, 0.05, '#31427c')
}

/** An alcove with a fire in it. `n` pushes the light out into the room. */
export function hearth(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'hearth'
  on(kit, 'wall', f, 0, 0.3, -0.62, CELL, 0.6, CELL * 0.9 + 0.3, STONE.trim)
  on(kit, 'wall', f, 0, 1.35, -1.15, CELL, 1.6, 0.6, STONE.dark)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.62, 1.35, -0.4, 0.26, 1.55, 0.95, STONE.worn)
  on(kit, 'wall', f, 0, 2.3, -0.45, CELL + 0.1, 0.36, 1.15, STONE.trim)
  wall(kit, f, height, odd, 2.48)
  kit.part = 'hearth'
  on(kit, 'wall', f, 0, 0.7, -0.22, 0.72, 0.2, 0.6, METAL.brass)
  const [x, z] = spot(f, 0, -0.08)
  kit.fire({ x, y: 0.75, z, size: 0.62, color: AMBER, power: 13 })
}

/** The same on a corner of the wall, open to both sides, with one flame that can be seen from both. `x` and `z` are the middle of its cell. */
export function cornerHearth(kit: Kit, x: number, z: number, height: number, odd: boolean) {
  kit.part = 'hearth'
  const b = (a: number, y: number, c: number, w: number, h: number, color: string) => kit.put('wall', x + a, y, z + c, w, h, w, color)
  b(0.06, 0.3, 0.06, CELL + 0.12, 0.6, STONE.trim)
  b(-0.4, 1.35, -0.4, 0.7, 1.6, STONE.dark)
  for (const s of [-1, 1]) b(s * 0.6, 1.35, -s * 0.6, 0.28, 1.55, STONE.worn)
  b(0.04, 2.3, 0.04, CELL + 0.16, 0.36, STONE.trim)
  for (const out of ['x', 'z'] as const) wall(kit, { x: x + (out === 'x' ? CELL / 2 : 0), z: z + (out === 'z' ? CELL / 2 : 0), out }, height, odd, 2.48)
  kit.part = 'hearth'
  b(0.4, 0.7, 0.4, 0.56, 0.2, METAL.brass)
  kit.fire({ x: x + 0.42, y: 0.75, z: z + 0.42, size: 0.72, color: AMBER, power: 20 })
}

/** The low wall between a floor and the dark in front of it, seen from behind. */
export function ledge(kit: Kit, x: number, z: number) {
  kit.part = 'ledge'
  kit.put('wall', x, 0.2, z, CELL, 0.4, CELL, STONE.worn)
  if (kit.random() < 0.34) kit.put('wall', x + 0.34, 0.6, z + 0.34, 0.62 + kit.random() * 0.2, 0.5 + kit.random() * 0.7, 0.62 + kit.random() * 0.2, STONE.wall)
}

/** Rock behind the walls, stepping up and down into the dark. */
export function mass(kit: Kit, x: number, z: number, height: number) {
  kit.part = 'mass'
  kit.put('wall', x, height / 2, z, CELL, height, CELL, STONE.dark)
}

/** How far wear takes a stone's colour toward `smooth`. */
const PALER = 0.5
const [FROM, TO] = [new THREE.Color(), new THREE.Color(STONE.smooth)]

/**
 * Floor nobody looked after: broken slabs over earth and standing water. `kept` is how much of it is left. Where feet have worn it,
 * its stones are paler and lie flatter, a few have cracked or sunk, and there is grit and now and then a bone.
 */
export function ground(kit: Kit, x: number, z: number, kept: number, tones: readonly [string, string]) {
  kit.part = 'ground'
  const r = kit.random
  const worn = kit.land.worn.at
  const tilt = () => (r() - 0.5) * 0.05
  const stone = (sx: number, sz: number, w: number, d: number, y: number, color: string) => {
    const by = worn(sx, sz)
    const paler = `#${FROM.set(color).lerp(TO, by * PALER * (0.5 + r())).getHexString()}`
    // Weight, and years of it.
    if (r() < by * 0.18) y -= 0.035
    if (r() > by * 0.3) return void kit.put('slab', sx, y, sz, w, 0.12, d, paler, [0, tilt() * (w > 1 ? 1 : 3) * (1 - by), 0])
    const cut = (r() - 0.5) * w * 0.4
    for (const s of [-1, 1]) kit.put('slab', sx + cut / 2 + (s * w) / 4, y - r() * 0.02, sz, w / 2 + s * -cut / 1 * 0.5 - 0.04, 0.12, d, paler, [0, tilt() * 2, 0])
  }
  const here = worn(x, z)
  if (r() <= Math.max(kept, here * 1.2)) {
    if (r() < 0.55) stone(x + tilt(), z + tilt(), CELL * 0.95, CELL * 0.95, -0.03, tones[0])
    else for (const a of [-1, 1]) for (const b of [-1, 1])
      if (r() < 0.72 + here * 0.2) stone(x + a * CELL * 0.25 + tilt(), z + b * CELL * 0.25 + tilt(), CELL * 0.46, CELL * 0.46, -0.04 + r() * 0.03, tones[r() < 0.5 ? 0 : 1])
  }
  // Kicked aside, so it lies along the edges of the wear.
  const edge = here * (1 - here) * 4
  const about = () => (r() - 0.5) * CELL
  if (r() < edge * 0.5) for (let n = 1 + r() * 3; n > 0; n--) {
    const s = 0.06 + r() * 0.1
    kit.put('slab', x + about(), 0.04, z + about(), s, 0.08, s * (0.6 + r() * 0.6), STONE.worn, [0, r() * 3, 0])
  }
  if (r() < edge * 0.07) bone(kit, x + about() * 0.6, z + about() * 0.6, r() * 3)
}

/** Trodden into the floor. */
export function bone(kit: Kit, x: number, z: number, yaw: number) {
  kit.part = 'bone'
  kit.put('slab', x, 0.055, z, 0.36, 0.06, 0.06, STONE.bone, [0, yaw, 0])
  for (const s of [-1, 1]) kit.put('slab', x + Math.cos(yaw) * 0.18 * s, 0.055, z - Math.sin(yaw) * 0.18 * s, 0.09, 0.065, 0.13, STONE.bone, [0, yaw, 0])
}

/** Fallen bits along the foot of a wall. */
export function rubble(kit: Kit, f: Face) {
  kit.part = 'rubble'
  for (let n = 1 + kit.random() * 3; n > 0; n--) {
    const s = 0.12 + kit.random() * 0.22
    on(kit, 'stone', f, (kit.random() - 0.5) * 1.3, s * 0.35, 0.06, s, s * 0.8, s, STONE.worn, [0, kit.random() * 3, 0])
  }
}

/** Candles left on or against a wall by whoever came this way. */
export function candles(kit: Kit, x: number, z: number, n: number, y = 0, spread = 0.5) {
  kit.part = 'candles'
  for (let i = 0; i < n; i++) {
    const h = 0.12 + kit.random() * 0.24
    const [a, b] = [x + (kit.random() - 0.5) * spread, z + (kit.random() - 0.5) * spread]
    if (kit.put('stone', a, y + h / 2, b, 0.11, h, 0.11, WAX)) kit.glow(a, y + h + 0.06, b, 0.07, 0.13, 0.07, '#ffb545', 2.6)
  }
}

/** The low step under a block that stands free in a room. */
export function step(kit: Kit, cells: { x: number; z: number }[]) {
  kit.part = 'pier'
  for (const c of cells) kit.put('wall', c.x, 0.19, c.z, CELL, 0.38, CELL, STONE.trim)
}
type Spots = { x: number; z: number }[]
/** The cell of a block nearest the camera, where something tall hides nothing, and the one furthest to the right on the screen. */
export const front = (cells: Spots) => cells.reduce((a, b) => (b.x + b.z > a.x + a.z ? b : a))
export const right = (cells: Spots) => cells.reduce((a, b) => (b.x - b.z > a.x - a.z ? b : a))

/** A fire on such a block. The same everywhere, because it always means the same. */
export function brazier(kit: Kit, cells: Spots, size: 'great' | 'small') {
  kit.part = 'brazier'
  const { x, z } = front(cells)
  const c = (y: number, wide: number, h: number, color: string) => kit.put('wall', x + 0.1, y + h / 2, z + 0.1, wide, h, wide, color)
  c(0.38, 1.12, 0.24, STONE.worn)
  c(0.62, 0.8, 0.95, STONE.wall)
  c(1.5, 1.2, 0.16, METAL.dull)
  c(1.66, 0.96, 0.18, METAL.brass)
  kit.fire({ x: x + 0.1, y: 1.8, z: z + 0.1, color: AMBER, ...(size === 'great' ? { size: 1.05, power: 84, great: true } : { size: 0.7, power: 13 }) })
}

/** A broken column on such a block, and what fell off it. */
export function column(kit: Kit, cells: Spots) {
  kit.part = 'column'
  const { x, z } = front(cells)
  kit.put('wall', x + 0.1, 0.5, z + 0.1, 1.12, 0.24, 1.12, STONE.worn)
  for (const [y, h, off] of [[0.62, 0.5, 0], [1.12, 0.42, 0.05], [1.54, 0.4, -0.04]]) kit.put('wall', x + 0.1 + off, y + h / 2, z + 0.1 - off, 0.82, h, 0.82, STONE.worn)
  const back = right(cells)
  if (cells.length > 3) kit.put('stone', back.x - 0.05, 0.6, back.z + 0.2, 0.6, 0.45, 0.6, STONE.worn, [0, 0.5, 0])
}

/** A fire on the low wall toward the camera, for ways with no other stone beside them. */
export function lamp(kit: Kit, x: number, z: number) {
  kit.part = 'lamp'
  kit.put('wall', x, 0.2, z, CELL, 0.4, CELL, STONE.worn)
  const c = (y: number, wide: number, h: number, color: string) => kit.put('wall', x + 0.3, y + h / 2, z + 0.3, wide, h, wide, color)
  c(0.4, 0.5, 0.5, STONE.wall)
  c(0.9, 0.66, 0.12, METAL.brass)
  kit.fire({ x: x + 0.3, y: 0.98, z: z + 0.3, size: 0.62, color: AMBER, power: 13 })
}

/** An alcove one cell wide, with the wall going on above it. What stands inside is up to the caller, from 0.6 to `high`. */
export function niche(kit: Kit, f: Face, height: number, odd: boolean, high = 2.7) {
  on(kit, 'wall', f, 0, 0.3, -0.62, CELL, 0.6, CELL * 0.9 + 0.3, STONE.trim)
  on(kit, 'wall', f, 0, 0.6 + (high - 0.6) / 2, -1.15, CELL, high - 0.6, 0.6, STONE.dark)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.64, 0.6 + (high - 0.6) / 2, -0.4, 0.22, high - 0.6, 0.95, STONE.worn)
  on(kit, 'wall', f, 0, high + 0.13, -0.45, CELL + 0.06, 0.26, 1.1, STONE.trim)
  wall(kit, f, height, odd, high + 0.26)
}

/** Pale stones set in the floor in a ring, where nothing stands in the way. */
export function ring(kit: Kit, x: number, z: number, radius: number) {
  kit.part = 'ring'
  const n = Math.round(radius * 5)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const [px, pz] = [x + Math.sin(a) * radius, z + Math.cos(a) * radius]
    if (kit.random() < 0.14 || !kit.land.isFloor(px, pz)) continue
    kit.put('slab', px, 0.02, pz, 0.98, 0.13, 0.3, STONE.trim, [0, a, 0])
  }
}

/** A pointed arch lying flat on a face, `w` wide and `h` high. */
export function arch(kit: Kit, f: Face, w: number, h: number, thick: number, n: number, color: string, glow = 0) {
  const spring = h - w * 0.87
  const bit = (u: number, y: number, long: number, lean: number) => {
    if (glow) lit(kit, f, u, y, n, thick, long, thick, color, glow, lean)
    else on(kit, 'stone', f, u, y, n, thick, long, thick * 1.2, color, [0, 0, lean])
  }
  for (const s of [-1, 1]) {
    bit((s * w) / 2, spring / 2, spring, 0)
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * (Math.PI / 3)
      bit(s * (w * Math.cos(a) - w / 2), spring + w * Math.sin(a), (w * Math.PI) / 12 + 0.05, s * a)
    }
  }
}

/**
 * The way down into a dungeon: an iron lid sunk in a stone surround, and broken posts on the blocks at its corners. Every grade is built the
 * same. Its light, its colour and which posts carry a lantern depend on the run, and are drawn by `PitMark`.
 */
export function pit(kit: Kit, x: number, z: number, posts: readonly { x: number; z: number }[]) {
  kit.part = 'pit'
  const r = kit.random
  // The surround, a stone at a time.
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) < 2) continue
    kit.put('slab', x + a * 0.86, 0.01 + r() * 0.015, z + b * 0.86, 0.82, 0.12, 0.82, STONE.trim, [0, (r() - 0.5) * 0.04, 0])
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) kit.put('slab', x + a * 0.63, 0.02, z + b * 0.63, 1.2, 0.12, 1.2, METAL.iron)
  for (const a of [-1, 0, 1]) kit.put('slab', x + a * 0.63 * 1.9, 0.026, z, 0.1, 0.125, 2.6, METAL.dull)
  for (const p of posts) {
    kit.put('wall', p.x, 0.19, p.z, CELL, 0.38, CELL, STONE.trim)
    // Only corners carry a post. What joins them is a kerb.
    if (Math.abs(p.x - x) < CELL / 2 || Math.abs(p.z - z) < CELL / 2) continue
    kit.put('wall', p.x + POST, 0.62, p.z + POST, 0.46, 0.48, 0.46, STONE.worn)
    kit.put('wall', p.x + POST, 0.9, p.z + POST, 0.56, 0.1, 0.56, METAL.brass)
  }
}
/** Posts stand on the corner of their block nearest the camera, where they hide nothing. */
export const POST = 0.36
/** How high on a post its lantern sits. */
export const LANTERN = 0.95

/** The gate the doorkeeper guards, at the way out of an area. Three cells wide. */
export function gate(kit: Kit, f: Face, exit: number) {
  kit.part = 'gate'
  const h = 5
  on(kit, 'wall', f, 0, h / 2, -1.3, 4.2, h, 0.5, METAL.iron)
  for (const s of [-1, 1]) {
    on(kit, 'wall', f, s * 0.78, 2, -0.75, 1.5, 4, 0.4, METAL.dull)
    for (const y of [0.7, 2, 3.3]) on(kit, 'wall', f, s * 0.78, y, -0.5, 1.5, 0.2, 0.12, METAL.brass)
    on(kit, 'wall', f, s * 1.95, 2.6, -0.4, 0.8, 5.2, 1, STONE.worn)
    on(kit, 'wall', f, s * 1.95, 5.35, -0.4, 1.05, 0.3, 1.2, STONE.trim)
    const [x, z] = spot(f, s * 1.95, -0.4)
    kit.fire({ x, y: 5.45, z, size: 0.9, color: AMBER, power: 40 })
  }
  arch(kit, f, 3.1, 4.9, 0.4, -0.25, STONE.trim)
  // A lock with one great eye in it.
  on(kit, 'stone', f, 0, 2.05, -0.42, 0.95, 0.95, 0.2, METAL.brass, [0, 0, Math.PI / 4])
  lit(kit, f, 0, 2.05, -0.28, 0.42, 0.42, 0.1, '#fff0cc', 2.2, Math.PI / 4)
  const [x, z] = spot(f, 0, -0.2)
  kit.beam({ x, y: 0, z, w: 3, h: 4.4, yaw: yawOf(f), color: '#fff0cc', power: 1, when: { exit } })
}

/** Something found at the end of a side way lies in moonlight, watched over by a stone knight. */
export function shrine(kit: Kit, f: Face) {
  kit.part = 'shrine'
  const b = (u: number, y: number, n: number, w: number, h: number, d: number, color = STONE.trim, turn?: Turn) => on(kit, turn ? 'stone' : 'wall', f, u, y, n, w, h, d, color, turn)
  b(0, 0.3, -0.7, 2.6, 0.6, 1.9, STONE.worn)
  for (const s of [-1, 1]) b(s * 1.62, 0.42, -0.72, 1.24, 0.84, 1.6, STONE.wall)
  // On one knee, both hands on a sword.
  b(0, 1.05, -0.95, 1.2, 0.9, 0.9)
  b(0.42, 1.2, -0.45, 0.46, 1.2, 0.5)
  b(0, 1.95, -0.9, 1.05, 1, 0.66)
  for (const s of [-1, 1]) {
    b(s * 0.72, 2.4, -0.85, 0.6, 0.46, 0.76, STONE.trim, [0, 0, -s * 0.3])
    b(s * 0.5, 1.95, -0.42, 0.28, 0.85, 0.32, STONE.trim, [0.4, 0, s * 0.45])
  }
  b(0, 2.75, -0.78, 0.5, 0.58, 0.56)
  b(0, 3.1, -0.8, 0.12, 0.42, 0.66, METAL.brass)
  lit(kit, f, 0, 2.74, -0.48, 0.32, 0.08, 0.08, MOON, 2.2)
  b(0, 1.25, -0.2, 0.18, 1.3, 0.12, METAL.iron)
  b(0, 1.88, -0.2, 0.66, 0.13, 0.16, METAL.brass)
}
export function moonlight(kit: Kit, x: number, z: number, find: number) {
  kit.beam({ x, y: 0.1, z, w: 2.3, h: 8, yaw: Math.PI / 4, color: MOON, power: 0.5, when: { find } })
  kit.fire({ x, y: 3, z, size: 0, color: MOON, power: 34 })
}

/**
 * A dead machine-god, sunk to the eyes in a wall. One eye still burns like a furnace, and the other is out. It is broad and low, because the
 * view only reaches a few metres above the hero, and a tall one would never be seen whole. Four cells wide.
 */
export function colossus(kit: Kit, f: Face) {
  kit.part = 'colossus'
  const b = (u: number, y: number, back: number, w: number, h: number, d: number, color: string, lean = 0) => on(kit, 'stone', f, u, y, -back, w, h, d, color, [0, 0, lean])
  const [steel, pale] = ['#57516f', '#7a7390']
  b(0, 1.3, 1.5, 4.8, 2.6, 1.8, METAL.iron)
  b(1.05, 1.32, 0.3, 1.5, 0.9, 0.5, METAL.iron)
  for (const s of [-1, 1]) {
    b(s * 1.28, 0.42, 0.55, 1.8, 0.84, 1.5, steel)
    b(s * 1.95, 1.2, 0.5, 0.5, 1.1, 1.3, pale)
    b(s * 2.5, 1.35, 0.9, 0.5, 2.7, 1.7, METAL.brass)
    b(s * 1.2, 2.12, 0.4, 2, 0.46, 1.3, pale, s * 0.17)
  }
  b(0, 1.15, 0.35, 0.62, 2.3, 1.1, steel)
  lit(kit, f, -1.05, 1.32, 0.02, 1.35, 0.74, 0.1, '#ff7a14', 1.7)
  lit(kit, f, -1.05, 1.32, 0.08, 0.44, 0.44, 0.1, '#ffd890', 3, Math.PI / 4)
  for (const u of [0.65, 1.05, 1.45]) b(u, 1.32, 0, 0.16, 0.8, 0.16, METAL.dull)
  b(0, 2.95, 1.1, 4.3, 1, 2, steel)
  b(0, 3.6, 1.3, 3, 0.4, 1.5, pale)
  b(0, 3.15, 0.3, 0.5, 1.7, 0.8, METAL.brass)
  // What is left of a halo of blades.
  for (let i = 0; i < 11; i++) {
    if (i === 3 || i === 9) continue
    const a = ((i - 5) / 5) * 1.5
    b(Math.sin(a) * 3.2, 1.9 + Math.cos(a) * 2.5, 2.4, 0.4, i % 2 ? 1 : 1.5, 0.24, i % 2 ? STONE.trim : METAL.brass, -a)
    if (i % 2 === 0) lit(kit, f, Math.sin(a) * 3.2, 1.9 + Math.cos(a) * 2.5, -2.24, 0.1, 1.1, 0.06, AMBER, 1.8, -a)
  }
  const [x, z] = spot(f, -0.8, 2.6)
  kit.fire({ x, y: 1.3, z, size: 0, color: '#ff9a34', power: 40, great: true })
}
