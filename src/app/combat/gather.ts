import type { Moment } from '../../render/crowd'
import type { Vec } from '../../sim/math'
import type { RunEvent } from '../../sim/run'
import type { Floor, Note, Scene, Style } from './style'

/** One sound for everyone it happened to in one instant. `theirs` is whether a partner did it, and not the hero heard from. */
export type Heard = { note: Note; theirs: boolean; at: Vec[] }

/** What someone else presses or feels is not worth hearing, only what comes of it. */
const OWN = ['swing', 'charge', 'charged', 'uncharge', 'signature', 'empty', 'dash', 'heal', 'hurt']
export const isHeard = (e: RunEvent | Moment, ears: number) => !('hero' in e) || e.hero === undefined || e.hero === ears || !OWN.includes(e.type)

/** Works out what an instant sounds like, each blow by the weapon of whoever struck it. `rest` is what the style leaves to others. */
export function gather(events: (RunEvent | Moment)[], { heroes, ears, miss }: Scene, style: Pick<Style, 'notes'>, floor: Floor) {
  const rest: typeof events = []
  const heard = new Map<string, Heard>()
  for (const e of events) {
    const by = ('hero' in e ? e.hero : undefined) ?? ears
    const theirs = by !== ears
    const notes = style.notes(e, heroes[by], floor, miss)
    if (!notes) rest.push(e)
    for (const note of notes ?? []) {
      // Two heroes striking at once are two blows.
      const key = `${note.id} ${theirs}`
      const same = heard.get(key)
      if (!same) heard.set(key, { note, theirs, at: [e] })
      else {
        same.at.push(e)
        // A shot that lands with a sword blow must not make the blow as quiet as a shot.
        if ((note.loud ?? 1) > (same.note.loud ?? 1)) same.note = note
      }
    }
  }
  return { rest, heard: [...heard.values()] }
}
