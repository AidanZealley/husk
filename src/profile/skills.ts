import { REGIONS } from '../sim/regions.ts'
import { kindOf, type SkillId, type SkillKind, type SkillLevel, SKILLS, skillOf } from '../sim/skills.ts'
import type { SpellId } from '../sim/spells.ts'
import { KNOWN_FROM_THE_START, type SignatureId } from '../sim/weapons.ts'
import { type Cost, ECONOMY } from './economy.ts'
import { canPay, type Profile } from './profile.ts'

/** What somebody knows of heavy attacks and spells and what the teacher could do for them. All of it is worked out from the profile whenever it is asked for. */

/** What the teacher has to show: whatever is known already, and what every region that is open adds. */
export const shownTo = ({ known, open }: Pick<Profile, 'known' | 'open'>) => SKILLS.filter((id) => known[id] || open.some((region) => REGIONS[region].teaches.includes(id)))
/** Those of one kind that are known. */
export const knownOf = (p: Profile, kind: SkillKind) => SKILLS.filter((id) => kindOf(id) === kind && p.known[id])
/** How far a skill is, and no further than this build has levels for it. */
export const levelOf = (p: Pick<Profile, 'known'>, id: SkillId) => Math.min(p.known[id] ?? 0, skillOf(id).levels.length) as SkillLevel | 0
/** The next level of a skill and what it costs, or null if there is no more to learn of it here. */
export function nextLevel(p: Pick<Profile, 'known' | 'open'>, id: SkillId): { to: SkillLevel; cost: Cost } | null {
  const to = levelOf(p, id) + 1
  return to <= skillOf(id).levels.length && shownTo(p).includes(id) ? { to: to as SkillLevel, cost: ECONOMY.skills[to as SkillLevel] } : null
}
/** What is in use of a kind. A save may name one that this build does not have, and then it is what everybody starts with. */
export function usedIn(p: Profile, kind: 'sword' | 'heavy'): { id: SignatureId; level: SkillLevel }
export function usedIn(p: Profile, kind: SkillKind): { id: SignatureId; level: SkillLevel } | { id: SpellId; level: SkillLevel } | null
export function usedIn(p: Profile, kind: 'spell'): { id: SpellId; level: SkillLevel } | null
export function usedIn(p: Profile, kind: SkillKind) {
  const id = p.chosen[kind]
  if (id && SKILLS.includes(id) && kindOf(id) === kind && levelOf(p, id)) return { id, level: levelOf(p, id) as SkillLevel }
  return kind === 'spell' ? null : { id: KNOWN_FROM_THE_START[kind], level: 1 as const }
}
/** What the teacher could do right now with what there is: something new first, a spell before all if there is none yet, and then more of what is in use. */
export function worthLearning(p: Profile): SkillId[] {
  const can = shownTo(p).filter((id) => { const next = nextLevel(p, id); return next && canPay(p, next.cost) })
  const rank = (id: SkillId) => (kindOf(id) === 'spell' && !p.chosen.spell ? 0 : !p.known[id] ? 1 : p.chosen[kindOf(id)] === id ? 2 : 3)
  return can.sort((a, b) => rank(a) - rank(b))
}
