import { type Cost, FOR_GEAR, type Material, MATERIALS, say } from '../profile/economy'
import { isArm, type Place, PLACE_NAMES, PLACES, placeOf, plainly } from '../profile/items'
import { apply, canPay, carriedOf, forgeable, nextTemper, type Profile, type ProfileEvent, tempered, type Thing, thingOf, wornIn, wornOf, worthForging } from '../profile/profile'
import { spareOf } from '../profile/spare'
import { type Stack, stacksOf } from '../profile/stacks'
import { changes, fells, gist, type Numbers, numberOf, SOURCES } from '../profile/words'
import type { Hand } from '../render/arms/catalogue'
import type { OnAnvil } from '../render/bench'
import { blowsFor, endOf, heroAt, landsAt, sceneOf, type Show } from '../render/forging'
import { type Level, TEMPER } from '../render/temper'
import { onward, type Way } from './menu'
import type { Button } from './pad'
import type { Handled } from './handled'
import { $, el } from './page'
import { ACROSS, COLUMNS, FACES, head, MANY, named, p, ROWS } from './stand'
import { icon, purse } from './things'
import { type Cell, label, Tiles } from './tiles'

/** What was just made, for as long as it is shown: what it was before, what it cost, and how far the show has got. */
type Made = { was: Thing; cost: Cost; thing: Thing; show: Show }
/** Where the player is, as one value: before `all` they own, or close to everything for one `place`, where something may just have been `made`. The camera, the grid and the words follow from it. */
type View = { is: 'whole' } | { is: 'open'; place: Place; made: Made | null }
/** Something is meant by its number, and in the whole view what is worn by its place, bare or not. */
type At = Place | number
/** Seconds left of a show that was cut short. Until they are over, no press can be meant for the next thing. */
const REST = 0.35
/** How many pieces so much of a material is drawn as. */
const piecesOf = (m: Material, n: number) => Math.min(5, m === 'cores' || m === 'splinters' ? n : 1 + Math.ceil(n / 40))

/**
 * The smith's screen, laid out as the inventory is, with the anvil where the hero stands there. One press pays for the next temper and makes it, in one event, and then
 * it is shown. It holds where the player is, what is looked at and that show. What there is lives in the profile.
 */
export class Crafting {
  private profile!: Profile
  private view: View = { is: 'whole' }
  private at: At = 'weapon'
  /** The last answer of `sorted`, which is asked for several times on every move. */
  private last: { profile: Profile; place: Place | null; stacks: Stack[]; spare: Thing[] } | null = null
  private worn = COLUMNS.map((_, i) => new Tiles<Place>($(`#crafting .worn:nth-of-type(${i + 1})`), (place) => this.tap(place, false)))
  private bag = new Tiles<number>($('#crafting .bag'), (id, keyed) => this.tap(id, keyed), false, ACROSS)

  /** `cheer` is told of every step of the show, for what is seen and heard of it, and of moving about. */
  constructor(private send: (e: ProfileEvent) => Profile, private numbers: () => Numbers, private cheer: (what: Handled) => void) {
    for (const [id, button] of [['#forge', 'a'], ['#crafting .before', 'lb'], ['#crafting .after', 'rb']] as const) $(id).onclick = () => { this.press(button); this.focus() }
    // While something is shown, any press anywhere only gets it over with.
    addEventListener('click', (e) => { if (this.skip()) { e.stopPropagation(); e.preventDefault() } }, true)
  }

  private get place() { return this.view.is === 'open' ? this.view.place : null }
  private get made() { return this.view.is === 'open' ? this.view.made : null }
  /** What is looked at. A bare place has nothing, and neither has a hand with something in it that this build does not know. */
  private get looked(): Thing | null {
    const thing = typeof this.at === 'number' ? thingOf(this.profile, this.at) : wornIn(this.profile, this.at)
    return thing && thing.id >= 0 ? thing : null
  }
  /** What is carried, or everything for the open place, with what is worn there first. */
  private get sorted() {
    const { profile, place, last } = this
    if (last?.profile === profile && last.place === place) return last
    const worn = place && wornIn(profile, place)
    const stacks = stacksOf(profile, carriedOf(profile).filter((t) => !place || placeOf(t.kind) === place))
    this.last = { profile, place, stacks: [...(worn && worn.id >= 0 ? [{ thing: worn, ids: [worn.id], fresh: false, by: 0 }] : []), ...stacks], spare: spareOf(profile) }
    return this.last
  }
  private get stacks() { return this.sorted.stacks }
  /** Whether there is enough to make it better. Of what is spare nobody has to be told, because it is only good for taking apart. */
  private ready(thing: Thing) { return forgeable(this.profile, thing) && !this.sorted.spare.includes(thing) }
  private get stack() { const { at } = this; return typeof at === 'number' ? this.stacks.find((s) => s.ids.includes(at)) : undefined }

  /** Opens on what the smith can make better of what is worn, or else on what of that is the least tempered. */
  open(profile: Profile) {
    this.profile = profile
    this.view = { is: 'whole' }
    const worn = wornOf(profile).filter((t) => t.id >= 0 && nextTemper(t)).sort((a, b) => a.temper - b.temper)
    const first = worthForging(profile)[0] ?? worn[0]
    this.at = first ? placeOf(first.kind) : 'weapon'
    this.paint()
    $('#crafting .bag').scrollTop = 0
    this.focus()
  }
  close() { this.view = { is: 'whole' } }
  /** Goes back one step. False when there is none, and the whole screen is to be closed. */
  back() {
    if (this.skip()) return true
    const { place, looked } = this
    if (!place) return false
    if (looked && wornIn(this.profile, place)?.id === looked.id) this.at = place
    this.turn({ is: 'whole' })
    return true
  }
  /** Call every frame. */
  update(profile: Profile, dt: number) {
    const { made } = this
    if (made) this.play(made, dt)
    if (profile === this.profile) return
    this.profile = profile
    this.paint()
  }
  /** The part of the window left free for the anvil, and later for the hero. */
  hole() { return $('#crafting .hole').getBoundingClientRect() }

  /** The hero wears what is looked at, because what lies on the anvil is taken from them. */
  get trying(): Thing | null { return this.made?.thing ?? this.looked }
  /** Something was just made, so there is no doubt about what is looked at. */
  get making() { return !!this.made }
  /** Whether the anvil is seen from close by. */
  get near() { return this.view.is === 'open' }
  /** What lies on the anvil of what the hero has `on`, if it is a thing. */
  anvil(on: Pick<Thing, 'kind' | 'temper'> | null): OnAnvil | null {
    const { made } = this
    return on && { place: placeOf(on.kind), temper: made?.was.temper ?? on.temper, made: made && { to: made.thing.temper, show: made.show } }
  }
  /** How far round the hero has turned with it on, or null while the anvil is looked at. */
  get turned() { const scene = this.made && sceneOf(this.made.show); return scene?.onHero ? scene.turned : null }

  // ---------------------------------------------------------------- moving about

  go(way: Way) {
    if (this.skip()) return
    this.look(onward(this.stack?.thing.id ?? this.at, way, this.place ? [] : COLUMNS, [this.stacks.map((s) => s.thing.id)], ACROSS))
  }
  press(button: Button) {
    if (this.skip()) return
    const { place, looked } = this
    if (!place) { if (button === 'a' && looked) this.enter(placeOf(looked.kind), looked.id) }
    else if (button === 'a') this.forge()
    else if (button === 'lb' || button === 'rb') {
      // On to the next place there is anything for. The one that is open is one of them, so this ends.
      let n = PLACES.indexOf(place)
      const all = [...wornOf(this.profile).filter((t) => t.id >= 0), ...carriedOf(this.profile)]
      do n = (n + (button === 'rb' ? 1 : -1) + PLACES.length) % PLACES.length; while (!all.some((t) => placeOf(t.kind) === PLACES[n]))
      this.enter(PLACES[n])
    }
  }
  /** A press on anything goes close to it. There a finger only looks, because the next press would pay. */
  private tap(at: At, keyed: boolean) {
    const again = at === this.at || (typeof at === 'number' && this.stack?.ids.includes(at))
    if (!again) this.look(at)
    if (!this.place || (again && keyed)) this.press('a')
  }
  private look(at: At) {
    if (at === this.at || (typeof at === 'number' && this.stack?.ids.includes(at))) return
    this.at = at
    this.cheer({ type: 'look' })
    this.paint()
    this.focus()
  }
  /** Goes close to all there is for a place: to one thing of it, or the first. */
  private enter(place: Place, id?: number) {
    this.view = { is: 'open', place, made: null }
    this.at = id ?? this.stacks[0].thing.id
    this.turn(this.view)
  }
  private turn(view: View) {
    this.cheer({ type: 'turn' })
    this.view = view
    this.paint()
    this.focus()
  }
  private focus() {
    if (typeof this.at === 'number') this.bag.focus(this.stack!.thing.id)
    else { const { at } = this; this.worn.some((column) => column.focus(at)) }
  }

  // ---------------------------------------------------------------- making it

  private forge() {
    const { view, looked: was } = this
    const next = was && nextTemper(was)
    if (view.is !== 'open' || !next) return this.cheer({ type: 'short' })
    const before = this.profile
    this.profile = this.send({ type: 'temper', id: was.id, to: next.to })
    if (this.profile === before) return
    this.at = was.id
    this.view = { ...view, made: { was, cost: next.cost, thing: thingOf(this.profile, was.id)!, show: { blows: blowsFor(next.to), t: 0 } } }
    this.paint()
    this.pour()
    this.cheer({ type: 'pour' })
  }
  /** Goes on with the show, and tells what happens on the way. */
  private play({ thing, show }: Made, dt: number) {
    const { t: from } = show
    show.t += dt
    const passed = (at: number) => from < at && show.t >= at
    for (let n = 0; n < show.blows; n++) if (passed(landsAt(n))) { if (n < show.blows - 1) this.cheer({ type: 'blow', n }); else { this.cheer({ type: 'made', temper: thing.temper }); this.paint() } }
    if (thing.temper === 5 && passed(heroAt(show))) this.cheer({ type: 'light' })
    if (show.t >= endOf(show) && this.view.is === 'open') { this.view = { ...this.view, made: null }; this.paint(); this.focus() }
  }
  /** Gets a show over with. True while there is one. */
  private skip() {
    const { made } = this
    if (!made) return false
    const { show, thing: { temper } } = made
    const end = endOf(show) - REST
    if (show.t < end) {
      // Nothing is heard twice, and what was not yet is heard once. The last temper is not over with its last blow: its light is still to come.
      const heard = show.t >= (temper === 5 ? heroAt(show) : landsAt(show.blows - 1))
      show.t = end
      for (const a of $('#crafting').getAnimations({ subtree: true })) a.cancel()
      if (!heard) this.cheer({ type: 'made', temper, cut: true })
      this.paint()
    }
    return true
  }
  /** The materials go from beside the anvil into what lies on it. */
  private pour() {
    const { x, y, width, height } = this.hole()
    ;[...document.querySelectorAll<HTMLElement>('#crafting .bill .icon')].forEach((piece, i) => {
      const from = piece.getBoundingClientRect()
      const by = `translate(${x + width / 2 - from.x - from.width / 2}px, ${y + height * 0.42 - from.y - from.height / 2}px)`
      piece.animate([{ transform: 'none' }, { transform: `${by} scale(.4)`, opacity: 1, offset: 0.95 }, { transform: `${by} scale(.2)`, opacity: 0 }], { duration: 420, delay: 45 * i, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'both' })
    })
  }

  // ---------------------------------------------------------------- what it says

  private paint() {
    const { profile, view, place, made, looked, stack, stacks, at } = this
    const next = looked && !made ? nextTemper(looked) : null
    const cost = made?.cost ?? next?.cost
    $('#crafting').dataset.view = view.is
    $('#crafting').classList.toggle('showing', !!made)
    $('#crafting .purse').replaceChildren(...purse(profile, FOR_GEAR))
    COLUMNS.forEach((column, i) => this.worn[i].fill(column.map((here): Cell<Place> => {
      const thing = wornIn(profile, here)
      return {
        key: here, name: thing ? `${PLACE_NAMES[here]}: ${plainly(thing.kind)}` : `${PLACE_NAMES[here]}: nothing`, face: thing?.kind ?? FACES[here], temper: thing?.temper,
        marks: thing && this.ready(thing) ? ['ready'] : [], look: place ? 'away' : thing ? undefined : 'faint',
      }
    }), typeof at === 'number' ? null : at))
    this.bag.fill(stacks.map(({ thing, ids }): Cell<number> => ({
      key: thing.id, face: thing.kind, name: plainly(thing.kind), temper: thing.temper, count: ids.length > 1 ? `×${ids.length}` : undefined,
      marks: [...(this.ready(thing) ? ['ready' as const] : []), ...(place && wornIn(profile, place)?.id === thing.id ? ['yours' as const] : [])],
    })), stack?.thing.id ?? null, place ? 1 : ROWS)
    $('#crafting h1').textContent = place ? MANY[place] : 'The smith'
    $('#crafting .about').replaceChildren(...(made ? this.came(made) : view.is === 'open' ? this.about(looked!) : this.tell()))
    // What it took is on its way as soon as the show has begun, and is gone after that.
    $('#crafting .bill').replaceChildren(...(place && cost && !made?.show.t ? MATERIALS.filter((m) => cost[m]).map((m) => this.heap(m, cost[m]!)) : []))
    label($('#forge'), made ? 'Go on' : !place ? (looked ? 'Choose' : null) : next ? 'Forge' : null, !!made || !place || (!!next && canPay(profile, next.cost)))
    $('#crafting .leave span').textContent = place ? 'Back' : 'Leave'
  }
  /** One material of the cost, as so much of it beside the anvil, grey as far as it is missing. How much that is, is the first thing to be seen. */
  private heap(m: Material, n: number) {
    const short = this.made ? 0 : Math.max(0, n - this.profile[m])
    const all = piecesOf(m, n), there = all - Math.ceil((short / n) * all)
    return el('div', { className: short ? 'short' : '' }, el('span', {}, ...Array.from({ length: all }, (_, i) => { const piece = icon(m); piece.classList.toggle('lacking', i >= there); return piece })), el('b', { textContent: short ? `${short} more` : String(n) }))
  }
  /** What there is too little of for something. */
  private lacks(cost: Cost): Cost { return Object.fromEntries(MATERIALS.map((m) => [m, Math.max(0, (cost[m] ?? 0) - this.profile[m])])) }

  /** Everything: what is looked at, and whether the smith can make it better now. */
  private tell(): Node[] {
    const { looked, at } = this
    if (!looked) return [named(PLACE_NAMES[at as Place]), p('why', 'The smith has nothing to work on here.')]
    const next = nextTemper(looked)
    return [...head(looked), p('why', !next ? 'As good as it gets.' : forgeable(this.profile, looked) ? `Ready for temper ${next.to}.` : `${say(this.lacks(next.cost))} short of temper ${next.to}.`)]
  }
  /** One thing close up: how much better the next temper makes it, what that means in a fight, and what it will look like, or where to find what is missing. */
  private about(thing: Thing): Node[] {
    const { profile } = this, next = nextTemper(thing)
    if (!next) return [...head(thing), p('by', 'As good as it gets'), p('why dim', `${TEMPER[thing.temper].look}.`)]
    const tune = this.numbers(), arm = isArm(thing.kind)
    // What is only carried counts for nothing, so it is judged as if it were on.
    const carried = profile.carried.includes(thing)
    const now = carried ? apply(profile, { type: 'equip', id: thing.id }) : profile, then = tempered(now, thing.id)
    const [was, is] = [thing, { ...thing, temper: next.to }].map((t) => numberOf(t, profile, tune).n)
    const all = changes(now, then, tune), hand = placeOf(thing.kind) as Hand
    // How much more damage it does is said already, so of a sword or a gun only what falls sooner is worth a line.
    const means = arm ? (fells(hand, now, tune) !== fells(hand, then, tune) ? all[0] : undefined) : gist(all)
    const missing = MATERIALS.filter((m) => this.lacks(next.cost)[m])
    const { look } = TEMPER[next.to]
    return [
      ...head(thing), p('by better', `▲ ${arm ? `${Math.round((is / was - 1) * 100)}% more damage` : `${is - was} more armour`}`),
      ...(means ? [p('why', means.text)] : []),
      ...(carried ? [p('why heed', `It only counts once you ${arm ? 'hold' : 'wear'} it.`)] : []),
      ...(missing.length ? missing.map((m) => p('why source', icon(m), SOURCES[m])) : [p('why dim', `Temper ${next.to}: ${look[0].toLowerCase()}${look.slice(1)}.`)]),
    ]
  }
  /** What was just made, in as few words as can be read while looking at it. */
  private came({ thing, was, show }: Made): Node[] {
    const { name, look } = TEMPER[thing.temper as Level]
    return sceneOf(show).done ? [...head(thing), p('reached', `Temper ${thing.temper}`), p('by better', name), p('why', `${look}.`)] : [...head(was), p('why dim', `From temper ${was.temper} to ${thing.temper}`)]
  }
}
