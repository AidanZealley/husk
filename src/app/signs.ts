import type { Pipeline } from '../render/pipeline'
import type { Stage } from '../render/stage'
import { isItem, isMaterial, kindOf, say } from '../profile/items'
import { isOpen } from '../sim/area'
import { AIR } from '../sim/finds'
import type { Hero, Run } from '../sim/run'
import { DUNGEONS, GRADES } from '../sim/dungeon'
import { dist } from '../sim/math'
import { canDescend, HOLD } from '../sim/step'
import { beside, isCamp, PEOPLE, type Person } from '../sim/camp'
import { $, el } from './page'

/** How near the hero comes before the way down into a dungeon can be read. */
const READ = 6

const PERSONS: Record<Person, { name: string; does: string }> = { smith: { name: 'The smith', does: 'Temper your gear' }, trader: { name: 'The trader', does: 'See the wares' } }

/** The words over doors and finds. Real text, because the picture's pixels are too coarse to read. */
export class Signs {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline) {}

  draw(run: Run, hero: Hero, stage: Stage, on: boolean) {
    this.pit(run, hero, stage, on)
    this.talk(run, hero, stage, on)
    const { exits } = run.area
    const all = !on ? [] : [
      ...exits.map((e) => ({ at: e.at, text: e.sign, kind: isOpen(run, e) ? 'open' : 'shut' })),
      ...(isCamp(run.area) ? PEOPLE.map(({ id, at }) => ({ at, text: PERSONS[id].name, kind: 'open' })) : []),
      ...run.finds.flatMap(({ now, item, n }) => (now.kind === 'lying' && now.t > AIR ? [{ at: now, text: isItem(item) ? kindOf(item) : isMaterial(item) ? say({ [item]: n }) : item, kind: 'find' }] : [])),
    ].filter((s) => stage.shows(s.at))
    all.forEach(({ at, text, kind }, i) => {
      const p = (this.pool[i] ??= $('#signs').appendChild(el('p')))
      if (p.textContent !== text) p.textContent = text
      if (p.className !== kind) p.className = kind
      const [x, y] = this.pipe.locate(at.x, at.z, stage.focus)
      p.hidden = x < -100 || y < -100 || x > innerWidth + 100 || y > innerHeight + 200
      // Above a door, which is taller than a find.
      const up = Math.round(y - this.pipe.rise(kind === 'find' ? 0.13 : 0.18))
      // The camp is small enough that nobody in it should go without a name.
      p.style.transform = `translate(${Math.round(x)}px, ${isCamp(run.area) ? Math.max(p.offsetHeight + 8, up) : up}px) translate(-50%, -100%)`
    })
    for (let i = all.length; i < this.pool.length; i++) this.pool[i].hidden = true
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
      const { prize, stuff, danger, rooms } = DUNGEONS[pit.grade]
      const rank = GRADES.indexOf(pit.grade) + 1
      sign.querySelector('.rank')!.replaceChildren(...GRADES.map((_, i) => el('b', { className: i < rank ? 'on' : '' })))
      sign.querySelector('.prize')!.textContent = pit.stuff && stuff ? stuff.prize : prize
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
