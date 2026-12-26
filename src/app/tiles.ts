import type { Material } from '../profile/economy'
import type { Item } from '../profile/items'
import { el } from './page'
import { icon, pips } from './things'

/** What a tile can say besides what it is, and how that is read out. */
const MARKS = {
  new: 'new', stronger: 'stronger than what you wear', ready: 'the smith can temper it', marked: 'marked to dismantle', precious: 'tempered',
} as const
export type Mark = keyof typeof MARKS
export type Cell<K> = { key: K; face: Item | Material | null; name: string; temper?: number; marks?: readonly Mark[] }

/** A row, a column or a grid of buttons, one for each thing. They stay where they are and only change what they say, because a crowd of them is painted at once. */
export class Tiles<K extends string | number> {
  private all: { button: HTMLButtonElement; said: string; key: K }[] = []
  /** `press` is told whether a key did it, which is no finger that may only have wanted to look. With `named`, what each is called is written beside its picture. */
  constructor(private where: HTMLElement, private press: (key: K, keyed: boolean) => void, private named = false) {}

  fill(cells: readonly Cell<K>[], chosen: K | null) {
    while (this.all.length > cells.length) this.all.pop()!.button.remove()
    cells.forEach((cell, i) => {
      if (!this.all[i]) {
        const tile = { button: el('button', { type: 'button', className: 'tile' }), said: '', key: cell.key }
        tile.button.onclick = (e) => this.press(tile.key, e.detail === 0)
        this.where.append(tile.button)
        this.all[i] = tile
      }
      const tile = this.all[i], b = tile.button
      const on = cell.key === chosen
      tile.key = cell.key
      const said = JSON.stringify([cell, on])
      if (said === tile.said) return
      tile.said = said
      const { face, name, temper, marks = [] } = cell
      b.className = ['tile', ...marks].join(' ')
      b.tabIndex = on ? 0 : -1
      b.setAttribute('aria-pressed', String(on))
      b.ariaLabel = [name, temper && `temper ${temper}`, ...marks.map((m) => MARKS[m])].filter(Boolean).join(', ')
      b.replaceChildren(face ? icon(face) : el('i', { className: 'icon none' }), ...(this.named ? [el('span', { className: 'name', textContent: name })] : []), ...(temper ? [pips(temper)] : []), ...marks.map((m) => el('em', { className: `mark-${m}` })))
    })
  }
  /** Puts the browser's focus on one, so that Enter, a screen reader and a finger all mean the same thing, and brings it into sight. False if it is not here. */
  focus(key: K) {
    const b = this.all.find((t) => t.key === key)?.button
    b?.focus({ preventScroll: true })
    b?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    return !!b
  }
  /** How many stand beside each other. */
  get across() { return Math.max(1, getComputedStyle(this.where).gridTemplateColumns.split(' ').length) }
}

/** Says what a button does, or takes it away. One that can't be used can still be reached, and says why. */
export function label(where: HTMLElement, text: string | null, on = true) {
  where.hidden = text === null
  where.ariaDisabled = String(!on)
  where.querySelector('span')!.textContent = text
}
