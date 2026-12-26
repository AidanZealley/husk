import type { Material } from '../profile/economy'
import type { Item } from '../profile/items'
import { el } from './page'
import { icon, pips } from './things'

/** What a tile can say besides what it is, and how that is read out. */
const MARKS = {
  new: 'new', yours: 'you have it on', stronger: 'stronger than what you wear', ready: 'the smith can temper it', marked: 'to be dismantled', precious: 'tempered',
} as const
export type Mark = keyof typeof MARKS
export type Cell<K> = {
  key: K; face: Item | Material | null; name: string; temper?: number; marks?: readonly Mark[]
  /** How many there are of it, where that is worth saying. */
  count?: string
  /** `faint` is a place with nothing in it, which its picture only hints at. `away` keeps its room and can't be seen or pressed. */
  look?: 'faint' | 'away'
}

/** A row, a column or a grid of buttons, one for each thing. They stay where they are and only change what they say, because a crowd of them is painted at once. */
export class Tiles<K extends string | number> {
  private all: { button: HTMLButtonElement; said: string; key: K }[] = []
  private blanks: HTMLElement[] = []
  /** `press` is told whether a key did it, which is no finger that may only have wanted to look. With `named`, what each is called is written beside its picture. `across` is how many stand beside each other in a grid. */
  constructor(private where: HTMLElement, private press: (key: K, keyed: boolean) => void, private named = false, readonly across = 1) {
    where.style.setProperty('--across', String(across))
  }

  /** In a grid the last row is filled up with empty slots, and so are all rows up to `rows`. */
  fill(cells: readonly Cell<K>[], chosen: K | null, rows = 0) {
    while (this.all.length > cells.length) this.all.pop()!.button.remove()
    cells.forEach((cell, i) => {
      if (!this.all[i]) {
        const tile = { button: el('button', { type: 'button', className: 'tile' }), said: '', key: cell.key }
        tile.button.onclick = (e) => this.press(tile.key, e.detail === 0)
        this.where.insertBefore(tile.button, this.blanks[0] ?? null)
        this.all[i] = tile
      }
      const tile = this.all[i], b = tile.button
      const on = cell.key === chosen
      tile.key = cell.key
      const said = JSON.stringify([cell, on])
      if (said === tile.said) return
      tile.said = said
      const { face, name, temper, marks = [], count, look } = cell
      b.className = ['tile', ...marks, ...(look ? [look] : [])].join(' ')
      b.tabIndex = on ? 0 : -1
      b.setAttribute('aria-pressed', String(on))
      b.ariaLabel = [name, temper && `temper ${temper}`, count, ...marks.map((m) => MARKS[m])].filter(Boolean).join(', ')
      b.replaceChildren(face ? icon(face) : el('i', { className: 'icon none' }), ...(this.named ? [el('span', { className: 'name', textContent: name })] : []), ...(temper ? [pips(temper)] : []), ...(count ? [el('u', { textContent: count })] : []), ...marks.map((m) => el('em', { className: `mark-${m}` })))
    })
    const blanks = rows && Math.max(rows, Math.ceil(cells.length / this.across)) * this.across - cells.length
    while (this.blanks.length > blanks) this.blanks.pop()!.remove()
    while (this.blanks.length < blanks) { const blank = el('i', { className: 'blank' }); this.where.append(blank); this.blanks.push(blank) }
  }
  /** Puts the browser's focus on one, so that Enter, a screen reader and a finger all mean the same thing, and brings it into sight. False if it is not here. */
  focus(key: K) {
    const b = this.all.find((t) => t.key === key)?.button
    b?.focus({ preventScroll: true })
    b?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return !!b
  }
}

/** Says what a button does, with `more` after it, or takes it away. One that can't be used can still be reached, and says why. */
export function label(where: HTMLElement, text: string | null, on = true, ...more: (Node | string)[]) {
  where.hidden = text === null
  where.ariaDisabled = String(!on)
  where.querySelector('span')!.replaceChildren(text ?? '', ...more)
}
