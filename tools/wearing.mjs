import { GIFTS } from '../src/profile/items.ts'
import { equipped, everything, newProfile } from '../src/profile/profile.ts'
import { NO_GEAR } from '../src/sim/strength.ts'

/** The set of each region: how good it is at temper 1, how many pieces of armour it has, and what someone wears before it. */
const SETS = { leather: { from: 1, pieces: 5 }, hound: { from: 4, pieces: 6, before: 20 } }
/**
 * How strong someone is in what they might own when they get somewhere: `new`, a number for everything there is at that temper, or `leather3` and `hound2`
 * for all that a region gives, at that temper. Whoever has Hound still owns the Leather they came in, tempered to 4.
 * The numbers for sets are those of `docs/upgrades.md`: every 15 armour halves the harm, and each step makes a weapon a quarter better.
 */
export function strengthOf(name) {
  if (name === 'new') return equipped(newProfile()).strength
  if (/^\d$/.test(name)) return equipped(everything(Number(name))).strength
  const [, set, level] = name.match(/^(leather|hound)(\d)$/)
  const { from, pieces, before = 0 } = SETS[set]
  const worth = from + Number(level) - 1
  const damage = 1.25 ** (worth - 1)
  return { ...NO_GEAR, taken: 0.5 ** ((pieces * worth + before / 10) / 15), weapon: damage, gun: damage, ...GIFTS[set].gives }
}
