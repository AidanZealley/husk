// Draws both dives from above, from the same data the game plays, turned the way the camera sees them. Usage: pnpm plans <folder>
import { mkdir, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { CELL } from '../src/sim/area.ts'
import { ROOMS, ZONE } from '../src/sim/places.ts'

const out = process.argv[2]
await mkdir(out, { recursive: true })
const K = Math.SQRT1_2
const STAGES = [
  { name: 'The way in', color: '#8fb8ff' }, { name: 'First crowd', color: '#ffc04a' }, { name: 'Two ways', color: '#c79bff' },
  { name: 'Safer way', color: '#63dba2' }, { name: 'Harder way', color: '#ff8a4c' }, { name: 'Doorkeeper', color: '#ff9fd0' },
]
/** Which encounter each of the zone's camps belongs to, by its place in the list. */
const zoneStage = (i) => [3, 8, 12, 16, 19, 99].findIndex((n) => i < n)
const ZONE_STAGE = [0, 1, 2, 4, 3, 5]
const enemies = (g) => g.waves.reduce((n, { elite, ...w }) => n + (elite ? 1 : 0) + Object.values(w).reduce((a, b) => a + b, 0), 0)
const text = (x, y, s, { size = 26, color = '#f7ecd2', anchor = 'middle', weight = 400 } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}" dominant-baseline="middle">${s}</text>`

/** One area around (cx, cy), at `px` pixels a metre. */
function area(a, cx, cy, px, mark) {
  const { cols, rows, solid } = a.shape
  const at = ({ x, z }) => [cx + (x - z) * K * px, cy + (x + z) * K * px]
  const corner = (i, j) => at({ x: (i - cols / 2) * CELL, z: (j - rows / 2) * CELL }).map((n) => n.toFixed(1)).join(',')
  let s = ''
  solid.forEach((wall, c) => {
    const [i, j] = [c % cols, Math.floor(c / cols)]
    if (!wall) s += `<polygon points="${corner(i, j)} ${corner(i + 1, j)} ${corner(i + 1, j + 1)} ${corner(i, j + 1)}" fill="#4b4560" stroke="#4b4560"/>`
  })
  for (const o of a.orbs) { const [x, y] = at(o); s += `<circle cx="${x}" cy="${y}" r="6" fill="#ff4a5a"/>` }
  a.groups.forEach((g, i) => {
    const [x, y] = at(g.at)
    const { label, color } = mark(i)
    const r = 13 + Math.sqrt(enemies(g)) * 1.6
    const crown = g.waves.some((w) => w.elite)
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" ${crown ? 'stroke="#fff" stroke-width="5"' : ''}/>${text(x, y + 1, label, { size: 24, color: '#17121f', weight: 700 })}`
  })
  for (const f of a.finds) { const [x, y] = at(f.at); s += `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" fill="#2fd89a" transform="rotate(45 ${x} ${y})"/>` }
  if (a.pit) { const [x, y] = at(a.pit); s += `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" fill="none" stroke="#7fd0ff" stroke-width="5" transform="rotate(45 ${x} ${y})"/>` }
  const [sx, sy] = at(a.start)
  s += `<circle cx="${sx}" cy="${sy}" r="9" fill="#fff"/>`
  for (const e of a.exits) { const [x, y] = at(e.at); s += `<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#fff" stroke-width="5"/>` }
  return { s, at }
}
const page = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="#17121f"/>${body}</svg>`
const key = (y) => {
  const items = [['<circle r="9" fill="#fff"/>', 'You start'], ['<circle r="10" fill="none" stroke="#fff" stroke-width="5"/>', 'Way out'], ['<rect x="-8" y="-8" width="16" height="16" fill="#2fd89a" transform="rotate(45)"/>', 'A find'], ['<circle r="7" fill="#ff4a5a"/>', 'Health'], ['<rect x="-9" y="-9" width="18" height="18" fill="none" stroke="#7fd0ff" stroke-width="4" transform="rotate(45)"/>', 'A dungeon']]
  return items.map(([m, t], i) => `<g transform="translate(${60 + i * 205},${y})">${m}${text(24, 1, t, { anchor: 'start' })}</g>`).join('')
}

function rooms() {
  const px = 9.6
  const spots = [[540, 1950], [540, 1590], [540, 1205], [255, 840], [825, 815], [540, 425]]
  const drawn = ROOMS.map((r, i) => area(r, ...spots[i], px, () => ({ label: String(i < 3 ? i + 1 : i < 5 ? 4 : 5), color: STAGES[i].color })))
  let s = text(540, 60, 'Rooms', { size: 56, weight: 700 }) + text(540, 112, 'Start at the bottom. Each door opens when its room is clear.', { color: '#b9a9c4' })
  ROOMS.forEach((r, i) => r.exits.forEach((e) => {
    const to = ROOMS.findIndex((o) => o.id === e.to)
    if (to < 0) return
    const [[x1, y1], [x2, y2]] = [drawn[i].at(e.at), drawn[to].at(ROOMS[to].start)]
    s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#b9a9c4" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round"/>`
  }))
  s += drawn.map((d) => d.s).join('')
  const notes = [[770, 1965, 'start'], [790, 1610, 'start'], [780, 1225, 'start'], [160, 1010, 'middle'], [935, 1010, 'middle'], [780, 330, 'start']]
  ROOMS.forEach((r, i) => {
    const [x, y, anchor] = notes[i]
    const waves = Math.max(...r.groups.map((g) => g.waves.length))
    s += text(x, y, ['Way in', 'First crowd', 'Two doors', 'Safer', 'Harder', 'Doorkeeper'][i], { size: 32, weight: 700, color: STAGES[i].color, anchor }) + text(x, y + 38, `${waves} waves, ${r.groups.reduce((n, g) => n + enemies(g), 0)} foes`, { size: 25, anchor })
  })
  return [1080, 2230, s + text(540, 2150, 'A white ring round a number is an elite.', { color: '#b9a9c4' }) + key(2195)]
}

function zone() {
  let s = text(540, 60, 'Open zone', { size: 56, weight: 700 }) + text(540, 112, 'The same enemies in camps that sleep until you come near.', { color: '#b9a9c4' })
  s += area(ZONE, 540, 700, 8.7, (i) => ({ label: String(STAGE_NUMBER[ZONE_STAGE[zoneStage(i)]]), color: STAGES[ZONE_STAGE[zoneStage(i)]].color })).s
  STAGES.forEach(({ name, color }, i) => {
    const mine = ZONE.groups.filter((_, g) => ZONE_STAGE[zoneStage(g)] === i)
    const [x, y] = [70 + (i % 2) * 510, 1330 + Math.floor(i / 2) * 84]
    s += `<circle cx="${x}" cy="${y}" r="24" fill="${color}"/>${text(x, y + 1, STAGE_NUMBER[i], { size: 24, color: '#17121f', weight: 700 })}` + text(x + 42, y - 14, name, { size: 30, weight: 700, color, anchor: 'start' })
      + text(x + 42, y + 19, `${mine.length} camps, ${mine.reduce((n, g) => n + enemies(g), 0)} foes`, { size: 25, anchor: 'start' })
  })
  return [1080, 1680, s + text(540, 1580, 'Only 5 guards the way down. A white ring is an elite.', { color: '#b9a9c4' }) + key(1635)]
}
const STAGE_NUMBER = ['1', '2', '3', '4a', '4b', '5']

const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const browser = await chromium.launch({ executablePath: exe })
for (const [name, [w, h, body]] of [['delve-rooms', rooms()], ['delve-zone', zone()]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } })
  await p.setContent(`<style>body{margin:0}</style>${page(w, h, body)}`)
  await p.screenshot({ path: join(out, `${name}.png`) })
}
await browser.close()
