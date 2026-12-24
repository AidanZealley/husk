import { type ArmId, isWeapon, type Loadout } from '../../sim/weapons'
import type { Level } from '../temper'
import { entry, offered, SET_IDS, type SetId } from './catalogue'
import { type Body, type GearSet, type Joints, type KnightSet, type Limbs, mixPaint, type Paint } from './kit'
import { bellows } from './bellows'
import { cinder } from './cinder'
import { body } from './body'
import { drake } from './drake'
import { hound } from './hound'
import { leather } from './leather'
import { fathom } from './fathom'
import { nul } from './null'
import { paradox } from './paradox'
import { reliquary } from './reliquary'
import { starters } from './starters'
import { stormglass } from './stormglass'
import { verdant } from './verdant'
import { vesper } from './vesper'
import { wyrm } from './wyrm'

export * from './catalogue'
export * from './kit'

/** The sets that have been built. Adding one here is all it takes for the armoury and the gallery to offer it. */
const MODELS = { leather, hound, drake, wyrm, bellows, stormglass, paradox, cinder, reliquary, verdant, null: nul, vesper, fathom, ...starters } satisfies Partial<Record<SetId, GearSet>>
export type BuiltId = keyof typeof MODELS
export const built = (id: string): id is BuiltId => id in MODELS && offered(id as SetId)
export const BUILT = SET_IDS.filter(built)
export const modelOf = (id: BuiltId): GearSet => MODELS[id]
export const glowOf = (id: BuiltId) => MODELS[id].colors.glow

/** The sets cut in five pieces. */
export type KnightId = { [K in BuiltId]: (typeof MODELS)[K] extends KnightSet ? K : never }[BuiltId]
export const isKnight = (id: BuiltId): id is KnightId => 'gloves' in MODELS[id]

export const LIMB_SLOTS = ['gloves', 'legs', 'boots'] as const satisfies readonly (keyof Limbs)[]
export const SLOTS = ['helm', 'chest', ...LIMB_SLOTS, 'cloak'] as const
export type Slot = (typeof SLOTS)[number]
/** The sets that have something for a slot. */
export const cutFor = (slot: Slot) => BUILT.filter((id) => slot in MODELS[id])
/**
 * What the hero looks like, kept apart from how they fight, so the best build never has to be ugly. `arms` says whose model is
 * used for each class of weapon and off-hand, so whatever the loadout is, there is always something to draw.
 * `level` is how far it has been tempered (`temper.ts`), and changes the whole hero.
 */
export type Look = Record<'helm' | 'chest' | 'cloak', BuiltId> & Record<(typeof LIMB_SLOTS)[number], KnightId> & { arms: Record<ArmId, BuiltId>; level: Level }
export const PLAIN: Look = {
  helm: 'warden', chest: 'warden', gloves: 'leather', legs: 'leather', boots: 'leather', cloak: 'warden', level: 1,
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
  // Under an older chest these don't show, but they are there for when it comes off.
  const under = isKnight(id) ? id : PLAIN.gloves
  return { look: { helm: id, chest: id, gloves: under, legs: under, boots: under, cloak: id, arms, level }, loadout: { weapon, offhand } }
}

// Only geometry changes on equip. All pieces of a set can read the same paints.
const paints = Object.fromEntries((Object.keys(MODELS) as BuiltId[]).map((id) => [id, mixPaint(MODELS[id].colors, modelOf(id).finish)])) as Record<BuiltId, Paint>
const PLAIN_BODY: Body = { size: 1, broad: 1 }

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look, loadout: Loadout) {
  const { cloak } = modelOf(look.cloak)
  MODELS[look.helm].helm(joints, paints[look.helm])
  if (isKnight(look.chest)) {
    // The arming suit belongs to the whole outfit, and only its colour to the chest.
    body(joints, paints[look.chest])
    for (const slot of LIMB_SLOTS) MODELS[look[slot]][slot](joints, paints[look[slot]])
  }
  MODELS[look.chest].chest(joints, paints[look.chest])
  cloak.mantle?.(joints, paints[look.cloak])
  for (const [arm, joint] of [[loadout.weapon, joints.hand], [loadout.offhand, joints.gun]] as const) {
    const id = look.arms[arm]
    modelOf(id).arms[arm]!(joint, paints[id], joints.move)
  }
  return { tint: glowOf(look.chest), aura: modelOf(look.chest).colors.aura, weapon: glowOf(look.arms[loadout.weapon]), cloak, dye: paints[look.cloak], body: modelOf(look.chest).body ?? PLAIN_BODY }
}
