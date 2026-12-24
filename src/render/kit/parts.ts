import { CELL } from '../../sim/area.ts'
import type { Kit, Layer, Turn } from './kit.ts'

/** The parts themselves. Each says what it looks like. Where they go is up to `lay.ts`, and whether they fit up to `put`. */

const STONE = { dark: '#3a3050', wall: '#665a80', worn: '#7c6d8c', trim: '#9b8a9c', road: '#a4949f', slab: '#5b4f6e', earth: '#4a3f5c' }
const METAL = { brass: '#a8793c', dull: '#5d4a42', iron: '#2c2a3c' }
const WAX = '#e6d2ac'
export const AMBER = '#ffa23a'
export const MOON = '#9fd0ff'
/** One for each grade of dungeon. Never red, never the green of finds. */
export const GRADES = ['#4fc9ea', '#a45cf0', '#ffdb7c'] as const
export type Grade = 1 | 2 | 3

/** The side of a wall that faces the camera. `u` runs along it, `n` out of it, and both are 0 in the middle of its cell's edge. */
export type Face = { x: number; z: number; out: 'x' | 'z' }
const spot = (f: Face, u: number, n: number) => (f.out === 'z' ? [f.x + u, f.z + n] : [f.x + n, f.z - u])
const yawOf = (f: Face) => (f.out === 'z' ? 0 : Math.PI / 2)
/** A box on a face: `w` along it, `d` out of it. */
function on(kit: Kit, layer: Layer, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, turn?: Turn) {
  const [x, z] = spot(f, u, n)
  if (!turn && f.out === 'x') return kit.put(layer, x, y, z, d, h, w, color)
  return kit.put(layer, x, y, z, w, h, d, color, turn && [turn[0], turn[1] + yawOf(f), turn[2]])
}
const lit = (kit: Kit, f: Face, u: number, y: number, n: number, w: number, h: number, d: number, color: string, power: number, lean = 0) => {
  const [x, z] = spot(f, u, n)
  kit.glow(x, y, z, w, h, d, color, power, [0, yawOf(f), lean])
}

/** Courses of stone up to `height`, one cell wide. `odd` cells are laid half a stone out, so joints never line up. */
export function wall(kit: Kit, f: Face, height: number, odd: boolean, from = 0) {
  kit.part = 'wall'
  if (!from) on(kit, 'wall', f, 0, 0.24, -0.68, CELL, 0.48, CELL * 0.98 + 0.14, STONE.trim)
  let [y, row] = [from || 0.48, 0]
  while (y < height - 0.2) {
    const h = Math.min(0.95, height - y)
    const top = y + h > height - 0.25
    // A worn top loses stones.
    if ((row++ % 2 === 0) !== odd) { if (!top || kit.random() < 0.75) on(kit, 'wall', f, 0, y + h / 2, -0.74 + (kit.random() - 0.5) * 0.07, CELL, h, CELL, STONE.wall) }
    else for (const s of [-1, 1]) if (!top || kit.random() < 0.65) on(kit, 'wall', f, s * CELL * 0.25, y + h / 2, -0.74 + (kit.random() - 0.5) * 0.09, CELL / 2, h, CELL, STONE.wall)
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
  on(kit, 'wall', f, 0, 0.7, -0.4, 0.72, 0.2, 0.6, METAL.brass)
  const [x, z] = spot(f, 0, -0.3)
  kit.fire({ x, y: 0.75, z, size: 0.62, color: AMBER, power: 30 })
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

/** Unfinished parts of a map: the same rules in plain grey. */
export function plain(kit: Kit, x: number, z: number, floor: boolean) {
  kit.part = 'plain'
  if (floor) kit.put('slab', x, 0, z, CELL * 0.98, 0.1, CELL * 0.98, '#6a6a76', undefined, 0.08)
  else kit.put('wall', x, 1.3, z, CELL, 2.6, CELL, '#74747e', undefined, 0.05)
}

/** One cell of road: big pale stones, all in place, with a kerb where it ends. */
export function road(kit: Kit, x: number, z: number, i: number, j: number, ends: { x: number; z: number }[]) {
  kit.part = 'road'
  const halves = (i + j) % 2
  for (const s of [-1, 1]) {
    const [w, d] = halves ? [CELL * 0.97, CELL * 0.47] : [CELL * 0.47, CELL * 0.97]
    kit.put('slab', x + (halves ? 0 : s * CELL * 0.25), 0.01, z + (halves ? s * CELL * 0.25 : 0), w, 0.12, d, STONE.road, [0, (kit.random() - 0.5) * 0.02, 0])
  }
  for (const e of ends) kit.put('slab', x + e.x * CELL * 0.5, 0.025, z + e.z * CELL * 0.5, e.x ? 0.16 : CELL * 0.98, 0.13, e.x ? CELL * 0.98 : 0.16, METAL.brass)
}

/** Floor nobody looked after: broken slabs over earth and standing water. `kept` is how much of it is left. */
export function ground(kit: Kit, x: number, z: number, kept: number) {
  kit.part = 'ground'
  const r = kit.random
  if (r() > kept) return
  const tilt = () => (r() - 0.5) * 0.05
  if (r() < 0.55) return void kit.put('slab', x + tilt(), -0.03, z + tilt(), CELL * 0.95, 0.12, CELL * 0.95, STONE.slab, [0, tilt(), 0])
  for (const a of [-1, 1]) for (const b of [-1, 1])
    if (r() < 0.72) kit.put('slab', x + a * CELL * 0.25 + tilt(), -0.04 + r() * 0.03, z + b * CELL * 0.25 + tilt(), CELL * 0.46, 0.12, CELL * 0.46, r() < 0.5 ? STONE.slab : STONE.earth, [0, tilt() * 3, 0])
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

/** A block standing free in a room: a low step all over, and a broken column on the corner nearest the camera, where it hides nothing. */
export function pier(kit: Kit, cells: { x: number; z: number }[], fire: boolean) {
  kit.part = 'pier'
  for (const c of cells) kit.put('wall', c.x, 0.19, c.z, CELL, 0.38, CELL, STONE.trim)
  const { x, z } = cells.reduce((a, b) => (b.x + b.z > a.x + a.z ? b : a))
  let y = 0.38
  const size = 0.98
  while (y < 2.3) {
    const h = 0.36 + kit.random() * 0.26
    if (!kit.put('wall', x + 0.08, y + h / 2, z + 0.08, size, h, size, STONE.worn)) break
    y += h
  }
  if (fire) {
    kit.part = 'brazier'
    kit.put('wall', x + 0.16, 1.62, z + 0.16, 1.12, 0.3, 1.12, METAL.brass)
    kit.fire({ x: x + 0.16, y: 1.75, z: z + 0.16, size: 1, color: AMBER, power: 105, great: true })
  }
  const back = cells.reduce((a, b) => (b.x - b.z > a.x - a.z ? b : a))
  kit.part = 'fallen'
  if (cells.length > 3) kit.put('stone', back.x - 0.05, 0.6, back.z + 0.2, 0.6, 0.45, 0.6, STONE.worn, [0, 0.5, 0])
}

/** A pointed arch lying flat on a face, `w` wide and `h` high. */
function arch(kit: Kit, f: Face, w: number, h: number, thick: number, n: number, color: string, glow = 0) {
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

/** The way into a dungeon. Its colour, its size and the lanterns over it all say how hard it is. Two cells wide. */
export function descent(kit: Kit, f: Face, grade: Grade) {
  kit.part = 'descent'
  const color = GRADES[grade - 1]
  const h = 2.5 + grade * 0.45
  on(kit, 'wall', f, 0, h / 2, -1.2, 3, h, 0.6, METAL.iron)
  arch(kit, f, 1.9, h, 0.36, -0.12, STONE.trim)
  arch(kit, f, 1.42, h - 0.32, 0.09, 0.02, color, 2.2)
  for (const s of [-1, 1]) {
    on(kit, 'wall', f, s * 1.28, (h * 0.86) / 2, -0.35, 0.42, h * 0.86, 0.9, STONE.worn)
    if (grade > 1) on(kit, 'stone', f, s * 1.28, h * 0.86 + 0.5, -0.35, 0.3, 1.1, 0.3, METAL.iron, [0, 0, -s * 0.18])
    if (grade > 2) on(kit, 'stone', f, s * 0.72, h + 0.75, -0.4, 0.26, 1.3, 0.26, METAL.iron, [0, 0, -s * 0.3])
  }
  for (let i = 0; i < grade; i++) lit(kit, f, (i - (grade - 1) / 2) * 0.66, h + 0.42 + (i === 1 ? 0.22 : 0), -0.05, 0.3, 0.3, 0.3, color, 2.6, Math.PI / 4)
  const [x, z] = spot(f, 0, -0.55)
  kit.beam({ x, y: 0, z, w: 1.7, h: h * 0.86, yaw: yawOf(f), color, power: 0.9 })
  const [lx, lz] = spot(f, 0, 0.7)
  kit.fire({ x: lx, y: 1.3, z: lz, size: 0, color, power: 22 + grade * 6 })
}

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
  b(0, 0.35, -0.7, 2.6, 0.7, 1.9, STONE.worn)
  b(0, 0.85, -0.75, 1.9, 0.3, 1.5)
  for (const s of [-1, 1]) {
    b(s * 0.34, 1.65, -0.8, 0.5, 1.3, 0.6)
    b(s * 0.78, 3.25, -0.8, 0.62, 0.5, 0.8, STONE.trim, [0, 0, -s * 0.3])
    b(s * 0.62, 2.65, -0.45, 0.32, 0.95, 0.36, STONE.trim, [0.35, 0, s * 0.45])
  }
  b(0, 2.75, -0.85, 1.15, 1.1, 0.7)
  b(0, 3.7, -0.8, 0.56, 0.66, 0.6)
  b(0, 4.1, -0.8, 0.14, 0.5, 0.7, METAL.brass)
  lit(kit, f, 0, 3.7, -0.48, 0.36, 0.08, 0.08, MOON, 2.2)
  // Both hands rest on a sword.
  b(0, 1.75, -0.25, 0.2, 1.9, 0.12, METAL.dull)
  b(0, 2.55, -0.25, 0.8, 0.14, 0.18, METAL.brass)
}
export function moonlight(kit: Kit, x: number, z: number, find: number) {
  kit.beam({ x, y: 0.1, z, w: 2.3, h: 8, yaw: Math.PI / 4, color: MOON, power: 0.5, when: { find } })
  kit.fire({ x, y: 3, z, size: 0, color: MOON, power: 46 })
}

/**
 * A dead machine-god, sunk to the chest in the corner where two walls meet, looking at whoever comes in. Its heart still burns.
 * (x, z) is the corner itself.
 */
export function colossus(kit: Kit, x: number, z: number) {
  kit.part = 'colossus'
  const [turn, K] = [Math.PI / 4, Math.SQRT1_2]
  const b = (r: number, y: number, back: number, w: number, h: number, d: number, color = METAL.dull, lean = 0, nod = 0) =>
    kit.put('stone', x + (r - back) * K, y, z + (-r - back) * K, w, h, d, color, [nod, turn, lean])
  const l = (r: number, y: number, back: number, w: number, h: number, color: string, power: number) =>
    kit.glow(x + (r - back) * K, y, z + (-r - back) * K, w, h, 0.12, color, power, [0, turn, 0])
  const steel = '#6b6484'
  // Chest, with the furnace door hanging open.
  b(0, 1.6, 2.9, 3.6, 3.2, 1.6, steel)
  b(0, 3.5, 2.8, 4.6, 0.8, 1.9, '#7d7596')
  b(0, 0.35, 1.3, 1.6, 0.7, 1.4, STONE.trim)
  l(0, 1.7, 2.04, 1.3, 1.5, '#ff8a24', 2.4)
  for (const r of [-0.45, 0, 0.45]) b(r, 1.7, 1.98, 0.13, 1.6, 0.13, METAL.iron)
  for (const s of [-1, 1]) b(s * 0.85, 1.7, 2, 0.3, 1.9, 0.3, METAL.brass)
  b(0, 2.65, 2, 2, 0.3, 0.36, METAL.brass)
  for (const s of [-1, 1]) {
    // Shoulders and the arms that broke through the walls on either side.
    b(s * 2.75, 3.9, 3.4, 1.7, 1.7, 1.9, steel, -s * 0.2)
    b(s * 2.85, 4.75, 3.4, 1.9, 0.35, 2.1, METAL.brass, -s * 0.2)
    b(s * 3.4, 2.4, 3.9, 1, 2.4, 1.1, METAL.dull, s * 0.12)
  }
  // The head hangs a little to one side.
  b(0.12, 4.3, 2.9, 1, 0.7, 1, METAL.iron)
  b(0.2, 5.4, 2.75, 1.9, 1.7, 1.8, '#8a82a4', -0.09)
  b(0.27, 6.35, 2.8, 1.5, 0.4, 1.5, steel, -0.09)
  b(0.2, 5.5, 1.8, 2, 0.34, 0.24, METAL.brass, -0.09)
  b(0.15, 4.75, 1.86, 1.2, 0.5, 0.24, METAL.iron, -0.09)
  for (const s of [-1, 1]) b(0.2 + s * 0.34, 5.02, 1.8, 0.16, 1, 0.24, METAL.brass, -0.09)
  l(-0.3, 5.26, 1.74, 0.42, 0.17, AMBER, 2.6)
  b(0.72, 5.2, 1.78, 0.42, 0.17, 0.12, METAL.iron)
  // What is left of a halo of blades.
  for (let i = 0; i < 11; i++) {
    if (i === 3 || i === 8) continue
    const a = ((i - 5) / 5) * 1.75
    b(0.2 + Math.sin(a) * 2.35, 5.6 + Math.cos(a) * 2.35, 4, 0.3, 1.5, 0.2, i % 2 ? METAL.dull : METAL.brass, -a)
  }
  kit.fire({ x: x + 0.5, y: 1.9, z: z + 0.5, size: 0, color: '#ff9a34', power: 120, great: true })
}

/** A tall marker beside a way out of a room, with a fire at its foot. */
export function obelisk(kit: Kit, f: Face, height: number) {
  kit.part = 'obelisk'
  on(kit, 'wall', f, 0, 0.45, -0.55, 1.5, 0.9, 1.65, STONE.trim)
  let [y, size] = [0.9, 1.1]
  while (y < height) {
    const h = 1 + kit.random() * 0.3
    on(kit, 'wall', f, 0, y + h / 2, -0.62, size, h, size, STONE.worn)
    y += h
    size *= 0.9
  }
  on(kit, 'stone', f, 0, y + 0.3, -0.62, 0.62, 0.62, 0.62, METAL.brass, [0, Math.PI / 4, 0])
  lit(kit, f, 0, y * 0.56, -0.62 + size * 0.62, 0.12, y * 0.55, 0.06, AMBER, 2)
}
