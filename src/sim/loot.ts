/**
 * What can be found. The names are things in `src/profile/items.ts`, which a test checks. The simulation only carries them, and never asks
 * what one is. Which region has which is in `regions.ts`.
 */
export const TROVES = {
  leather: ['helm/leather', 'chest/leather', 'gloves/leather', 'legs/leather', 'boots/leather'],
  /** What a new player already has, so always a copy. */
  wornArms: ['weapon/worn', 'gun/old'],
  hound: ['helm/hound', 'chest/hound', 'gloves/hound', 'legs/hound', 'boots/hound', 'cloak/hound'],
  houndArms: ['weapon/houndstooth', 'gun/scent'],
} as const satisfies Record<string, readonly string[]>
export type TroveId = keyof typeof TROVES
/** What sort of thing a place holds. The region says what that is: a piece of its set, one of its arms, or a pile of ore. */
export type Hoard = 'set' | 'arms' | 'ore' | 'splinters'
/** How much ore is in a pile. */
export const PILE = 10
