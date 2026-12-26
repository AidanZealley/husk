import { equipped, having, newProfile } from '../src/profile/profile.ts'
import { TROVES } from '../src/sim/loot.ts'

/** Everything of a set, and what suits it for the hands. */
const SETS = { leather: ['leather', 'wornArms'], hound: ['hound', 'houndArms'] }
const all = (set) => SETS[set].flatMap((trove) => TROVES[trove])
/** What someone might own when they get somewhere: `new` for nothing, and `leather3` or `hound2` for all that a region gives, at that temper. */
export function wearing(name) {
  if (name === 'new') return newProfile()
  const [, set, level] = name.match(/^(leather|hound)(\d)$/)
  return having(all(set), Number(level))
}
/** A heavy attack as it is named in a tool's words: `wings`, or `wings3` at a level. */
export const levelled = (name) => ({ id: name.replace(/\d$/, ''), level: Number(name.match(/\d$/)?.[0] ?? 1) })
export const strengthOf = (name) => equipped(wearing(name)).strength
