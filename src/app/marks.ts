import type { Pipeline } from '../render/pipeline'
import { FRIEND, type Stage } from '../render/stage'
import { isOver, type Run, secondsLeft, stands } from '../sim/run'
import type { Tune } from '../sim/tune'
import { $, el } from './page'

/** How near the edge of the window a mark may come, in pixels. The corners at the top hold words and the bag. */
const EDGE = { x: 84, top: 100, bottom: 70 }
/** How far over their feet a mark is, as a share of the window's height, for someone standing and for someone on the floor. */
const [STANDING, LYING] = [0.185, 0.11]

/** What is said over each hero: the health of everyone but the player. Over anyone down, the time left is a number and what has been done to save them is a bar. */
export class Marks {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline, private me: number) {}

  draw(run: Run, stage: Stage, tune: Tune, on: boolean) {
    run.heroes.forEach((h, i) => {
      const down = !stands(h)
      const mark = (this.pool[i] ??= this.make(i))
      // The dead are nowhere. How long they are gone is on the health display.
      mark.hidden = !on || isOver(run) || h.action.kind === 'dead' || (i === this.me && !down)
      if (mark.hidden) return
      const [x, y] = this.pipe.locate(h.x, h.z, stage.focus)
      const top = y - innerHeight * (down ? LYING : STANDING)
      const at = { x: Math.max(EDGE.x, Math.min(innerWidth - EDGE.x, x)), y: Math.max(EDGE.top, Math.min(innerHeight - EDGE.bottom, top)) }
      const away = x < 0 || x > innerWidth || y < 0 || top > innerHeight
      const [words, time, bar] = [mark.querySelector('p')!, mark.querySelector('strong')!, mark.querySelector('i')!]
      const say = (e: HTMLElement, text: string) => { if (e.textContent !== text) e.textContent = text }
      say(words, down ? (i === this.me ? 'Hold on' : 'Fight to save them') : '')
      say(time, down ? String(Math.ceil(secondsLeft(h, tune))) : '')
      mark.className = `${away ? 'away' : ''} ${down ? 'down' : ''}`
      bar.style.width = `${(h.action.kind === 'down' ? Math.min(1, h.action.done / h.action.need) : Math.max(0, h.hp / tune.health)) * 100}%`
      mark.style.setProperty('--turn', `${Math.atan2(y - at.y, x - at.x)}rad`)
      mark.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`
    })
    for (let i = run.heroes.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }

  private make(i: number) {
    const mark = $('#marks').appendChild(el('div', {}, el('p'), el('strong'), el('span', {}, el('i')), el('b')))
    mark.style.setProperty('--of', i === this.me ? 'var(--ink)' : FRIEND)
    return mark
  }
}
