import { BOSSES } from './foes.ts'
import { dist, random, wrap } from './math.ts'
import { type AttackId, type BossKind, type Foe, type Hero, nearest, type Run, stands } from './run.ts'
import { sees } from './space.ts'

/** How a boss makes up its mind: what it does next, and to whom. Its numbers are in `foes.ts`, and `moveFoes` in `horde.ts` carries it out. */

/** One thing it can make up its mind to do: attacks that follow each other without a rest, and only after the last of them is it open. `from` and `to` are how far off its hero can be, and `weight` how readily it picks it. */
type Move = { does: AttackId[]; from?: number; to: number; weight: number; /** Meant for anyone at its feet, whoever's turn it is. */ near?: true; /** Only for someone behind it. */ behind?: true; /** Only while nobody it called is left. */ alone?: true }
/** Up close at least two that start differently always fit, so there is always one to choose that it has not just done. */
const DOORKEEPER: Record<1 | 2, Move[]> = {
  1: [
    { does: ['stomp'], to: 3, weight: 3, near: true },
    { does: ['stomp', 'sweep'], to: 3, weight: 3, near: true },
    { does: ['sweep'], to: 4.8, weight: 1 },
    { does: ['sweep', 'wedge'], to: 4.8, weight: 2 },
    { does: ['knock'], to: 4.4, weight: 2 },
    // It falls well ahead of its feet, so it is no use on someone who stands there.
    { does: ['wedge'], from: 3, to: 7.5, weight: 3 },
    { does: ['charge'], from: 3, to: 12, weight: 2 },
  ],
  2: [
    { does: ['stamp'], to: 3, weight: 2, near: true },
    { does: ['stamp', 'cleave', 'backhand'], to: 3, weight: 2, near: true },
    { does: ['cleave', 'backhand'], to: 7, weight: 2 },
    { does: ['cleave', 'backhand', 'quake'], to: 7, weight: 3 },
    // For whoever stepped back from the first.
    { does: ['cleave', 'gore'], to: 7, weight: 2 },
    { does: ['quake'], from: 2.5, to: 8, weight: 2 },
    { does: ['gore'], from: 3.4, to: 14, weight: 2 },
    { does: ['gore', 'quake'], from: 3.4, to: 14, weight: 2 },
  ],
}
const STAG: Record<1 | 2, Move[]> = {
  1: [
    { does: ['paw'], to: 4.2, weight: 3, near: true },
    { does: ['paw', 'rake'], to: 4.2, weight: 2, near: true },
    { does: ['rake'], to: 9.5, weight: 4 },
    { does: ['roots'], from: 2.5, to: 18, weight: 2 },
    { does: ['roots', 'sprouts'], from: 2.5, to: 18, weight: 3 },
    { does: ['call'], to: 18, weight: 2, alone: true },
  ],
  2: [
    { does: ['kick'], to: 6.5, weight: 6, behind: true },
    { does: ['toss'], to: 7.5, weight: 3 },
    { does: ['rear'], to: 6.5, weight: 4 },
    { does: ['toss', 'rear'], to: 6.5, weight: 2 },
    { does: ['run'], from: 2.5, to: 18, weight: 4 },
    { does: ['run', 'run'], from: 2.5, to: 18, weight: 3 },
  ],
}
export const MOVES: Record<BossKind, Record<1 | 2, Move[]>> = { doorkeeper: DOORKEEPER, stag: STAG }
/** Further round than this from the way it faces is behind it. */
const BEHIND = 1.9
/** How near counts as standing at its feet. Its patience there runs out twice as fast. */
export const AT_FEET = 3.2

/** Whether it is time for its second stage. Asked only as it chooses, so whoever earned an opening gets all of it first. */
export const breaks = (f: Foe) => f.stage === 1 && f.hp <= f.full / 2

/** What it does next, to a hero this far off with the nearest of them this `near`. It never starts with what it did `last`. Null when it has to come closer first. */
export function nextMove(run: Run, f: Foe & { kind: BossKind }, far: number, near: number, last?: AttackId): AttackId[] | null {
  if (breaks(f)) return [BOSSES[f.kind].breaks]
  const h = run.heroes[f.quarry]
  const behind = Math.abs(wrap(Math.atan2(h.x - f.x, h.z - f.z) - f.facing)) > BEHIND
  const alone = !run.foes.some((o) => o !== f && o.group === f.group)
  const fit = MOVES[f.kind][f.stage ?? 1].filter((m) => { const d = m.near ? near : far; return (!m.behind || behind) && (!m.alone || alone) && m.does[0] !== last && d >= (m.from ?? 0) && d < m.to })
  if (!fit.length) return null
  let left = random(run) * fit.reduce((n, m) => n + m.weight, 0)
  return (fit.find((m) => (left -= m.weight) < 0) ?? fit[0]).does
}

/** How far away someone can be and still be worth turning to. */
const FAR = 18

/** The hero whose turn it is: the next in line who stands in sight, or whoever is nearest if nobody does. */
export function nextQuarry(run: Run, f: Foe) {
  const { heroes, area } = run
  const line = heroes.map((_, i) => (f.quarry + 1 + i) % heroes.length)
  const near = (h: Hero) => dist(h, f) < FAR && sees(area, f, h)
  return line.find((i) => stands(heroes[i]) && near(heroes[i])) ?? Math.max(0, heroes.indexOf(nearest(heroes, f, stands)!))
}
