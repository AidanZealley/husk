import { TEMPER } from '../render/temper'
import { COPIED, isArm, type Item, kindOf, MATERIALS, nameOf, placeOf, say } from '../profile/items'
import { canPay, type Find, gainOf, type Profile, type ProfileEvent, shownIn, sparesOf } from '../profile/profile'
import { type Offer, offersOf } from '../profile/trade'
import { icon, purse } from './bag'
import { $, el } from './page'

/**
 * The trader: what is for sale, and what spare copies fetch. It holds only what has just been bought and what is being asked. What is
 * for sale lives in the profile, and every press sends the profile an event.
 */
export class Trade {
  private profile!: Profile
  /** The last thing bought, tried on until the hero leaves. */
  private bought: Item | null = null
  /** The spare that is about to be handed over, if the player says yes. */
  private asking: string | null = null

  /** `cheer` is told when some gear was bought, for the show and the sound of it. */
  constructor(private send: (e: ProfileEvent) => Profile, private cheer: () => void) {}

  /** What the hero has on: what was just bought, or the piece on offer. */
  get trying(): Item | null {
    if (this.bought) return this.bought
    const piece = offersOf(this.profile).find((o) => o.gives.kind === 'piece')
    return piece?.gives.kind === 'piece' ? piece.gives.item : null
  }

  open(profile: Profile) {
    this.profile = profile
    this.bought = this.asking = null
    this.paint()
    const [first] = $('#trade').querySelectorAll<HTMLElement>('.offer button:not([aria-disabled=true])')
    ;(first ?? $('#trade .leave')).focus()
  }

  hole() {
    return $('#trade .hole').getBoundingClientRect()
  }

  /** Answers a question with no, and says whether there was one. */
  back() {
    if (!this.asking) return false
    this.ask(null)
    return true
  }

  private buy(offer: Offer) {
    const before = this.profile
    this.profile = this.send({ type: 'buy', id: offer.id })
    if (this.profile === before) return this.paint()
    const { gives } = offer
    if (gives.kind !== 'swap') {
      this.bought = gives.item
      const [from, to] = [before.owned[gives.item] ?? 0, this.profile.owned[gives.item]]
      const words = el('p', { className: 'forged' }, el('strong', { textContent: from ? `Temper ${to}` : 'New' }), el('span', { textContent: `${nameOf(gives.item)}, ${kindOf(gives.item).toLowerCase()}` }))
      $('#trade .hole').replaceChildren(words)
      words.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: 3400, easing: 'ease-out' }).onfinish = () => words.remove()
      this.cheer()
    }
    this.paint()
    const next = $('#trade').querySelector<HTMLElement>('[data-key=wear]') ?? $('#trade .leave')
    next.focus()
  }

  private ask(id: string | null) {
    const was = this.asking
    this.asking = id
    this.paint()
    // The safe answer has the focus, so a press too many never gives anything away.
    const at = id ? '[data-key=no]' : `[data-key="${was}"]`
    ;($('#trade').querySelector<HTMLElement>(at) ?? $('#trade .leave')).focus()
  }

  private paint() {
    const p = this.profile
    $('#trade .purse').replaceChildren(...purse(p))
    const offers = offersOf(p)
    const [item] = [this.bought]
    const worn = item && shownIn(p, placeOf(item)) === item
    $('#trade .side').replaceChildren(
      ...(item ? [el('section', { className: 'offer bought' }, icon(item), el('div', {}, el('h2', { textContent: nameOf(item) }), el('p', { textContent: `${kindOf(item)}, temper ${p.owned[item]}. It is yours.` })),
        this.button('wear', worn ? (isArm(item) ? 'In hand' : 'Showing') : isArm(item) ? 'Take in hand' : 'Wear it', !worn, () => { this.profile = this.send({ type: 'show', items: [item] }); this.paint(); $('#trade .leave').focus() }))] : []),
      el('h2', { textContent: 'For sale' }),
      ...offers.map((o) => this.offer(o)),
      ...(offers.length ? [] : [el('p', { textContent: 'Everything is sold.' })]),
      el('p', { className: 'dim', textContent: 'New wares after your next dive.' }),
      el('h2', { textContent: 'Your spares' }),
      ...this.spares())
  }

  private button(key: string, text: string, on: boolean, press: () => void, ...more: Node[]) {
    // Off, it still takes the focus, so that a controller can reach it and read why.
    const b = el('button', { type: 'button', onclick: () => { if (on) press() } }, text, ...more)
    b.dataset.key = key
    b.ariaDisabled = String(!on)
    return b
  }

  private offer(o: Offer) {
    const { gives, cost } = o
    const p = this.profile
    const [face, name, text] = gives.kind === 'piece' ? [icon(gives.item), nameOf(gives.item), `${kindOf(gives.item)}. You don't have it yet. The hero is trying it on.`]
      : gives.kind === 'sealed' ? [el('i', { className: 'icon sealed', textContent: '?' }), 'Sealed find', `${gives.holds}, ${TEMPER[gives.temper].name.toLowerCase()} to temper ${gives.temper}. Which one, you see once it is yours.`]
      : [icon(MATERIALS.find((m) => m in gives.stuff)!), say(gives.stuff), 'One material for the other.']
    const short = MATERIALS.filter((m) => p[m] < (cost[m] ?? 0)).map((m) => say({ [m]: cost[m]! - p[m] }))
    return el('section', { className: 'offer' }, face, el('div', {}, el('h2', { textContent: name }), el('p', { textContent: short.length ? `${text} You need ${short.join(' and ')} more.` : text })),
      this.button(o.id, gives.kind === 'swap' ? 'Swap' : 'Buy', canPay(p, cost), () => this.buy(o), el('small', { textContent: `for ${say(cost)}` })))
  }

  private spares() {
    const p = this.profile
    const spares = sparesOf(p)
    if (!spares.length) return [el('p', { className: 'dim', textContent: `None. Loose copies turn up here once yours is temper ${COPIED}, which is as far as copies can take it. Nothing you own or wear is ever asked for.` })]
    return spares.map((find: Find) => {
      const { ore } = gainOf({ ...p, bag: [] }, find)
      const { item, id } = find
      const asked = this.asking === id
      return el('section', { className: `offer ${asked ? 'asked' : ''}` }, icon(item),
        el('div', {}, el('h2', { textContent: asked ? 'Give it away?' : nameOf(item) }), el('p', { textContent: asked ? `This loose ${kindOf(item).toLowerCase()} is gone for good. Your own stays yours, at temper ${p.owned[item]}.` : `${kindOf(item)}, a loose copy. Yours is temper ${p.owned[item]}.` })),
        ...(asked
          ? [this.button('no', 'Keep it', true, () => this.ask(null)), this.button('yes', `Give for ${ore} ore`, true, () => { this.profile = this.send({ type: 'keep', ids: [id] }); this.ask(null) })]
          : [this.button(id, 'Trade', true, () => this.ask(id), el('small', { textContent: `for ${ore} ore` }))]))
    })
  }
}
