import { entry } from '../render/gear/catalogue'
import { givesBack, say, sum } from '../profile/economy'
import { GIFTS, heldFor, ideaOf, isArm, type Item, type Place, PLACE_NAMES, PLACES, piecesOf, placeOf, setOf } from '../profile/items'
import { apply, carriedOf, kindsOf, type Profile, type ProfileEvent, strengthOf, type Thing, thingOf, unseen, wearsAll, wornIn } from '../profile/profile'
import { against, broken, changes, giftText, type Numbers, numberOf, picked, type QuickPick, regrets } from '../profile/words'
import type { Way } from './menu'
import type { Button } from './pad'
import { $, el } from './page'
import { aside, icon, plainly, purse } from './things'
import { type Cell, label, type Mark, Tiles } from './tiles'

/** What is going on, as one value: looking at something, being asked about dismantling it, marking many things to dismantle, or being asked about all of those. */
type View = { is: 'looking' } | { is: 'asking' } | { is: 'marking' | 'sure'; marks: ReadonlySet<number>; pick: QuickPick | null }
const PICKS: Record<QuickPick, string> = { none: 'Nothing', weaker: 'Weaker than what I wear', copies: 'Weaker, or only as good' }
const NEXT: Record<QuickPick, QuickPick> = { none: 'weaker', weaker: 'copies', copies: 'none' }
/** A picture for each place, whatever is worn there. */
const FACES: Record<Place, Item> = { helm: 'helm/leather', chest: 'chest/leather', gloves: 'gloves/leather', legs: 'legs/leather', boots: 'boots/leather', cloak: 'cloak/hound', weapon: 'weapon/worn', gun: 'gun/old' }
const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
/** Something carried is meant by its number, and what is worn by its place, bare or not. */
type At = Place | number

/**
 * The inventory: what is worn, and everything carried, which can be put on or dismantled. It opens anywhere. It holds only what is being looked at
 * and marked. What there is lives in the profile, which is asked for every frame, because with a friend it can change meanwhile.
 */
export class Inventory {
  private profile!: Profile
  private view: View = { is: 'looking' }
  private at: At = 'helm'
  /** The one place whose things are shown, if not all of them. */
  private only: Place | null = null
  private worn = new Tiles<Place>($('#inventory .worn'), (place) => this.tap(place), true)
  private grid = new Tiles<number>($('#inventory .grid'), (id) => this.tap(id))
  private places = new Tiles<Place | 'all'>($('#inventory .places div'), (place) => this.filter(place === 'all' ? null : place))

  /** `say` is told of moving about. What a press does is heard from what it asks of the profile. */
  constructor(private send: (e: ProfileEvent) => Profile, private numbers: () => Numbers, private say: (what: { type: 'look' | 'turn' }) => void) {
    for (const [id, button] of [['#equip', 'a'], ['#dismantle', 'x'], ['#many', 'y']] as const) $(id).onclick = () => { this.press(button); this.focus() }
    for (const [id, button] of [['#inventory .places .before', 'lb'], ['#inventory .places .after', 'rb']] as const) $(id).onclick = () => this.press(button)
  }

  /** What the hero tries on. */
  get trying(): Thing | null { return this.view.is === 'looking' || this.view.is === 'asking' ? this.looked : null }
  private get looked() { return typeof this.at === 'number' ? thingOf(this.profile, this.at) ?? null : wornIn(this.profile, this.at) }
  /** What the grid shows, from the helm to the gun and the strongest first. While marking it is everything, so that nothing marked is out of sight. */
  private get shown() {
    const marking = this.view.is === 'marking' || this.view.is === 'sure'
    return carriedOf(this.profile).filter((t) => marking || !this.only || placeOf(t.kind) === this.only)
      .sort((a, b) => PLACES.indexOf(placeOf(a.kind)) - PLACES.indexOf(placeOf(b.kind)) || strengthOf(b) - strengthOf(a) || a.id - b.id)
  }

  /** Opens on something new, or else on what would be an improvement, or on whatever there is. */
  open(profile: Profile) {
    this.profile = profile
    this.view = { is: 'looking' }
    this.only = null
    const { shown } = this
    const on = PLACES.find((place) => wornIn(profile, place)?.fresh)
    this.at = shown.find((t) => t.fresh)?.id ?? on ?? shown.find((t) => against(profile, t) === 1)?.id ?? shown[0]?.id ?? 'helm'
    this.paint()
    $('#inventory .grid').scrollTop = 0
    this.focus()
  }
  /** What was looked at last has been seen as well. */
  close() { this.see() }
  /** Goes back one step. False when there is none, and the whole screen is to be closed. */
  back() {
    const { view } = this
    if (view.is === 'looking') return false
    this.turn(view.is === 'sure' ? { ...view, is: 'marking' } : { is: 'looking' })
    return true
  }
  /** Call every frame. Nothing is done unless something changed. */
  update(profile: Profile) {
    if (profile === this.profile) return
    this.profile = profile
    this.paint()
  }
  /** The part of the window left free for the hero. */
  hole() { return $('#inventory .hole').getBoundingClientRect() }

  // ---------------------------------------------------------------- moving about

  /** By counting: up and down a row, left and right one thing. Left of the grid is what is worn, and right of that the grid again. */
  go(way: Way) {
    const { view, at, shown } = this
    if (view.is === 'asking' || view.is === 'sure') return
    if (typeof at !== 'number') {
      if (way === 'right') return void (shown.length && this.look((shown.find((t) => placeOf(t.kind) === at) ?? shown[0]).id))
      if (way === 'left') return
      return this.look(PLACES[(PLACES.indexOf(at) + (way === 'down' ? 1 : -1) + PLACES.length) % PLACES.length])
    }
    const n = shown.findIndex((t) => t.id === at)
    const { across } = this.grid
    if (way === 'left' && n % across === 0) return void (view.is === 'looking' && this.look(placeOf(shown[n].kind)))
    if (way === 'right' && n % across === across - 1) return
    const last = shown.length - 1
    let to = n + { left: -1, right: 1, up: -across, down: across }[way]
    // The last row may be short, and still has to be reached from every column.
    if (way === 'down' && to > last && Math.floor(n / across) < Math.floor(last / across)) to = last
    if (shown[to]) this.look(shown[to].id)
  }
  press(button: Button) {
    const { view } = this
    if (view.is === 'asking' || view.is === 'sure') { if (button === 'a') this.dismantle(); if (button === 'x') this.back(); return }
    if (view.is === 'marking') {
      if (button === 'a') this.mark()
      if (button === 'x') this.pick(NEXT[view.pick ?? 'copies'])
      if (button === 'y' && view.marks.size) this.turn({ ...view, is: 'sure' })
      return
    }
    if (button === 'a') this.wear()
    if (button === 'x' && typeof this.at === 'number') { if (regrets(this.profile, this.looked!).length) this.turn({ is: 'asking' }); else this.dismantle() }
    if (button === 'y' && carriedOf(this.profile).length) this.start()
    if (button === 'lb' || button === 'rb') {
      const all = [null, ...PLACES]
      this.filter(all[(all.indexOf(this.only) + (button === 'rb' ? 1 : -1) + all.length) % all.length])
    }
  }
  /** A finger looks first, and a second press does what the first button says. */
  private tap(at: At) {
    if (this.view.is === 'asking' || this.view.is === 'sure') return
    const again = at === this.at
    if (!again) this.look(at)
    if (again || this.view.is === 'marking') this.press('a')
  }
  private look(at: At) {
    if (at === this.at) return
    this.see()
    this.at = at
    this.say({ type: 'look' })
    this.paint()
    this.focus()
  }
  private filter(only: Place | null) {
    this.say({ type: 'turn' })
    this.only = only
    const { shown } = this
    if (!only || !shown.some((t) => t.id === this.at)) { this.see(); if (typeof this.at !== 'number' || only) this.at = shown[0]?.id ?? only ?? 'helm' }
    this.paint()
    this.focus()
  }
  private turn(view: View) {
    this.say({ type: 'turn' })
    this.view = view
    this.paint()
    this.focus()
  }
  private focus() {
    if (this.view.is === 'asking' || this.view.is === 'sure') $('#equip').focus()
    else if (typeof this.at === 'number') this.grid.focus(this.at)
    else this.worn.focus(this.at)
  }

  // ---------------------------------------------------------------- doing

  private see() { const t = this.looked; if (t?.fresh) this.profile = this.send({ type: 'seen', id: t.id }) }
  /** Puts on what is looked at, takes off what is worn, or shows what else there is for a hand or a bare place. What came off is looked at next, so the same button swaps back. */
  private wear() {
    const { at } = this
    if (typeof at === 'number') {
      this.see()
      const place = placeOf(this.looked!.kind)
      const off = wornIn(this.profile, place)
      const near = this.neighbour([at])
      this.profile = this.send({ type: 'equip', id: at })
      this.at = off && thingOf(this.profile, off.id) ? off.id : near ?? place
    } else {
      const thing = wornIn(this.profile, at)
      if (thing && !isArm(thing.kind)) this.profile = this.send({ type: 'takeOff', place: at as never })
      else if (carriedOf(this.profile).some((t) => placeOf(t.kind) === at)) return this.filter(at)
    }
    this.paint()
    this.focus()
  }
  private dismantle() {
    const { view } = this
    const ids = view.is === 'sure' ? [...view.marks] : [this.at as number]
    const got = say(sum(carriedOf(this.profile).filter((t) => ids.includes(t.id)).map(givesBack)))
    const next = this.neighbour(ids)
    const before = this.profile
    this.profile = this.send({ type: 'dismantle', ids })
    if (this.profile !== before) this.cheer(`+${got}`)
    if (typeof this.at === 'number' && !thingOf(this.profile, this.at)) this.at = next ?? this.only ?? 'helm'
    this.turn({ is: 'looking' })
  }
  /** What is next to look at once some of the things in the grid are gone. */
  private neighbour(gone: readonly number[]) {
    const { shown } = this
    const n = shown.findIndex((t) => t.id === this.at)
    const left = (t: Thing) => !gone.includes(t.id)
    return (shown.slice(Math.max(0, n)).find(left) ?? shown.slice(0, Math.max(0, n)).findLast(left))?.id
  }
  private start() {
    this.see()
    this.view = { is: 'marking', marks: new Set(), pick: 'none' }
    if (typeof this.at !== 'number') this.at = this.shown[0].id
    this.turn(this.view)
  }
  private mark() {
    if (this.view.is !== 'marking') return
    const marks = new Set(this.view.marks)
    if (!marks.delete(this.at as number)) marks.add(this.at as number)
    this.turn({ is: 'marking', marks, pick: null })
  }
  private pick(pick: QuickPick) { this.turn({ is: 'marking', marks: new Set(picked(this.profile, pick)), pick }) }
  private cheer(text: string) {
    const line = $('#inventory .got')
    line.textContent = text
    line.getAnimations().forEach((a) => a.cancel())
    line.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' })
  }

  // ---------------------------------------------------------------- what it says

  private paint() {
    const p = this.profile
    const { view, shown } = this
    const marking = view.is === 'marking' || view.is === 'sure' ? view : null
    $('#inventory').dataset.view = marking ? 'many' : view.is
    $('#inventory h1').textContent = marking ? 'Dismantle many' : 'Inventory'
    $('#inventory .purse').replaceChildren(...purse(p))
    const carried = carriedOf(p)
    if (!marking) this.worn.fill(PLACES.map((place): Cell<Place> => {
      const thing = wornIn(p, place)
      const better = carried.some((t) => placeOf(t.kind) === place && against(p, t) === 1)
      return { key: place, name: PLACE_NAMES[place], face: thing?.kind ?? null, temper: thing?.temper, marks: [...(thing?.fresh ? ['new' as const] : []), ...(better ? ['stronger' as const] : [])] }
    }), typeof this.at === 'number' ? null : this.at)
    this.places.fill([{ key: 'all', name: 'Everything', face: null }, ...PLACES.map((place) => ({ key: place, name: PLACE_NAMES[place], face: FACES[place] }))], this.only ?? 'all')
    this.grid.fill(shown.map((t): Cell<number> => {
      const marks: Mark[] = marking ? (marking.marks.has(t.id) ? ['marked', ...(t.temper > 1 ? ['precious' as const] : [])] : []) : [...(t.fresh ? ['new' as const] : []), ...(against(p, t) === 1 ? ['stronger' as const] : [])]
      return { key: t.id, face: t.kind, name: `${plainly(t.kind)}, ${aside(t.kind)}`, temper: t.temper, marks }
    }), typeof this.at === 'number' ? this.at : null)
    $('#inventory .empty').textContent = shown.length ? '' : this.only ? `You carry nothing for this place.` : 'You carry nothing. What you find on a dive comes here.'
    $('#inventory .side').replaceChildren(...(marking ? this.many(marking) : view.is === 'asking' ? this.ask() : this.about()))
    this.buttons()
  }
  private buttons() {
    const { view, looked, at } = this
    const p = this.profile
    const [a, x, y] = [$('#equip'), $('#dismantle'), $('#many')]
    if (view.is === 'asking' || view.is === 'sure') { label(a, view.is === 'asking' ? 'Dismantle it' : `Dismantle ${view.marks.size}`); label(x, view.is === 'asking' ? 'Keep it' : 'Keep them'); label(y, null) }
    else if (view.is === 'marking') { label(a, view.marks.has(at as number) ? 'Unmark' : 'Mark'); label(x, 'Next quick pick'); label(y, `Dismantle ${view.marks.size || ''}`.trim(), view.marks.size > 0) }
    else {
      const more = typeof at !== 'number' && carriedOf(p).some((t) => placeOf(t.kind) === at)
      if (typeof at === 'number') label(a, isArm(looked!.kind) ? 'Take in hand' : 'Wear it')
      else if (looked && !isArm(looked.kind)) label(a, 'Take it off')
      else label(a, more ? (looked ? 'Swap it' : 'Choose one') : looked ? 'You have no other' : 'Nothing to wear here', more)
      label(x, 'Dismantle', typeof at === 'number')
      label(y, 'Dismantle many', carriedOf(p).length > 0)
    }
    const main = view.is === 'marking' ? y : a
    for (const b of [a, x, y]) b.classList.toggle('main', b === main)
    $('#inventory .leave span').textContent = view.is === 'looking' ? 'Done' : 'Back'
  }

  /** What is looked at beside what is worn there, and what the difference means. */
  private about(): Node[] {
    const p = this.profile
    const { at, looked } = this
    const place = typeof at === 'number' ? placeOf(looked!.kind) : at
    const worn = wornIn(p, place)
    if (typeof at !== 'number') {
      const off = worn && !isArm(worn.kind) ? changes(p, apply(p, { type: 'takeOff', place: at as never }), this.numbers()) : []
      return [
        el('div', { className: 'cards one' }, worn ? this.card(worn, 'You wear', null, true) : this.bare(place, true)),
        ...(off.length ? [el('p', { className: 'dim', textContent: 'Without it:' }), ...off.map(({ text, way }) => el('p', { className: way ?? '', textContent: text }))] : []),
        ...(worn ? this.more(worn.kind) : [el('p', { className: 'dim', textContent: place === 'cloak' ? 'A cloak protects as much as any other piece.' : 'Anything you put here makes blows hurt less.' })]),
      ]
    }
    const says = changes(p, apply(p, { type: 'equip', id: at }), this.numbers())
    const [first, ...rest] = says
    return [
      el('div', { className: 'cards' }, this.card(looked!, 'Looking at', worn, true), worn ? this.card(worn, 'You wear', null, false) : this.bare(place, false)),
      el('p', { className: `why ${first?.way ?? ''}`, textContent: first?.text ?? 'Exactly as good as what you wear.' }),
      ...rest.map(({ text, way }) => el('p', { className: way ?? '', textContent: text })),
      ...this.more(looked!.kind),
      el('p', { className: 'dim last', textContent: `Dismantled it gives ${say(givesBack(looked!))}.` }),
    ]
  }
  private card(thing: Thing, over: string, beside: Thing | null, on: boolean) {
    const [{ n, unit }, other] = [thing, beside ?? thing].map((t) => numberOf(t, this.profile, this.numbers()))
    const by = beside && against(this.profile, thing)
    const than = beside && by !== null ? Number((n - other.n).toFixed(1)) : null
    return el('div', { className: `card ${on ? 'on' : ''}` }, el('small', { textContent: over }), icon(thing.kind), el('h2', { textContent: plainly(thing.kind) }),
      el('p', { className: 'dim', textContent: `${aside(thing.kind)}, temper ${thing.temper}` }),
      el('p', { className: 'number' }, String(n), el('small', { textContent: unit })),
      ...(!beside ? [] : [el('p', { className: than ? (than > 0 ? 'better' : 'worse') : 'dim', textContent: than === null ? 'Another way to fight' : than ? `${than > 0 ? '▲' : '▼'} ${Math.abs(than)} ${than > 0 ? 'better' : 'worse'}` : 'Just as good' })]))
  }
  private bare(place: Place, on: boolean) {
    return el('div', { className: `card ${on ? 'on' : ''}` }, el('small', { textContent: 'You wear' }), el('i', { className: 'icon none' }), el('h2', { textContent: 'Nothing' }), el('p', { className: 'dim', textContent: PLACE_NAMES[place] }))
  }
  /** What there is to know besides what a swap changes: how it fights, or how its set comes along. */
  private more(kind: Item): Node[] {
    const p = this.profile
    if (isArm(kind)) {
      const held = heldFor(kind)
      return [...(ideaOf(kind) ? [el('p', { className: 'dim', textContent: ideaOf(kind) })] : []), ...(held ? [el('p', {}, el('strong', { textContent: held.name }), ` Hold to gather, let go. ${held.does}`)] : [])]
    }
    const set = setOf(kind)
    const pieces = piecesOf(set), kinds = kindsOf(p)
    const have = pieces.filter((k) => kinds[k]).length
    const { gives } = GIFTS[set]
    return [el('p', {}, el('strong', { textContent: `${entry(set).name}, ${have} of ${pieces.length} found.` }), !gives ? '' : wearsAll(p, set) ? ` You wear it all: ${giftText(set)}.` : ` Wear it all, and ${giftText(set)}.`)]
  }

  private ask(): Node[] {
    const thing = this.looked!
    return [el('div', { className: 'cards one' }, this.card(thing, 'Dismantle this?', null, true)),
      ...regrets(this.profile, thing).map((text) => el('p', { className: 'heed', textContent: text })),
      el('p', { className: 'why', textContent: `It gives ${say(givesBack(thing))}.` })]
  }
  private many({ is, marks, pick }: Extract<View, { is: 'marking' | 'sure' }>): Node[] {
    const p = this.profile
    const things = carriedOf(p).filter((t) => marks.has(t.id))
    const total = sum(things.map(givesBack))
    const fine = things.filter((t) => t.temper > 1).length
    const n = things.length
    return [
      el('h2', { textContent: is === 'sure' ? `Dismantle ${count(n, 'thing')}?` : `${count(n, 'thing')} marked` }),
      el('p', { className: 'dim', textContent: is === 'sure' ? 'They are gone for good.' : 'What you wear is not here, so it stays.' }),
      ...(n ? [el('div', { className: 'card gives' }, el('small', { textContent: n === 1 ? 'It gives' : 'They give' }), ...(Object.keys(total) as (keyof typeof total)[]).map((m) => el('p', {}, icon(m), `+${say({ [m]: total[m] })}`)))] : []),
      ...(fine ? [el('p', { className: 'heed fine', textContent: n === 1 ? 'It is tempered.' : `${fine === 1 ? 'One of them is' : `${fine} of them are`} tempered.` })] : []),
      ...broken(p, [...marks]).map((text) => el('p', { className: 'heed', textContent: text })),
      ...(is === 'sure' ? [] : [el('p', { className: 'dim last', textContent: 'Quick picks' }), el('div', { className: 'picks' }, ...(Object.keys(PICKS) as QuickPick[]).map((q) => {
        const b = el('button', { type: 'button', textContent: PICKS[q], onclick: () => this.pick(q) })
        b.setAttribute('aria-pressed', String(q === pick))
        b.tabIndex = -1
        return b
      }))]),
    ]
  }
}
