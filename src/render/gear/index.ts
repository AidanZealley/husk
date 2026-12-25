import { type ArmId, isWeapon, type Loadout } from '../../sim/weapons'
import type { Level } from '../temper'
import { entry, type SetId } from './catalogue'
import { type Armour, type Body, type GearSet, type Joints, mixPaint } from './kit'
import { bellows } from './bellows'
import { cinder } from './cinder'
import { fathom } from './fathom'
import { nul } from './null'
import { paradox } from './paradox'
import { reliquary } from './reliquary'
import { starters } from './starters'
import { stormglass } from './stormglass'
import { verdant } from './verdant'
import { kestrel } from './kestrel'
import { thorn } from './thorn'
import { vesper } from './vesper'

export * from './catalogue'
export * from './kit'

/** The sets that have been built. Adding one here is all it takes for the armoury and the gallery to offer it. */
const MODELS = { bellows, stormglass, paradox, cinder, reliquary, verdant, null: nul, vesper, fathom, thorn, kestrel, ...starters } satisfies Partial<Record<SetId, GearSet>>
export type BuiltId = keyof typeof MODELS
export const BUILT = Object.keys(MODELS) as BuiltId[]
export const built = (id: string): id is BuiltId => id in MODELS
export const modelOf = (id: BuiltId): GearSet => MODELS[id]
export const glowOf = (id: BuiltId) => MODELS[id].colors.glow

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

/** The arms one set has a model for. */
export const armsOf = (id: BuiltId) => Object.keys(MODELS[id].arms) as ArmId[]
/** Takes up one weapon or off-hand, in the look of one set. */
export const wield = (now: { look: Look; loadout: Loadout }, arm: ArmId, id: BuiltId) => ({
  look: { ...now.look, arms: { ...now.look.arms, [arm]: id } },
  loadout: { ...now.loadout, [isWeapon(arm) ? 'weapon' : 'offhand']: arm } as Loadout,
})
/** A whole set, with the weapon and off-hand made for it. */
export function outfit(id: BuiltId, level: Level = 1): { look: Look; loadout: Loadout } {
  const { weapon, offhand } = entry(id)
  const arms = { ...PLAIN.arms, ...Object.fromEntries(armsOf(id).map((arm) => [arm, id])) }
  return { look: { helm: id, chest: id, cloak: id, arms, level }, loadout: { weapon, offhand } }
}

const paint = (id: BuiltId) => mixPaint(MODELS[id].colors, modelOf(id).finish)
const PLAIN_BODY: Body = { size: 1, broad: 1 }

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look, loadout: Loadout) {
  const { cloak } = modelOf(look.cloak)
  MODELS[look.helm].helm(joints, paint(look.helm))
  MODELS[look.chest].chest(joints, paint(look.chest))
  cloak.mantle?.(joints, paint(look.cloak))
  for (const [arm, joint] of [[loadout.weapon, joints.hand], [loadout.offhand, joints.gun]] as const) {
    const id = look.arms[arm]
    modelOf(id).arms[arm]!(joint, paint(id), joints.move)
  }
  return { tint: glowOf(look.chest), weapon: glowOf(look.arms[loadout.weapon]), cloak, dye: paint(look.cloak), body: modelOf(look.chest).body ?? PLAIN_BODY }
}
