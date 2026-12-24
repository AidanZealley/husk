import type { Pipeline } from '../render/pipeline'
import type { Stage } from '../render/stage'
import { kindOf, isItem } from '../profile/items'
import { isOpen } from '../sim/area'
import { AIR } from '../sim/finds'
import type { Run } from '../sim/run'
import { $, el } from './page'

/** The words over doors and finds. Real text, because the picture's pixels are too coarse to read. */
export class Signs {
  private pool: HTMLElement[] = []
  constructor(private pipe: Pipeline) {}

  draw(run: Run, stage: Stage, on: boolean) {
    const { exits } = run.area
    const all = !on ? [] : [
      ...exits.map((e) => ({ at: e.at, text: e.sign, kind: isOpen(run, e) ? 'open' : 'shut' })),
      ...run.finds.flatMap(({ now, item }) => (now.kind === 'lying' && now.t > AIR ? [{ at: now, text: isItem(item) ? kindOf(item) : item, kind: 'find' }] : [])),
    ].filter((s) => stage.shows(s.at))
    all.forEach(({ at, text, kind }, i) => {
      const p = (this.pool[i] ??= $('#signs').appendChild(el('p')))
      if (p.textContent !== text) p.textContent = text
      if (p.className !== kind) p.className = kind
      const [x, y] = this.pipe.locate(at.x, at.z, stage.focus)
      p.hidden = x < -100 || y < -100 || x > innerWidth + 100 || y > innerHeight + 200
      // Above a door, which is taller than a find.
      p.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - innerHeight * (kind === 'find' ? 0.13 : 0.18))}px) translate(-50%, -100%)`
    })
    for (let i = all.length; i < this.pool.length; i++) this.pool[i].hidden = true
  }
}
