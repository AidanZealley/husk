import { specOf } from './foes.ts'
import { emit, type Foe, type Hero, type Run } from './run.ts'
import type { Vec } from './math.ts'
import type { Tune } from './tune.ts'
import { SIGNATURES } from './weapons.ts'

/**
 * Dust, which the dead release and which pays for heavy attacks and spells. `release` is the only thing that adds to `hero.dust` and `pay` the only
 * thing that takes from it. What anything costs is a share of a full bar, in `SIGNATURES` and `WHOLE`. The model is in `docs/skills.md`.
 */

/** What a spell costs. */
export const WHOLE = 1
/** The share of a full bar a dive begins with, so that the first group can already be met with something. */
export const BEGINS = 0.5
/** Adding up tenths never comes out exactly. */
const HAIR = 1e-6

export const canPay = (h: Hero, share: number, tune: Tune) => h.dust >= share * tune.dustToFill - HAIR
export function pay(h: Hero, share: number, tune: Tune) {
  h.dust = Math.max(0, h.dust - share * tune.dustToFill)
}

/** How much dust an enemy still holds with so much health left. How much there was, and when it lets go, is in its line in `foes.ts`. */
export function dustIn(f: Foe, hp: number) {
  const { dust, pays } = specOf(f)
  return hp <= 0 ? 0 : pays === 'hurt' ? dust * Math.min(1, hp / f.full) : dust
}

/** Lets go of what an enemy no longer holds, now that it has `left` health of the `had` it had. All of it goes to every hero, from `where` it was struck. */
export function release(run: Run, f: Foe, had: number, left: number, tune: Tune, where: Vec = f) {
  const n = dustIn(f, had) - dustIn(f, left)
  if (n > 0) run.heroes.forEach((h, hero) => {
    const before = h.dust
    h.dust = Math.min(tune.dustToFill, before + n)
    if (h.dust <= before) return
    const at = { x: where.x, z: where.z, hero }
    emit(run, { type: 'dust', ...at, size: h.dust - before })
    // Said each time there is enough for one more heavy attack, and when there is enough for a spell.
    const { costs } = SIGNATURES[h.loadout.signature]
    const blows = (dust: number) => Math.floor(dust / (costs * tune.dustToFill) + HAIR)
    if (blows(h.dust) > blows(before)) emit(run, { type: 'ready', hero, x: h.x, z: h.z, n: blows(h.dust), ...(h.loadout.spell && canPay(h, WHOLE, tune) && { spell: h.loadout.spell.id }) })
  })
}
