import { say } from '../profile/economy'
import type { Pipeline } from '../render/pipeline'
import type { Stage } from '../render/stage'
import { isItem, plainly } from '../profile/items'
import { doorAt, isOpen } from '../sim/area'
import { NEAR_DOOR } from '../render/doors'
import type { Hero, Run } from '../sim/run'
import { DUNGEONS, GRADES } from '../sim/dungeon'
import { dist, type Vec } from '../sim/math'
import { canDescend, HOLD } from '../sim/step'
import { beside, isCamp, peopleIn, type Person } from '../sim/camp'
import { $, el } from './page'

/** How near the hero comes before the way down into a dungeon can be read. */
const READ = 6
/** How high over the floor the name of a door is, which clears the arch of any of them. */
const ARCH = 5
/** How near the hero is to gear on the floor when its name shows, and how many names at once. */
const [NEAR, MOST] = [8, 3]

const PERSONS: Record<Person, { name: string; does: string }> = { smith: { name: 'The smith', does: 'Temper your gear' }, trader: { name: 'The trader', does: 'See the wares' }, teacher: { name: 'The teacher', does: 'Learn or swap a skill' } }

/** The words over doors and gear on the floor. Real text, because the picture's pixels are too coarse to read. */
export class Signs {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline) {}

  draw(run: Run, hero: Hero, stage: Stage, on: boolean) {
    this.pit(run, hero, stage, on)
    this.talk(run, hero, stage, on)
    const { exits } = run.area
    const all: { at: Vec; text: string; kind: string; top?: number }[] = !on ? [] : [
      // A door says its name to whoever comes up to it, as it opens.
      ...exits.filter((e) => dist(e.at, hero) < NEAR_DOOR).map((e) => ({ at: e.at, text: e.sign, kind: isOpen(run, e) ? `door ${e.region ?? ''}` : 'door shut', top: ARCH })),
      ...peopleIn(run).map(({ id, at }) => ({ at, text: PERSONS[id].name, kind: 'open' })),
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
      const margin = isCamp(run.area) ? 0 : 100
      p.hidden = x < -margin || y < -margin || x > innerWidth + margin || y > innerHeight + 200
      // Where several lie in a heap only the nearest are named, because names on top of each other say nothing.
      if (kind === 'find' && !p.hidden) {
        if (named.some(([a, b]) => Math.abs(x - a) < 190 && Math.abs(y - b) < 34)) p.hidden = true
        else named.push([x, y])
      }
      // Above a door.
      const up = Math.round(y - this.pipe.rise(top === undefined ? 0.18 : 0.012))
      p.style.transform = `translate(${(isCamp(run.area) || kind.startsWith('door')) && !p.hidden ? this.within(p, x, up, taken) : `${Math.round(x)}px, ${up}px`}) translate(-50%, -100%)`
    })
    for (let i = all.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }

  /** Keep nearby names on the window, below anything they would cover. */
  private within(p: HTMLElement, x: number, y: number, taken: { left: number; right: number; top: number; bottom: number }[]) {
    const [w, h] = [p.offsetWidth, p.offsetHeight]
    const left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)))
    let top = Math.round(Math.max(8, y - h))
    // From the top down, so that going under one never puts it over another already passed.
    for (const o of [...taken].sort((a, b) => a.top - b.top)) if (left < o.right + 8 && left + w > o.left - 8 && top < o.bottom + 4 && top + h > o.top - 4) top = Math.round(o.bottom + 6)
    taken.push({ left, right: left + w, top, bottom: top + h })
    return `${left + w / 2}px, ${top + h}px`
  }

  /** The button for what the hero stands at: through a door, under its name, or to deal with someone, over theirs. */
  private talk(run: Run, hero: Hero, stage: Stage, on: boolean) {
    const door = on ? doorAt(run, hero) : undefined
    const who = on ? beside(run, hero) : undefined
    const button = $('#talk')
    button.hidden = !door && !who
    if (!door && !who) return
    const does = door ? 'Enter' : PERSONS[who!.id].does
    const say = button.querySelector('span')!
    if (say.textContent !== does) say.textContent = does
    const { at } = (door ?? who)!
    const [x, y] = this.pipe.locate(at.x, at.z, stage.focus)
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
      const { prize, stuff, splinters } = DUNGEONS[pit.grade]
      const rank = GRADES.indexOf(pit.grade) + 1
      sign.querySelector('.rank')!.replaceChildren(...GRADES.map((_, i) => el('b', { className: i < rank ? 'on' : '' })))
      sign.querySelector('.prize')!.textContent = `${pit.stuff && stuff ? stuff.prize : prize}${splinters ? `, and ${say({ splinters })}` : ''}`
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
