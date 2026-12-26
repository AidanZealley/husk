import { type BuiltId, isKnight, type KnightId } from './catalogue'
import { type Body, type GearSet, type Joints, type KnightSet, mixPaint, type Paint } from './kit'
import { LIMB_SLOTS, type Look, type Worn } from './look'
import { bare } from './bare'
import { bellows } from './bellows'
import { cinder } from './cinder'
import { body } from './body'
import { drake } from './drake'
import { hound } from './hound'
import { thorn } from './thorn'
import { kestrel } from './kestrel'
import { rook } from './rook'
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
export * from './look'

/** Every built set. A new one goes here and in the lists in `catalogue.ts`, and then the profile and the gallery offer it. */
const MODELS = { bare, thorn, kestrel, rook, leather, hound, drake, wyrm, bellows, stormglass, paradox, cinder, reliquary, verdant, null: nul, vesper, fathom, ...starters } satisfies Record<KnightId, KnightSet> & Record<Worn, GearSet>
export const modelOf = (id: Worn): GearSet => MODELS[id]
export const glowOf = (id: Worn) => MODELS[id].colors.glow
/** The light a set gives off from the fourth temper on. */
export const auraOf = (id: Worn) => MODELS[id].colors.aura

// Only geometry changes on equip. All pieces of a set can read the same paints.
/** What each set is painted with. */
export const paints = Object.fromEntries((Object.keys(MODELS) as Worn[]).map((id) => [id, mixPaint(MODELS[id].colors, modelOf(id).finish)])) as Record<Worn, Paint>
const PLAIN_BODY: Body = { size: 1, broad: 1 }

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look) {
  const { cloak } = modelOf(look.cloak)
  MODELS[look.helm].helm(joints, paints[look.helm])
  if (look.chest === 'bare' || isKnight(look.chest)) {
    // The arming suit belongs to the whole outfit, and only its colour to the chest.
    body(joints, paints[look.chest])
    for (const slot of LIMB_SLOTS) MODELS[look[slot]][slot](joints, paints[look[slot]])
  }
  MODELS[look.chest].chest(joints, paints[look.chest])
  cloak.mantle?.(joints, paints[look.cloak])
  return { tint: glowOf(look.chest), aura: modelOf(look.chest).colors.aura, cloak, dye: paints[look.cloak], body: modelOf(look.chest).body ?? PLAIN_BODY }
}
