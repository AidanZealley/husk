/**
 * What can be found, by where it comes from. The names are things in `src/profile/items.ts`, which a test checks. The simulation only
 * carries them, and never asks what one is.
 */
export const TROVES = {
  /** What a new player already has, so always a copy that raises temper. */
  first: ['helm/leather', 'chest/leather', 'gloves/leather', 'legs/leather', 'boots/leather', 'weapon/worn', 'gun/old'],
  hound: ['helm/hound', 'chest/hound', 'gloves/hound', 'legs/hound', 'boots/hound', 'cloak/hound'],
  houndArms: ['weapon/houndstooth', 'gun/scent'],
  drake: ['helm/drake', 'chest/drake', 'gloves/drake', 'legs/drake', 'boots/drake', 'cloak/drake'],
} as const satisfies Record<string, readonly string[]>
export type Trove = keyof typeof TROVES
