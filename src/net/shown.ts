import type { RunEvent } from '../sim/run.ts'

/** How far apart, in steps, a guess and the truth may put the same event. Two blows by one hero on one enemy are further apart. */
const NEAR = 24
/** What can happen only once to anyone, so a guess of it counts however far off it was and whoever it says did it. */
const ONCE: RunEvent['type'][] = ['kill', 'find', 'clear', 'wake']
const MEMORY = 360

const nameOf = (e: RunEvent) => {
  const which = 'id' in e ? e.id : 'group' in e ? e.group : ''
  return (ONCE.includes(e.type) ? [e.type, which] : [e.type, which, 'hero' in e ? e.hero : '', 'n' in e ? e.n : '', 'part' in e ? e.part : '']).join()
}

/** Lets each event through once, though the same step is taken again after every truth. */
export class Shown {
  private seen: { name: string; tick: number }[] = []

  /** `again` is everything from the last truth on, as it now stands. Gives what of it is new. */
  fresh(again: readonly (readonly [number, RunEvent])[], since: number): RunEvent[] {
    this.seen = this.seen.filter((s) => s.tick > since - MEMORY)
    const left = [...this.seen]
    return again.flatMap(([tick, e]) => {
      const name = nameOf(e)
      const i = left.findIndex((s) => s.name === name && (ONCE.includes(e.type) || Math.abs(s.tick - tick) <= NEAR))
      if (i >= 0) {
        left.splice(i, 1)[0].tick = tick
        return []
      }
      this.seen.push({ name, tick })
      return [e]
    })
  }
  /** For a step taken for the first time. An enemy that was wrongly guessed dead can die again in it. */
  first(tick: number, events: readonly RunEvent[]): RunEvent[] {
    const all = events.map((e) => ({ e, name: nameOf(e) })).filter(({ e, name }) => !(ONCE.includes(e.type) && this.seen.some((s) => s.name === name)))
    for (const { name } of all) this.seen.push({ name, tick })
    return all.map(({ e }) => e)
  }
}
