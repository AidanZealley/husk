import type { Button, Pad } from './pad'

export type Way = 'up' | 'down' | 'left' | 'right'
/** Milliseconds a direction is held before it repeats, and between repeats. */
const [DELAY, REPEAT] = [350, 90]

/**
 * Where one step leads, by counting: up and down a column or a row, left and right one thing. The columns come first, and right of the last is the first
 * grid, which is `across` wide. Two grids are gone through as one. Where nothing is that way it stays.
 */
export function onward<K>(at: K, way: Way, columns: readonly (readonly K[])[], grids: readonly (readonly K[])[], across: number): K {
  const on = (row: number, i: number) => { const column = columns[i]; return column ? column[Math.min(row, column.length - 1)] : at }
  const i = columns.findIndex((c) => c.includes(at))
  if (i >= 0) {
    const row = columns[i].indexOf(at)
    if (way === 'up' || way === 'down') return columns[i][row + (way === 'down' ? 1 : -1)] ?? at
    if (way === 'left' || columns[i + 1]) return on(row, i + (way === 'left' ? -1 : 1))
    return grids[0]?.[Math.min(row, Math.ceil(grids[0].length / across) - 1) * across] ?? at
  }
  const g = grids.findIndex((all) => all.includes(at)), all = grids[g] ?? []
  const n = all.indexOf(at), last = all.length - 1
  const rowOf = (k: number) => Math.floor(k / across)
  if (way === 'left') return n % across ? all[n - 1] : on(rowOf(n), columns.length - 1)
  if (way === 'right') return n % across === across - 1 ? at : all[n + 1] ?? at
  if (way === 'up') { const above = grids[g - 1]; return all[n - across] ?? above?.[Math.min(above.length - 1, rowOf(above.length - 1) * across + n)] ?? at }
  // The last row may be short, and still has to be reached from every column.
  return all[n + across] ?? (rowOf(n) < rowOf(last) ? all[last] : grids[g + 1]?.[Math.min(grids[g + 1].length - 1, n % across)]) ?? at
}

function pushed(pad: Pad): Way | null {
  for (const way of ['up', 'down', 'left', 'right'] as const) if (pad.held(way)) return way
  const { x, y } = pad.move
  if (Math.hypot(x, y) < 0.5) return null
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'
}

/** Lets a controller work the page's own buttons, sliders and lists, by moving the browser's focus between them. */
export class Menu {
  private way: Way | null = null
  private next = 0

  /** Which way to go this frame, if any. A direction that is held repeats. Call every frame, so that one still held when a screen opens does not count: nothing is `open` before that. */
  heading(pad: Pad, now: number, open: boolean): Way | null {
    const way = pushed(pad)
    const fresh = way !== this.way
    this.way = way
    if (!open) this.next = Infinity
    if (!open || !way || (!fresh && now < this.next)) return null
    this.next = now + (fresh ? DELAY : REPEAT)
    return way
  }
  /** Whether a direction is held, also between its repeats. */
  get steering() { return !!this.way }
  /** Works a panel with what the controller does this frame. */
  update(panel: HTMLElement, way: Way | null, pressed: Button[]) {
    if (way) this.go(panel, way)
    if (pressed.includes('a')) {
      const at = this.items(panel).find((e) => e === document.activeElement)
      if (at) at.click()
      else this.items(panel)[0]?.focus()
    }
  }

  /** Typing needs a keyboard, and links lead to pages a controller cannot leave, so neither is included. */
  private items(panel: HTMLElement) {
    return [...panel.querySelectorAll<HTMLElement>('button, input, select')].filter((e) => e.checkVisibility())
  }

  go(panel: HTMLElement, way: Way) {
    const items = this.items(panel)
    const at = items.find((e) => e === document.activeElement)
    if (!at) return items[0]?.focus()
    const across = way === 'left' || way === 'right'
    if (across && at instanceof HTMLInputElement) {
      if (way === 'right') at.stepUp()
      else at.stepDown()
      at.dispatchEvent(new Event('input'))
      return
    }
    if (across && at instanceof HTMLSelectElement) {
      const to = at.selectedIndex + (way === 'right' ? 1 : -1)
      if (to < 0 || to >= at.length) return
      at.selectedIndex = to
      at.dispatchEvent(new Event('change'))
      return
    }
    const from = at.getBoundingClientRect()
    let best: HTMLElement | undefined
    let least = Infinity
    for (const e of items) {
      const to = e.getBoundingClientRect()
      const gap = { up: from.top - to.bottom, down: to.top - from.bottom, left: from.left - to.right, right: to.left - from.right }[way]
      const aside = across ? Math.max(to.top - from.bottom, from.top - to.bottom) : Math.max(to.left - from.right, from.left - to.right)
      // Sideways stays in the same row. Up and down may drift, but prefer what is straight ahead.
      if (e === at || gap < -1 || (across && aside >= 0)) continue
      const cost = gap + Math.max(0, aside) * 2
      if (cost < least) [best, least] = [e, cost]
    }
    best?.focus()
  }
}
