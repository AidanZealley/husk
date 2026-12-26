import { type Item, type Place, plainly } from '../profile/items'
import type { Thing } from '../profile/profile'
import { LEVELS } from '../render/gear/look'
import { el } from './page'
import { pips } from './things'

/** What the inventory and the smith share: what stands where on the screen, and how things are named. The layout itself is `.stand` in `style.css`, and `onward` in `menu.ts` leads through it. */

/** What is worn, on either side of the hero or the anvil. A place that is still to come only needs a line here. */
export const COLUMNS: readonly (readonly Place[])[] = [['helm', 'chest', 'gloves', 'legs', 'boots'], ['cloak', 'weapon', 'gun']]
/** How many tiles stand beside each other in the bag, and how many rows it has at least, so that it reads as a bag. */
export const [ACROSS, ROWS] = [6, 4]
/** A picture for each place, whatever is worn there. */
export const FACES: Record<Place, Item> = { helm: 'helm/leather', chest: 'chest/leather', gloves: 'gloves/leather', legs: 'legs/leather', boots: 'boots/leather', cloak: 'cloak/hound', weapon: 'weapon/worn', gun: 'gun/old' }
export const MANY: Record<Place, string> = { helm: 'Helms', chest: 'Chests', gloves: 'Gloves', legs: 'Legs', boots: 'Boots', cloak: 'Cloaks', weapon: 'Swords', gun: 'Guns' }

export const p = (className: string, ...of: (Node | string)[]) => el('p', { className }, ...of)
export const named = (text: string) => el('h2', { textContent: text })
/** What something is called, and how far it has been tempered. */
export const head = ({ kind, temper }: Pick<Thing, 'kind' | 'temper'>) => [named(plainly(kind)), pips(temper, LEVELS.length)]
/** As in "3 armour" or "12 damage a blow". */
export const worth = (n: number, unit: string) => (unit === 'armour' ? `${n} armour` : `${n} damage ${unit}`)
