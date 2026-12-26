import { type Profile, type ProfileEvent, thingOf, wornIn } from '../profile/profile.ts'

/**
 * What is heard of the screens where things are worn, taken apart and made. `look` goes to another thing in a list and `turn` to another
 * list, `short` is a press that nothing came of, a skill is put to `use` or learned up to a `level`, and gear is put on, taken off or taken `apart`. At the smith the materials `pour`, each `blow`
 * lands, and with the last one it is `made`, at a temper. `cut` is one that was not waited for. The `light` of temper 5 comes after that.
 */
export type Handled =
  | { type: 'look' | 'turn' | 'short' | 'use' | 'pour' | 'light' }
  | { type: 'don' | 'doff'; item: string }
  | { type: 'apart'; items: readonly string[] }
  | { type: 'learn'; level: number }
  | { type: 'blow'; n: number }
  | { type: 'made'; temper: number; cut?: true }

/** What a press that asked something of the profile sounds like, from what came of it. What the smith makes and the trader sells have a show of their own. */
export function handled(e: ProfileEvent, before: Profile, after: Profile): Handled | null {
  if (before === after) return e.type === 'temper' || e.type === 'buy' || e.type === 'learn' ? { type: 'short' } : null
  if (e.type === 'equip') return { type: 'don', item: thingOf(before, e.id)!.kind }
  if (e.type === 'takeOff') return { type: 'doff', item: wornIn(before, e.place)!.kind }
  if (e.type === 'learn') return { type: 'learn', level: e.to }
  if (e.type === 'choose') return { type: 'use' }
  if (e.type === 'dismantle') return { type: 'apart', items: e.ids.map((id) => thingOf(before, id)!.kind) }
  return null
}
