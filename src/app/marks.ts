import type { Pipeline } from '../render/pipeline'
import { FRIEND, type Stage } from '../render/stage'
import { allDown, backIn, isDown, type Run } from '../sim/run'
import type { Tune } from '../sim/tune'
import { $, el } from './page'

/** How near the edge of the window a mark may come, in pixels. The corners at the top hold words and the bag. */
const EDGE = { x: 84, top: 100, bottom: 70 }
/** How far over their feet a mark is, as a share of the window's height, for someone standing and for someone on the floor. */
const [STANDING, LYING] = [0.185, 0.11]

/** What is said over each hero: the health of everyone but the player, and for anyone down, how long until they get up. */
export class Marks {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline, private me: number) {}

  draw(run: Run, stage: Stage, tune: Tune, on: boolean) {
    run.heroes.forEach((h, i) => {
      const down = isDown(h)
      const mark = (this.pool[i] ??= this.make(i))
      mark.hidden = !on || allDown(run) || (i === this.me && !down)
      if (mark.hidden) return
      const [x, y] = this.pipe.locate(h.x, h.z, stage.focus)
      const top = y - innerHeight * (down ? LYING : STANDING)
      const at = { x: Math.max(EDGE.x, Math.min(innerWidth - EDGE.x, x)), y: Math.max(EDGE.top, Math.min(innerHeight - EDGE.bottom, top)) }
      const away = x < 0 || x > innerWidth || y < 0 || top > innerHeight
      const back = backIn(h, tune)
      const [words, bar] = [mark.querySelector('p')!, mark.querySelector('i')!]
      const text = down ? `${i === this.me ? 'You are up' : 'Up'} in ${Math.ceil(back)}` : ''
      if (words.textContent !== text) words.textContent = text
      mark.className = `${away ? 'away' : ''} ${down ? 'down' : ''}`
      bar.style.width = `${(down ? 1 - back / tune.secondsDown : Math.max(0, h.hp / tune.health)) * 100}%`
      mark.style.setProperty('--turn', `${Math.atan2(y - at.y, x - at.x)}rad`)
      mark.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`
    })
    for (let i = run.heroes.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }

  private make(i: number) {
    const mark = $('#marks').appendChild(el('div', {}, el('p'), el('span', {}, el('i')), el('b')))
    mark.style.setProperty('--of', i === this.me ? 'var(--ink)' : FRIEND)
    return mark
  }
}
