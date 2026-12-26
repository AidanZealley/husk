import { isBoss, specOf } from './foes.ts'
import { emit, type Foe, type Hero, type Run } from './run.ts'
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
/** In how many pieces a great one lets go of its dust as its health goes, because there may be nobody else in the fight to get any from. */
const PIECES = { elite: 4, boss: 24 }
/** Adding up tenths never comes out exactly. */
const HAIR = 1e-6

export const canPay = (h: Hero, share: number, tune: Tune) => h.dust >= share * tune.dustToFill - HAIR
export function pay(h: Hero, share: number, tune: Tune) {
  h.dust = Math.max(0, h.dust - share * tune.dustToFill)
}

/** How much dust an enemy still holds with so much health left. Someone ordinary holds all of it until they die. */
export function dustIn(f: Foe, hp: number, tune: Tune) {
  if (hp <= 0) return 0
  const [all, pieces] = isBoss(f) ? [tune.dustFromBoss * tune.dustToFill, PIECES.boss] : [specOf(f).cost, f.elite ? PIECES.elite : 1]
  return all * Math.ceil((hp / f.full) * pieces - HAIR) / pieces
}

/** Lets go of what an enemy no longer holds, now that it has `left` health of the `had` it had. All of it goes to every hero. */
export function release(run: Run, f: Foe, had: number, left: number, tune: Tune) {
  const n = dustIn(f, had, tune) - dustIn(f, left, tune)
  if (n > 0) run.heroes.forEach((h, hero) => {
    const before = h.dust
    h.dust = Math.min(tune.dustToFill, before + n)
    if (h.dust <= before) return
    const at = { x: f.x, z: f.z, hero }
    emit(run, { type: 'dust', ...at, size: h.dust - before })
    // Said each time there is enough for one more heavy attack, and when there is enough for a spell.
    const { costs } = SIGNATURES[h.loadout.signature]
    const blows = (dust: number) => Math.floor(dust / (costs * tune.dustToFill) + HAIR)
    if (blows(h.dust) > blows(before)) emit(run, { type: 'ready', hero, x: h.x, z: h.z, n: blows(h.dust), ...(h.loadout.spell && canPay(h, WHOLE, tune) && { spell: h.loadout.spell.id }) })
  })
}
