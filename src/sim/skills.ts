import { type SpellId, SPELLS } from './spells.ts'
import { type SignatureId, SIGNATURES } from './weapons.ts'

/** Everything a hero can be taught: heavy attacks and spells, which are learned, raised and tried in the same way. What each does is in `weapons.ts` and `spells.ts`. */

export const SKILL_LEVELS = [1, 2, 3] as const
export type SkillLevel = (typeof SKILL_LEVELS)[number]
export type SkillId = SignatureId | SpellId
/** What it takes to use one: a quick sword, a heavy sword, or no more than a free hand. One of each is in use at a time. */
export const SKILL_KINDS = ['sword', 'heavy', 'spell'] as const
export type SkillKind = (typeof SKILL_KINDS)[number]
export const SKILLS = [...Object.keys(SIGNATURES), ...Object.keys(SPELLS)] as SkillId[]
export const isSkill = (name: string): name is SkillId => (SKILLS as readonly string[]).includes(name)
export const isSpell = (id: SkillId): id is SpellId => id in SPELLS
export const kindOf = (id: SkillId): SkillKind => (isSpell(id) ? 'spell' : SIGNATURES[id].for)
/** What the player is told of one, and what each level there is adds. */
export const skillOf = (id: SkillId): { name: string; does: string; levels: readonly { adds: string }[] } => (isSpell(id) ? SPELLS[id] : SIGNATURES[id])
