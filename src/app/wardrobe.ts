import { entry } from '../render/gear/catalogue'
import { TEMPER } from '../render/temper'
import { bareOf, GIFTS, heldFor, ideaOf, isArm, isBare, type Item, ITEMS, kindOf, nameOf, type Place, PLACE_NAMES, PLACES, piecesOf, placeOf, setOf, type Shown, takenWith } from '../profile/items'
import { armour, equipped, forgeable, giftOf, guardOf, isWhole, ownedOf, type Profile, type ProfileEvent, shownIn, unseen } from '../profile/profile'
import { changes, round, setSoFar } from '../profile/words'
import type { Way } from './menu'
import type { Button } from './pad'
import { $, el } from './page'
import { type Cell, type Mark, Rack } from './rack'
import { plainly } from './things'

/** What the hero could have on their back or anywhere else: all that is owned for a place, and a bare back. */
const ownedFor = (p: Profile, place: Place): Shown[] => [...(place === 'cloak' ? [bareOf('cloak')] : []), ...ownedOf(p, ITEMS.filter((item) => placeOf(item) === place))]
const calls = (item: Shown) => (isBare(item) ? 'Nothing' : plainly(item))

/**
 * The wardrobe answers one question: what am I wearing? It opens anywhere, spends nothing, and holds only what is being looked at. What is worn
 * and owned lives in the profile, which is asked for every frame, because with a friend it can change meanwhile.
 */
export class Wardrobe {
  private profile!: Profile
  private rack = new Rack($('#wardrobe .spine'), $('#wardrobe .shelf'), {
    rows: () => PLACES.map((place) => {
      const item = shownIn(this.profile, place)
      const marks: Mark[] = [...(unseen(this.profile).some((i) => placeOf(i) === place) ? ['new' as const] : []), ...(!isBare(item) && forgeable(this.profile, item) ? ['ready' as const] : [])]
      return { key: place, name: PLACE_NAMES[place], face: isBare(item) ? null : item, holds: isBare(item) && !ownedFor(this.profile, place).some((i) => !isBare(i)) ? 'Nothing found yet' : calls(item), temper: this.profile.owned[item], marks }
    }),
    shelf: (place) => ownedFor(this.profile, place as Place).map((item): Cell => ({ key: item, face: isBare(item) ? null : item, name: calls(item), temper: this.profile.owned[item], marks: this.marks(item) })),
    // What is new in a place is what somebody comes to it for.
    first: (place) => unseen(this.profile).find((item) => placeOf(item) === place) ?? shownIn(this.profile, place as Place),
    moved: (before) => { this.seen(before); this.paint() },
    press: () => this.wear(),
  })

  constructor(private send: (e: ProfileEvent) => Profile) {
    $('#wear').onclick = () => this.wear()
    $('#suit').onclick = () => this.suit()
    $('#gift').onclick = () => this.gift()
  }

  /** What is tried on. */
  get trying(): Shown | null { return (this.rack.at as Shown) || null }

  /** Opens on the first new thing, or on the helm. */
  open(profile: Profile) {
    this.profile = profile
    const [first] = unseen(profile)
    this.rack.close()
    this.rack.choose(first ? placeOf(first) : PLACES[0], first)
  }
  /** What was looked at last has been seen as well. */
  close() {
    this.seen(this.rack.at)
    this.rack.close()
  }
  /** Call every frame. Nothing is done unless something changed. */
  update(profile: Profile) {
    if (profile === this.profile) return
    this.profile = profile
    this.rack.paint()
    this.paint()
  }
  /** The part of the window left free for the hero. */
  hole() { return $('#wardrobe .hole').getBoundingClientRect() }

  go(way: Way) { this.rack.go(way) }
  press(button: Button) {
    if (button === 'a') this.wear()
    if (button === 'x') this.suit()
    if (button === 'y') this.gift()
  }

  private do(e: ProfileEvent) { this.update(this.send(e)) }
  private seen(item: string | null) { if (item) this.do({ type: 'seen', item }) }
  wear() { this.do({ type: 'show', items: [this.rack.at as Shown] }) }
  /** All there is of the set of the piece looked at. A set without a cloak looks whole only over a bare back. */
  suit() {
    const of = this.whole()
    if (of) this.do({ type: 'show', items: of })
  }
  gift() {
    const item = this.rack.at as Shown
    if (!isBare(item) && !isArm(item)) this.do({ type: 'gift', set: setOf(item) })
  }
  private whole(): Shown[] | null {
    const item = this.rack.at as Shown
    if (isBare(item) || isArm(item)) return null
    const set = setOf(item)
    return [...ownedOf(this.profile, piecesOf(set)), ...(entry(set).noCloak ? [bareOf('cloak')] : [])]
  }

  private marks(item: Shown): Mark[] {
    const p = this.profile
    if (isBare(item)) return shownIn(p, 'cloak') === item ? ['on'] : []
    return [
      ...(shownIn(p, placeOf(item)) === item ? ['on' as const] : []),
      ...(p.fresh.includes(item) ? ['new' as const] : []),
      ...(!isArm(item) && guardOf(p, placeOf(item)) === item ? ['guards' as const] : []),
      ...(forgeable(p, item) ? ['ready' as const] : []),
    ]
  }

  private paint() {
    const p = this.profile
    const item = this.rack.at as Shown
    const total = armour(p)
    $('#wardrobe .worth').textContent = total ? `Armour ${round(total)}. Blows hurt ${Math.round((1 - takenWith(total)) * 100)}% less.` : 'No armour yet. Blows hurt in full.'
    const [now, then] = [equipped(p).look.level, equipped(p, item).look.level]
    const none = isBare(item) && placeOf(item) !== 'cloak'
    $('#wardrobe .about').replaceChildren(
      el('h2', { textContent: isBare(item) ? 'Nothing' : nameOf(item) }),
      el('p', { className: 'kind', textContent: isBare(item) ? (none ? 'Nothing found for this place yet' : 'A bare back') : `${kindOf(item)}, temper ${p.owned[item]}` }),
      ...(none ? [] : changes(p, item).map((line) => el('p', { textContent: line }))),
      ...(now !== then ? [el('p', { textContent: `All you wear turns ${TEMPER[then].name.toLowerCase()} with it.` })] : []),
      ...(isBare(item) ? [] : this.more(item)))
    const worn = shownIn(p, placeOf(item)) === item
    this.button('#wear', none ? null : isArm(item) ? (worn ? 'In hand' : 'Take in hand') : worn ? 'Worn' : isBare(item) ? 'Bare your back' : 'Wear it', !worn)
    const of = this.whole()
    const all = !!of && of.every((i) => shownIn(p, placeOf(i)) === i)
    this.button('#suit', of && !isBare(item) ? `${all ? 'Wearing' : 'Wear'} ${isWhole(p, setOf(item)) ? 'all of' : 'your'} ${entry(setOf(item)).name}` : null, !all)
    const lends = !isBare(item) && !isArm(item) && isWhole(p, setOf(item)) && !!GIFTS[setOf(item)].gives
    this.button('#gift', lends ? (giftOf(p) === setOf(item) ? 'Gift in use' : 'Use its gift') : null, lends && giftOf(p) !== setOf(item))
  }
  /** What there is to know about something owned besides what wearing it changes. */
  private more(item: Item): Node[] {
    const p = this.profile
    const held = heldFor(item)
    const lines = [
      ...(ideaOf(item) ? [el('p', { className: 'dim', textContent: ideaOf(item) })] : []),
      ...(held ? [el('p', {}, el('strong', { textContent: held.name }), ` Hold to gather, let go. ${held.does}`)] : []),
    ]
    if (!isArm(item)) {
      const { set, name, own, of, missing, where } = setSoFar(p, item)
      const { text, gives } = GIFTS[set]
      const lent = `${text[0]?.toLowerCase()}${text.slice(1)}${gives ? '' : ' (not made yet)'}`
      lines.push(el('p', { className: 'whole' }, el('strong', { textContent: `${name}, ${own} of ${of}` }),
        !text ? ' It lends nothing yet.' : missing.length ? ` Find it all, and ${lent}.` : ` ${gives ? (giftOf(p) === set ? 'Its gift is in use' : 'Its gift is not in use') : 'Whole'}: ${lent}.`,
        ...(missing.length ? [` Still to find: ${missing.map((i) => PLACE_NAMES[placeOf(i)].toLowerCase()).join(', ')}${where ? `, in ${where}` : ''}.`] : [])))
    }
    return forgeable(p, item) ? [...lines, el('p', { className: 'smith', textContent: 'The smith can temper this.' })] : lines
  }
  /** Says what a button does, or takes it away. One that would change nothing can still be reached, and says why. */
  private button(where: string, text: string | null, on: boolean) {
    const b = $(where)
    b.hidden = text === null
    b.ariaDisabled = String(!on)
    b.querySelector('span')!.textContent = text
  }
}
