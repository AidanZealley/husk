import type { Loadout } from '../../sim/weapons'
import { neon } from '../materials'
import type { Joints, Paint } from './kit'
import { cinder } from './cinder'
import { nul } from './null'
import { reliquary } from './reliquary'
import { starters } from './starters'
import { verdant } from './verdant'

export * from './kit'

/** Every theme of gear. Fighting never reads this: how a weapon behaves is in `sim/weapons.ts`. */
export const SETS = { cinder, reliquary, verdant, null: nul, ...starters }

export type SetId = keyof typeof SETS
/** Which theme each slot wears. Kept apart from stats, so the best build never has to be ugly. */
export type Look = Record<'helm' | 'chest' | 'cloak' | 'weapon' | 'gun', SetId>
export const PLAIN: Look = { helm: 'warden', chest: 'warden', cloak: 'warden', weapon: 'warden', gun: 'warden' }
export const glowOf = (id: SetId) => SETS[id].colors.glow

const paint = (id: SetId): Paint => {
  const { body, trim, edge, cloth, bone, glow } = SETS[id].colors
  return { body: neon(body, 1), trim: neon(trim, 1), edge: neon(edge, 1), cloth: neon(cloth, 1), bone: neon(bone, 1), glow: neon(glow, 2.4) }
}

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look, loadout: Loadout) {
  const { cloak } = SETS[look.cloak]
  SETS[look.helm].helm(joints, paint(look.helm))
  SETS[look.chest].chest(joints, paint(look.chest))
  cloak.mantle?.(joints, paint(look.cloak))
  SETS[look.weapon].weapon[loadout.weapon](joints.hand, paint(look.weapon), 0)
  SETS[look.gun].gun[loadout.gun](joints.gun, paint(look.gun), 0)
  return { body: glowOf(look.chest), weapon: glowOf(look.weapon), cloak, dye: paint(look.cloak) }
}
