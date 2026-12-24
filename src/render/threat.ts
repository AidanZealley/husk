import { asleep } from '../sim/horde'
import { dist, type Vec } from '../sim/math'
import type { Run } from '../sim/run'
import { span } from './rig'

/** The nearest enemy that is after the hero, and how much that puts them on guard: 0 with none in sight, 1 with one close. */
export type Threat = { near: number; at: Vec | null }
const [CLOSE, FAR] = [5.5, 9.5]

/** Worked out from the run each time it is asked, so nothing else has to know that a fight is on. */
export function threatTo(hero: Vec, run: Run): Threat {
  let at: Vec | null = null
  let far = FAR
  for (const f of run.foes) {
    const d = dist(f, hero)
    if (d < far && !asleep(run, f)) [at, far] = [f, d]
  }
  return { near: 1 - span(far, CLOSE, FAR), at }
}
