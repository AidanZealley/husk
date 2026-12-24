import { dist, random } from './math.ts'
import { type AttackId, type Foe, type Hero, nearest, type Run, stands } from './run.ts'
import { sees } from './space.ts'

/** How a boss makes up its mind: what it does next, and to whom. Its numbers are in `foes.ts`, and `moveFoes` in `horde.ts` carries it out. */

/** How far off its hero can be for each attack, and how readily it picks that one. Up close all three fit, so two are always left to choose from. */
const FITS: Record<AttackId, { to: number; weight: number }> = {
  knock: { to: 4.4, weight: 2 },
  charge: { to: 12, weight: 2 },
  wedge: { to: 7.5, weight: 3 },
}

/** The next attack on someone this far off, and never the `last` one again. Null when it has to come closer first. */
export function nextAttack(run: Run, far: number, last?: AttackId): AttackId | null {
  const fit = (Object.keys(FITS) as AttackId[]).filter((id) => id !== last && far < FITS[id].to)
  if (!fit.length) return null
  let left = random(run) * fit.reduce((n, id) => n + FITS[id].weight, 0)
  return fit.find((id) => (left -= FITS[id].weight) < 0) ?? fit[0]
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
