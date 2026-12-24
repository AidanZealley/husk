import type { ArmId } from '../../sim/weapons'
import type { BuiltId } from './catalogue'
import type { Armour } from './kit'

/** What a look is, as plain data, so code that never draws can make one. */

export const SLOTS = ['helm', 'chest', 'cloak'] as const satisfies readonly (keyof Armour)[]
export type Slot = (typeof SLOTS)[number]
/**
 * What the hero looks like, kept apart from how they fight, so the best build never has to be ugly. `arms` says whose model is
 * used for each class of weapon and off-hand, so whatever the loadout is, there is always something to draw.
 * `level` is how far it has been tempered (`temper.ts`), and changes the whole hero.
 */
export type Look = Record<Slot, BuiltId> & { arms: Record<ArmId, BuiltId>; level: Level }
export const PLAIN: Look = {
  helm: 'warden', chest: 'warden', cloak: 'warden', level: 1,
  arms: { blade: 'warden', hammer: 'warden', polearm: 'warden', sidearm: 'warden', rifle: 'warden', launcher: 'warden', catalyst: 'warden' },
}

export const LEVELS = [1, 2, 3, 4, 5] as const
/** How far gear has been tempered. One number for the whole hero, and every level has a look of its own. */
export type Level = (typeof LEVELS)[number]
export const TOP = LEVELS[LEVELS.length - 1]
