import { equipped, having, newProfile } from '../src/profile/profile.ts'
import { TROVES } from '../src/sim/loot.ts'

/** Everything of a set, and what suits it for the hands. */
const SETS = { leather: ['leather', 'wornArms'], hound: ['hound', 'houndArms'] }
const all = (set) => SETS[set].flatMap((trove) => TROVES[trove])
/** What someone might own when they get somewhere: `new` for nothing, and `leather3` or `hound2` for all that a region gives, at that temper. Whoever has Hound still owns the Leather they came in, tempered to 4. */
export function wearing(name) {
  if (name === 'new') return newProfile()
  const [, set, level] = name.match(/^(leather|hound)(\d)$/)
  const p = having(all(set), Number(level))
  return set === 'hound' ? { ...p, owned: { ...having(all('leather'), 4).owned, ...p.owned } } : p
}
export const strengthOf = (name) => equipped(wearing(name)).strength
