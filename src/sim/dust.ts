import { isBoss, specOf } from './foes.ts'
import { emit, type Foe, type Hero, type Run, STEP } from './run.ts'
import type { Vec } from './math.ts'
import type { Tune } from './tune.ts'

/**
 * Dust, which the dead release and which pays for heavy attacks and spells. `hero.dust` is a share of a full bar, from 0 to 1. `release` is the only thing
 * that adds to it and `pay` the only thing that takes from it, but for a camp's yard, where it comes by itself. What anything costs is in `tune.ts`. The model is in `docs/skills.md`.
 */

/** A full bar. */
export const WHOLE = 1
/** What a dive begins with, so that the first group can already be met with something. */
export const BEGINS = 0.5
/** Adding up tenths never comes out exactly. */
const HAIR = 1e-6

export const canPay = (h: Hero, share: number) => h.dust >= share - HAIR
export function pay(h: Hero, share: number) {
  h.dust = Math.max(0, h.dust - share)
}

/** Seconds until a whole bar is back where skills are tried. Long enough to see what one cost, and too short to wait for. */
const REFILLS = 0.6
/** Where there is a yard to try things in, dust comes by itself. */
export function refill({ area, heroes }: Run) {
  if (area.yard) for (const h of heroes) h.dust = Math.min(WHOLE, h.dust + STEP / REFILLS)
}

/**
 * The share of a bar an enemy still holds with so much health left. In all it is what the health in its line in `foes.ts` is worth. A boss lets go of it
 * as it is hurt, in proportion, and everyone else of all of it as they die.
 */
export function dustIn(f: Foe, hp: number, tune: Tune) {
  const all = (specOf(f).hp * specOf(f).dust) / tune.healthToFill
  return hp <= 0 ? 0 : isBoss(f) ? all * Math.min(1, hp / f.full) : all
}

/** Lets go of what an enemy no longer holds, now that it has `left` health of the `had` it had. All of it goes to every hero, from `where` it was struck. */
export function release(run: Run, f: Foe, had: number, left: number, tune: Tune, where: Vec = f) {
  const n = dustIn(f, had, tune) - dustIn(f, left, tune)
  if (n > 0) for (const h of run.heroes) gain(run, h, n, where, tune)
}
/** What a heavy attack or a spell of theirs costs. A spell they do not know costs more than anyone has. */
export const costOf = ({ loadout: { signature, spell } }: Hero, want: 'heavy' | 'cast', tune: Tune) => (want === 'heavy' ? tune[`${signature.id}Cost`] : spell ? tune[`${spell.id}Cost`] : Infinity)

/** So much comes to one hero, from somewhere. */
export function gain(run: Run, h: Hero, n: number, where: Vec, tune: Tune) {
  const before = h.dust
  const hero = run.heroes.indexOf(h)
  h.dust = Math.min(1, before + n)
  if (h.dust <= before) return
  emit(run, { type: 'dust', x: where.x, z: where.z, hero, size: h.dust - before })
  // Said each time there is enough for one more heavy attack, and when there is enough for a spell.
  const costs = tune[`${h.loadout.signature.id}Cost`]
  const { spell } = h.loadout
  const blows = (dust: number) => Math.floor(dust / costs + HAIR)
  if (blows(h.dust) > blows(before)) emit(run, { type: 'ready', hero, x: h.x, z: h.z, n: blows(h.dust), ...(spell && canPay(h, tune[`${spell.id}Cost`]) && { spell: spell.id }) })
}
