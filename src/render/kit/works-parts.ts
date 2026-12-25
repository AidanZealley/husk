import { CELL } from '../../sim/area.ts'
import { arch, type Face, front, lit, on, POST, right, type Spots, spot, yawOf } from './faces.ts'
import type { Kit, Layer, Turn } from './kit.ts'

/**
 * The parts of the Overgrown Works that all its chambers share: a dead machine, and the forest that hunts through it. Quiet moss and worn plates
 * where people fight, and everything lush at the edges, along the walls and overhead.
 */

export const IRON = { dark: '#26383a', wall: '#3d5452', worn: '#58736b', pale: '#b9c2a4', black: '#101d1e' }
export const ROCK = { deep: '#22332f', wall: '#465a52', worn: '#5f7468', plate: '#33463f', earth: '#2a3a33' }
export const BARK = { dark: '#3a3526', worn: '#554b34' }
export const LEAF = { bright: '#64a038', mid: '#437f33', deep: '#2b6034', dark: '#1a4230' }
const BLADE = '#ffffff'
/** What burns here, the colour of straw. Every fire is this colour, and nothing alive is. */
export const SAP = '#ffdc78'
export const SUN = '#ecffc4'
export const TEAL = '#4fb3a6'
export const RUST = '#6a5232'
/** Horn and old bone, dark enough that a fire beside it does not burn it white. */
export const HORN = '#9c987a'


/** Anything that bends: straight pieces end to end along a line drawn on a face, thinner toward its end. */
export function bend(kit: Kit, layer: Layer, f: Face, line: readonly (readonly [u: number, y: number, n?: number])[], thick: number, thin: number, color: string, back = 0) {
  for (let i = 1; i < line.length; i++) {
    const [[u0, y0, n0 = back], [u1, y1, n1 = back]] = [line[i - 1], line[i]]
    const w = thick + ((thin - thick) * (i - 0.5)) / (line.length - 1)
    const [u, y, n] = [u1 - u0, y1 - y0, n1 - n0]
    const long = Math.hypot(u, y, n)
    on(kit, layer, f, (u0 + u1) / 2, (y0 + y1) / 2, (n0 + n1) / 2, w, long + w * 0.4, w, color, [Math.atan2(n, y), 0, -Math.asin(u / long)])
  }
}
/** A drum lying along a face. */
export const drum = (kit: Kit, f: Face, u: number, y: number, n: number, r: number, long: number, color: string) => on(kit, 'round', f, u, y, n, r * 2, long, r * 2, color, [0, 0, Math.PI / 2])

/** A clump of leaves about a point. */
export function bush(kit: Kit, x: number, y: number, z: number, wide: number, high = wide * 0.8, color?: string) {
  kit.put('leaf', x, y, z, wide, high, wide, color ?? [LEAF.bright, LEAF.mid, LEAF.mid, LEAF.deep][Math.floor(kit.random() * 4)], [0, kit.random() * 6, 0])
}
/** Leaves grown flat over a face. */
export function ivy(kit: Kit, f: Face, u: number, y: number, w: number, h: number, color?: string) {
  on(kit, 'leaf', f, u, y, -0.08, w, h, 0.66, color ?? (kit.random() < 0.5 ? LEAF.mid : LEAF.deep))
}
/** Grass standing on floor, tallest against what it grows beside. */
function tuft(kit: Kit, x: number, z: number, wide: number, high: number) {
  kit.put('blade', x, high / 2 - 0.04, z, wide, high, wide, BLADE, [0, 0, 0], 0.12)
}

/** Places pieces on a face by how far along it, how high, and how far back. */
export const builder = (kit: Kit, f: Face, layer: 'stone' | 'round' = 'stone') => (u: number, y: number, back: number, w: number, h: number, d: number, color: string, turn: Turn = [0, 0, 0]) => on(kit, layer, f, u, y, -back, w, h, d, color, turn)
export const upright = (kit: Kit, f: Face) => (u: number, y: number, back: number, w: number, h: number, d: number, color: string) => on(kit, 'wall', f, u, y, -back, w, h, d, color)
/** Water falling down a face from `y`: a dim sheet, a few bright threads broken on the way down, and foam where it lands. */
export function fall(kit: Kit, f: Face, u: number, y: number, wide: number, out = 0.2) {
  const r = kit.random
  lit(kit, f, u, y / 2, out, wide, y, 0.03, '#1d6466', 0.5)
  for (let n = 0; n < 5; n++) {
    const at = u + ((n + 0.2 + r() * 0.6) / 5 - 0.5) * wide
    for (let top = y - r() * 0.3; top > 0.4; ) { const long = Math.min(top, 0.4 + r() * y * 0.5); lit(kit, f, at, top - long / 2, out + 0.03, 0.04 + r() * 0.07, long, 0.03, r() < 0.4 ? '#c8efd6' : TEAL, 0.55); top -= long + 0.15 + r() * 0.4 }
  }
  for (let n = 0; n < 4; n++) lit(kit, f, u + (r() - 0.5) * wide * 1.3, 0.06 + r() * 0.1, out + 0.05, 0.16 + r() * 0.2, 0.1 + r() * 0.08, 0.05, '#c8efd6', 0.6)
}

/** Blocks and iron plates up to `height`, one cell wide, with what is missing taken back by ivy. */
export function wall(kit: Kit, f: Face, height: number, odd: boolean, from = 0) {
  kit.part = 'wall'
  const r = kit.random
  if (!from) on(kit, 'wall', f, 0, 0.24, -0.68, CELL, 0.48, CELL * 0.98 + 0.14, ROCK.worn)
  // Parts of the works have come down altogether.
  const high = from ? height : height * (r() < 0.22 ? 0.62 + r() * 0.2 : 1)
  let [y, row] = [from || 0.48, 0]
  while (y < high - 0.2) {
    const h = Math.min(0.92, high - y)
    const iron = (row++ % 2 === 0) !== odd
    if (iron) {
      on(kit, 'wall', f, 0, y + h / 2, -0.76 + (r() - 0.5) * 0.1, CELL - 0.03, h - 0.04, CELL, r() < 0.4 ? IRON.dark : IRON.wall)
      if (h > 0.6) for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.62, y + h - 0.17, -0.02, 0.1, 0.1, 0.14, IRON.worn)
    } else for (const s of [-1, 1]) if (y + h < high - 0.1 || r() < 0.7) on(kit, 'wall', f, s * CELL * 0.25, y + h / 2, -0.76 + (r() - 0.5) * 0.14, CELL / 2 - 0.04, h - 0.04, CELL, ROCK.wall)
    y += h
  }
  if (r() < 0.2) {
    // A root over the top and down.
    const s = r() < 0.5 ? -1 : 1
    kit.part = 'root'
    bend(kit, 'round', f, [[-s * 0.5, high + 0.25, -0.7], [-s * 0.3, high + 0.12, -0.1], [s * 0.1, high * 0.6, 0.06], [-s * 0.1, 0.9, 0.08], [s * 0.6, -0.05, 0.1]], 0.36, 0.18, r() < 0.5 ? BARK.worn : BARK.dark)
  } else if (r() < 0.13) {
    // Iron that came down and never reached the ground.
    kit.part = 'girder'
    const lean = (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.3)
    for (const n of [0.02, 0.2]) on(kit, 'stone', f, 0, 1.9, n, n > 0.1 ? 0.12 : 0.34, 4.6, 0.12, n > 0.1 ? IRON.worn : IRON.dark, [0, 0, lean])
    kit.part = 'wall'
  }
  if (r() < 0.5) ivy(kit, f, (r() - 0.5) * 0.5, high - 0.3 - r() * 0.5, 1 + r() * 0.8, 0.9 + r() * 0.9)
}

/** Every few metres a tree has grown through the wall, its roots reaching down over the stones. Where none has, the works still hold it up. */
export function buttress(kit: Kit, f: Face, height: number) {
  const r = kit.random
  if (r() < 0.78) return tree(kit, f, 1 + r() * 0.45)
  kit.part = 'buttress'
  on(kit, 'wall', f, 0, 0.35, -0.2, 1.05, 0.7, 0.98, ROCK.worn)
  on(kit, 'wall', f, 0, height / 2 + 0.3, -0.3, 0.78, height - 0.6, 0.9, IRON.wall)
  for (const y of [1.1, 2.3, 3.3]) on(kit, 'wall', f, 0, y, -0.26, 0.92, 0.2, 0.98, IRON.worn)
  on(kit, 'wall', f, 0, height + 0.12, -0.26, 1.02, 0.28, 1.08, IRON.worn)
  ivy(kit, f, 0.1, height - 0.4, 1.3, 1.5, LEAF.bright)
}
export function tree(kit: Kit, f: Face, size = 1) {
  kit.part = 'tree'
  const r = kit.random
  const s = r() < 0.5 ? -1 : 1
  bend(kit, 'round', f, [[0, -0.2, -0.3], [s * 0.12, 1.4, -0.34], [s * -0.06, 3, -0.45], [s * 0.14, 5.4, -0.6], [0, 9.4, -0.7]], 1.02 * size, 0.7 * size, BARK.dark)
  for (const [u, up, out] of [[0.95, 1.5, 0.12], [-1.15, 1.2, 0.12], [1.75, 0.75, 0.14]]) bend(kit, 'round', f, [[u * 0.12, up + 0.9, -0.05], [u * 0.45, up * 0.6 + 0.2, 0.02], [u * 0.8, 0.22, out], [u * 1.25, -0.05, out]], 0.36 * size, 0.16 * size, r() < 0.5 ? BARK.worn : BARK.dark)
  const [x, z] = spot(f, 0, -0.9)
  for (let i = 0; i < 5; i++) bush(kit, x + (r() - 0.5) * 3.4, 6 + r() * 2.8, z + (r() - 0.5) * 3.4, 2.4 + r() * 1.6, 2.1, i ? undefined : LEAF.bright)
  ivy(kit, f, -s * 0.4, 0.35, 0.9, 0.7)
  if (r() < 0.6) { const [a, b] = spot(f, s * 2, 0.6); kit.shaft({ x: a, z: b, w: 2.8 + r() * 2.4, h: 14, power: 0.7 + r() * 0.4 }) }
}

/** A pipe that runs through the walls. Along the way on something still moves in it, and shows in the glass. Everywhere else it is dead. */
export function vein(kit: Kit, f: Face, live: boolean) {
  kit.part = 'vein'
  drum(kit, f, 0, 1.16, 0.04, 0.17, CELL + 0.02, IRON.worn)
  drum(kit, f, -CELL * 0.36, 1.16, 0.04, 0.23, 0.14, IRON.pale)
  if (live) lit(kit, f, 0.12, 1.2, 0.19, CELL * 0.6, 0.12, 0.08, SAP, 1.35)
}

/** An alcove with a fire in it: the mouth of a furnace. */
export function hearth(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'hearth'
  on(kit, 'wall', f, 0, 0.3, -0.62, CELL, 0.6, CELL * 0.9 + 0.3, ROCK.worn)
  on(kit, 'wall', f, 0, 1.35, -1.15, CELL, 1.6, 0.6, IRON.black)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.62, 1.35, -0.4, 0.26, 1.55, 0.95, IRON.worn)
  on(kit, 'wall', f, 0, 2.3, -0.45, CELL + 0.1, 0.36, 1.15, IRON.worn)
  wall(kit, f, height, odd, 2.48)
  kit.part = 'hearth'
  on(kit, 'wall', f, 0, 0.7, -0.22, 0.72, 0.2, 0.6, IRON.pale)
  const [x, z] = spot(f, 0, -0.08)
  kit.fire({ x, y: 0.75, z, size: 0.62, color: SAP, power: 13 })
}

/** The same on a corner of the wall, open to both sides, with one flame that can be seen from both. `x` and `z` are the middle of its cell. */
export function cornerHearth(kit: Kit, x: number, z: number, height: number, odd: boolean) {
  kit.part = 'hearth'
  const b = (a: number, y: number, c: number, w: number, h: number, color: string) => kit.put('wall', x + a, y, z + c, w, h, w, color)
  b(0.06, 0.3, 0.06, CELL + 0.12, 0.6, ROCK.worn)
  b(-0.4, 1.35, -0.4, 0.7, 1.6, IRON.black)
  for (const s of [-1, 1]) b(s * 0.6, 1.35, -s * 0.6, 0.28, 1.55, IRON.worn)
  b(0.04, 2.3, 0.04, CELL + 0.16, 0.36, IRON.worn)
  for (const out of ['x', 'z'] as const) wall(kit, { x: x + (out === 'x' ? CELL / 2 : 0), z: z + (out === 'z' ? CELL / 2 : 0), out }, height, odd, 2.48)
  kit.part = 'hearth'
  b(0.4, 0.7, 0.4, 0.56, 0.2, IRON.pale)
  kit.fire({ x: x + 0.42, y: 0.75, z: z + 0.42, size: 0.72, color: SAP, power: 20 })
}

/** The low wall between a floor and the forest in front of it, seen from behind, with ferns over it. */
export function ledge(kit: Kit, x: number, z: number) {
  kit.part = 'ledge'
  const r = kit.random
  kit.put('wall', x, 0.18, z, CELL, 0.36, CELL, r() < 0.5 ? ROCK.wall : ROCK.plate)
  if (r() < 0.6) bush(kit, x + 0.3 + (r() - 0.5) * 0.3, 0.6, z + 0.3 + (r() - 0.5) * 0.3, 1.1 + r() * 0.7, 0.9 + r() * 0.5)
  else if (r() < 0.4) kit.put('wall', x + 0.34, 0.6, z + 0.34, 0.62 + r() * 0.2, 0.5 + r() * 0.6, 0.62 + r() * 0.2, ROCK.wall)
}

/** The forest behind the walls, dark, with a trunk going up out of it here and there. */
export function mass(kit: Kit, x: number, z: number, height: number) {
  kit.part = 'mass'
  const r = kit.random
  kit.put('wall', x, height * 0.35, z, CELL, height * 0.7, CELL, ROCK.deep)
  if (r() < 0.24 && kit.land.room(x, z) > 9) {
    kit.put('round', x, 3.6, z, 0.7 + r() * 0.3, 7.4, 0.7 + r() * 0.3, BARK.dark)
    for (let i = 0; i < 2; i++) bush(kit, x + (r() - 0.5) * 2, 6.6 + r() * 2, z + (r() - 0.5) * 2, 2.8 + r() * 1.2, 2.2, LEAF.dark)
  } else if (r() < 0.45) bush(kit, x, height * 0.7 + 0.2, z, 1.6 + r() * 0.8, 1.2, r() < 0.5 ? LEAF.dark : LEAF.deep)
}

/** Trees and great leaves further out, before the view as well as behind it, so that wherever somebody stands there is forest all round. */
export function wood(kit: Kit, x: number, z: number) {
  kit.part = 'wood'
  const r = kit.random
  const room = kit.land.room(x, z)
  if (room > 4 && r() < 0.17) {
    const [h, w] = [Math.min(room - 0.2, 8 + r() * 3), 0.8 + r() * 0.7]
    kit.put('round', x, h / 2, z, w, h, w, BARK.dark)
    for (let i = 0; i < 3; i++) bush(kit, x + (r() - 0.5) * 3, h * (0.62 + r() * 0.2), z + (r() - 0.5) * 3, 3 + r() * 1.8, 2.4, r() < 0.6 ? LEAF.dark : LEAF.deep)
  } else if (r() < 0.36) bush(kit, x + (r() - 0.5), Math.min(room * 0.45, 0.6 + r() * 1.8), z + (r() - 0.5), 1.8 + r() * 2.4, 1.6 + r(), [LEAF.dark, LEAF.dark, LEAF.deep, LEAF.mid][Math.floor(r() * 4)])
}

/** What is left of a paved yard. `kept` is how much of it shows, and it shows most where feet go. All of it is quiet, because people fight here. */
export function paved(kit: Kit, x: number, z: number, kept: number, tones: readonly [string, string]) {
  const r = kit.random
  const here = kit.land.worn.at(x, z)
  kit.part = 'ground'
  if (r() < kept * (0.2 + here * 0.55)) {
    if (r() < 0.05) {
      // A grate, over whatever runs under the yard.
      for (const s of [-0.48, -0.16, 0.16, 0.48]) kit.put('slab', x + s, 0.03, z, 0.1, 0.11, 1.3, IRON.wall)
      for (const s of [-0.6, 0.6]) kit.put('slab', x, 0.035, z + s, 1.3, 0.11, 0.12, IRON.wall)
    } else if (r() < 0.5) kit.put('slab', x, -0.03, z, CELL * 0.94, 0.12, CELL * 0.94, tones[0], [0, (r() - 0.5) * 0.06, 0], 0.16)
    else for (const a of [-1, 1]) for (const b of [-1, 1]) if (r() < 0.68) kit.put('slab', x + a * CELL * 0.25, -0.04 + r() * 0.03, z + b * CELL * 0.25, CELL * 0.45, 0.12, CELL * 0.45, tones[r() < 0.5 ? 0 : 1], [0, (r() - 0.5) * 0.1, 0], 0.16)
  }
}
/** The same under moss, which the floor's shader draws. Grass grows only against walls, and thins out within two cells of them. */
export function ground(kit: Kit, x: number, z: number, kept: number, tones: readonly [string, string]) {
  paved(kit, x, z, kept, tones)
  const r = kit.random
  const isWall = (a: number, b: number) => !kit.land.isFloor(x + a * CELL, z + b * CELL)
  kit.part = 'grass'
  for (const [a, b] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
    if (isWall(a, b)) for (let n = 0; n < 2; n++) {
      if (r() < 0.12) continue
      const [out, by] = [0.42 - n * 0.36 + (r() - 0.5) * 0.12, (r() - 0.5) * 0.9]
      tuft(kit, x + a * out + (b ? by : 0), z + b * out + (a ? by : 0), 0.85, n ? 0.34 : 0.48)
    } else if (isWall(a * 2, b * 2) && r() < 0.2) tuft(kit, x + (r() - 0.5), z + (r() - 0.5), 0.6, 0.24)
  }
}

/** Blocks along the foot of a wall, and ferns between them. */
export function rubble(kit: Kit, f: Face) {
  kit.part = 'rubble'
  const r = kit.random
  for (let n = 1 + r() * 2; n > 0; n--) {
    const s = 0.16 + r() * 0.24
    on(kit, 'stone', f, (r() - 0.5) * 1.3, s * 0.35, 0.06, s, s * 0.8, s, ROCK.worn, [0, r() * 3, 0])
  }
  ivy(kit, f, (r() - 0.5) * 0.6, 0.35, 0.9 + r() * 0.5, 0.7, LEAF.bright)
}

/** Toadstools that shine, where somebody has been lying a long time. */
export function candles(kit: Kit, x: number, z: number, n: number, y = 0, spread = 0.5) {
  kit.part = 'candles'
  for (let i = 0; i < n; i++) {
    const h = 0.1 + kit.random() * 0.2
    const [a, b] = [x + (kit.random() - 0.5) * spread, z + (kit.random() - 0.5) * spread]
    if (kit.put('stone', a, y + h / 2, b, 0.06, h, 0.06, IRON.pale)) kit.glow(a, y + h + 0.03, b, 0.18, 0.08, 0.18, '#c8f4d8', 1.7)
  }
}

/** The low step under a block that stands free. */
export function step(kit: Kit, cells: Spots) {
  kit.part = 'pier'
  for (const c of cells) kit.put('wall', c.x, 0.19, c.z, CELL, 0.38, CELL, ROCK.worn)
}
/** A fire on such a block: a bowl on an old bearing. The same all over the region, because it always means the same. */
export function brazier(kit: Kit, cells: Spots, size: 'great' | 'small') {
  kit.part = 'brazier'
  const { x, z } = front(cells)
  const c = (y: number, wide: number, h: number, color: string) => kit.put('round', x + 0.1, y + h / 2, z + 0.1, wide, h, wide, color)
  c(0.38, 1.16, 0.24, IRON.worn)
  c(0.62, 0.74, 0.95, IRON.wall)
  c(1.05, 0.86, 0.14, IRON.worn)
  c(1.5, 1.24, 0.18, IRON.worn)
  c(1.68, 0.98, 0.16, IRON.pale)
  const back = right(cells)
  if (cells.length > 3) bush(kit, back.x, 0.62, back.z, 1, 0.8)
  kit.fire({ x: x + 0.1, y: 1.8, z: z + 0.1, color: SAP, ...(size === 'great' ? { size: 1.05, power: 84, great: true } : { size: 0.7, power: 13 }) })
}

/** A standing stone, leaning as they do, with ferns about its foot. */
export function monolith(kit: Kit, cells: Spots) {
  kit.part = 'monolith'
  const { x, z } = front(cells)
  const r = kit.random
  const yaw = Math.PI / 4 + (r() - 0.5) * 0.7
  const h = 1.7 + r() * 0.5
  if (!kit.put('stone', x, 0.36 + h / 2, z, 1, h, 0.62, ROCK.worn, [0.06, yaw, (r() - 0.5) * 0.16])) kit.put('wall', x, 0.36 + h / 2, z, 0.9, h, 0.7, ROCK.worn)
  // Cut into it once, by whoever hunted here first.
  for (const [u, y, w, t] of [[0, 1.5, 0.1, 0.5], [0.14, 1.7, 0.1, 0.36], [-0.14, 1.7, 0.1, 0.36]]) kit.put('stone', x + Math.sin(yaw) * 0.33 + Math.cos(yaw) * u, y, z + Math.cos(yaw) * 0.33 - Math.sin(yaw) * u, w, t, 0.05, ROCK.deep, [0, yaw, u * 3])
  const back = right(cells)
  if (cells.length > 3) { kit.put('stone', back.x - 0.05, 0.62, back.z + 0.15, 0.7, 0.55, 0.6, ROCK.wall, [0, 0.5, 0]); bush(kit, back.x + 0.2, 0.6, back.z - 0.1, 0.9, 0.7) }
  bush(kit, x + 0.1, 0.5, z + 0.1, 0.8, 0.5, LEAF.mid)
}

/** A fire on the low wall toward the camera, for ways with no other stone beside them. */
export function lamp(kit: Kit, x: number, z: number) {
  kit.part = 'lamp'
  kit.put('wall', x, 0.2, z, CELL, 0.4, CELL, ROCK.worn)
  const c = (y: number, wide: number, h: number, color: string) => kit.put('round', x + 0.3, y + h / 2, z + 0.3, wide, h, wide, color)
  c(0.4, 0.5, 0.5, IRON.wall)
  c(0.9, 0.7, 0.12, IRON.pale)
  kit.fire({ x: x + 0.3, y: 0.98, z: z + 0.3, size: 0.62, color: SAP, power: 13 })
}

/** An alcove one cell wide, with the wall going on above it. What stands inside is up to the caller, from 0.6 to `high`. */
export function niche(kit: Kit, f: Face, height: number, odd: boolean, high = 2.7) {
  on(kit, 'wall', f, 0, 0.3, -0.62, CELL, 0.6, CELL * 0.9 + 0.3, ROCK.worn)
  on(kit, 'wall', f, 0, 0.6 + (high - 0.6) / 2, -1.15, CELL, high - 0.6, 0.6, IRON.black)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.64, 0.6 + (high - 0.6) / 2, -0.4, 0.22, high - 0.6, 0.95, IRON.wall)
  on(kit, 'wall', f, 0, high + 0.13, -0.45, CELL + 0.06, 0.26, 1.1, IRON.worn)
  wall(kit, f, height, odd, high + 0.26)
}

/** An arch of iron with nothing behind it, and a curtain of ivy hanging in it. */
export function alcove(kit: Kit, f: Face, height: number, odd: boolean) {
  wall(kit, f, height, odd)
  kit.part = 'alcove'
  const h = Math.min(3, height - 0.3)
  if (h < 2.2) return
  on(kit, 'wall', f, 0, 0.48 + (h - 1.4) / 2, 0.02, 1.9, h - 1.4, 0.04, IRON.black)
  arch(kit, f, 2.3, h, 0.26, 0.08, IRON.worn)
  for (const s of [-1, 1]) ivy(kit, f, s * 0.6, h - 0.75 - kit.random() * 0.3, 0.8, 1.5 + kit.random() * 0.5, s > 0 ? LEAF.bright : LEAF.mid)
}

/** Plates set in the floor in a ring, where nothing stands in the way. */
export function ring(kit: Kit, x: number, z: number, radius: number) {
  kit.part = 'ring'
  const n = Math.round(radius * 5)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const [px, pz] = [x + Math.sin(a) * radius, z + Math.cos(a) * radius]
    if (kit.random() < 0.14 || !kit.land.isFloor(px, pz)) continue
    kit.put('slab', px, 0.02, pz, 0.98, 0.13, 0.34, ROCK.worn, [0, a, 0])
  }
}

/** The way down into a dungeon: an iron lid in a surround of stone. Its light, its colour and which posts carry a lantern depend on the run, and are drawn by `PitMark`. */
export function pit(kit: Kit, x: number, z: number, posts: readonly { x: number; z: number }[]) {
  kit.part = 'pit'
  const r = kit.random
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
    if (Math.max(Math.abs(a), Math.abs(b)) < 2) continue
    kit.put('slab', x + a * 0.86, 0.01 + r() * 0.015, z + b * 0.86, 0.82, 0.12, 0.82, ROCK.worn, [0, (r() - 0.5) * 0.04, 0])
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) kit.put('slab', x + a * 0.63, 0.02, z + b * 0.63, 1.2, 0.12, 1.2, IRON.dark)
  for (const a of [-1, 0, 1]) kit.put('slab', x + a * 0.63 * 1.9, 0.026, z, 0.1, 0.125, 2.6, IRON.worn)
  for (const p of posts) {
    kit.put('wall', p.x, 0.19, p.z, CELL, 0.38, CELL, ROCK.worn)
    // Only corners carry a post. What joins them is a kerb.
    if (Math.abs(p.x - x) < CELL / 2 || Math.abs(p.z - z) < CELL / 2) continue
    kit.put('wall', p.x + POST, 0.62, p.z + POST, 0.46, 0.48, 0.46, IRON.worn)
    kit.put('wall', p.x + POST, 0.9, p.z + POST, 0.56, 0.1, 0.56, IRON.pale)
  }
}

/** The gate at the way out of an area: an iron door between two trees that have grown together over it. Three cells wide. */
export function gate(kit: Kit, f: Face, exit: number) {
  kit.part = 'gate'
  const h = 5
  on(kit, 'wall', f, 0, h / 2, -1.3, 4.2, h, 0.5, IRON.black)
  for (const s of [-1, 1]) {
    on(kit, 'wall', f, s * 0.78, 2, -0.75, 1.5, 4, 0.4, IRON.wall)
    for (const y of [0.7, 2, 3.3]) on(kit, 'wall', f, s * 0.78, y, -0.5, 1.5, 0.2, 0.12, IRON.pale)
    bend(kit, 'round', f, [[s * 2.1, -0.2], [s * 1.95, 1.6], [s * 2, 3.2], [s * 1.5, 4.6], [s * 0.6, 5.3], [s * -0.2, 5.5]], 0.86, 0.5, BARK.worn, -0.2)
    on(kit, 'wall', f, s * 1.95, 1.3, -0.1, 0.62, 0.2, 0.7, IRON.pale)
    const [x, z] = spot(f, s * 1.95, 0)
    kit.fire({ x, y: 1.45, z, size: 0.8, color: SAP, power: 40 })
    const [a, b] = spot(f, s * 1.6, -0.9)
    for (let i = 0; i < 3; i++) bush(kit, a + (kit.random() - 0.5) * 1.8, 5.8 + kit.random() * 1.2, b + (kit.random() - 0.5) * 1.8, 2 + kit.random(), 1.6, i ? undefined : LEAF.bright)
  }
  on(kit, 'round', f, 0, 2.05, -0.42, 1.2, 0.24, 1.2, IRON.pale, [Math.PI / 2, 0, 0])
  lit(kit, f, 0, 2.05, -0.26, 0.42, 0.42, 0.1, '#fbffe0', 2.1, Math.PI / 4)
  const [x, z] = spot(f, 0, -0.2)
  kit.beam({ x, y: 0, z, w: 3, h: 4.4, yaw: yawOf(f), color: SUN, power: 1, when: { exit } })
}

/** Something found at the end of a side way lies in a shaft of sun, and a stone hound sits over it. */
export function shrine(kit: Kit, f: Face) {
  kit.part = 'shrine'
  const b = (u: number, y: number, n: number, w: number, h: number, d: number, color = ROCK.worn, turn?: Turn) => on(kit, turn ? 'stone' : 'wall', f, u, y, n, w, h, d, color, turn)
  b(0, 0.3, -0.7, 2.6, 0.6, 1.9, ROCK.wall)
  for (const s of [-1, 1]) b(s * 1.62, 0.42, -0.72, 1.24, 0.84, 1.6, ROCK.wall)
  b(0, 1.1, -1.15, 1.3, 1, 0.9)
  b(0, 1.75, -0.8, 1, 1.5, 0.7, ROCK.worn, [-0.14, 0, 0])
  for (const s of [-1, 1]) {
    b(s * 0.3, 1.2, -0.35, 0.3, 1.25, 0.32)
    b(s * 0.3, 0.68, -0.14, 0.36, 0.18, 0.5)
    b(s * 0.62, 0.95, -0.75, 0.42, 0.72, 0.8)
    // Ears laid back.
    b(s * 0.28, 3.35, -0.95, 0.2, 0.52, 0.2, ROCK.wall, [-0.3, 0, -s * 0.22])
    lit(kit, f, s * 0.2, 2.92, -0.31, 0.13, 0.09, 0.06, SAP, 2)
    ivy(kit, f, s * 1.7, 0.95, 1.1, 0.9)
  }
  b(0, 2.85, -0.75, 0.76, 0.66, 0.82)
  b(0, 2.66, -0.2, 0.4, 0.34, 0.6)
  b(0, 2.8, 0.06, 0.18, 0.12, 0.12, IRON.black)
  b(0, 2.2, -0.5, 0.96, 0.18, 0.72, IRON.pale)
}
export function moonlight(kit: Kit, x: number, z: number, find: number) {
  kit.beam({ x, y: 0.1, z, w: 2.3, h: 8, yaw: Math.PI / 4, color: SUN, power: 0.42, when: { find } })
  kit.fire({ x, y: 3, z, size: 0, color: SUN, power: 28 })
}

/** A pump, seized long ago. */
export function pump(kit: Kit, cells: Spots) {
  kit.part = 'pump'
  const c = front(cells)
  const d = (x: number, y: number, z: number, r: number, h: number, color: string, turn?: Turn) => kit.put('round', x, y, z, r * 2, h, r * 2, color, turn)
  d(c.x, 0.5, c.z, 0.62, 0.26, IRON.worn)
  d(c.x, 1, c.z, 0.4, 0.8, IRON.wall)
  d(c.x, 1.44, c.z, 0.5, 0.14, IRON.pale)
  d(c.x, 1.75, c.z, 0.12, 0.5, RUST)
  kit.put('stone', c.x, 1.95, c.z, 0.9, 0.1, 0.12, RUST, [0, 0.6, 0.2])
  const back = right(cells)
  if (cells.length > 3) { d(back.x, 0.72, back.z, 0.44, 0.7, IRON.worn); d(back.x, 1.08, back.z, 0.34, 0.1, IRON.pale); bush(kit, back.x - 0.3, 0.6, back.z + 0.3, 0.9, 0.7) }
}
