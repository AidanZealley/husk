import { say } from '../profile/economy'
import type { Pipeline } from '../render/pipeline'
import type { Stage } from '../render/stage'
import { isItem, plainly } from '../profile/items'
import { isOpen, lastOf } from '../sim/area'
import type { Hero, Run } from '../sim/run'
import { DUNGEONS, GRADES } from '../sim/dungeon'
import { dist, type Vec } from '../sim/math'
import { type Ready, warningOf } from '../profile/ready'
import type { RegionId } from '../sim/regions'
import { canDescend, HOLD } from '../sim/step'
import { beside, isCamp, peopleIn, type Person } from '../sim/camp'
import { $, el } from './page'

/** How near the hero comes before the way down into a dungeon can be read. */
const READ = 6
/** And a gate at the camp. */
const GATE = 5
/** How near the hero is to gear on the floor when its name shows, and how many names at once. */
const [NEAR, MOST] = [8, 3]
/** How far from the crowd before a boss it is said how ready the hero is, while there is still time to turn round. */
const AHEAD = 22

const PERSONS: Record<Person, { name: string; does: string }> = { smith: { name: 'The smith', does: 'Temper your gear' }, trader: { name: 'The trader', does: 'See the wares' }, teacher: { name: 'The teacher', does: 'Learn or try a skill' } }

/** The words over doors and gear on the floor. Real text, because the picture's pixels are too coarse to read. */
export class Signs {
  private pool: HTMLElement[] = []
  /** `ready` says how ready the player is for the boss of a region, if it has one. */
  constructor(private pipe: Pipeline, private ready: (region: RegionId) => Ready | null) {}

  /** `region` is the one whose boss is on this floor, if there is one. */
  draw(run: Run, hero: Hero, stage: Stage, on: boolean, region?: RegionId) {
    this.ahead(run, hero, on ? region : undefined)
    this.pit(run, hero, stage, on)
    this.talk(run, hero, stage, on)
    const { exits } = run.area
    const all: { at: Vec; text: string; kind: string; top?: number }[] = !on ? [] : [
      ...exits.map((e) => ({ at: e.at, text: e.region ? this.gate(e.sign, e.region, dist(e.at, hero) < GATE) : e.sign, kind: isOpen(run, e) ? 'open' : 'shut' })),
      ...peopleIn(run.area).map(({ id, at }) => ({ at, text: PERSONS[id].name, kind: 'open' })),
    ].filter((s) => stage.shows(s.at))
    // Gear says what it is until it is in the hero's hands, but never over a fight. What a material is can be seen.
    if (on && !run.fight) for (const { item, top, ...at } of stage.finds.gearNear(hero, NEAR).slice(0, MOST)) if (isItem(item)) all.push({ at, text: plainly(item), kind: 'find', top })
    const named: [number, number][] = []
    /** What the signs of a camp may not cover: the words in the corner, and each other. */
    const taken = isCamp(run.area) ? ['#wave', '#left'].map((id) => $(id).getBoundingClientRect()).filter((r) => r.width) : []
    all.forEach(({ at, text, kind, top }, i) => {
      const p = (this.pool[i] ??= $('#signs').appendChild(el('p')))
      if (p.textContent !== text) p.textContent = text
      if (p.className !== kind) p.className = kind
      const [x, y] = this.pipe.locate(at.x, at.z, stage.focus, top)
      p.hidden = x < -100 || y < -100 || x > innerWidth + 100 || y > innerHeight + 200
      // Where several lie in a heap only the nearest are named, because names on top of each other say nothing.
      if (kind === 'find' && !p.hidden) {
        if (named.some(([a, b]) => Math.abs(x - a) < 190 && Math.abs(y - b) < 34)) p.hidden = true
        else named.push([x, y])
      }
      // Above a door.
      const up = Math.round(y - this.pipe.rise(top === undefined ? 0.18 : 0.012))
      p.style.transform = `translate(${isCamp(run.area) && !p.hidden ? this.within(p, x, up, taken) : `${Math.round(x)}px, ${up}px`}) translate(-50%, -100%)`
    })
    for (let i = all.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }

  /** The camp is small enough that nobody in it should go without a name, so a sign there stays on the window, and goes under whatever it would cover. */
  private within(p: HTMLElement, x: number, y: number, taken: { left: number; right: number; top: number; bottom: number }[]) {
    const [w, h] = [p.offsetWidth, p.offsetHeight]
    const left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)))
    let top = Math.round(Math.max(8, y - h))
    // From the top down, so that going under one never puts it over another already passed.
    for (const o of [...taken].sort((a, b) => a.top - b.top)) if (left < o.right + 8 && left + w > o.left - 8 && top < o.bottom + 4 && top + h > o.top - 4) top = Math.round(o.bottom + 6)
    taken.push({ left, right: left + w, top, bottom: top + h })
    return `${left + w / 2}px, ${top + h}px`
  }

  /** A gate names its region and says whether the hero is ready for its boss, and to whoever comes up to it, what to do about that. */
  private gate(name: string, region: RegionId, near: boolean) {
    const ready = this.ready(region)
    if (!ready) return name
    if (!near) return `${name}\n${ready.next ? 'Not ready' : 'Ready'} for ${ready.boss}`
    return `${name}\n${warningOf(ready)}\n${ready.next ? `${ready.next}.` : 'You are ready.'}`
  }

  /** The same before a boss's hall, until whoever is met there first wakes: the crowd in front of it, or the boss. Beside it is the way home, so that turning back is as easy as going on. */
  private ahead(run: Run, hero: Hero, region?: RegionId) {
    const { groups } = run.area
    const [first] = lastOf(run.area)
    const near = region && first !== undefined && !run.fight && run.groups[first].kind === 'asleep' && dist(groups[first].at, hero) < AHEAD
    const ready = near ? this.ready(region) : null
    const sign = $('#ahead')
    sign.hidden = !ready
    if (!ready) return
    const says = `${warningOf(ready)} ${ready.next ? `${ready.next}.` : 'You are ready.'}`
    if (sign.dataset.says === says) return
    sign.dataset.says = says
    sign.querySelector('strong')!.textContent = `${ready.boss[0].toUpperCase()}${ready.boss.slice(1)} is near`
    sign.querySelector('p')!.textContent = says
    // Whoever is ready has no use for it, and it would only be in the way.
    sign.querySelector('button')!.hidden = !ready.next
  }

  /** The button that deals with whoever the hero stands by, over their name. */
  private talk(run: Run, hero: Hero, stage: Stage, on: boolean) {
    const who = on ? beside(run.area, hero) : undefined
    const button = $('#talk')
    button.hidden = !who
    if (!who) return
    const say = button.querySelector('span')!
    if (say.textContent !== PERSONS[who.id].does) say.textContent = PERSONS[who.id].does
    const [x, y] = this.pipe.locate(who.at.x, who.at.z, stage.focus)
    const half = button.offsetWidth / 2 + 8
    button.style.transform = `translate(${Math.round(Math.max(half, Math.min(innerWidth - half, x)))}px, ${Math.round(Math.max(button.offsetHeight + 8, y - this.pipe.rise(0.23)))}px) translate(-50%, -100%)`
  }

  /** What a way down says of the dungeon under it, and the button that takes it. Not during a fight, which it would cover. */
  private pit(run: Run, hero: Hero, stage: Stage, on: boolean) {
    const { pit, area } = run
    const sign = $('#pit')
    const near = on && !run.fight && pit?.now.kind === 'open' && dist(area.pit!, hero) < READ && stage.shows(area.pit!)
    sign.hidden = !near
    if (!near || pit.now.kind !== 'open') return
    const says = `${pit.grade} ${pit.stuff}`
    if (sign.dataset.says !== says) {
      sign.dataset.says = says
      const { prize, stuff, splinters, danger, rooms } = DUNGEONS[pit.grade]
      const rank = GRADES.indexOf(pit.grade) + 1
      sign.querySelector('.rank')!.replaceChildren(...GRADES.map((_, i) => el('b', { className: i < rank ? 'on' : '' })))
      sign.querySelector('.prize')!.textContent = `${pit.stuff && stuff ? stuff.prize : prize}${splinters ? `, and ${say({ splinters })}` : ''}`
      sign.querySelector('.danger')!.textContent = `${danger}. ${rooms.length} rooms and no way out until the end. Fall in there and the dive is over.`
    }
    const button = sign.querySelector('button')!
    button.disabled = !canDescend(run, hero)
    button.style.setProperty('--held', String(Math.min(1, pit.now.held / HOLD)))
    // Beside the way down, where it hides neither that nor the hero, and never off the window.
    const [x, y] = this.pipe.locate(area.pit!.x, area.pit!.z, stage.focus)
    const [w, h] = [sign.offsetWidth, sign.offsetHeight]
    const aside = innerHeight * 0.17
    const left = x + aside + w < innerWidth ? x + aside : x - aside - w
    sign.style.transform = `translate(${Math.round(Math.max(8, Math.min(innerWidth - w - 8, left)))}px, ${Math.round(Math.max(8, Math.min(innerHeight - h - 8, y - h / 2)))}px)`
  }
}
