import { FRIEND, type Stage } from '../render/stage'
import type { Pipeline } from '../render/pipeline'
import { type Hero, isDown } from '../sim/run'
import { HELP } from '../sim/step'
import { $ } from './page'

/** How near the edge of the window the mark may come, in pixels. The corners at the top hold words and the bag. */
const EDGE = { x: 70, top: 96, bottom: 70 }
/** How far above their feet a hero's mark is, as a share of the window's height. */
const ABOVE = 0.185

/** Another hero's health, over their head. Off the screen it waits at the edge, with an arrow toward them. */
export class Friend {
  constructor(private pipe: Pipeline) {
    $('#friend').style.setProperty('--friend', FRIEND)
  }

  /** `other` is missing while there is nobody to show. */
  draw(other: Hero | undefined, me: Hero, stage: Stage, health: number) {
    const mark = $('#friend')
    mark.hidden = !other
    if (!other) return
    const [x, y] = this.pipe.locate(other.x, other.z, stage.focus)
    const top = y - innerHeight * ABOVE
    const at = { x: Math.max(EDGE.x, Math.min(innerWidth - EDGE.x, x)), y: Math.max(EDGE.top, Math.min(innerHeight - EDGE.bottom, top)) }
    // The arrow is only for someone who cannot be seen.
    const away = x < 0 || x > innerWidth || y < 0 || top > innerHeight
    const down = isDown(other)
    const text = down ? (isDown(me) ? '' : other.action.kind === 'dead' && other.action.helped > 0 ? 'Helping' : 'Down. Stand close') : isDown(me) ? 'Coming to help you' : ''
    const full = other.action.kind === 'dead' ? other.action.helped / HELP : Math.max(0, other.hp / health)
    mark.className = [away && 'away', down && 'down'].filter(Boolean).join(' ')
    const words = mark.querySelector('p')!
    if (words.textContent !== text) words.textContent = text
    mark.querySelector('i')!.style.width = `${full * 100}%`
    mark.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -50%)`
    mark.style.setProperty('--turn', `${Math.atan2(y - at.y, x - at.x)}rad`)
  }
}
