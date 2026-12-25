import { cellOf, SHEET } from '../render/icons'
import { entry, type KnightId, KNIGHTS, TIERS } from '../render/gear/catalogue'
import { GATHER, TEMPER, TOP } from '../render/temper'
import { armsOwnable, bareOf, COPIED, damageOf, GIFTS, HEART, heldFor, ideaOf, isArm, isBare, type Item, kindOf, type Material, MATERIALS, nameOf, PLACE_NAMES, PLACES, piecesOf, placeOf, say, type Shown, takenWith, wordFor, worthOf } from '../profile/items'
import { armour, canMakeHeart, canPay, equipped, type Find, type Gain, gainOf, giftOf, heldIn, isHome, isWhole, nextTemper, ownedOf, type Profile, type ProfileEvent, shownIn, tempered } from '../profile/profile'
import { readyFor, warningOf } from '../profile/ready'
import { TROVES } from '../sim/loot'
import { REGION_IDS, type RegionId, REGIONS } from '../sim/regions'
import type { Tune } from '../sim/tune'
import { $, el } from './page'

type Tab = KnightId | 'arms'
/** The thing being looked at. With an id it is that find in the bag, and without one the kind that is owned, or could be. */
type Chosen = { item: Shown; id?: string }

export function icon(item: Item | Material) {
  const i = el('i', { className: 'icon' })
  const [x, y] = cellOf(item)
  i.style.setProperty('--x', String(x))
  i.style.setProperty('--y', String(y))
  return i
}
/** What picking something up means: a first one, steps up in temper, or ore once it melts. */
export const newsOf = ({ from, to, ore }: Gain) => (!from ? 'New' : to === from ? `${ore} ore` : `+${to - from}`)
/** What there is of each material, as a picture and a number. Hearts only show once there is one. */
export const purse = (p: Profile) => MATERIALS.filter((m) => m !== 'hearts' || p[m]).map((m) => el('span', {}, icon(m), el('b', { textContent: String(p[m]) }), wordFor(m, p[m])))
const pips = (level: number) => el('span', { className: 'pips' }, ...Array.from({ length: level }, () => el('b')))
/** A name that says what it is, where there is no room for two. */
export const plainly = (item: Item) => (isArm(item) ? nameOf(item) : kindOf(item))

const tabOf = (item: string): Tab => (isArm(item) ? 'arms' : KNIGHTS.find((set) => item.endsWith(`/${set}`))!)
const percent = (k: number) => `${Math.round(k * 100)}%`
const [MAIN, CHOSEN] = ['[data-key="main"]', '[aria-pressed=true]']
/** The region where something turns up, if there is one. */
const foundIn = (item: Item): RegionId | undefined => REGION_IDS.find((id) => Object.values(REGIONS[id].troves).some((trove) => (TROVES[trove] as readonly string[]).includes(item)))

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

  /** `cheer` is told when something has been tempered, and whether that was the last step, for the show and the sound of it. */
  constructor(private send: (e: ProfileEvent) => Profile, private cheer: (top: boolean) => void, private tune: () => Tune) {
    document.documentElement.style.setProperty('--icons', `url(${SHEET.url})`)
    document.documentElement.style.setProperty('--columns', String(SHEET.columns))
  }

  /** The thing tried on, if it can be. Something not found yet only has an outline. */
  get trying() {
    return this.at && !isBare(this.at.item) && (this.at.id || this.owned(this.at.item)) ? this.at.item : null
  }

  /** Opens on the first thing found, if there is any. With the smith it opens on something worn that can be tempered now, and otherwise on the weapon. */
  open(profile: Profile, smith = false) {
    this.profile = profile
    $('#bag h1').textContent = smith ? 'The smith' : 'Bag'
    if (smith) {
      const worn = PLACES.map((place) => shownIn(profile, place)).filter((item) => !isBare(item))
      this.look({ item: worn.filter((item) => this.ready(item)).sort((a, b) => profile.owned[a] - profile.owned[b] || Number(isArm(b)) - Number(isArm(a)))[0] ?? heldIn(profile, 'weapon') })
      return this.focus('[data-key="temper"]', MAIN)
    }
    const [first] = profile.bag
    if (first) this.look({ item: first.item, id: first.id })
    else { this.at = null; this.paint() }
    this.focus(MAIN, CHOSEN)
  }

  /** The part of the window left free for the hero. */
  hole() {
    return $('#hole').getBoundingClientRect()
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
    if (e.type === 'temper' && this.profile !== before) this.forged(e.item, equipped(this.profile).look.level > equipped(before).look.level)
  }
  private owned(item: Shown) {
    return isBare(item) || !!this.profile.owned[item]
  }
  /** Gives focus to the first of these that is there. */
  private focus(...wheres: string[]) {
    for (const where of wheres) {
      const e = $('#bag').querySelector<HTMLElement>(where)
      if (e) return e.focus({ preventScroll: true })
    }
  }

  /** Says what was just made better, large, over the hero wearing it. */
  private forged(item: Item, turned: boolean) {
    const level = this.profile.owned[item]
    const top = level === TOP
    const words = el('p', { className: `forged ${top ? 'last' : ''}` }, el('strong', { textContent: turned || top ? TEMPER[top ? level : equipped(this.profile).look.level].name : `Temper ${level}` }), el('span', { textContent: turned || top ? `${plainly(item)}, temper ${level}` : plainly(item) }))
    $('#hole').replaceChildren(words)
    // The words for the last step come with the light. Nothing waits for them: every button works all the while.
    words.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.8 }, { opacity: 0, transform: 'none' }], { duration: top ? 3600 : 2600, delay: top ? GATHER * 1000 : 0, fill: 'backwards', easing: 'ease-out' }).onfinish = () => words.remove()
    if (top) for (const e of $('#bag').querySelectorAll('header, #tabs, .doll, #side')) e.animate([{ filter: 'none' }, { filter: 'brightness(.3)', offset: 0.2 }, { filter: 'brightness(.3)', offset: 0.55 }, { filter: 'none' }], { duration: 2000, easing: 'ease-in-out' })
    this.cheer(top)
  }

  // ---------------------------------------------------------------- the page, made again after every press

  private paint() {
    const places: Shown[] = this.tab !== 'arms' ? [...piecesOf(this.tab), ...(entry(this.tab).noCloak ? [bareOf('cloak')] : [])] : [...armsOwnable('weapon'), ...armsOwnable('gun')]
    const half = Math.ceil(places.length / 2)
    const side = $('#side')
    const { scrollTop } = side
    const on = $('#bag').contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : undefined
    $('#left-side').replaceChildren(...places.slice(0, half).map((item) => this.socket(item)))
    $('#right-side').replaceChildren(...places.slice(half).map((item) => this.socket(item)))
    $('#tabs').replaceChildren(...this.tabs())
    $('#bag .purse').replaceChildren(...purse(this.profile))
    side.replaceChildren(this.strength(), this.heading(), this.loose(), this.details())
    side.scrollTop = scrollTop
    this.raised = []
    // The button pressed is gone, or may now say something else, so focus goes to what stands in its place.
    if (on === undefined) return
    this.focus(`[data-key="${on}"]`, ...(on === 'heart' ? ['[data-key="temper"]'] : []), MAIN, CHOSEN)
  }

  private button(key: string, props: Parameters<typeof el<'button'>>[1], ...kids: (Node | string)[]) {
    const b = el('button', { type: 'button', ...props }, ...kids)
    b.dataset.key = key
    return b
  }

  /** Whether something could be tempered this moment. */
  private ready(item: Shown) {
    const next = isBare(item) ? null : nextTemper(this.profile, item)
    return !!next && isHome(this.profile) && canPay(this.profile, next.cost)
  }

  /** One place in a set or on the wall of weapons. It is filled, or still to be found. */
  private socket(item: Shown) {
    const level = this.profile.owned[item]
    const showing = shownIn(this.profile, placeOf(item)) === item
    const what = isBare(item) ? 'Nothing on the back' : `${this.owned(item) ? nameOf(item) : 'Not found yet'}, ${kindOf(item)}`
    const b = this.button(item, { className: `tile ${this.owned(item) ? '' : 'unknown'} ${this.raised.includes(item) ? 'raised' : ''} ${this.ready(item) ? 'ready' : ''}`, onclick: () => this.look({ item }) }, ...(isBare(item) ? [] : [icon(item)]))
    if (level) b.append(pips(level))
    b.setAttribute('aria-pressed', String(this.at?.item === item && !this.at.id))
    b.setAttribute('aria-label', `${what}${level ? `, temper ${level}` : ''}${showing ? (isArm(item) ? ', in hand' : ', showing') : ''}`)
    return el('div', { className: `socket ${showing ? 'on' : ''}` }, b, el('small', { textContent: !isBare(item) && isArm(item) ? kindOf(item) : PLACE_NAMES[placeOf(item)] }))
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
    const of = (set: KnightId) => tab(set, entry(set).name, `helm/${set}`)
    const sets = TIERS.map((tier) => {
      const set = KNIGHTS.find((id) => entry(id).rung?.tier === tier)
      return set ? of(set) : el('span', { className: 'tile bare', textContent: String(tier) })
    })
    // One that has no place on the ladder yet cannot be found, so only whoever has it for trying out hears of it.
    const loose = KNIGHTS.filter((id) => !entry(id).rung && ownedOf(this.profile, piecesOf(id)).length)
    return [...sets, ...loose.map(of), tab('arms', 'Weapons', heldIn(this.profile, 'weapon'))]
  }

  private strength() {
    const p = this.profile
    const total = armour(p)
    const worn = el('p', { textContent: total ? `Armour ${Number(total.toFixed(1))}. Blows hurt ${percent(1 - takenWith(total))} less.` : 'No armour yet. Blows hurt in full.' })
    const boss = readyFor(p, p.open.at(-1)!, this.tune())
    if (!boss) return el('div', { className: 'readiness' }, worn)
    const bar = el('div', { className: 'readiness' },
      el('p', {}, el('strong', { textContent: `${boss.next ? 'Not ready' : 'Ready'} for ${boss.boss}` })),
      el('div', {}, el('b')),
      el('p', { textContent: `${warningOf(boss)}${boss.next ? ` ${boss.next}.` : ''}` }), worn)
    bar.style.setProperty('--full', String((boss.armour + boss.sword) / 2))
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
      const b = this.button('gift', { textContent: giftOf(this.profile) === set ? 'Gift in use' : 'Use this gift', onclick: () => this.do({ type: 'gift', set }) })
      b.ariaDisabled = String(giftOf(this.profile) === set)
      buttons.push(b)
    }
    // A set without a cloak looks whole only over a bare back.
    const show: Shown[] = [...own, ...(entry(set).noCloak ? [bareOf('cloak')] : [])]
    if (own.length && show.some((item) => shownIn(this.profile, placeOf(item)) !== item))
      buttons.push(this.button('show all', { textContent: all ? 'Show whole set' : 'Show all of these', onclick: () => this.do({ type: 'show', items: show }) }))
    return el('section', { className: 'set' },
      el('h2', { textContent: entry(set).name }, el('small', { textContent: ` ${own.length} of ${pieces.length}` })),
      el('p', { className: all && gives ? 'better' : '', textContent: !text ? 'For trying out. It lends nothing yet.' : `${all ? text : `Whole set: ${text[0].toLowerCase()}${text.slice(1)}`}${gives ? '' : ' (not made yet)'}` }),
      ...(buttons.length ? [el('div', { className: 'choice' }, ...buttons)] : []))
  }

  private loose() {
    const { bag } = this.profile
    const things = bag.map((find: Find) => {
      const { item, id, temper } = find
      const tag = newsOf(gainOf(this.profile, find))
      const b = this.button(id, { className: 'tile', onclick: () => this.look({ item, id }) }, icon(item), el('span', { className: 'tag', textContent: tag }), ...(temper ? [pips(temper)] : []))
      b.setAttribute('aria-pressed', String(this.at?.id === id))
      b.setAttribute('aria-label', `In the bag: ${nameOf(item)}, ${kindOf(item)}, ${tag === 'New' ? 'new' : 'a copy'}${temper ? `, temper ${temper}` : ''}`)
      return b
    })
    return el('section', {},
      el('div', { className: 'top' }, el('h2', { textContent: things.length ? 'Found, and not kept yet' : 'Nothing new' }),
        ...(things.length ? [this.button('keep all', { textContent: 'Keep all', onclick: () => this.do({ type: 'keep', ids: bag.map((f) => f.id) }) })] : [])),
      el('div', { className: 'grid' }, ...things, ...Array.from({ length: Math.max(0, 12 - things.length) }, () => el('span', { className: 'tile bare' }))))
  }

  private details() {
    const box = (...kids: Node[]) => el('section', { className: 'details' }, ...kids)
    if (!this.at) return box(el('p', { textContent: 'The best piece you own for each place protects you, whatever you show. The rest add a little. Pick a piece to try it on.' }))
    const { item, id } = this.at
    if (isBare(item)) return box(el('h2', { textContent: 'Bare back' }), el('div', { className: 'choice' }, this.shows(item)))
    const level = this.profile.owned[item] ?? 0
    const region = foundIn(item)
    if (!id && !this.owned(item)) return box(el('h2', { textContent: 'Not found yet' }), el('p', { textContent: `${kindOf(item)}. ${region ? `It turns up in ${REGIONS[region].name.replace(/^The/, 'the')}.` : 'Nowhere has it yet.'}` }))
    const find = this.profile.bag.find((f) => f.id === id)
    const { temper = 1 } = find ?? {}
    // As if it were kept first, before any other copy in the bag.
    const { to: next, ore } = find ? gainOf({ ...this.profile, bag: [] }, find) : { to: level, ore: 0 }
    const worth = (n: number) => (isArm(item) ? Math.round((damageOf(item, n as 1) - 1) * 100) : worthOf(item, n as 1))
    const main = id
      ? this.button('main', { textContent: !level ? 'Keep' : next > level ? `Merge to temper ${next}` : `Melt into ${ore} ore`, onclick: () => this.do({ type: 'keep', ids: [id] }) })
      : this.shows(item)
    main.classList.add('main')
    const numbers = el('p', { textContent: isArm(item) ? `Damage +${worth(next)}% ` : `Armour ${worth(next)} ` })
    if (id && worth(next) > (level ? worth(level) : 0)) numbers.append(el('span', { className: 'better', textContent: `+${worth(next) - (level ? worth(level) : 0)}` }))
    if (id && next === level) numbers.append(`Yours is temper ${level} already, and copies only help up to ${COPIED}.`)
    return box(el('h2', { textContent: nameOf(item) }), el('p', { className: 'kind', textContent: `${kindOf(item)}${level ? `, temper ${level}` : ''}${id && temper > 1 ? `. This one is temper ${temper}` : ''}` }), numbers,
      ...(ideaOf(item) ? [el('p', { textContent: ideaOf(item) })] : []), ...this.signature(item), ...(id ? [el('div', { className: 'choice' }, main)] : this.forge(item, main)))
  }

  /** The button that puts something on, or bares a place. */
  private shows(item: Shown) {
    const showing = shownIn(this.profile, placeOf(item)) === item
    const b = this.button('main', { className: 'main', textContent: isArm(item) ? (showing ? 'In hand' : 'Take in hand') : showing ? 'Showing' : 'Show this', onclick: () => this.do({ type: 'show', items: [item] }) })
    // Still a stop for the keyboard and controller, so that focus is never dropped. Pressing it changes nothing.
    b.ariaDisabled = String(showing)
    return b
  }

  /** What a weapon does when its button is held. */
  private signature(item: Item) {
    const held = heldFor(item)
    return held ? [el('p', { className: 'held' }, el('strong', { textContent: held.name }), ` Hold to gather, let go. ${held.does}`)] : []
  }

  /** What the next temper of something owned would change and cost, and the button for it beside the one that shows it. */
  private forge(item: Item, main: HTMLButtonElement): HTMLElement[] {
    const p = this.profile
    const level = p.owned[item]
    const next = nextTemper(p, item)
    if (!next) return [el('p', { className: 'dim', textContent: 'As far as anything can be taken.' }), el('div', { className: 'choice' }, main)]
    const { to, cost } = next
    const percent = (n: number) => `${Math.round((n - 1) * 100)}%`
    const gain = isArm(item) ? `damage +${percent(damageOf(item, level))} to +${percent(damageOf(item, to))}` : `armour ${worthOf(item, level)} to ${worthOf(item, to)}`
    const turns = equipped(tempered(p, item), item).look.level > equipped(p, item).look.level
    const ready = this.ready(item)
    const b = this.button('temper', { className: 'temper', onclick: () => { if (ready) this.do({ type: 'temper', item }) } }, `Temper to ${to}`, el('small', { textContent: say(cost) }))
    b.ariaDisabled = String(!ready)
    const short = MATERIALS.filter((m) => p[m] < (cost[m] ?? 0)).map((m) => say({ [m]: cost[m]! - p[m] }))
    const why = ready ? '' : !isHome(p) ? 'Wait until you are home from this dive.' : `You need ${short.join(' and ')} more.`
    // Offered only where a heart is what is missing. It says what it takes before there is enough, because that is something to save for.
    const hearts = !!cost.hearts && p.hearts < cost.hearts
    const make = this.button('heart', { className: 'heart', onclick: () => { if (canMakeHeart(p)) this.do({ type: 'heart' }) } }, 'Make a heart', el('small', { textContent: say(HEART) }))
    make.ariaDisabled = String(!canMakeHeart(p))
    return [
      el('p', { className: 'gains' }, `Temper ${to}: `, el('span', { className: 'better', textContent: `${gain}.` }), turns ? ` All you wear turns ${TEMPER[to].name.toLowerCase()}.` : '', why && ` ${why}`),
      el('div', { className: 'choice' }, b, ...(hearts ? [make] : []), main),
    ]
  }
}
