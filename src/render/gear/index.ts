import type { Loadout } from '../../sim/weapons'
import { neon } from '../materials'
import type { Joints, Paint, Rank } from './kit'
import { cinder } from './cinder'
import { fathom } from './fathom'
import { nul } from './null'
import { reliquary } from './reliquary'
import { starters } from './starters'
import { verdant } from './verdant'
import { vesper } from './vesper'

export * from './kit'

/** Every theme of gear. Fighting never reads this: how a weapon behaves is in `sim/weapons.ts`. */
export const SETS = { cinder, reliquary, verdant, null: nul, vesper, fathom, ...starters }

export type SetId = keyof typeof SETS
export const SLOTS = ['helm', 'chest', 'cloak', 'weapon', 'gun'] as const
export type Slot = (typeof SLOTS)[number]
/** Which theme each slot wears, and how rare the weapons look. Kept apart from stats, so the best build never has to be ugly. */
export type Look = Record<Slot, SetId> & { weaponRank: Rank; gunRank: Rank }
export const PLAIN: Look = { helm: 'warden', chest: 'warden', cloak: 'warden', weapon: 'warden', gun: 'warden', weaponRank: 0, gunRank: 0 }
/**
 * What rarity does to any weapon. A theme keeps its own colour at every rank: rarer ones burn hotter, and a legendary's
 * edges are gold whatever it is made of. Each model also grows bigger trophies with rank, which is what changes its outline.
 */
export const RANKS: Record<Rank, { name: string; glow: number; edge?: string }> = {
  0: { name: 'Common', glow: 1.9 },
  1: { name: 'Rare', glow: 2.5 },
  2: { name: 'Legendary', glow: 3.2, edge: '#ffb92e' },
}
export const glowOf = (id: SetId) => SETS[id].colors.glow

const paint = (id: SetId, { glow: heat, edge: gilt }: { glow: number; edge?: string } = { glow: 2.4 }): Paint => {
  const { body, trim, edge, cloth, bone, glow } = SETS[id].colors
  return { body: neon(body, 1), trim: neon(trim, 1), edge: neon(gilt ?? edge, 1), cloth: neon(cloth, 1), bone: neon(bone, 1), glow: neon(glow, heat) }
}

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look, loadout: Loadout) {
  const { cloak } = SETS[look.cloak]
  SETS[look.helm].helm(joints, paint(look.helm))
  SETS[look.chest].chest(joints, paint(look.chest))
  cloak.mantle?.(joints, paint(look.cloak))
  SETS[look.weapon].weapon[loadout.weapon](joints.hand, paint(look.weapon, RANKS[look.weaponRank]), look.weaponRank)
  SETS[look.gun].gun[loadout.gun](joints.gun, paint(look.gun, RANKS[look.gunRank]), look.gunRank)
  return { body: glowOf(look.chest), weapon: glowOf(look.weapon), cloak, dye: paint(look.cloak) }
}
