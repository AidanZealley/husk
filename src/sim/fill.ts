import { emit, type Hero, type Run } from './run.ts'
import type { Tune } from './tune.ts'

/**
 * The charge that a spell is cast with. Landing blows of the weapon fills it, and one cast takes all of it. `earn` is the only thing that
 * raises `hero.fill`, and `casting` the only thing that empties it. What each blow gives is `fills` in `weapons.ts`. The model is in `docs/skills.md`.
 */

export const isFull = (h: Hero, tune: Tune) => h.fill >= tune.spellCharge

/** Once for a whole swing or held attack that reached anybody, however many that was. Someone with no spell has nothing to fill. */
export function earn(run: Run, h: Hero, n: number, tune: Tune) {
  const { spell } = h.loadout
  if (!spell || isFull(h, tune)) return
  h.fill = Math.min(tune.spellCharge, h.fill + n)
  if (isFull(h, tune)) emit(run, { type: 'ready', hero: run.heroes.indexOf(h), x: h.x, z: h.z, spell: spell.id })
}
