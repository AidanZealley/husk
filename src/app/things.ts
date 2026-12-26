import { cellOf, SHEET } from '../render/icons'
import { type Material, MATERIALS, wordFor } from '../profile/economy'
import { isArm, type Item, kindOf, nameOf } from '../profile/items'
import type { Profile } from '../profile/profile'
import { el } from './page'

/** How things that can be owned are pictured and named, wherever the page shows one. */

/** Makes the sheet of pictures known to the page. Call once. */
export function hangSheet() {
  document.documentElement.style.setProperty('--icons', `url(${SHEET.url})`)
  document.documentElement.style.setProperty('--columns', String(SHEET.columns))
}
export function icon(item: Item | Material) {
  const i = el('i', { className: 'icon' })
  const [x, y] = cellOf(item)
  i.style.setProperty('--x', String(x))
  i.style.setProperty('--y', String(y))
  return i
}
/** What there is of each material, as a picture and a number. Hearts only show once there is one. */
export const purse = (p: Profile) => MATERIALS.filter((m) => m !== 'hearts' || p[m]).map((m) => {
  const one = el('span', {}, icon(m), el('b', { textContent: String(p[m]) }), wordFor(m, p[m]))
  one.dataset.of = m
  return one
})
/** A mark for every temper it has, and with `of` a dark one for each it could still get. */
export const pips = (level: number, of = level) => el('span', { className: 'pips' }, ...Array.from({ length: of }, (_, i) => el('b', { className: i < level ? '' : 'off' })))
/** A name that says what it is, where there is no room for two. */
export const plainly = (item: Item) => (isArm(item) ? nameOf(item) : kindOf(item))
/** The other thing there is to say about it, in small beside that: what an armour's piece is called, or how a weapon fights. */
export const aside = (item: Item) => (isArm(item) ? kindOf(item) : nameOf(item))
