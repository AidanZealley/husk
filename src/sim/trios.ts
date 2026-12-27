import { canHit, isWarded } from './foes.ts'
import { dist, type Vec } from './math.ts'
import type { Bond, Foe, Run } from './run.ts'

/**
 * Three elites of one kind that belong together. `spawn` ties them, once, and `Foe.tie` never changes after that. Everything else is worked out from
 * who is alive and where they stand: who is linked to whom, who shares a wound, and what burns.
 */
export const TRIO = 3
/** How far a link stretches before it breaks. Whoever is further off than that is on their own until they come back. A burning one reaches right across a hero they stand round. */
export const STRETCH: Record<Bond, number> = { shared: 7, burning: 9 }
/** How far to either side of a burning link it burns, and the harm it does. */
export const [WIDE, BURNS] = [0.32, 10]
/** How far from a hero those with burning links stand until they attack. They go round to all sides, so whoever is in the middle has this much room, and has to dash to get out. */
export const PEN = 4.2
/** What multiplies the health of each of three, against a lone elite of their kind. Small ones would be gone before anyone saw that they share. */
export const TOUGHER: Record<Bond, number> = { shared: 4, burning: 0.9 }

const linked = (a: Foe, b: Foe) => !!a.tie && a.tie.id === b.tie?.id && canHit(a) && canHit(b) && a.hp > 0 && b.hp > 0 && dist(a, b) < STRETCH[a.tie.bond]
/** Everyone linked right now, in pairs. Those who have yet to notice anyone are too, so that a trio is seen for what it is before the fight. */
export const linksOf = ({ foes }: Pick<Run, 'foes'>) => foes.flatMap((a, i) => (a.tie ? foes.slice(i + 1).filter((b) => linked(a, b)).map((b): [Foe, Foe] => [a, b]) : []))
/** Whoever takes a part of what one is dealt, and themselves. Nobody a choir protects does, because nothing gets through to them. */
export const sharers = (run: Run, f: Foe): Foe[] => (f.tie?.bond === 'shared' ? run.foes.filter((o) => o === f || (linked(f, o) && !isWarded(run, o))) : [f])

/** Where a burning link would hurt someone standing at `p`, or null. With `room`, also one that is only that near. */
export const burnsAt = (run: Pick<Run, 'foes' | 'groups'>, p: Vec, room = 0) => linksOf(run).filter(([a]) => a.tie!.bond === 'burning' && run.groups[a.group]?.kind !== 'asleep').map(([a, b]) => onLine(a, b, p)).find((at) => dist(at, p) < WIDE + 0.1 + room) ?? null

/** The place on the line between two that is nearest to a point. */
export function onLine(a: Vec, b: Vec, p: Vec): Vec {
  const [x, z] = [b.x - a.x, b.z - a.z]
  const k = Math.min(1, Math.max(0, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)))
  return { x: a.x + x * k, z: a.z + z * k }
}
