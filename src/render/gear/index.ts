import type { Level } from '../temper'
import { type Arms, FIRST_ARMS } from '../arms/catalogue'
import { entry, offered, SET_IDS, type SetId } from './catalogue'
import { type Armour, type Body, type GearSet, type Joints, mixPaint, type Paint } from './kit'
import { bellows } from './bellows'
import { cinder } from './cinder'
import { block } from './drake-cuts'
import { cut } from './forge'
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
const MODELS = { leather, hound, drake: block, wyrm, bellows, stormglass, paradox, cinder, reliquary, verdant, null: nul, vesper, fathom, ...starters } satisfies Partial<Record<SetId, GearSet>>
export type BuiltId = keyof typeof MODELS
export const built = (id: string): id is BuiltId => id in MODELS && offered(id as SetId)
export const BUILT = SET_IDS.filter(built)
export const modelOf = (id: BuiltId): GearSet => MODELS[id]
export const glowOf = (id: BuiltId) => MODELS[id].colors.glow

export const SLOTS = ['helm', 'chest', 'cloak'] as const satisfies readonly (keyof Armour)[]
export type Slot = (typeof SLOTS)[number]
/**
 * What the hero wears, which is only looks. How they fight comes from what they carry, which is kept apart (`../arms/`).
 * `level` is how far it has been tempered (`temper.ts`), and changes the whole hero.
 */
export type Look = Record<Slot, BuiltId> & { level: Level }
export const PLAIN: Look = { helm: 'warden', chest: 'warden', cloak: 'warden', level: 1 }

/** A whole set, with the weapons that suit it. One that names none leaves the hero what they had. */
export const outfit = (id: BuiltId, level: Level = 1, arms = FIRST_ARMS): { look: Look; arms: Arms } =>
  ({ look: { helm: id, chest: id, cloak: id, level }, arms: entry(id).suits ?? arms })

// Only geometry changes on equip. All pieces of a set can read the same paints.
const paints = Object.fromEntries((Object.keys(MODELS) as BuiltId[]).map((id) => [id, mixPaint(MODELS[id].colors, modelOf(id).finish)])) as Record<BuiltId, Paint>
for (const p of Object.values(paints)) { cut.keep.add(p.glow) }
const PLAIN_BODY: Body = { size: 1, broad: 1 }

/** Builds the chosen pieces onto the joints, and returns what the hero needs to finish the look. */
export function dress(joints: Joints, look: Look) {
  const { cloak } = modelOf(look.cloak)
  MODELS[look.helm].helm(joints, paints[look.helm])
  MODELS[look.chest].chest(joints, paints[look.chest])
  cloak.mantle?.(joints, paints[look.cloak])
  return { tint: glowOf(look.chest), aura: modelOf(look.chest).colors.aura, cloak, dye: paints[look.cloak], body: modelOf(look.chest).body ?? PLAIN_BODY }
}
