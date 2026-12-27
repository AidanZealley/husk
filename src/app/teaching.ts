import { FOR_SKILLS, wordFor } from '../profile/economy'
import { atCamp, canPay, type Profile, type ProfileEvent } from '../profile/profile'
import { levelOf, nextLevel, shownTo, usedIn, worthLearning } from '../profile/skills'
import { SOURCES } from '../profile/words'
import { REGIONS } from '../sim/regions'
import { isSpell, kindOf, SKILL_KINDS, type SkillId, type SkillKind, type SkillLevel, SKILLS, skillOf } from '../sim/skills'
import { SIGNATURES } from '../sim/weapons'
import { type Card, card } from './cards'
import type { Handled } from './handled'
import { onward, type Way } from './menu'
import type { Button } from './pad'
import { $, el } from './page'
import { ACROSS, named, p } from './stand'
import { icon } from './things'
import { label, Tiles } from './tiles'

const WITH: Record<SkillKind, string> = { sword: 'Quick swords', heavy: 'Heavy swords', spell: 'A spell' }
/** What one is done with, and how much of the dust it takes. */
export const takes = (id: SkillId) => `${WITH[kindOf(id)]}. ${isSpell(id) ? 'All' : SIGNATURES[id].costs < 0.5 ? 'A quarter of' : 'Half'} your dust.`
/** All there are of each kind, whether or not the teacher will show them yet. One that no region teaches isn't in the game yet, and is only here for whoever was given it (`?everything`). */
const columnsOf = ({ known }: Profile) => SKILL_KINDS.map((kind) => SKILLS.filter((id) => kindOf(id) === kind && (known[id] || regionOf(id))))
/** A level of a skill, to be tried on the dummies. */
export type Trial = { id: SkillId; level: SkillLevel }

/**
 * The teacher's screen: every heavy attack and spell as a card, in a column for each kind, and the one that is looked at large, with what it does and what each level adds.
 * It has one view, so all it holds is what is looked at. What is known and what it costs is asked of the profile. `lend` closes it and lets the hero try something.
 */
export class Teaching {
  private profile!: Profile
  private at: SkillId = 'line'
  private columns = SKILL_KINDS.map((kind) => new Tiles<SkillId>($(`#teaching .${kind}`), (id, keyed) => this.tap(id, keyed)))
  /** The hero is not seen here, so they put nothing on. */
  readonly trying = null

  constructor(private send: (e: ProfileEvent) => Profile, private say: (what: Handled) => void, private lend: (trial: Trial) => void) {
    for (const [id, button] of [['#learn', 'a'], ['#try', 'x'], ['#use', 'y']] as const) $(id).onclick = () => { this.press(button); this.focus() }
  }

  private get next() { return nextLevel(this.profile, this.at) }
  private get shown() { return shownTo(this.profile).includes(this.at) }

  /** Opens on what was just tried, or on what can be learned now. */
  open(profile: Profile, tried?: SkillId) {
    this.profile = profile
    this.at = tried ?? worthLearning(profile)[0] ?? shownTo(profile).find((id) => !profile.known[id]) ?? usedIn(profile, 'sword').id
    this.paint()
    this.focus()
  }
  close() {}
  back() { return false }
  /** Call every frame. Nothing is done unless something changed. */
  update(profile: Profile) {
    if (profile === this.profile) return
    this.profile = profile
    this.paint()
  }
  /** No part of the window is left for the hero, so nothing is drawn behind it. */
  hole() { return new DOMRect() }

  go(way: Way) { this.look(onward(this.at, way, columnsOf(this.profile), [], ACROSS)) }
  press(button: Button) {
    const { at, next, profile } = this
    if (button === 'a' && next) this.learn(next.to)
    if (button === 'y' && profile.known[at] && usedIn(profile, kindOf(at))?.id !== at) this.ask({ type: 'choose', skill: at })
    // There is nobody to try it on but at a camp. What would be tried is the level that is to be had next, or the last.
    if (button === 'x' && this.shown && atCamp(profile)) this.lend({ id: at, level: next?.to ?? (levelOf(profile, at) as SkillLevel) })
  }
  /** A finger only looks, because the next press would pay. */
  private tap(id: SkillId, keyed: boolean) { if (id !== this.at) this.look(id); else if (keyed) this.press('a') }
  private look(id: SkillId) {
    if (id === this.at) return
    this.at = id
    this.say({ type: 'look' })
    this.paint()
    this.focus()
  }
  private focus() { this.columns.some((column) => column.focus(this.at)) }

  private learn(to: SkillLevel) {
    const before = this.profile
    this.ask({ type: 'learn', skill: this.at, to })
    if (this.profile === before) return
    const line = $('#teaching .got')
    line.textContent = to === 1 ? 'Learned' : `Now at level ${to}`
    line.getAnimations().forEach((a) => a.cancel())
    line.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 2600 })
    for (const lit of ['#teaching .shown .card', '#teaching [aria-pressed=true] .face']) $(lit).animate([{ filter: 'brightness(4)' }, { filter: 'brightness(1)' }], { duration: 700, easing: 'ease-out' })
  }
  private ask(e: ProfileEvent) {
    this.profile = this.send(e)
    this.paint()
  }

  // ---------------------------------------------------------------- what it says

  private cardOf(id: SkillId): Card {
    const { profile } = this
    const level = levelOf(profile, id)
    return { id, level, state: !shownTo(profile).includes(id) ? 'far' : !level ? 'new' : usedIn(profile, kindOf(id))?.id === id ? 'used' : 'known' }
  }
  private paint() {
    const { profile, at, next, shown } = this
    const can = worthLearning(profile)
    const all = columnsOf(profile)
    this.columns.forEach((column, i) => column.fill(all[i].map((id) => ({ key: id, face: this.cardOf(id), name: '', marks: can.includes(id) ? ['learn'] : [] })), at))
    $('#teaching .shown div').replaceChildren(card(this.cardOf(at)))
    const { name, does, levels } = skillOf(at)
    const known = levelOf(profile, at)
    $('#teaching .about').replaceChildren(
      named(name), p('dim', takes(at)), p('why', shown ? does : `The teacher shows you this once you have reached ${REGIONS[regionOf(at)!].name.replace(/^The/, 'the')}.`),
      ...(shown && levels.length > 1 ? [el('ol', { className: 'levels' }, ...levels.map(({ adds }, i) => el('li', { textContent: adds, className: i < known ? 'has' : i === known ? 'next' : '' })))] : []),
    )
    this.price()
    label($('#try'), shown && atCamp(profile) ? `Try ${next && next.to > 1 ? `level ${next.to}` : 'it'}` : null)
    const used = usedIn(profile, kindOf(at))?.id === at
    label($('#use'), known ? (used ? 'In use' : 'Use it') : null, !used)
  }
  /** What the next level takes, what there is of that, and where to get what is missing. */
  private price() {
    const { profile, next } = this
    const all = FOR_SKILLS.filter((m) => next?.cost[m])
    const short = all.find((m) => profile[m] < next!.cost[m]!)
    label($('#learn'), next && (next.to === 1 ? 'Learn it' : 'Raise it'), !!next && canPay(profile, next.cost), el('em', { }, ...all.flatMap((m) => [icon(m), String(next!.cost[m])])))
    $('#teaching .have').textContent = !next ? (this.shown ? 'You know all there is to it.' : '') : `You have ${all.map((m) => `${profile[m]} ${wordFor(m, profile[m])}`).join(' and ')}.${short ? ` ${SOURCES[short]}` : ''}`
  }
}
const regionOf = (id: SkillId) => (Object.keys(REGIONS) as (keyof typeof REGIONS)[]).find((region) => REGIONS[region].teaches.includes(id))
