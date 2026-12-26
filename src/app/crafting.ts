import { type Cost, ECONOMY, type Material, MATERIALS, say, wordFor } from '../profile/economy'
import { isArm, type Item, PLACES, placeOf, plainly } from '../profile/items'
import { apply, canPay, carriedOf, nextTemper, type Profile, type ProfileEvent, strengthOf, tempered, type Thing, thingOf, wornOf, worthForging } from '../profile/profile'
import { changes, type Numbers, numberOf, SOURCES } from '../profile/words'
import type { OnAnvil } from '../render/bench'
import { blowsFor, endOf, heroAt, landsAt, sceneOf, type Show } from '../render/forging'
import { type Level, TEMPER } from '../render/temper'
import type { Way } from './menu'
import type { Button } from './pad'
import type { Handled } from './handled'
import { $, el } from './page'
import { aside, icon, purse } from './things'
import { label, Tiles } from './tiles'

const TABS = ['equipment', 'skills', 'spells'] as const
type Tab = (typeof TABS)[number]
type Key = number | 'heart'
/** What can be made better, or made: a line in the list. `next` is what comes of it, or null at the top. */
type Line = {
  key: Key; face: Item | Material; name: string; temper?: number
  group: 'You wear' | 'You carry' | 'You can make'
  next: { event: ProfileEvent; cost: Cost } | null
}
/** What each tab lists, and what it says while that is nothing. Skills and spells only need a list here, once it is settled how they are found. */
const LISTS: Record<Tab, { name: string; lines(p: Profile, at: Key): Line[]; empty: string }> = {
  equipment: { name: 'Equipment', lines: equipment, empty: '' },
  skills: { name: 'Skills', lines: () => [], empty: 'You have no skills yet. Once you do, they are made better here.' },
  spells: { name: 'Spells', lines: () => [], empty: 'You have no spells yet. Once you do, they are made better here.' },
}
const GROUPS = ['You wear', 'You carry', 'You can make'] as const

/** What is worn, then what is carried and can still go further, and a heart last. What is looked `at` is always there, so it stays when its last temper is made. */
function equipment(p: Profile, at: Key): Line[] {
  const line = (group: Line['group']) => (t: Thing): Line => {
    const next = nextTemper(t)
    return { key: t.id, face: t.kind, name: plainly(t.kind), temper: t.temper, group, next: next && { event: { type: 'temper', id: t.id, to: next.to }, cost: next.cost } }
  }
  const carried = carriedOf(p).filter((t) => nextTemper(t) || t.id === at).sort((a, b) => PLACES.indexOf(placeOf(a.kind)) - PLACES.indexOf(placeOf(b.kind)) || strengthOf(b) - strengthOf(a) || a.id - b.id)
  return [
    // A hand can hold something that this build does not know, and that can't be made better.
    ...wornOf(p).filter((t) => t.id >= 0).map(line('You wear')), ...carried.map(line('You carry')),
    { key: 'heart', face: 'hearts', name: 'A heart', group: 'You can make', next: { event: { type: 'heart' }, cost: ECONOMY.heart } },
  ]
}
/** What was just made, for as long as it is shown: what it was before, what it cost, and how far the show has got. */
type Made = { was: Line; cost: Cost; thing: Thing | null; show: Show }
/** Seconds left of a show that was cut short. Until they are over, no press can be meant for the next thing. */
const REST = 0.35

/**
 * The smith's screen: what can be made better, what comes of it, and what it takes. One press pays and makes it, in one event, and then it is shown.
 * It holds what is being looked at and that show. What there is lives in the profile.
 */
export class Crafting {
  private profile!: Profile
  private tab: Tab = 'equipment'
  private at: Key = 'heart'
  private made: Made | null = null
  private tabs = new Tiles<Tab>($('#crafting .tabs div'), (tab) => this.turn(tab), true)
  private rows = GROUPS.map((group) => ({ group, tiles: new Tiles<Key>($(`#crafting [data-group="${group}"] div`), (key, keyed) => (keyed && key === this.at ? this.press('a') : this.look(key)), true) }))

  /** `cheer` is told of every step of the show, for what is seen and heard of it, and of moving about. */
  constructor(private send: (e: ProfileEvent) => Profile, private numbers: () => Numbers, private cheer: (what: Handled) => void) {
    $('#forge').onclick = () => { this.press('a'); this.focus() }
    for (const [id, button] of [['#crafting .tabs .before', 'lb'], ['#crafting .tabs .after', 'rb']] as const) $(id).onclick = () => this.press(button)
    // While something is shown, any press anywhere only gets it over with.
    addEventListener('click', (e) => { if (this.skip()) { e.stopPropagation(); e.preventDefault() } }, true)
  }

  private get lines() { return LISTS[this.tab].lines(this.profile, this.at) }
  private get line() { return this.lines.find((l) => l.key === this.at) }

  /** Opens on what the smith can make better of what is worn, or else on what of that is the least tempered. */
  open(profile: Profile) {
    this.profile = profile
    this.tab = 'equipment'
    this.made = null
    const worn = wornOf(profile).filter((t) => t.id >= 0 && nextTemper(t)).sort((a, b) => a.temper - b.temper)
    this.at = (worthForging(profile)[0] ?? worn[0])?.id ?? this.lines[0].key
    this.paint()
    this.focus()
  }
  close() { this.made = null }
  back() { return this.skip() }
  /** Call every frame. */
  update(profile: Profile, dt: number) {
    const { made } = this
    if (made) this.play(made, dt)
    if (profile === this.profile) return
    this.profile = profile
    if (!this.line && this.lines[0]) this.at = this.lines[0].key
    this.paint()
  }
  hole() { return $('#crafting .hole').getBoundingClientRect() }

  /** The hero wears what is looked at, because what lies on the anvil is taken from them. */
  get trying(): Thing | null { return this.made ? this.made.thing : typeof this.at === 'number' && this.tab === 'equipment' ? thingOf(this.profile, this.at) ?? null : null }
  /** Something was just made, so there is no doubt about what is looked at. */
  get making() { return !!this.made }
  /** What lies on the anvil of what the hero has `on`, if it is a thing. */
  anvil(on: Pick<Thing, 'kind' | 'temper'> | null): OnAnvil | null {
    const { made } = this
    if (!on) return null
    const place = placeOf(on.kind)
    if (made) return { place, now: made.was.temper as Level, next: on.temper, show: made.show }
    return { place, now: on.temper, next: nextTemper(on)?.to ?? null, show: null }
  }
  /** How far round the hero has turned with it on, or null while the anvil is looked at. */
  get turned() { const scene = this.made && sceneOf(this.made.show); return scene?.onHero ? scene.turned : null }

  // ---------------------------------------------------------------- moving about

  go(way: Way) {
    if (this.skip() || way === 'left' || way === 'right') return
    const { lines } = this
    const n = lines.findIndex((l) => l.key === this.at)
    const to = lines[n + (way === 'down' ? 1 : -1)]
    if (to) this.look(to.key)
  }
  press(button: Button) {
    if (this.skip()) return
    if (button === 'a') this.forge()
    if (button === 'lb' || button === 'rb') this.turn(TABS[(TABS.indexOf(this.tab) + (button === 'rb' ? 1 : -1) + TABS.length) % TABS.length])
  }
  private look(key: Key) {
    if (key === this.at) return this.focus()
    this.at = key
    this.cheer({ type: 'look' })
    this.paint()
    this.focus()
  }
  private turn(tab: Tab) {
    if (tab === this.tab) return
    this.tab = tab
    this.cheer({ type: 'turn' })
    if (!this.line && this.lines[0]) this.at = this.lines[0].key
    this.paint()
    this.focus()
  }
  private focus() {
    if (!this.rows.some(({ tiles }) => tiles.focus(this.at))) this.tabs.focus(this.tab)
  }

  // ---------------------------------------------------------------- making it

  private forge() {
    const was = this.line
    if (!was?.next) return this.cheer({ type: 'short' })
    const before = this.profile
    this.profile = this.send(was.next.event)
    if (this.profile === before) return
    const thing = typeof was.key === 'number' ? thingOf(this.profile, was.key)! : null
    this.made = { was, cost: was.next.cost, thing, show: { blows: thing ? blowsFor(thing.temper) : 1, worn: !!thing, t: 0 } }
    this.paint()
    this.fly(was.next.cost)
    this.cheer({ type: 'pour' })
  }
  /** Goes on with the show, and tells what happens on the way. */
  private play(made: Made, dt: number) {
    const { show } = made
    const { t: from } = show
    show.t += dt
    const passed = (at: number) => from < at && show.t >= at
    for (let n = 0; n < show.blows; n++) if (passed(landsAt(n))) { if (n < show.blows - 1) this.cheer({ type: 'blow', n }); else { this.cheer({ type: 'made', temper: made.thing?.temper ?? null }); this.paint() } }
    if (made.thing?.temper === 5 && passed(heroAt(show))) this.cheer({ type: 'light' })
    if (show.t >= endOf(show)) { this.made = null; this.paint(); this.focus() }
    else this.fill(made)
  }
  /** Gets a show over with. True while there is one. */
  private skip() {
    const { made } = this
    if (!made) return false
    const end = endOf(made.show) - REST
    if (made.show.t < end) {
      // Nothing is heard twice, and what was not yet is heard once.
      const temper = made.thing?.temper ?? null
      // The last temper is not over with its last blow. Its light is still to come.
      const heard = made.show.t >= (temper === 5 ? heroAt(made.show) : landsAt(made.show.blows - 1))
      made.show.t = end
      for (const a of $('#crafting').getAnimations({ subtree: true })) a.cancel()
      if (!heard) this.cheer({ type: 'made', temper, cut: true })
      this.paint()
    }
    return true
  }
  /** A few pieces of each material, from the purse into its mould. */
  private fly(cost: Cost) {
    for (const m of MATERIALS) {
      const [from, to] = [$('#crafting .purse').querySelector(`[data-of=${m}] .icon`), $('#crafting .moulds').querySelector(`[data-of=${m}] .icon`)].map((e) => e?.getBoundingClientRect())
      if (!cost[m] || !from || !to) continue
      for (let i = 0; i < Math.min(4, cost[m]); i++) {
        const piece = icon(m)
        piece.classList.add('flying')
        $('#crafting').append(piece)
        const at = (r: DOMRect) => `translate(${r.x + r.width / 2}px, ${r.y + r.height / 2}px) translate(-50%, -50%)`
        const flight = piece.animate([{ transform: at(from), opacity: 1 }, { transform: at(to), opacity: 1 }], { duration: 380, delay: 90 * i, easing: 'cubic-bezier(.5, 0, .9, .6)', fill: 'backwards' })
        flight.onfinish = flight.oncancel = () => piece.remove()
      }
    }
  }

  // ---------------------------------------------------------------- what it says

  private paint() {
    const p = this.profile
    const { lines, line, made, tab } = this
    $('#crafting').classList.toggle('showing', !!made)
    $('#crafting .purse').replaceChildren(...purse(p))
    this.tabs.fill(TABS.map((key) => ({ key, name: LISTS[key].name, face: null })), tab)
    for (const { group, tiles } of this.rows) {
      const own = lines.filter((l) => l.group === group)
      $(`#crafting [data-group="${group}"]`).hidden = !own.length
      tiles.fill(own.map((l) => ({ key: l.key, face: l.face, name: l.name, temper: l.temper, marks: l.next && canPay(p, l.next.cost) ? ['ready' as const] : [] })), line?.key ?? null)
    }
    $('#crafting .empty').textContent = lines.length ? '' : LISTS[tab].empty
    // On the anvil itself for a thing. What is no thing has only its picture.
    $('#crafting .hole').replaceChildren(...(line && typeof line.key !== 'number' ? [icon(line.face)] : []))
    const cost = made?.cost ?? line?.next?.cost
    $('#crafting .moulds').replaceChildren(...(cost ? MATERIALS.filter((m) => cost[m]).map((m) => this.mould(m, cost[m]!)) : []))
    if (made) this.fill(made)
    $('#crafting .side').replaceChildren(...(line ? (made ? this.came(made) : this.about(line)) : []))
    const can = !!line?.next && canPay(p, line.next.cost)
    const does = !line ? null : !line.next ? 'As good as it gets' : !can ? 'Not enough yet' : line.key === 'heart' ? 'Make a heart' : `Forge to temper ${line.temper! + 1}`
    label($('#forge'), made ? 'Go on' : does, !!made || can)
    $('#forge').classList.toggle('main', can && !made)
  }
  /** One material of the cost. What is missing is the first thing to be seen. */
  private mould(m: Material, n: number) {
    const has = this.profile[m]
    const short = this.made ? 0 : Math.max(0, n - has)
    const box = el('div', { className: `mould ${short ? 'short' : ''}` }, el('i', { className: 'pour' }), icon(m),
      el('strong', { textContent: short ? `${short} more` : String(n) }),
      el('p', {}, wordFor(m, short || n), ...(this.made ? [] : [el('small', { textContent: short ? `${has} of ${n}` : `of your ${has}` })])))
    box.dataset.of = m
    return box
  }
  private fill({ show }: Made) { $('#crafting .moulds').style.setProperty('--full', String(sceneOf(show).poured)) }

  /** Where more of what is missing comes from. */
  private sources(cost: Cost) {
    return MATERIALS.filter((m) => this.profile[m] < (cost[m] ?? 0)).map((m) => el('p', { className: 'source' }, icon(m), SOURCES[m]))
  }

  /** What it is now beside what it would be, and what that means. */
  private about({ key, next }: Line): Node[] {
    const p = this.profile
    if (key === 'heart') return [
      el('div', { className: 'cards one' }, el('div', { className: 'card on' }, el('small', { textContent: 'You can make' }), icon('hearts'), el('h2', { textContent: 'A heart' }), el('p', { className: 'dim', textContent: `You have ${p.hearts}` }))),
      el('p', { className: 'why better', textContent: `${say(ECONOMY.heart)} become one.`.replace(/^./, (c) => c.toUpperCase()) }),
      el('p', { className: 'dim', textContent: 'It takes one to bring anything to temper 5. Deep dungeons hold them too.' }),
      ...this.sources(ECONOMY.heart),
    ]
    const thing = thingOf(p, key as number)!
    const heading = el('h2', { className: 'which' }, plainly(thing.kind), el('small', { textContent: aside(thing.kind) }))
    if (!next) return [heading, el('div', { className: 'cards one' }, this.card(thing, 'Now', null, true)), el('p', { className: 'why', textContent: 'Nothing the smith knows can make it better.' })]
    // What is only carried counts for nothing, so it is judged as if it were on.
    const on = p.carried.includes(thing)
    const now = on ? apply(p, { type: 'equip', id: thing.id }) : p
    const [first, ...rest] = changes(now, tempered(now, thing.id), this.numbers())
    const { name, look } = TEMPER[(thing.temper + 1) as Level]
    return [
      heading,
      el('div', { className: 'cards' }, this.card(thing, 'Now', null), this.card({ ...thing, temper: (thing.temper + 1) as Level }, 'Then', thing)),
      ...(first ? [el('p', { className: `why ${first.way ?? ''}`, textContent: first.text })] : []),
      ...rest.map(({ text, way }) => el('p', { className: way ?? '', textContent: text })),
      ...(on ? [el('p', { className: 'heed', textContent: 'You carry it. It only counts once you wear it.' })] : []),
      ...this.sources(next.cost),
      el('p', { className: 'dim last', textContent: `${name}: ${look[0].toLowerCase()}${look.slice(1)}.` }),
    ]
  }
  /** `before` is what it was, for the one that is to come. One with nothing to come stands alone, and has room for its picture. */
  private card(thing: Thing, over: string, before: Thing | null, alone = false) {
    const [{ n, unit }, was] = [thing, before ?? thing].map((t) => numberOf(t, this.profile, this.numbers()))
    const by = Number((n - was.n).toFixed(1))
    return el('div', { className: `card ${before ? 'on' : ''}` }, el('small', { textContent: over }), ...(alone ? [icon(thing.kind), el('h2', { textContent: `Temper ${thing.temper}` }), el('p', { className: 'dim', textContent: TEMPER[thing.temper].name })] : [el('p', { className: 'temper' }, `Temper ${thing.temper}`)]),
      el('p', { className: 'number' }, String(n), el('small', { textContent: unit })), ...(before ? [el('p', { className: 'better', textContent: `▲ ${by} better` })] : []))
  }
  /** What was just made, in as few words as can be read while looking at it. */
  private came({ thing, was, show }: Made): Node[] {
    if (!thing) return [el('h2', { className: 'which', textContent: 'A heart' }), el('p', { className: 'why better', textContent: sceneOf(show).done ? `You have ${this.profile.hearts}.` : '' })]
    const { name, look } = TEMPER[thing.temper]
    return [el('h2', { className: 'which', textContent: plainly(thing.kind) }), el('p', { className: 'dim', textContent: aside(thing.kind) }),
      ...(sceneOf(show).done ? [el('p', { className: 'reached', textContent: `Temper ${thing.temper}` }), el('p', { className: 'why better', textContent: name }), el('p', { textContent: `${look}.` })] : [el('p', { className: 'dim', textContent: `From temper ${was.temper} to ${thing.temper}` })])]
  }
}
