import { MATERIALS } from '../profile/economy'
import { diveOf, newProfile, type Profile } from '../profile/profile'
import { placeOf } from '../sim/dive'
import { REGION_IDS, REGIONS } from '../sim/regions'
import { $, el } from './page'
import { icon } from './things'
import type { Mode } from './ui'

/** The pages of the title and of the pause menu. Both have a first one, and share the last two. */
export type Page = 'top' | 'single' | 'multi' | 'settings' | 'workshop'

/** Which page is open. Nothing else is kept here, and nobody else sets it. */
export class Front {
  private page: Page = 'top'
  private mode: Mode = 'title'

  constructor() {
    document.body.dataset.page = this.page
    for (const b of document.querySelectorAll<HTMLElement>('[data-open]')) b.onclick = () => this.show(b.dataset.open as Page)
    // One thing stands out at a time, whether a mouse, keys or a controller chose it.
    for (const b of document.querySelectorAll<HTMLElement>('.menu button')) b.onpointermove = () => b.focus()
  }
  show(page: Page) {
    document.body.dataset.page = this.page = page
    this.focus()
  }
  /** One step back, if there is one. */
  back() {
    if (this.page === 'top') return false
    this.show('top')
    return true
  }
  /** A look at the controls or the inventory comes back to the page it was opened from. Playing does not. */
  enter(mode: Mode) {
    this.mode = mode
    if (mode === 'playing' || mode === 'loading') document.body.dataset.page = this.page = 'top'
    else if (mode === 'title' || mode === 'paused') this.focus()
  }
  /** Where the buttons are that a controller moves through. */
  get panel() { return this.page === 'workshop' ? '#workshop' : this.mode === 'title' && this.page !== 'settings' ? '#title' : '#options' }
  private focus() { [...document.querySelectorAll<HTMLButtonElement>(`${this.panel} button`)].find((b) => !b.disabled && b.checkVisibility())?.focus() }
}

/** Whether nothing has happened to them yet, so that there is no game to go on with. */
export function untouched(p: Profile) {
  const n = newProfile()
  return !diveOf(p) && p.made === n.made && p.open.length === n.open.length && Object.keys(p.known).length === Object.keys(n.known).length && MATERIALS.every((m) => p[m] === 0)
}

/** The saved game: where they are, what they wear and how far they have come. */
export function saved(p: Profile) {
  const at = diveOf(p)?.at
  const worn = Object.values(p.worn).filter((t) => t !== null)
  const best = Math.max(...worn.map((t) => t.temper))
  const fact = (name: string, value: string) => [el('dt', { textContent: name }), el('dd', { textContent: value })]
  const where = !at ? 'The Nexus' : `${REGIONS[at.region].name}, floor ${at.floor + 1}`
  const box = $('.saved')
  box.dataset.at = at ? placeOf(at).id : 'home'
  box.replaceChildren(
    el('strong', { textContent: where }),
    el('div', {}, ...worn.map((t) => icon(t.kind))),
    el('dl', {}, ...fact('Regions', `${p.open.length} of ${REGION_IDS.length}`), ...fact('Best temper', String(best)), ...fact('Skills', String(Object.keys(p.known).length)), ...fact('Trophies', String(p.trophies))))
}
