import { MATERIALS } from '../profile/economy'
import { diveOf, newProfile, type Profile } from '../profile/profile'
import { REGIONS } from '../sim/regions'
import { $, el } from './page'
import type { Kept } from './save'
import { icon } from './things'
import type { Mode } from './ui'

/** The pages of the title and of the pause menu. Both have a first one, and share the last two. `who` is `single` again, to choose whom to bring to a friend. */
export type Page = 'top' | 'single' | 'multi' | 'who' | 'settings' | 'workshop'
/** The saved games, and what can be done with them from here. `play` with null is a new one. */
export type Games = { all(): { saves: Kept[]; room: boolean }; play(slot: number | null, page: Page): void; drop(slot: number): void }

/** Which page is open. Nothing else is kept here, and nobody else sets it. */
export class Front {
  private page: Page = 'top'
  private mode: Mode = 'title'

  constructor(private games: Games) {
    document.body.dataset.page = this.page
    $('#who').onclick = () => this.show('who')
    $('.new-game').onclick = () => this.games.play(null, this.page)
    for (const b of document.querySelectorAll<HTMLElement>('.back')) b.onclick = () => this.back()
    for (const b of document.querySelectorAll<HTMLElement>('[data-open]')) b.onclick = () => this.show(b.dataset.open as Page)
    // One thing stands out at a time, whether a mouse, keys or a controller chose it.
    addEventListener('pointermove', (e) => (e.target as Element).closest?.<HTMLElement>('.menu button')?.focus())
  }
  show(page: Page) {
    document.body.dataset.page = this.page = page
    if (page === 'single' || page === 'who') this.list()
    if (page === 'multi') this.brought()
    this.focus()
  }
  /** One step back, if there is one. */
  back() {
    if (this.page === 'top') return false
    this.show(this.page === 'who' ? 'multi' : 'top')
    return true
  }
  /** The saved games, each with a way to delete it. */
  private list() {
    const { saves, room } = this.games.all()
    const { page } = this
    this.ask(null)
    $('#saves h2').textContent = page === 'who' ? 'Who are you bringing?' : 'Single player'
    $('#games').replaceChildren(
      ...saves.map((k) => {
        const b = card(k)
        b.onclick = () => this.games.play(k.slot, page)
        return el('div', { className: 'row' }, b, el('button', { type: 'button', className: 'drop', textContent: 'Delete', onclick: () => this.ask(k) }))
    }))
    $('.new-game').hidden = !room
  }
  /** Asked twice, because it is a whole game and there is no way to get it back. */
  private ask(about: Kept | null) {
    $('#which').hidden = !!about
    $('#sure').hidden = !about
    if (!about) return
    const shown = card(about)
    shown.disabled = true
    $('#sure .save').replaceWith(shown)
    $('#not').onclick = () => this.show(this.page)
    $('#yes').onclick = () => { this.games.drop(about.slot); this.show(this.page) }
    $('#not').focus()
  }
  /** Whom a friend is going to meet. */
  private brought() {
    const now = this.games.all().saves.find((k) => k.current)
    $('#who').hidden = !now
    if (now) $('#who').replaceChildren(...card(now).childNodes)
  }
  /** A look at the controls or the inventory comes back to the page it was opened from. Playing does not. */
  enter(mode: Mode) {
    this.mode = mode
    if (mode === 'playing' || mode === 'loading') document.body.dataset.page = this.page = 'top'
    else if (mode === 'title' || mode === 'paused') this.focus()
  }
  /** Where the buttons are that a controller moves through. */
  get panel() { return this.page === 'workshop' ? '#workshop' : this.mode === 'title' && this.page !== 'settings' ? '#title' : '#options' }
  /** On the first button, or on the one that says it should be. */
  private focus() {
    const all = [...document.querySelectorAll<HTMLButtonElement>(`${this.panel} button`)].filter((b) => !b.disabled && b.checkVisibility())
    ;(all.find((b) => 'first' in b.dataset) ?? all[0])?.focus()
  }
}

/** Whether nothing has happened to them yet, so that there is no game to go on with. */
export function untouched(p: Profile) {
  const n = newProfile()
  return !diveOf(p) && p.made === n.made && p.open.length === n.open.length && Object.keys(p.known).length === Object.keys(n.known).length && MATERIALS.every((m) => p[m] === 0)
}

/** A saved game as it is known by: where they are, what they wear, how far they have come and when they were last played. */
function card({ profile: p, played, current }: Kept) {
  const at = diveOf(p)?.at
  const worn = Object.values(p.worn).filter((t) => t !== null)
  const skills = Object.keys(p.known).length
  const facts = [`Temper ${Math.max(...worn.map((t) => t.temper))}`, `${skills} ${skills === 1 ? 'skill' : 'skills'}`, ...when(played)]
  const b = el('button', { type: 'button', className: 'save' },
    el('strong', { textContent: at ? `${REGIONS[at.region].name}, floor ${at.floor + 1}` : 'The Nexus' }), el('i', { className: 'set' }, ...worn.map((t) => icon(t.kind))),
    el('span', { textContent: facts.join(' · ') }))
  if (current) b.setAttribute('aria-current', 'true')
  return b
}
/** Today, yesterday or a date. Nothing for one from before that was kept. */
function when(at: number): string[] {
  if (!at) return []
  const day = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()
  const ago = Math.round((day(new Date()) - day(new Date(at))) / 864e5)
  return [ago <= 0 ? 'Today' : ago === 1 ? 'Yesterday' : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })]
}
