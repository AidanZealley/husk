import type { Pipeline } from '../render/pipeline'
import { FRIEND, type Stage } from '../render/stage'
import { isOver, type Run, stands } from '../sim/run'
import type { Tune } from '../sim/tune'
import { $, el } from './page'

/** How near the edge of the window a mark may come, in pixels. The corners at the top hold words and the inventory's button. */
const EDGE = { x: 84, top: 100, bottom: 70 }
/** How far over their feet a mark is, as a share of the window's height, for someone standing and for someone on the floor. */
const [STANDING, LYING] = [0.185, 0.11]

/** What is said over each hero: the health of everyone but the player. Over anyone down, the bar is what has been done to save them. */
export class Marks {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline) {}

  draw(run: Run, stage: Stage, tune: Tune, on: boolean) {
    const { me } = stage
    run.heroes.forEach((h, i) => {
      const down = !stands(h)
      const mark = (this.pool[i] ??= this.make())
      mark.style.setProperty('--of', i === me ? 'var(--ink)' : FRIEND)
      mark.hidden = !on || isOver(run) || (i === me && !down)
      if (mark.hidden) return
      const [x, y] = this.pipe.locate(h.x, h.z, stage.focus)
      const top = y - this.pipe.rise(down ? LYING : STANDING)
      const at = { x: Math.max(EDGE.x, Math.min(innerWidth - EDGE.x, x)), y: Math.max(EDGE.top, Math.min(innerHeight - EDGE.bottom, top)) }
      const away = x < 0 || x > innerWidth || y < 0 || top > innerHeight
      const [words, bar] = [mark.querySelector('p')!, mark.querySelector('i')!]
      const says = down ? (i === me ? 'Hold on' : 'Fight to save them') : ''
      if (words.textContent !== says) words.textContent = says
      mark.className = `${away ? 'away' : ''} ${down ? 'down' : ''}`
      bar.style.width = `${(h.action.kind === 'down' ? Math.min(1, h.action.done / h.action.need) : Math.max(0, h.hp / tune.health)) * 100}%`
      mark.style.setProperty('--turn', `${Math.atan2(y - at.y, x - at.x)}rad`)
      mark.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`
    })
    for (let i = run.heroes.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }

  private make() {
    return $('#marks').appendChild(el('div', {}, el('p'), el('span', {}, el('i')), el('b')))
  }
}
