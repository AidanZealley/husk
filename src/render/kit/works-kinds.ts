import { beastFires, CELL } from '../../sim/area.ts'
import type { Kit, Turn } from './kit.ts'
import { arch, type Face, front, lit, on, right, type Spots, spot, yawOf } from './faces.ts'
import type { Style, Theme } from './theme.ts'
import * as part from './works-parts.ts'
import { BARK, bend, bush, drum, IRON, ivy, LEAF, ROCK, SAP, SUN } from './works-parts.ts'

/**
 * What sets one part of the Overgrown Works apart from another. They have the same names as the Crypt's, because a drawing may ask for one, and
 * each is this region's own answer to it: `god` is the great wheel, `chapel` the glasshouse, `ossuary` where the hunters hung what they took,
 * `engine` the pumps, `flooded` the outfall, `hall` the forest's own, with its oldest tree, and `threshold` is under the stag.
 */

const TEAL = '#4fb3a6'
const RUST = '#6a5232'
/** Horn and old bone, dark enough that a fire beside it does not burn it white. */
const HORN = '#9c987a'

/** Places pieces on a face by how far along it, how high, and how far back. */
const builder = (kit: Kit, f: Face, layer: 'stone' | 'round' = 'stone') => (u: number, y: number, back: number, w: number, h: number, d: number, color: string, turn: Turn = [0, 0, 0]) => on(kit, layer, f, u, y, -back, w, h, d, color, turn)
const upright = (kit: Kit, f: Face) => (u: number, y: number, back: number, w: number, h: number, d: number, color: string) => on(kit, 'wall', f, u, y, -back, w, h, d, color)
/** Water falling down a face from `y`: a dim sheet, a few bright threads broken on the way down, and foam where it lands. */
function fall(kit: Kit, f: Face, u: number, y: number, wide: number, out = 0.2) {
  const r = kit.random
  lit(kit, f, u, y / 2, out, wide, y, 0.03, '#1d6466', 0.5)
  for (let n = 0; n < 5; n++) {
    const at = u + ((n + 0.2 + r() * 0.6) / 5 - 0.5) * wide
    for (let top = y - r() * 0.3; top > 0.4; ) { const long = Math.min(top, 0.4 + r() * y * 0.5); lit(kit, f, at, top - long / 2, out + 0.03, 0.04 + r() * 0.07, long, 0.03, r() < 0.4 ? '#c8efd6' : TEAL, 0.55); top -= long + 0.15 + r() * 0.4 }
  }
  for (let n = 0; n < 4; n++) lit(kit, f, u + (r() - 0.5) * wide * 1.3, 0.06 + r() * 0.1, out + 0.05, 0.16 + r() * 0.2, 0.1 + r() * 0.08, 0.05, '#c8efd6', 0.6)
}
/** Antlers springing from a point on a face to both sides, `size` metres across to each. */
function antlers(kit: Kit, f: Face, u: number, y: number, back: number, size: number, color: string) {
  for (const s of [-1, 1]) {
    const line = [[0.06, 0], [0.4, 0.16], [0.72, 0.2], [0.94, 0.52], [1, 1]].map(([a, b]) => [u + s * a * size, y + b * size] as const)
    bend(kit, 'round', f, line, size * 0.15, size * 0.07, color, -back)
    for (const [i, a, b] of [[1, -0.04, 0.42], [2, 0.02, 0.5], [3, 0.26, 0.3]]) bend(kit, 'round', f, [line[i], [line[i][0] + s * a * size * 0.6, line[i][1] + b * size * 0.6], [line[i][0] + s * a * size, line[i][1] + b * size]], size * 0.1, size * 0.045, color, -back)
  }
}

// ---------------------------------------------------------------- pieces

/** The oldest tree here. It took the wall, and then the machine behind it. Four cells wide. */
function elder(kit: Kit, f: Face) {
  kit.part = 'elder'
  const b = builder(kit, f, 'round')
  const r = kit.random
  b(0, 2.6, 1.3, 3, 5.6, 2.8, BARK.dark, [0, 0.3, 0.03])
  b(-0.2, 6.4, 1.5, 2.3, 3.4, 2.1, BARK.dark, [0, 0, -0.05])
  // It has a hollow, with something bright a long way in.
  on(kit, 'stone', f, 0.1, 1.3, -0.02, 1.1, 1.8, 0.4, IRON.black)
  on(kit, 'stone', f, 0.1, 2.25, -0.02, 0.78, 0.78, 0.38, IRON.black, [0, 0, Math.PI / 4])
  lit(kit, f, 0.1, 1.2, 0.2, 0.2, 0.36, 0.04, SAP, 1.6)
  for (const [u, up, reach] of [[0.8, 2.6, 2.9], [-0.9, 2.4, -3], [0.55, 1.3, 1.9], [-0.6, 1.2, -2]]) bend(kit, 'round', f, [[u, up, -0.35], [u + (reach - u) * 0.35, up * 0.62, -0.1], [u + (reach - u) * 0.7, up * 0.22, 0], [reach, -0.1, 0.02]], 0.72, 0.26, r() < 0.5 ? BARK.worn : BARK.dark)
  for (const s of [-1, 1]) bend(kit, 'round', f, [[s * 0.6, 4.4], [s * 1.9, 5.4], [s * 3, 6.6]], 0.8, 0.4, BARK.dark, -1.3)
  const [x, z] = spot(f, 0, -1.4)
  for (let i = 0; i < 9; i++) { const [a, c] = spot(f, (r() - 0.5) * 7, -1.4 - r() * 1.4); bush(kit, a, 6.2 + r() * 2.2, c, 2.4 + r() * 1.4, 2, i % 3 ? undefined : LEAF.bright) }
  for (const s of [-1, 1]) ivy(kit, f, s * 1.7, 1.3, 1.6, 1.8)
  for (let i = 0; i < 4; i++) part.candles(kit, x + (r() - 0.5) * 0.2, z, 0)
  const [a, c] = spot(f, -2.3, 0.5)
  kit.shaft({ x: a, z: c, w: 3, h: 13, power: 0.9 })
  const [fx, fz] = spot(f, 0.1, 1)
  kit.fire({ x: fx, y: 1.8, z: fz, size: 0, color: SUN, power: 15 })
}

/** The great wheel, with the forest hung in its spokes and water still going over it. Four cells wide. */
function wheel(kit: Kit, f: Face) {
  kit.part = 'wheel'
  const b = builder(kit, f)
  b(0, 2, 1.7, 5.9, 4, 1.4, IRON.dark)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, ROCK.worn)
  const y = 1.9
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1
    if (y + Math.cos(a) * 2.3 < 0.25 || i === 13) continue
    b(Math.sin(a) * 2.3, y + Math.cos(a) * 2.3, 0.45, 0.96, 0.42, 0.55, IRON.worn, [0, 0, -a])
    b(Math.sin(a) * 2.68, y + Math.cos(a) * 2.68, 0.42, 0.18, 0.5, 0.6, i % 2 ? RUST : IRON.pale, [0, 0, -a])
  }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; if (i !== 2) b(Math.sin(a) * 1.2, y + Math.cos(a) * 1.2, 0.5, 0.2, 1.9, 0.24, i % 2 ? RUST : IRON.wall, [0, 0, -a]) }
  builder(kit, f, 'round')(0, y, 0.35, 1.3, 0.66, 1.3, IRON.pale, [Math.PI / 2, 0, 0])
  builder(kit, f, 'round')(0, y, 0.2, 0.66, 0.7, 0.66, RUST, [Math.PI / 2, 0, 0])
  fall(kit, f, 2.25, 4, 0.9, 0.12)
  drum(kit, f, 2.6, 4.25, -0.4, 0.36, 1.4, IRON.worn)
  ivy(kit, f, -1.4, 3.1, 1.8, 1.4, LEAF.bright)
  ivy(kit, f, 0.7, 0.8, 1.4, 1)
  ivy(kit, f, -2.5, 1.1, 1.2, 1.6)
  const [x, z] = spot(f, 0, 1.4)
  kit.fire({ x, y: 1.8, z, size: 0, color: '#9fe8c8', power: 15 })
}

/** Panes of a glasshouse, some of them gone and grown through. */
function glazed(kit: Kit, f: Face, height: number, odd: boolean, lively: boolean) {
  part.wall(kit, f, height, odd)
  kit.part = 'glazed'
  const h = Math.min(3.3, height - 0.2)
  if (h < 2.4) return
  on(kit, 'wall', f, 0, 0.75 + (h - 1.4) / 2, 0.02, 1.4, h - 1.4, 0.04, IRON.black)
  arch(kit, f, 1.7, h, 0.18, 0.08, IRON.pale)
  on(kit, 'wall', f, 0, 0.7, 0.08, 2, 0.16, 0.26, IRON.worn)
  for (let row = 0; row < 4; row++) for (const u of [-0.45, 0, 0.45]) {
    const y = 1.02 + row * 0.48
    if (y > h - 0.55 - Math.abs(u) || kit.random() < 0.2) continue
    lit(kit, f, u, y, 0.06, 0.39, 0.41, 0.04, ['#a9e27a', '#7fd6b0', '#d7f5a8'][Math.floor(kit.random() * 3)], lively ? 0.95 : 0.55)
  }
  ivy(kit, f, 0.55, 1, 0.8, 1.1, LEAF.bright)
}
/** A planter that nobody has cut back. */
function planter(kit: Kit, cells: Spots) {
  kit.part = 'planter'
  const c = front(cells)
  for (const { x, z } of cells) kit.put('wall', x, 0.52, z, 1.36, 0.3, 1.36, RUST)
  for (const { x, z } of cells) bush(kit, x, 0.85, z, 1.2, 0.8)
  kit.put('round', c.x, 1, c.z, 0.16, 1.4, 0.16, LEAF.deep)
  bush(kit, c.x, 1.75, c.z, 0.9, 0.7, LEAF.bright)
  for (let i = 0; i < 4; i++) kit.glow(c.x + (kit.random() - 0.5) * 0.9, 1.5 + kit.random() * 0.6, c.z + (kit.random() - 0.5) * 0.9, 0.16, 0.16, 0.16, '#f6f0d0', 1.3, [0.5, i, 0.5])
}
/** The end of the glasshouse, as tall as the trees in it, with the sun behind. Four cells wide. */
function glasshouse(kit: Kit, f: Face) {
  kit.part = 'glasshouse'
  const b = builder(kit, f)
  b(0, 2.2, 1.6, 5.9, 4.4, 1.4, IRON.dark)
  b(0, 0.35, 0.7, 5.9, 0.7, 1.6, ROCK.worn)
  // A fan of panes over three tall lights.
  for (let col = -3; col <= 3; col++) for (let row = 0; row < 4; row++) {
    if (kit.random() < 0.12) continue
    lit(kit, f, col * 0.62, 1.05 + row * 0.62, -0.7, 0.54, 0.54, 0.06, ['#a9e27a', '#7fd6b0', '#d7f5a8', '#c4ec90'][(col + row * 3 + 8) % 4], 0.95)
  }
  for (let i = 0; i < 9; i++) { const a = ((i - 4) / 4.5) * 1.45; for (const r of [0.75, 1.55]) lit(kit, f, Math.sin(a) * r, 3.4 + Math.cos(a) * r, -0.7, r * 0.3, 0.62, 0.06, i % 2 ? '#d7f5a8' : '#8fdca0', 1.05, -a) }
  for (let i = 0; i < 11; i++) { const a = ((i - 5) / 5) * 1.5; b(Math.sin(a) * 2.15, 3.35 + Math.cos(a) * 2.15, 0.5, 0.72, 0.24, 0.4, IRON.pale, [0, 0, -a]) }
  for (const u of [-2.24, -0.93, 0.93, 2.24]) b(u, 2, 0.52, 0.16, 3, 0.34, IRON.pale)
  b(0, 3.45, 0.5, 4.6, 0.18, 0.36, IRON.pale)
  for (const s of [-1, 1]) {
    ivy(kit, f, s * 2.5, 1.7, 1.5, 2.6)
    ivy(kit, f, s * 1.6, 0.8, 1.2, 0.9, LEAF.bright)
    const [x, z] = spot(f, s * 2.2, -1)
    bush(kit, x, 5, z, 2.2, 1.6, LEAF.bright)
  }
  const [x, z] = spot(f, 0, 1.6)
  kit.fire({ x, y: 2.2, z, size: 0, color: '#d9f5a0', power: 24 })
  kit.shaft({ x, z, w: 3.4, h: 12, power: 0.7 })
}

/** What somebody hunted, and hung up. */
function trophy(kit: Kit, f: Face, height: number, odd: boolean) {
  part.wall(kit, f, height, odd)
  if (height < 2.6) return
  kit.part = 'trophy'
  const b = upright(kit, f)
  b(0, 1.95, 0, 0.9, 1.1, 0.08, RUST)
  b(0, 2.1, -0.08, 0.42, 0.46, 0.26, HORN)
  b(0, 1.78, -0.1, 0.26, 0.4, 0.22, HORN)
  for (const s of [-1, 1]) b(s * 0.12, 2.12, -0.22, 0.1, 0.12, 0.02, IRON.black)
  antlers(kit, f, 0, 2.3, -0.1, 0.8, HORN)
}
/** Shed antlers in a heap. */
function heap(kit: Kit, cells: Spots) {
  kit.part = 'heap'
  const c = front(cells)
  const r = kit.random
  for (const { x, z } of cells) for (let n = 0; n < 4; n++) {
    const a = r() * 6.3
    kit.put('round', x + (r() - 0.5) * 0.6, 0.55 + r() * 0.2, z + (r() - 0.5) * 0.6, 0.12, 0.9 + r() * 0.4, 0.12, r() < 0.7 ? HORN : '#7f7350', [Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1])
  }
  for (let n = 0; n < 7; n++) { const a = (n / 7) * 6.3; kit.put('round', c.x + Math.sin(a) * 0.24, 1.05, c.z + Math.cos(a) * 0.24, 0.13, 1.3, 0.13, HORN, [Math.cos(a) * 0.45, 0, -Math.sin(a) * 0.45]) }
}
/** The hunters' rack: a whole tree of it, and hides stretched to either side. Four cells wide. */
function rack(kit: Kit, f: Face) {
  kit.part = 'rack'
  const b = builder(kit, f)
  b(0, 1.9, 1.5, 5.9, 3.8, 1.5, ROCK.deep)
  b(0, 0.3, 0.7, 5.9, 0.6, 1.6, ROCK.worn)
  bend(kit, 'round', f, [[0, 0.4], [0.08, 2], [-0.05, 3.8], [0, 5]], 0.5, 0.36, BARK.dark, -0.45)
  for (const [y, size] of [[1.35, 1.35], [2.65, 1.6], [3.9, 1.25]]) {
    b(0, y, 0.1, 0.5, 0.56, 0.34, HORN)
    b(0, y - 0.34, 0.06, 0.3, 0.42, 0.28, HORN)
    for (const s of [-1, 1]) b(s * 0.14, y + 0.03, -0.09, 0.12, 0.15, 0.02, IRON.black)
    antlers(kit, f, 0, y + 0.22, 0.16, size, y > 3 ? '#7f7350' : HORN)
  }
  for (const s of [-1, 1]) {
    for (const u of [1.75, 2.75]) b(s * u, 1.6, 0.3, 0.14, 2.8, 0.14, BARK.worn)
    b(s * 2.25, 2.75, 0.28, 1.3, 0.14, 0.14, BARK.worn)
    b(s * 2.25, 1.75, 0.26, 0.86, 1.7, 0.06, s > 0 ? '#6e4c30' : RUST, [0, 0, s * 0.04])
    ivy(kit, f, s * 2.6, 0.75, 1.3, 0.9)
  }
  const [x, z] = spot(f, 0, 1.2)
  kit.fire({ x, y: 2, z, size: 0, color: '#ffe2a0', power: 7 })
}

/** A tank with a gauge that still trembles. */
function tank(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'tank'
  part.niche(kit, f, height, odd, 2.8)
  const b = builder(kit, f, 'round')
  b(0, 1.55, 0.4, 1.02, 1.9, 1.02, IRON.worn)
  for (const y of [0.85, 1.6, 2.3]) b(0, y, 0.4, 1.12, 0.12, 1.12, y === 1.6 ? RUST : IRON.pale)
  b(0, 1.95, -0.12, 0.42, 0.1, 0.42, IRON.pale, [Math.PI / 2, 0, 0])
  lit(kit, f, 0, 1.95, 0.2, 0.2, 0.2, 0.04, '#d7f5a8', 1.3, Math.PI / 4)
  ivy(kit, f, 0.4, 0.8, 0.8, 0.8)
}
/** A pump, seized long ago. */
function pump(kit: Kit, cells: Spots) {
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
/** Three boilers in a row, one of them split open by a tree. Four cells wide. */
function boilers(kit: Kit, f: Face) {
  kit.part = 'boilers'
  const b = builder(kit, f)
  const d = builder(kit, f, 'round')
  b(0, 1.9, 1.9, 5.9, 3.8, 1, IRON.dark)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, ROCK.worn)
  for (const [u, h] of [[-1.95, 3.7], [0, 3.1], [1.95, 3.9]]) {
    d(u, h / 2 + 0.3, 0.75, 1.76, h, 1.76, u ? IRON.wall : IRON.dark)
    for (let y = 0.9; y < h; y += 0.95) d(u, y, 0.75, 1.88, 0.16, 1.88, y > 2 ? RUST : IRON.worn)
    d(u, h + 0.4, 0.75, 1.3, 0.36, 1.3, IRON.worn)
    if (!u) continue
    d(u, 1.45, -0.08, 0.86, 0.2, 0.86, IRON.pale, [Math.PI / 2, 0, 0])
    lit(kit, f, u, 1.45, 0.21, 0.42, 0.42, 0.05, SAP, 1.5, Math.PI / 4)
    d(u, h + 1.2, 0.8, 0.5, 1.6, 0.5, IRON.worn)
  }
  // The middle one is a flowerpot now.
  bend(kit, 'round', f, [[0, 2.8], [0.15, 4.4], [-0.1, 6]], 0.7, 0.5, BARK.worn, -0.8)
  bend(kit, 'round', f, [[0.1, 3.2, -0.1], [0.5, 2, 0.02], [0.35, 0.9, 0.05], [0.8, 0, 0.05]], 0.3, 0.14, BARK.worn)
  const [x, z] = spot(f, 0, -1)
  for (let i = 0; i < 4; i++) bush(kit, x + (kit.random() - 0.5) * 2.4, 5.6 + kit.random() * 1.4, z + (kit.random() - 0.5) * 2.4, 2 + kit.random(), 1.6, i % 2 ? undefined : LEAF.bright)
  drum(kit, f, 0, 0.75, 0.02, 0.2, 5.6, RUST)
  ivy(kit, f, -0.9, 0.9, 1.2, 1.2)
  const [a, c] = spot(f, 0, 1.4)
  kit.fire({ x: a, y: 1.6, z: c, size: 0, color: SAP, power: 18 })
}

/** Where a drain comes out of the wall. */
function outfall(kit: Kit, f: Face, height: number, odd: boolean) {
  part.wall(kit, f, height, odd)
  kit.part = 'outfall'
  const d = builder(kit, f, 'round')
  d(0, 1.75, 0.02, 1.2, 0.5, 1.2, IRON.worn, [Math.PI / 2, 0, 0])
  d(0, 1.75, 0, 0.9, 0.52, 0.9, IRON.black, [Math.PI / 2, 0, 0])
  fall(kit, f, 0, 1.55, 0.6, 0.24)
  ivy(kit, f, -0.6, 2.2, 0.9, 0.8, LEAF.bright)
  ivy(kit, f, 0.55, 0.4, 0.9, 0.7)
}
/** Reeds in what is left of a cistern. */
function reeds(kit: Kit, cells: Spots) {
  kit.part = 'reeds'
  const r = kit.random
  for (const c of cells) {
    kit.glow(c.x, 0.4, c.z, 1.3, 0.05, 1.3, '#2f8683', 0.5)
    for (let n = 0; n < 7; n++) { const h = 0.7 + r() * 0.7; const [x, z] = [c.x + (r() - 0.5) * 1.1, c.z + (r() - 0.5) * 1.1]; kit.put('stone', x, 0.36 + h / 2, z, 0.06, h, 0.06, LEAF.mid, [(r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.24]); if (r() < 0.4) kit.put('stone', x, 0.4 + h, z, 0.12, 0.3, 0.12, RUST, [0, r(), 0]) }
  }
}
/** Three great mains, and all the water of the works still coming out of them. Four cells wide. */
function sluice(kit: Kit, f: Face) {
  kit.part = 'sluice'
  const b = builder(kit, f)
  const d = builder(kit, f, 'round')
  b(0, 2, 1.7, 5.9, 4, 1.4, ROCK.deep)
  b(0, 0.22, 0.75, 5.9, 0.44, 1.6, ROCK.worn)
  for (const [u, y, r] of [[-1.7, 2.5, 0.95], [0.5, 3.1, 1.1], [2.35, 2, 0.62]]) {
    d(u, y, 0.7, r * 2.2, 1.5, r * 2.2, IRON.worn, [Math.PI / 2, 0, 0])
    d(u, y, 0.05, r * 2.44, 0.26, r * 2.44, IRON.pale, [Math.PI / 2, 0, 0])
    d(u, y, 0, r * 1.8, 0.3, r * 1.8, IRON.black, [Math.PI / 2, 0, 0])
    fall(kit, f, u, y - r * 0.35, r * 1.3, 0.2)
    // Where it strikes the kerb.
    for (let n = 0; n < 3; n++) lit(kit, f, u + (n - 1) * r * 0.5, 0.3, 0.2, 0.3, 0.16 + kit.random() * 0.16, 0.12, '#d9f7ea', 0.95)
  }
  ivy(kit, f, -0.6, 3.9, 1.8, 1.2, LEAF.bright)
  ivy(kit, f, 1.6, 1.3, 1, 1.4)
  ivy(kit, f, -2.7, 1, 1, 1.6)
  const [x, z] = spot(f, 0, 1.4)
  kit.fire({ x, y: 1.7, z, size: 0, color: '#8fe6d2', power: 20 })
}

/** A stone hound on guard. */
function hound(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'hound'
  part.niche(kit, f, height, odd, 2.95)
  const b = builder(kit, f)
  b(0, 1.05, 0.7, 0.84, 0.9, 0.7, ROCK.worn)
  b(0, 1.6, 0.42, 0.66, 1, 0.46, ROCK.worn, [-0.12, 0, 0])
  for (const s of [-1, 1]) { b(s * 0.2, 1.1, 0.12, 0.2, 0.95, 0.24, ROCK.worn); b(s * 0.18, 2.66, 0.5, 0.14, 0.34, 0.14, ROCK.worn, [-0.3, 0, -s * 0.2]) }
  b(0, 2.3, 0.36, 0.5, 0.44, 0.54, ROCK.worn)
  b(0, 2.18, 0.04, 0.28, 0.24, 0.36, ROCK.worn)
  lit(kit, f, 0, 2.36, -0.07, 0.34, 0.07, 0.04, SAP, 1.8)
  ivy(kit, f, 0.45, 0.75, 0.7, 0.6)
}
/** The way home from the stag's hall: an iron door between two roots, with a small fire to each side. It leaves the hall to the stag. */
function door(kit: Kit, f: Face, exit: number) {
  kit.part = 'door'
  const w = upright(kit, f)
  w(0, 1.9, 1.3, 4.2, 3.8, 0.5, IRON.black)
  for (const s of [-1, 1]) {
    w(s * 0.7, 1.4, 0.75, 1.36, 2.8, 0.4, IRON.wall)
    for (const y of [0.5, 1.4, 2.3]) w(s * 0.7, y, 0.5, 1.36, 0.18, 0.12, IRON.worn)
    bend(kit, 'round', f, [[s * 2, -0.2], [s * 1.75, 1.4], [s * 1.8, 2.7], [s * 1.2, 3.5], [s * -0.2, 3.9]], 0.72, 0.42, BARK.worn, -0.25)
    ivy(kit, f, s * 1.9, 2.9, 1, 1.1, LEAF.mid)
    const [x, z] = spot(f, s * 1.9, 0.05)
    kit.fire({ x, y: 0.9, z, size: 0.5, color: SAP, power: 13 })
  }
  lit(kit, f, 0, 1.4, -0.5, 0.09, 2.5, 0.06, '#fbffe0', 1.5)
  const [x, z] = spot(f, 0, -0.2)
  kit.beam({ x, y: 0, z, w: 2.4, h: 2.8, yaw: yawOf(f), color: SUN, power: 0.7, when: { exit } })
}

/**
 * The stag. The works were its body and their stacks its antlers. It lies with its chin on the ground and its head out in the hall, under a hill
 * that has grown over the rest, and its eyes open when the last fight begins. Bare blue iron, which no moss takes to, so that it is not lost on the green, and so that the pale antlers stand out against it.
 */
function stag(kit: Kit, f: Face, group: number) {
  kit.part = 'stag'
  const r = kit.random
  /** It was drawn lying free, from its skull at 0 to its muzzle at 4. */
  const [size, sunk] = [1.1, 0.5]
  const b = (u: number, y: number, n: number, w: number, h: number, d: number, color: string, turn: Turn = [0, 0, 0], layer: 'stone' | 'round' = 'stone') => on(kit, layer, f, u * size, (y - sunk) * size, n * size, w * size, h * size, d * size, color, turn)
  const [worn, wall, dark, black, horn] = ['#506675', '#3b4e5b', '#25333d', '#0a1214', '#c6bf9a']
  /** Along its brow and nose, where it is worn bright. */
  const ridge = '#93a5a6'

  // The hill, lower toward the hall, with everything that grows on it.
  for (let u = -4.5; u <= 4.5; u++) for (let n = -2.5; n < 0; n++) {
    const h = 0.8 - n * 0.55 + r() * 0.5
    on(kit, 'wall', f, u * CELL, h / 2, n * CELL, CELL, h, CELL, r() < 0.5 ? ROCK.wall : ROCK.plate)
    const [x, z] = spot(f, u * CELL, (n - 0.15) * CELL)
    if (Math.abs(u) > 1 && r() < 0.5) bush(kit, x, h + 0.1, z, 1.2 + r() * 0.8, 0.9 + r() * 0.4, r() < 0.5 ? LEAF.dark : LEAF.deep)
  }
  // Where it came to rest, and what lies to the side of it that it would hide.
  on(kit, 'wall', f, 0, 0.16, 1.5 * CELL, 2 * CELL, 0.32, 3 * CELL, ROCK.plate)
  const side = f.out === 'x' ? 1 : -1
  for (let u = -2.5; u <= 2.5; u++) for (let n = 0.5; n < 3; n++) {
    const [x, z] = spot(f, u * CELL, n * CELL)
    if (Math.abs(u) < 1 || kit.land.isFloor(x, z)) continue
    const h = 0.4 + r() * 0.3
    kit.put('wall', x, h / 2, z, CELL, h, CELL, ROCK.wall)
    bush(kit, x, h + 0.2, z, 1.3 + r() * 0.5, 0.9, r() < 0.5 ? LEAF.mid : LEAF.deep)
  }

  // A fire at each end, because the hill has taken the walls that would have carried them.
  for (const { x, z } of beastFires(f)) {
    kit.put('wall', x, 0.75, z, 0.9, 1.5, 0.9, ROCK.worn)
    kit.fire({ x, y: 1.55, z, size: 0.8, color: SAP, power: 20 })
  }

  // Neck and shoulders, half buried.
  b(0, 2, -2, 3.6, 3, 3.6, dark, [Math.PI / 2, 0, 0], 'round')
  for (const n of [-3, -2, -1.1]) b(0, 2, n, 4, 0.3, 4, wall, [Math.PI / 2, 0, 0], 'round')
  // Skull and long face, a plate at a time.
  b(0, 2.7, -0.1, 2.5, 1.7, 1.7, worn, [0.12, 0, 0])
  b(0, 3.42, -0.25, 1.7, 0.4, 1.7, wall, [0.12, 0, 0])
  for (let i = 0; i < 5; i++) b(0, 2.4 - i * 0.3, 0.95 + i * 0.6, 1.95 - i * 0.2, 1.35 - i * 0.12, 0.72, i % 2 ? wall : worn, [0.42, 0, 0])
  b(0, 2.92, 1.1, 0.7, 0.24, 1.7, ridge, [0.46, 0, 0])
  b(0, 2.12, 2.7, 0.56, 0.22, 1.7, ridge, [0.46, 0, 0])
  b(0, 1.02, 3.68, 1.3, 0.95, 0.6, worn, [0.2, 0, 0])
  for (const s of [-1, 1]) {
    b(s * 0.36, 1.12, 3.94, 0.34, 0.36, 0.2, black, [0.2, s * 0.3, 0])
    b(s * 0.98, 1.5, 1.6, 0.34, 0.9, 2.2, dark, [0.42, s * 0.1, 0])
    // Socket and brow, then ear.
    b(s * 1.16, 2.62, 0.74, 0.56, 0.72, 0.96, black, [0.2, s * 0.35, 0])
    b(s * 1.02, 3.14, 0.62, 0.62, 0.26, 1.1, wall, [0.34, s * 0.4, s * 0.1])
    b(s * 1.9, 3, -0.6, 1.5, 0.24, 0.7, wall, [0.4, s * 0.4, -s * 0.12])
    // Antlers, thick at the root, out to both sides over the hill and up, five clear points each.
    const at = (all: number[][]) => all.map(([u, y, n]) => [s * u * size, (y - sunk) * size, n * size] as const)
    const beam = at([[0.6, 3.4, -0.35], [1.5, 4, -0.5], [2.8, 4, -0.7], [4.1, 4.3, -0.8], [5.1, 5.1, -0.7], [5.5, 6.2, -0.5]])
    bend(kit, 'round', f, beam, 0.84, 0.36, horn)
    for (const [i, u, y, n] of [[1, 0, 1.9, 0.3], [2, 0.3, 2, 0.1], [3, 0.2, 1.8, 0], [4, 1.2, 0.7, 0]]) {
      const [a, c, e] = beam[i]
      bend(kit, 'round', f, [[a, c, e], [a + s * u * 0.3, c + y * 0.5, e + n * 0.7], [a + s * u, c + y, e + n]], 0.5, 0.16, horn)
    }
    b(s * 1.05, 3.72, -0.42, 1.15, 0.3, 1.15, RUST, [0, 0, -s * 0.7], 'round')
    const [x, z] = spot(f, s * 1.5 * size, 1 * size)
    kit.beam({ x, y: (2.4 - sunk) * size, z, w: 0.55, h: 0.65, yaw: Math.PI / 4, color: '#eaffb8', power: 9, when: { roused: group } })
  }
  // Moss where rain lies on it.
  for (const [u, y, n, w] of [[-0.5, 3.55, -0.3, 1.5], [0.7, 3.5, 0.1, 1.1], [0.55, 2.6, 1.7, 0.9]]) { const [x, z] = spot(f, u * size, n * size); bush(kit, x, (y - sunk) * size, z, w, 0.4, LEAF.mid) }
  // Roots over its neck and past its jaw.
  for (const [s, n] of [[-1, -0.9], [1, -1.6]]) bend(kit, 'round', f, [[s * 2.8, 1.4, n - 0.6], [s * 1.6, 3.2, n - 0.2], [s * 0.2, 3.9, n], [-s * 1.4, 3.1, n + 0.2], [-s * 2.4, 1.2, n]], 0.46, 0.2, BARK.worn)
  const [x, z] = spot(f, -side * 2.6, 6)
  kit.fire({ x, y: 3.2, z, size: 0, color: SUN, power: 11, great: true })
  for (const [u, n, wide] of [[-4.4, 1, 3], [1, 2.4, 3.4], [5, 1, 2.6]]) { const [p, q] = spot(f, u, n); kit.shaft({ x: p, z: q, w: wide, h: 14, power: 0.8 }) }
}

// ---------------------------------------------------------------- the kinds

const hall: Style = { tones: [ROCK.plate, ROCK.earth], kept: 1, wet: 0, bay: part.alcove, pier: part.monolith, landmark: { wide: 4, broad: true, build: elder } }
const KINDS: Theme['kinds'] = {
  hall,
  god: { ...hall, tones: ['#364945', '#2b3b37'], kept: 1.25, landmark: { wide: 4, broad: true, build: wheel } },
  chapel: { tones: ['#3b4a40', '#2f3f35'], kept: 1.2, wet: 0, bay: glazed, pier: planter, landmark: { wide: 4, broad: true, build: glasshouse }, ring: 3.4 },
  ossuary: { tones: ['#3d4438', '#2f382e'], kept: 0.75, wet: 0, bay: trophy, pier: heap, landmark: { wide: 4, broad: true, build: rack } },
  engine: { tones: ['#33413f', '#2a3533'], kept: 1.5, wet: 0, bay: tank, pier: pump, landmark: { wide: 4, broad: true, build: boilers } },
  flooded: { tones: ['#31473f', '#283b36'], kept: 0.9, wet: 0, bay: outfall, pier: reeds, landmark: { wide: 4, broad: true, build: sluice } },
  threshold: { tones: ['#3f4f47', '#33423b'], kept: 1.7, wet: 0, bay: hound, pier: part.monolith, gate: door, ring: 4.6, bright: true },
}

export const WORKS: Theme = { parts: part, beast: stag, beyond: { cells: 6, build: part.wood }, kinds: KINDS, place: 420, along: ['god', 'hall', 'chapel'], aside: ['ossuary', 'engine', 'flooded'] }
