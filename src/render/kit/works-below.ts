import { CELL } from '../../sim/area.ts'
import { type Face, front, lit, on, type Spots, spot, yawOf } from './faces.ts'
import type { Kit } from './kit.ts'
import type { Style, Theme } from './theme.ts'
import * as above from './works-parts.ts'
import { BARK, bend, builder, candles, drum, fall, HORN, IRON, pump, RUST, SAP, SUN, upright } from './works-parts.ts'

/**
 * Under the Overgrown Works: the inside of the stag whose head lies in the last hall above. Its ribs stand round every room and its veins run
 * along the walls toward its heart, which hangs in the last one and beats faster once somebody has come for it. Each room before that is a part
 * of it: `ossuary` its spine, `engine` its lungs, `flooded` its gut.
 */

/** Its hide seen from within: darker and bluer than anything above ground. */
const HIDE = { deep: '#1a272e', dark: '#25333d', wall: '#31434e', worn: '#44596a' }
/** What still lives in it. */
const GLOW = '#ffcf6a'

/** Plates that overlap like scales, a cell wide. Here and there one has gone, and something still shines behind it. */
function wall(kit: Kit, f: Face, height: number, odd: boolean, from = 0) {
  kit.part = 'wall'
  const r = kit.random
  if (!from) on(kit, 'wall', f, 0, 0.2, -0.68, CELL, 0.4, CELL * 0.98 + 0.14, HIDE.worn)
  let [y, row] = [from || 0.4, 0]
  while (y < height - 0.2) {
    const h = Math.min(1.1, height - y)
    const out = (row++ % 2 === 0) !== odd
    if (y > 1.4 && h > 1 && r() < 0.05) {
      on(kit, 'wall', f, 0, y + h / 2, -0.95, CELL, h, CELL, IRON.black)
      lit(kit, f, 0, y + h / 2, -0.16, 0.9, 0.12, 0.05, GLOW, 0.8)
    } else {
      on(kit, 'wall', f, 0, y + h / 2, (out ? -0.7 : -0.82) + (r() - 0.5) * 0.06, CELL - 0.03, h - 0.03, CELL, r() < 0.3 ? HIDE.dark : HIDE.wall)
      if (out) on(kit, 'wall', f, 0, y + 0.1, -0.68, CELL - 0.03, 0.14, CELL + 0.04, HIDE.worn)
    }
    y += h
  }
  if (r() < 0.16) {
    // The forest has found its way in.
    const s = r() < 0.5 ? -1 : 1
    kit.part = 'root'
    bend(kit, 'round', f, [[-s * 0.5, height + 0.25, -0.7], [-s * 0.3, height + 0.1, -0.1], [s * 0.15, height * 0.6, 0.06], [-s * 0.15, 0.9, 0.08], [s * 0.6, -0.05, 0.1]], 0.32, 0.14, BARK.worn)
  }
}
/** One rib, thick where it stands, going up past the wall and back into the dark. */
function rib(kit: Kit, f: Face, height: number) {
  kit.part = 'rib'
  bend(kit, 'round', f, [[0, -0.2, -0.34], [0, 1.5, -0.08], [0, height * 0.7, -0.08], [0, height + 0.3, -0.1], [0, height + 1.6, -0.8], [0, height + 2.7, -2.1]], 0.74, 0.34, HORN)
  on(kit, 'round', f, 0, 0.3, -0.2, 0.96, 0.6, 0.96, IRON.worn)
}
/** The dark between its bones, with roots hanging down into it. */
function mass(kit: Kit, x: number, z: number, height: number) {
  kit.part = 'mass'
  const r = kit.random
  kit.put('wall', x, height * 0.35, z, CELL, height * 0.7, CELL, HIDE.deep)
  if (r() < 0.16 && kit.land.room(x, z) > 9) { const low = 2.6 + r() * 2; kit.put('round', x, (low + 9.5) / 2, z, 0.2, 9.5 - low, 0.2, BARK.dark, [0.05, 0, (r() - 0.5) * 0.1]) }
}
/** Its near side has rusted away to a kerb, so that somebody can look in. */
function ledge(kit: Kit, x: number, z: number) {
  kit.part = 'ledge'
  kit.put('wall', x, 0.18, z, CELL, 0.36, CELL, kit.random() < 0.5 ? HIDE.dark : HIDE.wall)
  if (kit.random() < 0.3) kit.put('round', x + 0.34, 0.5, z + 0.34, 0.6, 0.5 + kit.random() * 0.5, 0.6, HORN)
}
/** The ribs of that side, that reach up into view. */
function cage(kit: Kit, x: number, z: number) {
  kit.part = 'cage'
  const r = kit.random
  if (r() > 0.15 || kit.land.room(x, z) < 3) return
  const f: Face = { x, z, out: r() < 0.5 ? 'x' : 'z' }
  const high = Math.min(kit.land.room(x, z), 7)
  bend(kit, 'round', f, [[0, -0.2], [0, high * 0.35, 0.3], [0, high * 0.7, 0], [0, high * 0.93, -0.8]], 0.9, 0.44, HORN)
}
function rubble(kit: Kit, f: Face) {
  kit.part = 'rubble'
  const r = kit.random
  for (let n = 1 + r() * 2; n > 0; n--) { const s = 0.18 + r() * 0.26; on(kit, 'stone', f, (r() - 0.5) * 1.3, s * 0.3, 0.06, s, s * 0.6, s, r() < 0.5 ? RUST : HIDE.worn, [0, r() * 3, 0]) }
  const [x, z] = spot(f, (r() - 0.5) * 0.8, 0.12)
  if (r() < 0.5) candles(kit, x, z, 4, 0, 0.4)
}

/** The way on: an iron door between two ribs that meet over it. Three cells wide. */
function gate(kit: Kit, f: Face, exit: number) {
  kit.part = 'gate'
  const b = upright(kit, f)
  b(0, 2.5, 1.3, 4.2, 5, 0.5, IRON.black)
  for (const s of [-1, 1]) {
    b(s * 0.72, 1.8, 0.75, 1.4, 3.6, 0.4, HIDE.wall)
    for (const y of [0.6, 1.8, 3]) b(s * 0.72, y, 0.5, 1.4, 0.2, 0.12, HIDE.worn)
    bend(kit, 'round', f, [[s * 2, -0.2], [s * 2.05, 1.6], [s * 1.95, 3.1], [s * 1.3, 4.3], [s * 0.1, 5]], 0.72, 0.42, HORN, -0.2)
    b(s * 1.95, 1.3, 0.1, 0.62, 0.2, 0.7, IRON.pale)
    const [x, z] = spot(f, s * 1.95, 0)
    kit.fire({ x, y: 1.45, z, size: 0.75, color: SAP, power: 34 })
  }
  lit(kit, f, 0, 1.8, -0.5, 0.09, 3.2, 0.06, '#fbffe0', 1.6)
  const [x, z] = spot(f, 0, -0.2)
  kit.beam({ x, y: 0, z, w: 2.8, h: 3.8, yaw: yawOf(f), color: SUN, power: 1, when: { exit } })
}

// ---------------------------------------------------------------- what each room has of its own

/** A gap between ribs, barred by smaller ones, with light a long way in. */
function hollow(kit: Kit, f: Face, height: number, odd: boolean) {
  wall(kit, f, height, odd)
  kit.part = 'hollow'
  on(kit, 'wall', f, 0, 1.75, 0.02, 1.36, 2.5, 0.05, IRON.black)
  lit(kit, f, 0, 1.6, 0.06, 0.2, 1.5, 0.04, GLOW, 0.7)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bend(kit, 'round', f, [[s * 0.76, 2.95 - i * 0.62, -0.02], [s * 0.46, 2.8 - i * 0.62, 0.1], [s * 0.13, 2.45 - i * 0.62, 0.1]], 0.2, 0.12, HORN)
}
/** A joint of its back, on its side. */
function knuckle(kit: Kit, cells: Spots) {
  kit.part = 'knuckle'
  const c = front(cells)
  kit.put('round', c.x, 0.78, c.z, 1.1, 0.8, 1.1, HORN)
  kit.put('round', c.x, 1.22, c.z, 0.84, 0.14, 0.84, IRON.pale)
  for (let i = 0; i < 3; i++) { const a = 0.6 + (i / 3) * Math.PI * 2; kit.put('stone', c.x + Math.sin(a) * 0.5, 1.05, c.z + Math.cos(a) * 0.5, 0.26, 1.3, 0.5, HORN, [0.2, a, 0]) }
  candles(kit, c.x, c.z, 3, 1.28, 0.4)
}
/** Its back, coming up out of one wall and down into the next, with a rib under every joint. Four cells wide. */
function spine(kit: Kit, f: Face) {
  kit.part = 'spine'
  const b = builder(kit, f)
  const d = builder(kit, f, 'round')
  b(0, 2.4, 1.6, 5.9, 4.8, 1.4, HIDE.deep)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, HIDE.worn)
  for (let i = -3; i <= 3; i++) {
    const [u, y, lean] = [i * 0.92, 3.7 - i * i * 0.13, -i * 0.13]
    d(u, y, 0.3, 1.05, 0.72, 1.05, HORN, [0, 0, Math.PI / 2 + lean])
    d(u + 0.44, y - i * 0.06, 0.3, 0.66, 0.22, 0.66, IRON.black, [0, 0, Math.PI / 2 + lean])
    b(u - i * 0.06, y + 0.95, 0.35, 0.4, 1.3, 0.3, HORN, [0, 0, lean - 0.16])
    if (i % 2 === 0 || Math.abs(i) === 1) bend(kit, 'round', f, [[u, y - 0.4, -0.1], [u + i * 0.05, y - 1.3, 0.06], [u + i * 0.02, y - 2.1, 0.04], [u - i * 0.09, y - 2.9, -0.06]], 0.36, 0.16, HORN)
  }
  for (const s of [-1, 0, 1]) lit(kit, f, s * 1.4 + 0.46, 1.5, -0.86, 0.3, 1.6, 0.05, GLOW, 0.7)
  const [x, z] = spot(f, 0, 1.3)
  kit.fire({ x, y: 1.9, z, size: 0, color: SAP, power: 15 })
}

/** One fold over another, the wide ones worn and the narrow ones dark. */
function folds(kit: Kit, f: Face, u: number, n: number, low: number, high: number, wide: (t: number) => number) {
  const rows = Math.round((high - low) / 0.26)
  for (let i = 0; i < rows; i++) {
    const w = wide((i + 0.5) / rows) * (i % 2 ? 0.84 : 1)
    on(kit, 'round', f, u, low + (i + 0.5) * 0.26, n, w, 0.25, w, i % 2 ? '#3a2a20' : RUST)
  }
}
/** A small bellows, one of hundreds. */
function bellows(kit: Kit, f: Face, height: number, odd: boolean) {
  kit.part = 'bellows'
  on(kit, 'wall', f, 0, 0.3, -0.62, CELL, 0.6, CELL * 0.9 + 0.3, HIDE.worn)
  on(kit, 'wall', f, 0, 1.7, -1.15, CELL, 2.2, 0.6, IRON.black)
  for (const s of [-1, 1]) on(kit, 'wall', f, s * 0.64, 1.7, -0.4, 0.22, 2.2, 0.95, HIDE.worn)
  wall(kit, f, height, odd, 2.8)
  kit.part = 'bellows'
  folds(kit, f, 0, -0.36, 0.6, 2.2, (t) => 0.95 - t * 0.2)
  on(kit, 'round', f, 0, 2.5, -0.36, 0.3, 0.6, 0.3, IRON.pale)
  lit(kit, f, 0, 0.72, 0.2, 0.7, 0.08, 0.04, GLOW, 1)
}
/** Its lungs, to either side of a windpipe as thick as a tree. Four cells wide. */
function lungs(kit: Kit, f: Face) {
  kit.part = 'lungs'
  const b = builder(kit, f)
  b(0, 2.4, 1.9, 5.9, 4.8, 1, HIDE.deep)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, HIDE.worn)
  for (const s of [-1, 1]) {
    folds(kit, f, s * 1.62, -0.8, 0.5, 3.9, (t) => 1.25 + Math.sin(t * 2.6 + 0.35) * 0.68)
    for (const y of [1.15, 2.2]) lit(kit, f, s * 1.62, y, 0.18, 0.9, 0.1, 0.05, GLOW, 0.9)
    bend(kit, 'round', f, [[s * 1.6, 3.8], [s * 1.3, 4.5], [s * 0.6, 4.9], [0, 5]], 0.5, 0.5, IRON.worn, -0.7)
    for (const u of [2.75]) bend(kit, 'round', f, [[s * u, -0.2, -0.3], [s * (u + 0.1), 2, -0.1], [s * (u - 0.2), 3.8, -0.2], [s * (u - 1.1), 5.2, -0.3]], 0.5, 0.26, HORN)
  }
  for (let y = 0.6; y < 7; y += 0.42) on(kit, 'round', f, 0, y, -0.7, 0.86, 0.26, 0.86, IRON.pale)
  on(kit, 'round', f, 0, 3.6, -0.7, 0.66, 6.6, 0.66, IRON.black)
  const [x, z] = spot(f, 0, 1.3)
  kit.fire({ x, y: 1.9, z, size: 0, color: SAP, power: 16 })
}

/** What is left in the bottom of a basin, and what has come up in it. */
function basin(kit: Kit, cells: Spots) {
  kit.part = 'basin'
  for (const c of cells) { kit.glow(c.x, 0.4, c.z, 1.3, 0.05, 1.3, '#2f8683', 0.5); candles(kit, c.x, c.z, 4, 0.4, 0.9) }
  const c = front(cells)
  for (let n = 0; n < 3; n++) { const [x, z, h] = [c.x + (kit.random() - 0.5) * 0.8, c.z + (kit.random() - 0.5) * 0.8, 0.5 + kit.random() * 0.6]; kit.put('round', x, 0.38 + h / 2, z, 0.12, h, 0.12, IRON.pale); kit.put('round', x, 0.42 + h, z, 0.5, 0.14, 0.5, '#55aba0') }
}
/** Pipe that comes out of a wall and lets go of what was in it. */
function drain(kit: Kit, f: Face, height: number, odd: boolean) {
  wall(kit, f, height, odd)
  kit.part = 'drain'
  const d = builder(kit, f, 'round')
  d(0, 1.75, 0.02, 1.2, 0.5, 1.2, IRON.worn, [Math.PI / 2, 0, 0])
  d(0, 1.75, 0, 0.9, 0.52, 0.9, IRON.black, [Math.PI / 2, 0, 0])
  fall(kit, f, 0, 1.55, 0.6, 0.24)
}
/** Its gut: one great pipe, back and forth across the wall, that has split. Four cells wide. */
function gut(kit: Kit, f: Face) {
  kit.part = 'gut'
  const b = builder(kit, f)
  b(0, 2.4, 1.8, 5.9, 4.8, 1.2, HIDE.deep)
  b(0, 0.22, 0.75, 5.9, 0.44, 1.6, HIDE.worn)
  const [r, runs] = [0.52, [1.05, 2.25, 3.45, 4.65]]
  runs.forEach((y, i) => {
    drum(kit, f, 0, y, -0.45, r, 4.1, i % 2 ? RUST : IRON.wall)
    for (const u of [-1.7, -0.6, 0.6, 1.7]) drum(kit, f, u, y, -0.45, r + 0.07, 0.2, IRON.pale)
    const s = i % 2 ? -1 : 1
    if (i < 3) bend(kit, 'round', f, [[s * 1.95, y], [s * 2.42, y + 0.18], [s * 2.6, y + 0.6], [s * 2.42, y + 1.02], [s * 1.95, y + 1.2]], r * 2, r * 2, IRON.worn, -0.45)
  })
  fall(kit, f, 0.1, 2.9, 1.1, 0.2)
  fall(kit, f, -1.2, 0.9, 0.5, 0.2)
  const [x, z] = spot(f, 0, 1.4)
  kit.fire({ x, y: 1.7, z, size: 0, color: '#8fe6d2', power: 18 })
}

/** A vessel as thick as a man, on its way to the heart. */
function vessel(kit: Kit, f: Face, height: number, odd: boolean) {
  wall(kit, f, height, odd)
  kit.part = 'vessel'
  bend(kit, 'round', f, [[-0.3, 0.3], [0.1, 1.2], [-0.12, 2.2], [0.2, height + 0.2]], 0.6, 0.5, RUST, -0.05)
  for (const y of [0.9, 2.6]) on(kit, 'round', f, 0, y, -0.05, 0.74, 0.16, 0.74, IRON.pale)
  lit(kit, f, 0, 1.75, 0.27, 0.14, 1, 0.05, GLOW, 1.3)
}
/** The heart, in a cage of ribs, with every vessel in the place coming to it. It beats for whoever is near, and faster while its guards fight. A dungeon's room has one group. Four cells wide. */
function heart(kit: Kit, f: Face) {
  kit.part = 'heart'
  const b = builder(kit, f)
  const d = builder(kit, f, 'round')
  b(0, 2.8, 2.75, 5.9, 5.6, 0.4, IRON.black)
  b(0, 0.25, 0.75, 5.9, 0.5, 1.6, HIDE.worn)
  // It hangs free in there and faces the camera, whichever wall this is: two lobes and a point, brightest in the middle, bound in iron.
  const [mid, back, quarter] = [3, 1.05, Math.PI / 4]
  // A little toward the far side, out from behind the ribs that are nearest the camera.
  const far = f.out === 'x' ? 1 : -1
  const [hx, hz] = spot(f, far * 0.45, -back)
  /** Something on the heart, `u` across the screen from its middle and `n` toward the camera. */
  const at = (u: number, n: number) => [hx + (u + n) * Math.SQRT1_2, hz + (n - u) * Math.SQRT1_2] as const
  const core = (size: number, deep: number, color: string, power: number) => {
    for (const [u, y, w, lean] of [[-0.46, 0.4, 0.98, 0.95], [0.46, 0.34, 0.9, 0.62], [0.02, -0.12, 1.34, 0.72], [0.12, -0.66, 0.74, 0.6]]) { const [x, z] = at(u * size, 0); kit.glow(x, mid + y * size, z, w * size, w * size, deep, color, power, [0, quarter, lean]) }
  }
  core(1.5, 0.5, '#6a4a22', 0.9)
  core(1.28, 0.62, '#ffc850', 0.98)
  core(0.66, 0.74, '#fff0b0', 1.5)
  for (const [u, y, long, lean] of [[0, 0.4, 2.7, 0.3], [0.05, -0.6, 1.9, -0.3]]) { const [x, z] = at(u, 0.36); kit.put('stone', x, mid + y, z, long, 0.17, 0.1, IRON.black, [0, quarter, lean]) }
  // Vessels, down from above and in from the walls.
  for (const [u, up] of [[-0.75, 1.6], [0.5, 2.2]]) bend(kit, 'round', f, [[u * 0.6 + far * 0.4, mid + 0.8], [u * 1.1, mid + 1.8], [u * 0.7, mid + 3.2 + up], [u, mid + 4.4 + up]], 0.62, 0.56, RUST, -1.2)
  for (const s of [-1, 1]) bend(kit, 'round', f, [[s * 2.95, 0.95, -0.3], [s * 2, 0.8, -0.5], [s * 1, 1.1, -0.9], [s * 0.3, mid - 1, -1.1]], 0.42, 0.36, RUST)
  // Its ribs, open in front of it.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y = 4.9 - i * 1.45
    bend(kit, 'round', f, ([[1.7, y + 1.3, -1], [2.5, y + 0.9, -0.5], [2.95, y, -0.12], [2.6, y - 0.8, -0.02], [2.05, y - 1.15, 0]] as const).slice(0, s === far ? 5 : 3).map(([u, h, n]) => [s * u, h, n] as const), 0.5, 0.24, HORN)
  }
  const [x, z] = spot(f, 0, 1.6)
  kit.fire({ x, y: 2.4, z, size: 0, color: SAP, power: 26, great: true })
  const [p, q] = at(0, 0.6)
  kit.beam({ x: p, y: 0.9, z: q, w: 5, h: 6, yaw: quarter, color: GLOW, power: 0.9, when: { beats: 0 } })
}

// ---------------------------------------------------------------- the kinds

const cave = { bay: hollow, pier: knuckle, wet: 0, kept: 1.7, tones: ['#2c3c44', '#25343b'] } satisfies Style
export const BELOW: Pick<Theme, 'parts' | 'kinds' | 'beyond'> = {
  parts: { ...above, wall, gate, buttress: rib, mass, ledge, rubble, ground: above.paved },
  beyond: { cells: 6, build: cage },
  kinds: {
    hall: { ...cave, bay: hollow },
    ossuary: { ...cave, landmark: { wide: 4, broad: true, build: spine } },
    engine: { ...cave, tones: ['#36393a', '#2b3032'], bay: bellows, pier: pump, landmark: { wide: 4, broad: true, build: lungs } },
    flooded: { ...cave, tones: ['#29403f', '#223536'], bay: drain, pier: basin, landmark: { wide: 4, broad: true, build: gut } },
    threshold: { ...cave, tones: ['#33424a', '#2a3840'], bay: vessel, landmark: { wide: 4, broad: true, build: heart }, ring: 4.6, bright: true },
  },
}
