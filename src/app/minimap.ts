import type { Fog } from '../render/fog.ts'
import { CELL, isOpen, middle, type Exit } from '../sim/area.ts'
import type { Dive } from '../sim/dive.ts'
import type { Vec } from '../sim/math.ts'
import type { Hero, Run } from '../sim/run.ts'
import { inMire } from '../sim/space.ts'

/** Two pixels either way per cell. The camera looks between the axes, along -X and -Z. */
export const across = ({ x, z }: Vec) => Math.round((x - z) * 2 / CELL)
export const down = ({ x, z }: Vec) => Math.round((x + z) * 2 / CELL)

/** Friends share a run, but keep their maps locally. Rejoining restores the current room.
 * Going down or coming up carries the view of the floor above, along with its checkpoint. */
export function localMap(next: Dive, previous?: Dive, current?: string): { dive: Dive; rejoining?: string } {
  if (!previous || next.seed !== previous.seed || next.region !== previous.region) return { dive: next }
  const { where } = next
  const rejoining = previous.where.path.at(-1) === where.path.at(-1) ? previous.where.kept?.explored : undefined
  const from = previous.where.kind === 'dungeon' ? previous.where.above : previous.where
  const to = where.kind === 'dungeon' ? where.above : where
  const explored = previous.where.kind === 'delve' ? current ?? from.kept?.explored : from.kept?.explored
  if (!explored || !to.kept || from.path.at(-1) !== to.path.at(-1)) return { dive: next, rejoining }
  const kept = { ...to.kept, explored }
  const place = where.kind === 'dungeon' ? { ...where, above: { ...to, kept } } : { ...where, kept }
  return { dive: { ...next, where: place }, rejoining }
}

const ink = '#08060f'
const cream = '#fff7d2'
const gold = '#ffb84c'
const symbols = {
  camp: ['Camp', gold, '...#.../..###../..###../.#####./.##.##./###.###/##...##'],
  clear: ['Cleared', '#a6d0d0', '......./......#/.....##/#...##./##.##../.###.../..#....'],
  find: ['Loot', '#d4ff79', '...#.../..###../.#####./..###../...#...'],
  health: ['Health', '#8fd0bd', '..#../..#../#####/..#../..#..'],
  pit: ['Dungeon', '#e6bcff', '#######/......./##...##/.##.##./..###../...#.../.......'],
  next: ['Onward', cream, '...#.../..###../.#####./##.#.##/...#.../...#.../...#...'],
  deeper: ['Deeper', cream, '#######/......./...#.../...#.../##.#.##/.#####./..###../...#...'],
  home: ['Home', cream, '...#.../..###../.#####./#######/.##.##./.##.##./.##.##.'],
  up: ['Back up', cream, '...#.../..###../.#####./...#.../...#.../...#.../#######'],
  partner: ['Partner', '#4fc9ea', '..###../.##.##./##...##/#.....#/##...##/.##.##./..###..'],
} as const
type Mark = keyof typeof symbols
const way = (exit: Exit, deep?: boolean) => exit.to ? 'next' : exit.deeper ? 'deeper' : deep ? 'up' : 'home'

/** A mark belongs to what the player saw there, even after the fight has moved away. */
export function landmarks(run: Run, hero: Hero, shows: (at: Vec) => boolean, put: (kind: Mark, at: Vec, dim?: boolean) => void) {
  const { area, groups, pit } = run
  area.groups.forEach(({ at }, i) => {
    if (shows(at)) put(groups[i].kind === 'clear' ? 'clear' : 'camp', at)
  })
  for (const o of run.orbs) if (shows(o)) put('health', o)
  for (const { now } of run.finds) if (now.kind === 'lying' && shows(now)) put('find', now)
  for (const exit of area.exits) if (shows(exit.at)) put(way(exit, area.deep), exit.at, !isOpen(run, exit))
  if (area.pit && pit && shows(area.pit)) put('pit', area.pit, pit.now.kind === 'spent')
  for (const h of run.heroes) if (h !== hero && h.action.kind !== 'dead' && shows(h)) put('partner', h)
}

function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c.getContext('2d')!
}

/** One dark pixel around a sign keeps it readable against walls and other signs. */
function stamp(colour: string, art: string, turn = 0) {
  const c = canvas(11)
  const rows = art.split('/')
  c.translate(5.5, 5.5)
  c.rotate(turn * Math.PI / 2)
  for (const border of [1, 0]) {
    c.fillStyle = border ? ink : colour
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] === '#') c.fillRect(x - row.length / 2 - border, y - rows.length / 2 - border, 1 + 2 * border, 1 + 2 * border)
    })
  }
  return c.canvas
}

const arrows = [
  '....#..../....#..../...###.../...###.../..#####../..#####../.###.###./.##...##./#.......#',
  '........./..######./...#####./....####./...#####./..###.##./.###...#./..#....#./.........',
]

/** Small follows the player. Large fits only the known ground, so the blank space gives nothing away. */
export class Minimap {
  private button = document.querySelector<HTMLButtonElement>('#minimap')!
  private view = this.button.querySelector('canvas')!.getContext('2d')!
  private legend = this.button.querySelector('span')!
  private icons = new Map<Mark, HTMLCanvasElement>()
  private arrows = Array.from({ length: 8 }, (_, i) => stamp(cream, arrows[i % 2], Math.floor(i / 2)))
  private paper!: CanvasRenderingContext2D
  private left = 0
  private right = 0
  private top = 0
  private bottom = 0
  private last = ''

  constructor() {
    for (const id of Object.keys(symbols) as Mark[]) {
      const [, colour, art] = symbols[id]
      this.icons.set(id, stamp(colour, art))
    }
    this.button.onclick = () => this.toggle()
  }

  get visible() { return !this.button.hidden }
  private get large() { return this.button.ariaExpanded === 'true' }
  toggle() {
    if (!this.button.hidden) this.button.ariaExpanded = String(!this.large)
  }

  enter(run: Run, fog?: Fog) {
    const { area } = run
    const { shape, world, exits, deep } = area
    this.button.hidden = !fog || shape.kind !== 'plan'
    this.button.ariaExpanded = 'false'
    if (!fog || shape.kind !== 'plan') return
    const wild = world === 'wilds-zone'
    this.button.classList.toggle('wild', wild)
    this.button.querySelector('strong')!.textContent = run.area.name
    const key: Mark[] = ['camp', 'clear', 'find', 'health']
    if (run.area.pit) key.push('pit')
    for (const exit of exits) {
      const mark = way(exit, deep)
      if (!key.includes(mark)) key.push(mark)
    }
    if (run.heroes.length > 1) key.push('partner')
    this.legend.replaceChildren(...key.map((id) => {
      const label = document.createElement('span')
      label.append(this.icons.get(id)!, symbols[id][0])
      return label
    }))
    const size = (shape.cols + shape.rows) * 2
    this.paper = canvas(size)
    this.left = this.top = size
    this.right = this.bottom = 0
    const wall = wild ? '#96aa9c' : '#917ea9'
    const floor = wild ? '#34523a' : '#453461'
    fog.chart((cell) => {
      const p = middle(shape, cell)
      const mire = inMire(area, p)
      this.tile(p, shape.solid[cell] ? wall : mire ? '#2f8683' : floor, mire && cell % 3 === 0)
    })
  }

  private tile(p: Vec, colour: string, ripple: boolean) {
    const c = this.paper
    const x = c.canvas.width / 2 + across(p), y = c.canvas.height / 2 + down(p)
    this.left = Math.min(this.left, x)
    this.right = Math.max(this.right, x)
    this.top = Math.min(this.top, y)
    this.bottom = Math.max(this.bottom, y)
    // Four rows of 1, 3, 3 and 1 pixels tessellate without antialiasing.
    c.fillStyle = colour
    c.fillRect(x, y - 2, 1, 4)
    c.fillRect(x - 1, y - 1, 3, 2)
    if (ripple) {
      c.fillStyle = '#8fd0bd'
      c.fillRect(x - 1, y, 2, 1)
    }
    this.last = ''
  }

  draw(run: Run, hero: Hero, shows: (at: Vec) => boolean) {
    if (this.button.hidden) return
    const large = this.large
    const size = large ? 256 : 88
    // Facing zero is +Z, down and left on screen. The stamps start at twelve o'clock.
    const direction = Math.round(5 - hero.facing * 4 / Math.PI) & 7
    const x = across(hero), y = down(hero)
    const marks: [Mark, number, number, boolean][] = []
    let key = `${size} ${x} ${y} ${direction}`
    landmarks(run, hero, shows, (kind, at, dim = false) => {
      const a = across(at), b = down(at)
      if (!large && (Math.abs(a - x) > size / 2 + 5 || Math.abs(b - y) > size / 2 + 5)) return
      marks.push([kind, a, b, dim])
      key += ` ${kind}${a},${b}${dim}`
    })
    if (key === this.last) return
    this.last = key
    const c = this.view
    const paper = this.paper.canvas
    const span = large ? Math.max(80, this.right - this.left, this.bottom - this.top) + 22 : size
    const scale = size / span
    const height = large ? Math.max(132, Math.round((this.bottom - this.top + 22) * scale)) : size
    const cx = large ? Math.round((this.left + this.right) / 2) : paper.width / 2 + x
    const cy = large ? Math.round((this.top + this.bottom) / 2) : paper.height / 2 + y
    if (c.canvas.width !== size) c.canvas.width = size
    if (c.canvas.height !== height) c.canvas.height = height
    else c.clearRect(0, 0, size, height)
    c.imageSmoothingEnabled = false
    c.drawImage(paper, cx - span / 2, cy - height / scale / 2, span, height / scale, 0, 0, size, height)
    const px = (a: number) => Math.round(size / 2 + (paper.width / 2 + a - cx) * scale) - 5
    const py = (b: number) => Math.round(height / 2 + (paper.height / 2 + b - cy) * scale) - 5
    for (const [kind, a, b, dim] of marks) {
      c.globalAlpha = dim ? 0.55 : 1
      c.drawImage(this.icons.get(kind)!, px(a), py(b))
    }
    c.globalAlpha = 1
    c.drawImage(this.arrows[direction], px(x), py(y))
  }
}
