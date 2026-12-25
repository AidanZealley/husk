import { type Arms, FIRST_ARMS } from '../arms/catalogue.ts'
import { type BuiltId, entry, isKnight, type KnightId } from './catalogue.ts'

/** What a look is, as plain data, so that code which never draws can make one. */

export const LIMB_SLOTS = ['gloves', 'legs', 'boots'] as const
export const SLOTS = ['helm', 'chest', ...LIMB_SLOTS, 'cloak'] as const
export type Slot = (typeof SLOTS)[number]
type Limb = (typeof LIMB_SLOTS)[number]
/** A set, or nothing in that place but the arming suit. */
export type Worn<Id extends BuiltId = BuiltId> = Id | 'bare'
/**
 * What the hero wears, which is only looks. How they fight comes from what they carry, which is kept apart (`../arms/`).
 * `level` is how far it has been tempered (`temper.ts`), and changes the whole hero.
 */
export type Look = Record<Exclude<Slot, Limb>, Worn> & Record<Limb, Worn<KnightId>> & { level: Level }
export const PLAIN: Look = { helm: 'warden', chest: 'warden', gloves: 'leather', legs: 'leather', boots: 'leather', cloak: 'warden', level: 1 }

export const LEVELS = [1, 2, 3, 4, 5] as const
/** How far gear has been tempered. Every level has a look of its own. */
export type Level = (typeof LEVELS)[number]
export const TOP = LEVELS[LEVELS.length - 1]

/** A whole set, with the weapons that suit it. One that names none leaves the hero what they had. */
export function outfit(id: BuiltId, level: Level = 1, arms = FIRST_ARMS): { look: Look; arms: Arms } {
  // Under an older chest these don't show, but they are there for when it comes off.
  const under = isKnight(id) ? id : 'leather'
  return { look: { helm: id, chest: id, gloves: under, legs: under, boots: under, cloak: id, level }, arms: entry(id).suits ?? arms }
}
