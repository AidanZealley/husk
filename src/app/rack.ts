import type { Item, Material } from '../profile/items'
import type { Way } from './menu'
import { el } from './page'
import { icon, pips } from './things'

/** What a tile can say besides what it is. */
export type Mark = /** On the hero now. */ 'on' | /** Not looked at yet. */ 'new' | /** The piece that protects this place. */ 'guards' | /** The smith can make it better. */ 'ready'
const MARKS: Record<Mark, string> = { on: 'worn', new: 'new', guards: 'protects you', ready: 'the smith can temper it' }
export type Cell = { key: string; face: Item | Material | null; name: string; temper?: number; marks?: readonly Mark[] }
/** One line of the list of places. `name` is the place, and what is there is `holds`. */
export type Row = Cell & { holds: string }
type Ask = {
  rows(): readonly Row[]
  /** What there is to choose from in a row. */
  shelf(row: string): readonly Cell[]
  /** Which of those to begin with. */
  first(row: string): string
  /** Something else is being looked at. `before` is what was. */
  moved(before: string | null): void
  /** What is looked at was pressed again. */
  press(): void
}

/** One button that keeps standing where it is and only changes what it says. */
class Tile {
  readonly button = el('button', { type: 'button', className: 'tile' })
  private said = ''
  constructor(press: () => void) { this.button.onclick = press }
  say({ key, face, name, temper, marks = [] }: Cell, chosen: boolean, holds?: string) {
    const all = JSON.stringify([key, face, name, temper, marks, chosen, holds])
    if (all === this.said) return
    this.said = all
    const b = this.button
    b.className = ['tile', ...marks].join(' ')
    b.dataset.key = key
    b.tabIndex = chosen && holds === undefined ? 0 : -1
    b.setAttribute('aria-pressed', String(chosen))
    b.ariaLabel = [name, holds, temper && `temper ${temper}`, ...marks.map((m) => MARKS[m])].filter(Boolean).join(', ')
    b.replaceChildren(face ? icon(face) : el('i', { className: 'icon none' }), ...(holds === undefined ? [] : [el('span', { className: 'name', textContent: name })]),
      ...(temper ? [pips(temper)] : []), ...marks.map((m) => el('em', { className: `mark-${m}`, textContent: m === 'new' ? 'New' : '' })))
  }
}

/**
 * The cross that the wardrobe and the forge are both worked by: a list of places from top to bottom, and beside it what is owned for the one that is
 * chosen. Up and down only ever change the place, left and right only what is in it, so nothing is guessed from where a button happens to be. It
 * owns which two are chosen, and nothing else. What is in the lists is asked for.
 */
export class Rack {
  row = ''
  at = ''
  private rows: Tile[] = []
  private tiles: Tile[] = []

  constructor(private spine: HTMLElement, private shelf: HTMLElement, private ask: Ask) {}

  /** Goes somewhere, and says so if that is somewhere else. */
  choose(row: string, at = this.ask.first(row)) {
    const before = this.at || null
    if (row === this.row && at === this.at) return
    this.row = row
    this.at = at
    this.paint()
    this.focus()
    this.ask.moved(before)
  }
  /** Forgets where it was, for the next time it is opened. */
  close() { this.row = this.at = '' }

  /** The places go round, so the last is one press from the first. What is owned for one does not: its ends can be felt. */
  go(way: Way) {
    if (way === 'up' || way === 'down') {
      const keys = this.ask.rows().map((r) => r.key)
      this.choose(keys[(keys.indexOf(this.row) + (way === 'down' ? 1 : -1) + keys.length) % keys.length])
    } else {
      const keys = this.ask.shelf(this.row).map((c) => c.key)
      const next = keys[keys.indexOf(this.at) + (way === 'right' ? 1 : -1)]
      if (next !== undefined) this.choose(this.row, next)
    }
  }

  /** The browser's focus is on what is looked at, so that Enter, a screen reader and a finger all mean the same thing. */
  focus() { (this.tiles.find((t) => t.button.dataset.key === this.at) ?? this.rows.find((t) => t.button.dataset.key === this.row))?.button.focus({ preventScroll: true }) }

  /** Says again what there is. Only what changed is touched. */
  paint() {
    this.fill(this.spine, this.rows, this.ask.rows(), (row) => this.choose(row.key), this.row, true)
    this.fill(this.shelf, this.tiles, this.ask.shelf(this.row), (cell) => (cell.key === this.at ? this.ask.press() : this.choose(this.row, cell.key)), this.at)
    const chosen = this.shelf.querySelector<HTMLElement>('[aria-pressed=true]')
    if (chosen && this.shelf.scrollWidth > this.shelf.clientWidth) this.shelf.scrollLeft = chosen.offsetLeft - (this.shelf.clientWidth - chosen.offsetWidth) / 2
  }
  private fill<C extends Cell>(where: HTMLElement, tiles: Tile[], cells: readonly C[], press: (cell: C) => void, chosen: string, rows = false) {
    while (tiles.length > cells.length) tiles.pop()!.button.remove()
    cells.forEach((cell, i) => {
      if (!tiles[i]) where.append((tiles[i] = new Tile(() => {})).button)
      tiles[i].button.onclick = () => press(cell)
      tiles[i].say(cell, cell.key === chosen, rows ? (cell as unknown as Row).holds : undefined)
    })
  }
}
