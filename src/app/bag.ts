import { cellOf, SHEET } from '../render/icons'
import { entry, type KnightId, KNIGHTS, TIERS } from '../render/gear/catalogue'
import { TOP } from '../render/gear/look'
import { armourOf, armsOwnable, BARE, damageOf, DEPTHS, GIFTS, ideaOf, isArm, type Item, kindOf, nameOf, PLACE_NAMES, piecesOf, placeOf, takenWith } from '../profile/items'
import { armour, countOf, type Find, isWhole, might, ownedOf, type Profile, type ProfileEvent, shownIn } from '../profile/profile'
import { TROVES } from '../sim/loot'
import { $, el } from './page'

type Tab = KnightId | 'arms'
/** The thing being looked at. With an id it is that find in the bag, and without one the kind that is owned, or could be. */
type Chosen = { item: Item; id?: string }

export function icon(item: Item) {
  const i = el('i', { className: 'icon' })
  const [x, y] = cellOf(item)
  i.style.setProperty('--x', String(x))
  i.style.setProperty('--y', String(y))
  return i
}
/** What picking something up means: a first one, a step up in temper, or nothing. */
export const newsOf = (count: number) => (count === 1 ? 'New' : count > TOP ? 'Full' : '+1')
/** A name that says what it is, where there is no room for two. */
export const plainly = (item: Item) => (isArm(item) ? nameOf(item) : kindOf(item))

const tabOf = (item: Item): Tab => (isArm(item) ? 'arms' : KNIGHTS.find((set) => item.endsWith(`/${set}`))!)
const percent = (k: number) => `${Math.round(k * 100)}%`
const [MAIN, CHOSEN] = ['[data-key="main"]:enabled', '[aria-pressed=true]']
const FINDABLE = new Set<string>(Object.values(TROVES).flat())

/**
 * The bag: what was found, and everything owned, with a tab for each set. It holds only what is being looked at. What is owned lives in
 * the profile, and every press sends the profile an event.
 */
export class Bag {
  private tab: Tab = 'leather'
  private at: Chosen | null = null
  /** What the last press raised, lit up once. */
  private raised: string[] = []
  private profile!: Profile

  constructor(private send: (e: ProfileEvent) => Profile) {
    document.documentElement.style.setProperty('--icons', `url(${SHEET.url})`)
    document.documentElement.style.setProperty('--columns', String(SHEET.columns))
    // Whoever last used buttons needs to see where they are, and a pointer shows that itself.
    addEventListener('pointerdown', () => document.body.classList.remove('by-buttons'))
  }

  /** The thing tried on, if it can be. Something not found yet only has an outline. */
  get trying() {
    return this.at && (this.at.id || this.owned(this.at.item)) ? this.at.item : null
  }

  /** Opens on the first thing found, if there is any. */
  open(profile: Profile) {
    this.profile = profile
    const [first] = profile.bag
    if (first) this.look({ item: first.item, id: first.id })
    else { this.at = null; this.paint() }
    this.focus(MAIN, CHOSEN)
  }

  /** The part of the window left free for the hero. */
  hole() {
    return $('#hole').getBoundingClientRect()
  }

  /** Moves to the nearest button that way, as seen on the screen. */
  move(dx: number, dy: number) {
    document.body.classList.add('by-buttons')
    const from = document.activeElement
    if (!from || !$('#bag').contains(from)) return this.focus(MAIN, CHOSEN)
    const middle = (e: Element) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] }
    const [x, y] = middle(from)
    const [next] = [...$('#bag').querySelectorAll<HTMLElement>('button:enabled')].flatMap((b) => {
      const [ox, oy] = [middle(b)[0] - x, middle(b)[1] - y]
      const along = ox * dx + oy * dy
      return along > 4 ? [{ b, far: along + 2.5 * Math.abs(ox * dy - oy * dx) }] : []
    }).sort((a, b) => a.far - b.far)
    next?.b.focus()
  }

  press() {
    document.body.classList.add('by-buttons')
    const on = document.activeElement
    if (on instanceof HTMLElement && $('#bag').contains(on)) on.click()
  }

  /** To the tab before or after. */
  turn(by: number) {
    const all: Tab[] = [...KNIGHTS, 'arms']
    this.pick(all[(all.indexOf(this.tab) + by + all.length) % all.length])
  }

  private pick(tab: Tab) {
    this.tab = tab
    this.at = null
    this.paint()
  }
  private look(at: Chosen) {
    this.at = at
    this.tab = tabOf(at.item)
    this.paint()
  }
  private do(e: ProfileEvent) {
    const before = this.profile
    this.profile = this.send(e)
    this.raised = Object.keys(this.profile.owned).filter((k) => this.profile.owned[k] !== before.owned[k])
    // Once kept, it is looked at where it went.
    if (this.at?.id && !this.profile.bag.some((f) => f.id === this.at!.id)) this.at = { item: this.at.item }
    this.paint()
  }
  private owned(item: Item) {
    return item === BARE || !!this.profile.owned[item]
  }
  /** Gives focus to the first of these that is there. */
  private focus(...wheres: string[]) {
    for (const where of wheres) {
      const e = $('#bag').querySelector<HTMLElement>(where)
      if (e) return e.focus({ preventScroll: true })
    }
  }

  // ---------------------------------------------------------------- the page, made again after every press

  private paint() {
    const places: Item[] = this.tab !== 'arms' ? [...piecesOf(this.tab), ...(entry(this.tab).noCloak ? [BARE] : [])] : [...armsOwnable('weapon'), ...armsOwnable('gun')]
    const half = Math.ceil(places.length / 2)
    const side = $('#side')
    const { scrollTop } = side
    const on = $('#bag').contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined
    $('#left-side').replaceChildren(...places.slice(0, half).map((item) => this.socket(item)))
    $('#right-side').replaceChildren(...places.slice(half).map((item) => this.socket(item)))
    $('#tabs').replaceChildren(...this.tabs())
    side.replaceChildren(this.strength(), this.heading(), this.loose(), this.details())
    side.scrollTop = scrollTop
    this.raised = []
    // The button pressed is gone, or may now say something else, so focus goes to what stands in its place.
    if (on === undefined) return
    this.focus(`[data-key="${on}"]:enabled`, MAIN, CHOSEN)
  }

  private button(key: string, props: Parameters<typeof el<'button'>>[1], ...kids: (Node | string)[]) {
    const b = el('button', { type: 'button', ...props }, ...kids)
    b.dataset.key = key
    return b
  }

  /** One place in a set or on the wall of weapons. It is filled, or still to be found. */
  private socket(item: Item) {
    const level = this.profile.owned[item]
    const showing = shownIn(this.profile, placeOf(item)) === item
    const b = this.button(item, { className: `tile ${this.owned(item) ? '' : 'unknown'} ${this.raised.includes(item) ? 'raised' : ''}`, onclick: () => this.look({ item }) }, ...(item === BARE ? [] : [icon(item)]))
    if (level) b.append(el('span', { className: 'pips' }, ...Array.from({ length: level }, () => el('b'))))
    b.setAttribute('aria-pressed', String(this.at?.item === item && !this.at.id))
    b.setAttribute('aria-label', `${this.owned(item) ? nameOf(item) : 'Not found yet'}, ${kindOf(item)}${level ? `, temper ${level}` : ''}${showing ? (isArm(item) ? ', in hand' : ', showing') : ''}`)
    return el('div', { className: `socket ${showing ? 'on' : ''}` }, b, el('small', { textContent: isArm(item) ? kindOf(item) : PLACE_NAMES[placeOf(item)] }))
  }

  private tabs() {
    const tab = (t: Tab, name: string, face: Item) => {
      const b = this.button(`tab:${t}`, { className: 'tile', onclick: () => this.pick(t) }, icon(face))
      if (t !== 'arms' && !ownedOf(this.profile, piecesOf(t)).length) b.classList.add('unknown')
      const fresh = this.profile.bag.some((f) => tabOf(f.item) === t)
      if (fresh) b.append(el('em'))
      b.setAttribute('aria-pressed', String(t === this.tab))
      b.setAttribute('aria-label', `${name}${fresh ? ', something new' : ''}`)
      return b
    }
    const sets = TIERS.map((tier) => {
      const set = KNIGHTS.find((id) => entry(id).rung?.tier === tier)
      return set ? tab(set, entry(set).name, `helm/${set}`) : el('span', { className: 'tile bare', textContent: String(tier) })
    })
    return [...sets, tab('arms', 'Weapons', shownIn(this.profile, 'weapon'))]
  }

  private strength() {
    const now = might(this.profile)
    const next = DEPTHS.find((d) => d.needs > now)
    const bar = el('div', { className: 'might' },
      el('p', {}, el('strong', { textContent: `${now} might` }), next ? `${next.name} asks for ${next.needs}. Not built yet.` : ''),
      el('div', {}, el('b')),
      el('p', { textContent: `Armour ${armour(this.profile)}. Blows hurt ${percent(1 - takenWith(armour(this.profile)))} less.` }))
    bar.style.setProperty('--full', String(next ? now / next.needs : 1))
    return bar
  }

  private heading() {
    if (this.tab === 'arms') return el('section', { className: 'set' }, el('h2', { textContent: 'Weapons' }), el('p', { textContent: 'Any sword goes with any gun, and with any armour.' }))
    const set = this.tab
    const pieces = piecesOf(set)
    const own = ownedOf(this.profile, pieces)
    const all = isWhole(this.profile, set)
    const { text, gives } = GIFTS[set]
    const buttons: HTMLButtonElement[] = []
    if (all && gives) {
      const b = this.button('gift', { textContent: this.profile.gift === set ? 'Gift in use' : 'Use this gift', onclick: () => this.do({ type: 'gift', set }) })
      b.disabled = this.profile.gift === set
      buttons.push(b)
    }
    // A set without a cloak looks whole only over a bare back.
    const show = [...own, ...(entry(set).noCloak ? [BARE] : [])]
    if (own.length && show.some((item) => shownIn(this.profile, placeOf(item)) !== item))
      buttons.push(this.button('show all', { textContent: all ? 'Show whole set' : 'Show all of these', onclick: () => this.do({ type: 'show', items: show }) }))
    return el('section', { className: 'set' },
      el('h2', { textContent: entry(set).name }, el('small', { textContent: ` ${own.length} of ${pieces.length}${own.length ? `, armour ${armour(this.profile, pieces)}` : ''}` })),
      el('p', { className: all && gives ? 'better' : '', textContent: `${all ? text : `Whole set: ${text[0].toLowerCase()}${text.slice(1)}`}${gives ? '' : ' (not made yet)'}` }),
      ...(buttons.length ? [el('div', { className: 'choice' }, ...buttons)] : []))
  }

  private loose() {
    const { bag } = this.profile
    const things = bag.map((find: Find) => {
      const { item, id } = find
      const tag = newsOf(countOf(this.profile, find))
      const b = this.button(id, { className: 'tile', onclick: () => this.look({ item, id }) }, icon(item), el('span', { className: 'tag', textContent: tag }))
      b.setAttribute('aria-pressed', String(this.at?.id === id))
      b.setAttribute('aria-label', `In the bag: ${nameOf(item)}, ${kindOf(item)}, ${tag === 'New' ? 'new' : 'a copy'}`)
      return b
    })
    return el('section', {},
      el('div', { className: 'top' }, el('h2', { textContent: things.length ? 'Found, and not kept yet' : 'Nothing new' }),
        ...(things.length ? [this.button('keep all', { textContent: 'Keep all', onclick: () => this.do({ type: 'keep', ids: bag.map((f) => f.id) }) })] : [])),
      el('div', { className: 'grid' }, ...things, ...Array.from({ length: Math.max(0, 12 - things.length) }, () => el('span', { className: 'tile bare' }))))
  }

  private details() {
    const box = (...kids: Node[]) => el('section', { className: 'details' }, ...kids)
    if (!this.at) return box(el('p', { textContent: 'Everything you keep counts at once, whatever you show. Pick a piece to try it on.' }))
    const { item, id } = this.at
    const level = this.profile.owned[item] ?? 0
    if (!id && !this.owned(item)) return box(el('h2', { textContent: 'Not found yet' }), el('p', { textContent: `${kindOf(item)}. ${FINDABLE.has(item) ? 'It can turn up on the first dive.' : 'Nowhere has it yet.'}` }))
    const next = id ? Math.min(TOP, level + 1) : level
    const worth = (n: number) => (isArm(item) ? Math.round((damageOf(n as 1) - 1) * 100) : armourOf(item, n as 1))
    const showing = shownIn(this.profile, placeOf(item)) === item
    const main = id
      ? this.button('main', { textContent: !level ? 'Keep' : level < TOP ? `Merge to temper ${next}` : 'Put away', onclick: () => this.do({ type: 'keep', ids: [id] }) })
      : this.button('main', { textContent: isArm(item) ? (showing ? 'In hand' : 'Take in hand') : showing ? 'Showing' : 'Show this', onclick: () => this.do({ type: 'show', items: [item] }) })
    main.classList.add('main')
    main.disabled = !id && showing
    const numbers = el('p', { textContent: item === BARE ? '' : isArm(item) ? `Damage +${worth(next)}% ` : `Armour ${worth(next)} ` })
    if (id && level < TOP && worth(next) > (level ? worth(level) : 0)) numbers.append(el('span', { className: 'better', textContent: `+${worth(next) - (level ? worth(level) : 0)}` }))
    if (id && level === TOP) numbers.append(`Already at temper ${TOP}, so it adds nothing.`)
    return box(el('h2', { textContent: nameOf(item) }), el('p', { className: 'kind', textContent: `${kindOf(item)}${level ? `, temper ${level}` : ''}` }), numbers,
      ...(ideaOf(item) ? [el('p', { textContent: ideaOf(item) })] : []), el('div', { className: 'choice' }, main))
  }
}
