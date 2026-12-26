import type { Vec } from '../../sim/math'
import type { Floor, Note, Said, Scene, Style } from './style'

/** One sound for everyone it happened to in one instant. `theirs` is whether a partner did it, and not the hero heard from. */
export type Heard = { note: Note; theirs: boolean; at: Vec[]; /** Every voice it takes over from. */ voices: string[] }

/** What someone else presses or feels is not worth hearing, only what comes of it. */
const OWN = ['swing', 'empty', 'dash', 'heal', 'hurt', 'charge', 'charged', 'uncharge', 'signature', 'ready', 'unready']
export const isHeard = (e: Said, ears: number) => !('hero' in e) || e.hero === undefined || e.hero === ears || !OWN.includes(e.type)

/** Works out what an instant sounds like, each blow by the weapon of whoever struck it. `rest` is what the style leaves to others. */
export function gather(events: Said[], { heroes, ears }: Scene, style: Pick<Style, 'notes' | 'mixes'>, floor: Floor) {
  const rest: typeof events = []
  const heard = new Map<string, Heard>()
  for (const e of events) {
    const by = ('hero' in e ? e.hero : undefined) ?? ears
    const theirs = by !== ears
    const notes = style.notes(e, heroes[by], floor)
    if (!notes) rest.push(e)
    for (const note of notes ?? []) {
      // Two heroes striking at once are two blows, and whatever can be stopped by itself is a sound by itself.
      const key = `${note.id} ${theirs} ${style.mixes[note.id]?.held ? note.voice : ''}`
      const same = heard.get(key)
      if (!same) heard.set(key, { note, theirs, at: [e], voices: note.voice ? [note.voice] : [] })
      else {
        same.at.push(e)
        if (note.voice) same.voices.push(note.voice)
        // A shot that lands with a sword blow must not make the blow as quiet as a shot.
        if ((note.loud ?? 1) > (same.note.loud ?? 1)) same.note = note
      }
    }
  }
  return { rest, heard: [...heard.values()] }
}
