import { TEMPER } from '../render/temper'
import { FOR_GEAR, MATERIALS, say } from '../profile/economy'
import { isArm, plainly } from '../profile/items'
import { canPay, type Profile, type ProfileEvent, type Thing, thingOf } from '../profile/profile'
import { type Offer, offersOf } from '../profile/trade'
import { $, el } from './page'
import { aside, icon, purse } from './things'

/**
 * The trader: what is for sale. It holds only what has just been bought. What is for sale lives in the profile, and every press sends the
 * profile an event.
 */
export class Trade {
  private profile!: Profile
  /** The last thing bought, tried on until the hero leaves. */
  private bought: Thing | null = null

  /** `cheer` is told when some gear was bought, for the show and the sound of it. */
  constructor(private send: (e: ProfileEvent) => Profile, private cheer: () => void) {}

  /** What the hero has on: what was just bought, or the piece on offer. */
  get trying(): Pick<Thing, 'kind' | 'temper'> | null {
    if (this.bought) return this.bought
    const piece = offersOf(this.profile).find((o) => o.gives.kind === 'piece')
    return piece?.gives.kind === 'piece' ? { kind: piece.gives.item, temper: 1 } : null
  }

  open(profile: Profile) {
    this.profile = profile
    this.bought = null
    this.paint()
    const [first] = $('#trade').querySelectorAll<HTMLElement>('.offer button:not([aria-disabled=true])')
    ;(first ?? $('#trade .leave')).focus()
  }

  hole() {
    return $('#trade .hole').getBoundingClientRect()
  }

  private buy(offer: Offer) {
    const before = this.profile
    this.profile = this.send({ type: 'buy', id: offer.id })
    if (this.profile === before) return this.paint()
    const { gives } = offer
    if (gives.kind !== 'swap') {
      // The newest thing there is.
      this.bought = thingOf(this.profile, before.made)!
      const { temper } = this.bought
      const words = el('p', { className: 'forged' }, el('strong', { textContent: temper > 1 ? `Temper ${temper}` : 'New' }), el('span', { textContent: `${plainly(gives.item)}, ${aside(gives.item)}` }))
      $('#trade .hole').replaceChildren(words)
      words.animate([{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: 3400, easing: 'ease-out' }).onfinish = () => words.remove()
      this.cheer()
    }
    this.paint()
    const next = $('#trade').querySelector<HTMLElement>('[data-key=wear]') ?? $('#trade .leave')
    next.focus()
  }

  private paint() {
    const p = this.profile
    $('#trade .purse').replaceChildren(...purse(p, FOR_GEAR))
    const offers = offersOf(p)
    const { bought } = this
    const worn = bought && !p.carried.some((t) => t.id === bought.id)
    $('#trade .side').replaceChildren(
      ...(bought ? [el('section', { className: 'offer bought' }, icon(bought.kind), el('div', {}, el('h2', { textContent: plainly(bought.kind) }), el('p', { textContent: `${aside(bought.kind)}, temper ${bought.temper}. It is yours.` })),
        this.button('wear', worn ? (isArm(bought.kind) ? 'In hand' : 'Worn') : isArm(bought.kind) ? 'Take in hand' : 'Wear it', !worn, () => { this.profile = this.send({ type: 'equip', id: bought.id }); this.paint(); $('#trade .leave').focus() }))] : []),
      el('h2', { textContent: 'For sale' }),
      ...offers.map((o) => this.offer(o)),
      ...(offers.length ? [] : [el('p', { textContent: 'Everything is sold.' })]),
      el('p', { className: 'dim', textContent: 'New wares after your next dive.' }))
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
    const [face, name, text] = gives.kind === 'piece' ? [icon(gives.item), plainly(gives.item), `${aside(gives.item)}. You don't have it yet. The hero is trying it on.`]
      : gives.kind === 'sealed' ? [el('i', { className: 'icon sealed', textContent: '?' }), 'Sealed find', `${gives.holds}, ${TEMPER[gives.temper].name.toLowerCase()} to temper ${gives.temper}. Which one, you see once it is yours.`]
      : [icon(MATERIALS.find((m) => m in gives.stuff)!), say(gives.stuff), 'One material for the other.']
    const short = MATERIALS.filter((m) => p[m] < (cost[m] ?? 0)).map((m) => say({ [m]: cost[m]! - p[m] }))
    return el('section', { className: 'offer' }, face, el('div', {}, el('h2', { textContent: name }), el('p', { textContent: short.length ? `${text} You need ${short.join(' and ')} more.` : text })),
      this.button(o.id, gives.kind === 'swap' ? 'Swap' : 'Buy', canPay(p, cost), () => this.buy(o), el('small', { textContent: `for ${say(cost)}` })))
  }
}
