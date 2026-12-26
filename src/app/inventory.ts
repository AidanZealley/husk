import { givesBack, MATERIALS, say, sum } from '../profile/economy'
import { isArm, type Item, kindOf, type Place, PLACE_NAMES, PLACES, placeOf, plainly } from '../profile/items'
import { apply, carriedOf, type Profile, type ProfileEvent, type Thing, thingOf, wornIn } from '../profile/profile'
import { type Stack, stacksOf } from '../profile/stacks'
import { spareOf, verdictOn } from '../profile/spare'
import { against, changes, gist, type Numbers, numberOf } from '../profile/words'
import { LEVELS } from '../render/gear/look'
import type { Way } from './menu'
import type { Button } from './pad'
import { $, el } from './page'
import { icon, pips, purse } from './things'
import { type Cell, label, type Mark, Tiles } from './tiles'

/**
 * Where the player is, as one value. The camera, what the bag shows and what is said beside it all follow from it. It is the `whole` hero with
 * everything, one place of theirs `open` close up, or the bag alone for `clearing` it out, with what the game would dismantle apart from what is worth keeping.
 */
type View =
  | { is: 'whole' }
  /** `from` is what it was opened on, and so where going back leads. `asking` is whether what is looked at should really be dismantled. */
  | { is: 'open'; place: Place; from: 'worn' | 'bag'; asking?: true }
  /** `marks` is what would go: first all that is spare, and then whatever the player makes of it. What is found meanwhile is never marked. */
  | { is: 'clearing'; marks: ReadonlySet<number> }
/** Something carried is meant by its number, and what is worn by its place, bare or not. */
type At = Place | number

/** What is worn, on either side of the hero. A place that is still to come only needs a line here. */
const COLUMNS: readonly (readonly Place[])[] = [['helm', 'chest', 'gloves', 'legs', 'boots'], ['cloak', 'weapon', 'gun']]
/** How many tiles stand beside each other in the bag, and how many rows it has at least, so that it reads as a bag. */
const [ACROSS, ROWS] = [6, 4]
/** A picture for each place, whatever is worn there. */
const FACES: Record<Place, Item> = { helm: 'helm/leather', chest: 'chest/leather', gloves: 'gloves/leather', legs: 'legs/leather', boots: 'boots/leather', cloak: 'cloak/hound', weapon: 'weapon/worn', gun: 'gun/old' }
const MANY: Record<Place, string> = { helm: 'Helms', chest: 'Chests', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', cloak: 'Cloaks', weapon: 'Swords', gun: 'Guns' }
const p = (className: string, ...of: (Node | string)[]) => el('p', { className }, ...of)
const named = (text: string) => el('h2', { textContent: text })
/** As in "3 armour" or "12 damage a blow". */
const worth = (n: number, unit: string) => (unit === 'armour' ? `${n} armour` : `${n} damage ${unit}`)
/** What dismantling these gives, as pictures and numbers. */
const gives = (things: readonly Thing[]) => { const all = sum(things.map(givesBack)); return MATERIALS.filter((m) => all[m]).flatMap((m) => [icon(m), `+${all[m]}`]) }

/**
 * The inventory: what is worn, and everything carried, which can be put on or dismantled. It opens anywhere. It holds only where the player is in it
 * and what is looked at. What there is lives in the profile, which is asked for every frame, because with a friend it can change meanwhile.
 */
export class Inventory {
  private profile!: Profile
  private view: View = { is: 'whole' }
  private at: At = 'helm'
  /** The last answer of `sorted`, which is asked for several times on every move. */
  private last: { profile: Profile; what: Place | View['is']; spare: readonly Thing[]; grids: Stack[][] } | null = null
  private worn = COLUMNS.map((_, i) => new Tiles<Place>($(`#inventory .worn:nth-of-type(${i + 1})`), (place) => this.tap(place)))
  private bags = ['.bag', '.bag.kept'].map((of) => new Tiles<number>($(`#inventory ${of}`), (id) => this.tap(id), false, ACROSS))

  /** `say` is told of moving about. What a press does is heard from what it asks of the profile. */
  constructor(private send: (e: ProfileEvent) => Profile, private numbers: () => Numbers, private say: (what: { type: 'look' | 'turn' }) => void) {
    for (const [id, button] of [['#equip', 'a'], ['#dismantle', 'x'], ['#many', 'y'], ['#inventory .before', 'lb'], ['#inventory .after', 'rb']] as const) $(id).onclick = () => { this.press(button); this.focus() }
  }

  /** The place the camera is to be close to, or null for the whole hero. */
  get place() { return this.view.is === 'open' ? this.view.place : null }
  /** What the hero tries on. */
  get trying(): Thing | null { return this.view.is === 'clearing' ? null : this.looked }
  private get looked() { return typeof this.at === 'number' ? thingOf(this.profile, this.at) ?? null : wornIn(this.profile, this.at) }
  /** What is spare, and what the bag shows: what goes in the open place, or everything, or while clearing out what is spare and then the rest. */
  private get sorted() {
    const { profile, place, view, last } = this
    const what = place ?? view.is
    if (last?.profile === profile && last.what === what) return last
    const all = carriedOf(profile), spare = last?.profile === profile ? last.spare : spareOf(profile)
    const some = place ? [all.filter((t) => placeOf(t.kind) === place)] : view.is === 'clearing' ? [spare, all.filter((t) => !spare.includes(t))] : [all]
    return (this.last = { profile, what, spare, grids: some.map((things) => stacksOf(profile, things)) })
  }
  private get stacks() { return this.sorted.grids.flat() }
  /** The columns that can be gone to. Of an open place there is only what is worn there. */
  private get columns(): typeof COLUMNS { return this.view.is === 'clearing' ? [] : this.place ? [[this.place]] : COLUMNS }

  /** Opens on something new, or else on what is worn. */
  open(profile: Profile) {
    this.profile = profile
    this.view = { is: 'whole' }
    this.at = this.stacks.find((s) => s.fresh)?.thing.id ?? PLACES.find((place) => wornIn(profile, place)?.fresh) ?? 'helm'
    this.paint()
    $('#inventory .bag').scrollTop = 0
    this.focus()
  }
  /** What was looked at last has been seen as well. */
  close() { this.see() }
  /** Goes back one step. False when there is none, and the whole screen is to be closed. */
  back() {
    const { view } = this
    if (view.is === 'whole') return false
    if (view.is === 'clearing') this.turn({ is: 'whole' })
    else if (view.asking) this.turn({ ...view, asking: undefined })
    else {
      if (view.from === 'worn' && this.at !== view.place) { this.see(); this.at = view.place }
      this.turn({ is: 'whole' })
    }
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

  /** By counting: up and down a column or a row, left and right one thing. The columns of what is worn come first, and right of the last is the bag. Two grids are gone through as one. */
  go(way: Way) {
    const { view, at, stacks, columns, sorted: { grids } } = this
    if (view.is === 'open' && view.asking) return
    const on = (row: number, i: number) => { const column = columns[i]; if (column) this.look(column[Math.min(row, column.length - 1)]) }
    if (typeof at !== 'number') {
      const i = columns.findIndex((c) => c.includes(at)), row = columns[i].indexOf(at)
      if (way === 'up' || way === 'down') { const to = columns[i][row + (way === 'down' ? 1 : -1)]; return void (to && this.look(to)) }
      if (way === 'left' || columns[i + 1]) return on(row, i + (way === 'left' ? -1 : 1))
      const first = Math.min(row, Math.ceil(stacks.length / ACROSS) - 1) * ACROSS
      return void (stacks[first] && this.look(stacks[first].thing.id))
    }
    const g = grids.findIndex((all) => all.some((s) => s.ids.includes(at))), all = grids[g]
    const n = all.findIndex((s) => s.ids.includes(at)), last = all.length - 1
    if (way === 'left' && n % ACROSS === 0) return on(Math.floor(n / ACROSS), columns.length - 1)
    if (way === 'right' && n % ACROSS === ACROSS - 1) return
    const [above, below] = [grids[g - 1], grids[g + 1]]
    if (way === 'up' && n < ACROSS && above?.length) return this.look(above[Math.min(above.length - 1, Math.floor((above.length - 1) / ACROSS) * ACROSS + n)].thing.id)
    if (way === 'down' && Math.floor(n / ACROSS) === Math.floor(last / ACROSS) && below?.length) return this.look(below[Math.min(below.length - 1, n % ACROSS)].thing.id)
    let to = n + { left: -1, right: 1, up: -ACROSS, down: ACROSS }[way]
    // The last row may be short, and still has to be reached from every column.
    if (way === 'down' && to > last && Math.floor(n / ACROSS) < Math.floor(last / ACROSS)) to = last
    if (all[to]) this.look(all[to].thing.id)
  }
  press(button: Button) {
    const { view } = this
    if (view.is === 'clearing') {
      if (button === 'a') this.mark(view.marks)
      if (button === 'y' && view.marks.size) this.dismantle([...view.marks])
    } else if (view.is === 'whole') {
      if (button === 'a') { if (typeof this.at === 'number') this.turn({ is: 'open', place: placeOf(this.looked!.kind), from: 'bag' }); else this.enter(this.at) }
      if (button === 'y' && this.sorted.spare.length) this.clear()
    } else if (view.asking) { if (button === 'a') this.dismantle([this.one!]) }
    else {
      if (button === 'a') this.wear()
      if (button === 'x' && this.one !== null) { if (this.verdict!.spare) this.dismantle([this.one]); else this.turn({ ...view, asking: true }) }
      if (button === 'lb' || button === 'rb') this.enter(PLACES[(PLACES.indexOf(view.place) + (button === 'rb' ? 1 : -1) + PLACES.length) % PLACES.length])
    }
  }
  /** A press on the whole hero or their bag goes close to it. There a finger looks first, and a second press does what the first button says. */
  private tap(at: At) {
    const { view } = this
    if (view.is === 'open' && view.asking) return
    const again = at === this.at || (typeof at === 'number' && this.stack?.ids.includes(at))
    if (!again) this.look(at)
    if (again || view.is === 'whole') this.press('a')
  }
  private look(at: At) {
    if (at === this.at) return
    this.see()
    this.at = at
    this.say({ type: 'look' })
    this.paint()
    this.focus()
  }
  /** Goes close to a place, and to the best there is to put there. */
  private enter(place: Place) {
    this.see()
    const from = this.view.is === 'open' ? this.view.from : 'worn'
    this.view = { is: 'open', place, from }
    this.at = this.stacks[0]?.thing.id ?? place
    this.turn(this.view)
  }
  private turn(view: View) {
    this.say({ type: 'turn' })
    this.view = view
    this.paint()
    this.focus()
  }
  private focus() {
    const { at, view, stack } = this
    if (view.is === 'open' && view.asking) $('#equip').focus()
    else if (typeof at === 'number') this.bags.some((bag) => bag.focus(stack!.thing.id))
    else this.worn.some((column) => column.focus(at))
  }

  // ---------------------------------------------------------------- doing

  /** Those that what is looked at is one of. */
  private get stack(): Stack | undefined { const { at } = this; return typeof at === 'number' ? this.stacks.find((s) => s.ids.includes(at)) : undefined }
  /** The one of them that goes first when it is dismantled, or null for what is worn. */
  private get one() { return this.stack?.ids.at(-1) ?? null }
  /** Whether the one that would go is spare, and why, beside all that stays. */
  private get verdict() {
    const { view, one } = this
    return one === null ? null : verdictOn(this.profile, thingOf(this.profile, one)!, view.is === 'clearing' ? view.marks : undefined)
  }
  private see() {
    const fresh = this.stack ? this.stack.ids : this.looked ? [this.looked.id] : []
    for (const id of fresh) if (thingOf(this.profile, id)?.fresh) this.profile = this.send({ type: 'seen', id })
  }
  /** Puts on what is looked at, or takes off what is worn. The look stays with the thing, so the same button takes it back. */
  private wear() {
    const { at } = this
    this.see()
    if (typeof at === 'number') {
      const place = placeOf(this.looked!.kind)
      this.profile = this.send({ type: 'equip', id: at })
      this.at = place
    } else {
      const thing = wornIn(this.profile, at)
      if (!thing || isArm(thing.kind)) return
      this.profile = this.send({ type: 'takeOff', place: at as never })
      this.at = thing.id
    }
    this.paint()
    this.focus()
  }
  private dismantle(ids: readonly number[]) {
    const { stacks, view, at } = this
    const got = say(sum(carriedOf(this.profile).filter((t) => ids.includes(t.id)).map(givesBack)))
    const before = this.profile
    this.profile = this.send({ type: 'dismantle', ids })
    if (this.profile !== before) this.cheer(`+${got}`)
    // What is next to look at: another one like it, or whatever is nearest of what is left.
    const n = stacks.findIndex((s) => s.ids.includes(at as number))
    const left = (s: Stack) => s.ids.find((id) => thingOf(this.profile, id))
    this.at = [...stacks.slice(n), ...stacks.slice(0, n).reverse()].map(left).find((id) => id !== undefined) ?? this.place ?? 'helm'
    this.turn(view.is === 'open' ? { ...view, asking: undefined } : { is: 'whole' })
  }
  /** Sorts the bag, with all that is spare marked already. */
  private clear() {
    this.see()
    this.view = { is: 'clearing', marks: new Set(this.sorted.spare.map((t) => t.id)) }
    this.at = this.stacks[0].thing.id
    this.turn(this.view)
  }
  /** Marks all that are alike, or none of them if all are. They stay where they are, so the same button takes it back. */
  private mark(before: ReadonlySet<number>) {
    const marks = new Set(before), { ids } = this.stack!
    const all = ids.every((id) => marks.has(id))
    for (const id of ids) if (all) marks.delete(id); else marks.add(id)
    this.turn({ is: 'clearing', marks })
  }
  private cheer(text: string) {
    const line = $('#inventory .got')
    line.textContent = text
    line.getAnimations().forEach((a) => a.cancel())
    line.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' })
  }

  // ---------------------------------------------------------------- what it says

  private paint() {
    const { profile, view, place, stacks, stack, at, sorted: { grids } } = this
    const marks = view.is === 'clearing' ? view.marks : null
    $('#inventory').dataset.view = view.is
    $('#inventory .purse').replaceChildren(...purse(profile))
    COLUMNS.forEach((column, i) => this.worn[i].fill(column.map((here): Cell<Place> => {
      const thing = wornIn(profile, here)
      return {
        key: here, name: thing ? `${PLACE_NAMES[here]}: ${plainly(thing.kind)}` : `${PLACE_NAMES[here]}: nothing`, face: thing?.kind ?? FACES[here], temper: thing?.temper,
        marks: [...(thing?.fresh ? ['new' as const] : []), ...(this.better(here) ? ['stronger' as const] : [])],
        look: marks || (place && place !== here) ? 'away' : thing ? undefined : 'faint',
      }
    }), typeof at === 'number' ? null : at))
    this.bags.forEach((bag, i) => bag.fill((grids[i] ?? []).map(({ thing, ids, fresh, by }): Cell<number> => {
      const marked = marks ? ids.filter((id) => marks.has(id)).length : 0
      const says: Mark[] = marked ? ['marked', ...(thing.temper > 1 ? ['precious' as const] : [])] : [...(fresh ? ['new' as const] : []), ...(by === 1 ? ['stronger' as const] : [])]
      return { key: thing.id, face: thing.kind, name: plainly(thing.kind), temper: thing.temper, marks: says, count: ids.length < 2 ? undefined : marked && marked < ids.length ? `${marked}/${ids.length}` : `×${ids.length}` }
    }), stack?.thing.id ?? null, view.is === 'whole' ? ROWS : i < grids.length ? 1 : 0))
    $('#inventory h1').textContent = marks ? 'Spare' : place ? MANY[place] : 'Bag'
    const n = stacks.reduce((all, { ids }) => all + ids.length, 0)
    const going = marks ? carriedOf(profile).filter((t) => marks.has(t.id)) : [], fine = going.filter((t) => t.temper > 1).length
    $('#inventory .heading small').textContent = marks ? (fine ? `${fine} tempered` : '') : place ? `${n || 'None'} in your bag` : String(n)
    $('#inventory .heading small').className = fine ? 'heed fine' : ''
    $('#inventory .heading .gives').replaceChildren(...gives(going))
    $('#inventory .about').replaceChildren(...(marks ? this.sort(marks) : view.is === 'open' ? (view.asking ? this.ask() : this.compare(view.place)) : this.tell()))
    this.buttons()
  }
  private buttons() {
    const { view, looked, at, stack } = this
    const [a, x, y] = [$('#equip'), $('#dismantle'), $('#many')]
    label(x, null)
    label(y, null)
    if (view.is === 'clearing') {
      label(a, stack?.ids.every((id) => view.marks.has(id)) ? 'Keep' : "Don't keep")
      label(y, `Clear out ${view.marks.size || ''}`.trim(), view.marks.size > 0)
    } else if (view.is === 'whole') {
      label(a, typeof at === 'number' ? 'Compare' : 'Change')
      const { spare } = this.sorted
      if (this.stacks.length) label(y, spare.length ? `Clear out ${spare.length}` : 'Nothing is spare', spare.length > 0, ...gives(spare))
    } else if (view.asking) label(a, 'Dismantle it')
    else {
      if (typeof at === 'number') label(a, isArm(looked!.kind) ? 'Take' : 'Wear')
      else label(a, looked && !isArm(looked.kind) ? 'Take off' : null)
      if (typeof at === 'number') label(x, 'Dismantle')
    }
    $('#inventory .leave span').textContent = view.is === 'whole' ? 'Close' : view.is === 'open' && view.asking ? 'Keep it' : 'Back'
  }

  private number(thing: Thing) { return numberOf(thing, this.profile, this.numbers()) }
  /** By how much something is better than what is worn there, or null if they can't be told apart by that or nothing is. */
  private by(thing: Thing) {
    const worn = wornIn(this.profile, placeOf(thing.kind))
    return worn && against(this.profile, thing) !== null ? Number((this.number(thing).n - this.number(worn).n).toFixed(1)) : null
  }
  /** Whether something stronger is carried than what is worn in a place. */
  private better(place: Place) { return this.stacks.some((s) => s.by === 1 && placeOf(s.thing.kind) === place) }
  private head(thing: Thing) { return [named(plainly(thing.kind)), pips(thing.temper, LEVELS.length)] }

  /** The whole hero: what is looked at, in one line. */
  private tell(): Node[] {
    const { profile, at, looked } = this
    const place = typeof at === 'number' ? placeOf(looked!.kind) : at
    const [verb, held] = [isArm(place) ? 'hold' : 'wear', wornIn(profile, place)]
    if (!looked) return [named(PLACE_NAMES[place]), p('why', `You wear nothing here.${this.better(place) ? ' You carry something for it.' : ''}`)]
    const { n, unit } = this.number(looked)
    const is = worth(n, unit)
    if (typeof at !== 'number') return [...this.head(looked), p('why', `${is}.${this.better(place) ? ' You carry something better.' : ''}`)]
    const by = this.by(looked)
    return [...this.head(looked), p('why', !held ? `${is}. You ${verb} nothing there.` : by === null ? `${is}. It fights in another way than yours.` : by ? `${is}, ${Math.abs(by)} ${by > 0 ? 'more' : 'less'} than you ${verb}.` : `${is}, as good as what you ${verb}.`)]
  }
  /** An open place: one number against another, and what that means in a fight. */
  private compare(place: Place): Node[] {
    const { profile, at, looked } = this
    const worn = wornIn(profile, place)
    const yours = isArm(place) ? 'You hold' : 'You wear'
    const side = (thing: Thing | null, says: string, way = '') => el('div', { className: way }, thing ? icon(thing.kind) : el('i', { className: 'icon none' }), el('b', { textContent: String(thing ? this.number(thing).n : 0) }), el('small', { textContent: says }))
    if (typeof at !== 'number') return !worn ? [named(PLACE_NAMES[place]), p('why', 'You wear nothing here.')] : [
      ...this.head(worn), el('div', { className: 'versus' }, side(worn, this.number(worn).unit)),
      p('why', !this.stacks.length ? 'You have no other.' : this.better(place) ? 'You carry something better.' : this.stacks.some((s) => s.by === null) ? 'You carry others that fight in another way.' : 'The best you have.'),
    ]
    const thing = looked!
    const by = worn ? this.by(thing) : this.number(thing).n
    const { unit } = this.number(thing)
    const way = by ? (by > 0 ? 'better' : 'worse') : ''
    const all = changes(profile, apply(profile, { type: 'equip', id: at }), this.numbers())
    // How it fights is said already, so what is left is whether that does more.
    const means = by === null ? all.find((c) => c.way)?.text ?? 'With another reach and speed.' : gist(all)?.text
    return [
      ...this.head(thing),
      el('div', { className: 'versus' }, side(worn, yours), el('i', { textContent: '›' }), side(thing, unit, way)),
      p(`by ${way}`, by === null ? `Fights as a ${kindOf(thing.kind).toLowerCase()}` : by ? `${by > 0 ? '▲' : '▼'} ${Math.abs(by)} ${by > 0 ? 'more' : 'less'} ${unit === 'armour' ? unit : `damage ${unit}`}` : 'Just as good'),
      ...(means ? [p('why', means)] : []),
    ]
  }
  private ask(): Node[] {
    const thing = this.looked!
    return [...this.head(thing), p('by', 'Dismantle this?'), p('why heed', this.verdict!.why), p('why', `It gives ${say(givesBack(thing))}.`)]
  }
  /** While clearing out: what is looked at, and why it is spare or worth keeping. Something marked with nothing left to do its job is a warning. */
  private sort(marks: ReadonlySet<number>): Node[] {
    const thing = this.looked!, { spare, why } = this.verdict!
    const { n, unit } = this.number(thing)
    return [el('div', { className: 'which' }, ...this.head(thing)), p(`why ${marks.has(thing.id) && !spare ? 'heed' : ''}`, `${worth(n, unit)}. ${why}`)]
  }
}
