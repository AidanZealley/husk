import type { Area } from '../../sim/area.ts'
import type { Kit } from './kit.ts'
import { lay } from './lay.ts'
import { type Patch, patches } from './patches.ts'

/** All that drawing an area needs of its scenery. Plain numbers, so a worker can send it. */
export type Dressing = { patches: Patch[]; worn: Pick<Kit['land']['worn'], 'data' | 'cols' | 'rows'> } & Pick<Kit, 'wet' | 'fires' | 'beams' | 'shafts' | 'doors'>

/** An area always comes out the same, so coming back to one costs nothing. */
const known = new WeakMap<Area, Dressing>()
export const isDressed = (area: Area) => known.has(area)
/** Takes in what a worker made of an area, unless it is dressed already. */
export const learnDressing = (area: Area, made: Dressing) => { if (!known.has(area)) known.set(area, made) }

/** The scenery of an area. Working it out takes a slow machine over half a second for a zone, so the page has a worker do it first (`src/app/ahead.ts`). */
export function dressed(area: Area): Dressing {
  if (!known.has(area)) {
    const { pieces, land: { worn: { data, cols, rows } }, wet, fires, beams, shafts, doors } = lay(area)
    known.set(area, { patches: patches(pieces), worn: { data, cols, rows }, wet, fires, beams, shafts, doors })
  }
  return known.get(area)!
}
