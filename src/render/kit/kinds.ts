import { CELL } from '../../sim/area.ts'
import type { Kind } from '../../sim/area.ts'
import type { Kit } from './kit.ts'
import * as part from './parts.ts'
import { type Face, lit, METAL, on, STONE } from './parts.ts'
import type { Chamber } from './survey.ts'

/**
 * What sets one part of a map apart from another: what its walls hold, what stands on its blocks, one landmark, and its floor. All of them
 * share the masonry, the fires and the palette. To add a kind, add an entry here and its name to `Kind`.
 */

const BONE = '#a3987f'
const VERDIGRIS = '#3f5f66'

type Spots = { x: number; z: number }[]
type Style = {
  /** One cell of wall in every four, masonry and all. */
  bay(kit: Kit, f: Face, height: number, odd: boolean, lively: boolean): void
  /** What stands on a block with no fire on it. */
  pier(kit: Kit, cells: Spots): void
  /** Built once, into the clearest stretch of wall this many cells wide. */
  landmark?: { wide: 2 | 4; build(kit: Kit, f: Face): void }
  /** The two colours of its stones. */
  tones: readonly [string, string]
  /** How much of its floor is left, set against the rest. */
  kept: number
  /** How deep the water stands, from 0 to 1. */
  wet: number
  /** Extra bits on one cell of floor. */
  litter?(kit: Kit, x: number, z: number): void
  /** The radius of a ring of stones around its most open spot. */
  ring?: number
  /** A fire on every block, whether or not the way passes it. */
  bright?: true
}

/** Places pieces on a face by how far along it, how high, and how far back. */
const builder = (kit: Kit, f: Face) => (u: number, y: number, back: number, w: number, h: number, d: number, color: string, lean = 0) => on(kit, 'stone', f, u, y, -back, w, h, d, color, [0, 0, lean])
const upright = (kit: Kit, f: Face) => (u: number, y: number, back: number, w: number, h: number, d: number, color: string) => on(kit, 'wall', f, u, y, -back, w, h, d, color)

// ---------------------------------------------------------------- pieces

/** Shelves of skulls. */
function charnel(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'charnel'
  part.niche(kit, f, height, odd)
  const b = upright(kit, f)
  for (let row = 0; row < 4; row++) {
    const y = 0.6 + row * 0.52
    if (row) b(0, y, 0.42, 1.08, 0.07, 0.7, STONE.trim)
    for (let n = 0; n < 4; n++) {
      if (kit.random() < 0.16) continue
      const u = -0.39 + n * 0.26
      const [w, h] = [0.2 + kit.random() * 0.03, 0.24 + kit.random() * 0.05]
      b(u, y + 0.04 + h / 2, 0.24 + kit.random() * 0.1, w, h, 0.24, BONE)
      b(u, y + 0.1 + h / 2, 0.1, w * 0.72, 0.055, 0.03, STONE.dark)
    }
  }
}
/** A mound of them. */
function mound(kit: Kit, cells: Spots) {
  kit.part = 'mound'
  const c = part.front(cells)
  // Rings of them, each on the one below, all looking out toward the camera.
  for (const [ring, r, y] of [[7, 0.6, 0.46], [4, 0.33, 0.68], [1, 0, 0.9]]) for (let n = 0; n < ring; n++) {
    const a = (n / ring) * Math.PI * 2 + ring
    const [x, z, size, yaw] = [c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, 0.3 + kit.random() * 0.05, Math.PI / 4 + (kit.random() - 0.5) * 0.9]
    kit.put('stone', x, y, z, size, size * 0.86, size, BONE, [0, yaw, 0])
    for (const s of [-1, 1]) {
      const [u, v] = [s * size * 0.24, size * 0.5]
      kit.put('stone', x + Math.cos(yaw) * u + Math.sin(yaw) * v, y, z - Math.sin(yaw) * u + Math.cos(yaw) * v, size * 0.28, size * 0.3, 0.03, STONE.dark, [0, yaw, 0])
    }
  }
}
/** What is left of a giant, its skull as tall as the hero, with its hands on either side. Four cells wide. */
function giant(kit: Kit, f: Face) {
  kit.part = 'giant'
  const b = builder(kit, f)
  const pale = '#b0a488'
  b(0, 1.5, 1.6, 5.4, 3, 1.4, STONE.dark)
  b(0, 0.3, 0.7, 5.8, 0.6, 1.6, STONE.trim)
  b(0, 2.35, 0.75, 2.1, 1.5, 1.3, pale)
  b(0, 3.12, 0.95, 1.7, 0.3, 1.1, pale)
  for (const s of [-1, 1]) {
    b(s * 0.5, 2.05, 0.08, 0.56, 0.5, 0.1, '#14101e', s * 0.14)
    b(s * 0.88, 1.55, 0.6, 0.3, 0.5, 0.9, BONE)
    // Ribs, standing out of the wall behind.
    for (let n = 0; n < 3; n++) {
      b(s * (1.5 + n * 0.55), 1.5 - n * 0.16, 0.55, 0.2, 1.9 - n * 0.3, 0.26, BONE, -s * (0.12 + n * 0.05))
      b(s * (1.32 + n * 0.55), 2.62 - n * 0.32, 0.6, 0.2, 0.62, 0.26, BONE, s * 0.75)
    }
  }
  b(0, 1.62, 0.1, 0.22, 0.34, 0.1, '#14101e', Math.PI / 4)
  for (let n = -2; n <= 2; n++) b(n * 0.24, 1.12, 0.12, 0.19, 0.36, 0.24, pale)
  b(0, 0.8, 0.4, 1.4, 0.3, 0.8, BONE)
  const [x, z] = part.spot(f, 0, 0.9)
  kit.fire({ x, y: 1.5, z, size: 0, color: '#d9b27a', power: 11 })
}

const PANES = ['#6f55c8', '#8d6ad8', '#b07a4a', '#5a48a8']
/** A tall window with some light still behind it. */
function lancet(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'lancet'
  part.wall(kit, f, height, odd)
  const h = Math.min(3.2, height - 0.2)
  if (h < 2.4) return
  on(kit, 'wall', f, 0, 0.75 + (h - 1.7) / 2, 0.02, 1.06, h - 1.7, 0.04, STONE.dark)
  part.arch(kit, f, 1.3, h, 0.2, 0.08, STONE.trim)
  on(kit, 'wall', f, 0, 0.7, 0.08, 1.6, 0.16, 0.26, STONE.trim)
  for (let row = 0; row < 4; row++) for (const s of [-1, 1]) {
    const y = 1.02 + row * 0.46
    if (y > h - 0.6 || kit.random() < 0.14) continue
    lit(kit, f, s * 0.25, y, 0.06, 0.4, 0.38, 0.04, PANES[Math.floor(kit.random() * PANES.length)], 0.62)
  }
}
/** A stone chest with somebody lying carved on its lid. */
function tomb(kit: Kit, cells: Spots) {
  kit.part = 'tomb'
  const c = part.front(cells)
  const wide = cells.length > 3
  const [x, z] = [c.x + (wide ? -0.15 : 0.08), c.z + 0.1]
  const long = wide ? 2.2 : 1.2
  kit.put('wall', x, 0.62, z, long, 0.48, 1, STONE.worn)
  kit.put('wall', x, 0.9, z, long + 0.16, 0.12, 1.14, STONE.trim)
  kit.put('wall', x + 0.05, 1.05, z + 0.05, long * 0.52, 0.2, 0.44, STONE.trim)
  kit.put('wall', x + long * 0.36, 1.06, z + 0.05, 0.3, 0.24, 0.3, STONE.trim)
  kit.put('wall', x - long * 0.05, 1.18, z + 0.08, long * 0.6, 0.06, 0.09, METAL.brass)
}
/** A round window over an altar. Four cells wide. */
function rose(kit: Kit, f: Face) {
  kit.part = 'rose'
  const b = builder(kit, f)
  b(0, 2.2, 1.5, 5.9, 4.4, 1.6, STONE.wall)
  b(0, 0.24, 0.75, 5.9, 0.48, 1.65, STONE.trim)
  const y = 2.5
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    b(Math.sin(a) * 1.52, y + Math.cos(a) * 1.52, 0.55, 0.84, 0.26, 0.4, STONE.trim, -a)
    b(Math.sin(a) * 0.82, y + Math.cos(a) * 0.82, 0.6, 0.08, 1.1, 0.16, METAL.brass, -a)
    const m = a + Math.PI / 12
    lit(kit, f, Math.sin(m) * 1.02, y + Math.cos(m) * 1.02, -0.68, 0.42, 0.62, 0.06, PANES[i % 4], 1.05, -m)
  }
  b(0, y, 0.52, 0.56, 0.56, 0.3, METAL.brass, Math.PI / 4)
  b(0, 0.72, 0.35, 1.9, 0.5, 0.8, STONE.worn)
  b(0, 1.02, 0.35, 2.1, 0.12, 0.95, STONE.trim)
  for (const s of [-1, 1]) for (const [u, h] of [[2.15, 3.6], [2.75, 2.9]]) { b(s * u, h / 2, 0.45, 0.42, h, 0.8, STONE.worn); b(s * u, h + 0.12, 0.45, 0.54, 0.24, 0.9, STONE.trim) }
  const [x, z] = part.spot(f, 0, 1.4)
  kit.fire({ x, y: 2, z, size: 0, color: '#8f78e0', power: 17 })
}

/** Pipes that still carry something hot. */
function pipes(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'pipes'
  part.wall(kit, f, height, odd)
  const b = upright(kit, f)
  for (const [u, w, h] of [[-0.42, 0.26, height - 0.3], [0.02, 0.18, height - 0.9], [0.4, 0.3, height - 0.1]] as const) {
    b(u, h / 2, -0.1, w, h, 0.24, u ? METAL.brass : METAL.dull)
    for (const y of [0.5, h * 0.6, h]) b(u, y, -0.11, w + 0.1, 0.12, 0.3, METAL.dull)
  }
  b(0, 1.75, -0.16, 1.2, 0.2, 0.2, METAL.dull)
  lit(kit, f, 0.4, 1.3, 0.26, 0.13, 0.46, 0.04, '#ff9a34', 1.5)
}
/** A wheel out of the works, lying where it fell. */
function cog(kit: Kit, cells: Spots) {
  kit.part = 'cog'
  const c = part.front(cells)
  const [x, z] = [c.x - 0.02, c.z - 0.02]
  kit.put('stone', x, 0.5, z, 1.06, 0.22, 1.06, '#57516f')
  kit.put('stone', x, 0.5, z, 1.06, 0.21, 1.06, '#57516f', [0, Math.PI / 4, 0])
  for (let i = 0; i < 8; i++) kit.put('stone', x + Math.sin((i * Math.PI) / 4) * 0.64, 0.5, z + Math.cos((i * Math.PI) / 4) * 0.64, 0.24, 0.2, 0.26, METAL.brass, [0, (i * Math.PI) / 4, 0])
  kit.put('stone', x, 0.68, z, 0.4, 0.16, 0.4, METAL.brass, [0, 0.4, 0])
  kit.put('stone', x, 0.77, z, 0.18, 0.06, 0.18, STONE.dark, [0, 0.4, 0])
  const back = part.right(cells)
  if (cells.length > 3) { kit.put('wall', back.x + 0.1, 0.62, back.z + 0.25, 0.5, 0.48, 0.5, METAL.iron); kit.put('wall', back.x + 0.1, 0.92, back.z + 0.25, 0.34, 0.14, 0.34, METAL.brass) }
}
/** The great wheel that turned it all, stopped, with its heart still hot. Four cells wide. */
function flywheel(kit: Kit, f: Face) {
  kit.part = 'flywheel'
  const b = builder(kit, f)
  const steel = '#57516f'
  b(0, 2, 1.6, 5.9, 4, 1.4, METAL.iron)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, STONE.trim)
  const y = 1.75
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1
    // Part of the rim has gone, and the lowest part is under the floor.
    if (y + Math.cos(a) * 2.1 < 0.3 || i === 2 || i === 3) continue
    b(Math.sin(a) * 2.1, y + Math.cos(a) * 2.1, 0.45, 0.88, 0.42, 0.55, steel, -a)
    if (i % 2) b(Math.sin(a) * 2.42, y + Math.cos(a) * 2.42, 0.45, 0.36, 0.34, 0.42, METAL.brass, -a)
  }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.35; if (i !== 1) b(Math.sin(a) * 1.15, y + Math.cos(a) * 1.15, 0.5, 0.26, 1.5, 0.28, METAL.dull, -a) }
  b(0, y, 0.4, 1.05, 1.05, 0.6, METAL.brass)
  b(0, y, 0.38, 1.05, 1.05, 0.58, METAL.brass, Math.PI / 4)
  lit(kit, f, 0, y, -0.06, 0.52, 0.52, 0.06, '#ff8420', 1.9, Math.PI / 4)
  for (const s of [-1, 1]) { b(s * 2.7, 1.6, 0.5, 0.5, 3.2, 0.9, METAL.dull); for (const h of [0.9, 2, 3.1]) b(s * 2.7, h, 0.5, 0.62, 0.16, 1, METAL.brass) }
  const [x, z] = part.spot(f, 0, 1.3)
  kit.fire({ x, y: 1.6, z, size: 0, color: '#ff8c30', power: 22 })
}
/** Bars over whatever is under the floor. */
function grate(kit: Kit, x: number, z: number) {
  if (kit.random() > 0.1) return
  kit.part = 'grate'
  for (const s of [-0.48, -0.16, 0.16, 0.48]) kit.put('slab', x + s, 0.03, z, 0.1, 0.11, 1.3, METAL.dull)
  for (const s of [-0.6, 0.6]) kit.put('slab', x, 0.035, z + s, 1.3, 0.11, 0.12, METAL.dull)
}

/** Where the water comes in. */
function culvert(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'culvert'
  part.niche(kit, f, height, odd, 2.1)
  const b = upright(kit, f)
  b(0, 1.95, 0.05, 1.1, 0.12, 0.3, VERDIGRIS)
  for (const u of [-0.3, 0, 0.3]) b(u, 1.35, 0.5, 0.07, 1.4, 0.07, METAL.iron)
  lit(kit, f, 0, 1.2, -0.28, 0.8, 1.2, 0.04, '#24566a', 0.8)
  b(0, 0.32, 0, 1.2, 0.62, 0.05, VERDIGRIS)
}
/** Columns worn to stumps by the water. */
function stumps(kit: Kit, cells: Spots) {
  kit.part = 'stumps'
  cells.forEach((c, n) => {
    const h = 0.3 + ((n * 7) % 4) * 0.22 + kit.random() * 0.2
    kit.put('wall', c.x + 0.05, 0.38 + h / 2, c.z + 0.05, 0.78, h, 0.78, STONE.worn)
    kit.put('wall', c.x + 0.05, 0.46, c.z + 0.05, 0.98, 0.18, 0.98, VERDIGRIS)
  })
}
/** Stairs that went up once. Water runs down what is left of them. Four cells wide. */
function stair(kit: Kit, f: Face) {
  kit.part = 'stair'
  const b = upright(kit, f)
  b(0, 2, 2.6, 5.9, 4, 0.7, STONE.dark)
  for (let n = 0; n < 6; n++) {
    const h = 0.34 + n * 0.36
    // The upper steps have broken away on one side.
    const gone = Math.max(0, n - 2) * 0.62
    b(-gone / 2, h / 2, 0.15 + n * 0.42, 3.9 - gone, h, 0.44, n % 2 ? STONE.worn : STONE.trim)
    if (n < 5) lit(kit, f, -1.05, h + 0.015, -0.13 - n * 0.42, 0.7, 0.03, 0.4, '#2c6c80', 0.7)
  }
  for (const s of [-1, 1]) { b(s * 2.4, 0.85, 1.1, 0.9, 1.7, 2.3, STONE.wall); b(s * 2.4, 1.78, 1.1, 1.06, 0.18, 2.45, STONE.trim); b(s * 2.4, 2.4, 0.4, 0.6, 1.1 + s * 0.3, 0.6, STONE.worn) }
  const s = builder(kit, f)
  s(1.35, 1.1, 1.5, 0.7, 0.4, 0.5, STONE.worn, 0.5)
  s(1.05, 1.5, 2, 0.5, 0.35, 0.5, STONE.trim, -0.4)
  const [x, z] = part.spot(f, 0, 1.2)
  kit.fire({ x, y: 1.6, z, size: 0, color: '#5f9fb8', power: 14 })
}

/** A stone knight on guard. */
function sentinel(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'sentinel'
  part.niche(kit, f, height, odd, 2.95)
  const b = upright(kit, f)
  for (const s of [-1, 1]) { b(s * 0.17, 0.95, 0.55, 0.25, 0.72, 0.34, STONE.trim); b(s * 0.42, 2.12, 0.55, 0.34, 0.3, 0.44, STONE.trim); b(s * 0.36, 1.75, 0.38, 0.17, 0.62, 0.24, STONE.trim) }
  b(0, 1.72, 0.55, 0.62, 0.86, 0.4, STONE.trim)
  b(0, 2.42, 0.52, 0.32, 0.38, 0.34, STONE.trim)
  b(0, 2.44, 0.33, 0.24, 0.06, 0.04, STONE.dark)
  b(0, 1.18, 0.24, 0.11, 1.16, 0.07, METAL.brass)
  b(0, 1.72, 0.24, 0.42, 0.1, 0.1, METAL.brass)
}

// ---------------------------------------------------------------- the kinds

const hall: Style = {
  tones: [STONE.slab, STONE.earth], kept: 1, wet: 0, pier: part.column,
  bay(kit, f, height, odd, lively) {
    part.wall(kit, f, height, odd)
    part.bay(kit, f, height)
    if (lively && kit.random() < 0.5) part.banner(kit, f, 2.3)
  },
}
export const KINDS: Record<Kind, Style> = {
  hall,
  god: { ...hall, landmark: { wide: 4, build: part.colossus } },
  chapel: { tones: ['#4d4768', '#3d3a56'], kept: 1.25, wet: 0, bay: lancet, pier: tomb, landmark: { wide: 4, build: rose }, ring: 3.4 },
  ossuary: {
    tones: ['#57504f', '#443d42'], kept: 0.95, wet: 0, bay: charnel, pier: mound, landmark: { wide: 4, build: giant },
    litter: (kit, x, z) => { if (kit.random() < 0.16) part.bone(kit, x + (kit.random() - 0.5) * CELL * 0.6, z + (kit.random() - 0.5) * CELL * 0.6, kit.random() * 3) },
  },
  engine: { tones: ['#45414f', '#37333f'], kept: 1.1, wet: 0, bay: pipes, pier: cog, landmark: { wide: 4, build: flywheel }, litter: grate },
  flooded: { tones: ['#3f5260', '#33424f'], kept: 0.5, wet: 1, bay: culvert, pier: stumps, landmark: { wide: 4, build: stair } },
  threshold: { tones: ['#544e60', '#494356'], kept: 1.6, wet: 0, bay: sentinel, pier: part.column, ring: 4.6, bright: true },
}

const ALONG: Kind[] = ['god', 'hall', 'chapel']
const ASIDE: Kind[] = ['ossuary', 'engine', 'flooded']

/**
 * What each chamber is, from its part in the map. The way out is always guarded. Those the way on runs through and those beside it are dealt
 * from a list each, in the order they are come to, so that no two neighbours are alike. `asked` is what the plan wants its largest to be.
 */
export function kindsOf(chambers: Chamber[], asked?: Kind) {
  const kinds = new Map<Chamber, Kind>()
  if (asked) kinds.set(chambers.reduce((a, b) => (b.cells.length > a.cells.length ? b : a)), asked)
  for (const c of chambers) if (!kinds.has(c) && (c.exit || c.start)) kinds.set(c, c.exit ? 'threshold' : 'hall')
  const deal = (list: Kind[], to: Chamber[]) => {
    const deck = [...list]
    for (const c of to.sort((a, b) => a.far - b.far)) {
      const beside = [...c.links].map((l) => kinds.get(l))
      const n = Math.max(0, deck.findIndex((k) => !beside.includes(k)))
      kinds.set(c, deck[n])
      deck.push(...deck.splice(n, 1))
    }
  }
  const rest = chambers.filter((c) => !kinds.has(c))
  deal(ALONG, rest.filter((c) => c.onWay))
  deal(ASIDE, rest.filter((c) => !c.onWay))
  return kinds
}
