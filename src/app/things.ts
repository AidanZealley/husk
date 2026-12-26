import { cellOf, SHEET } from '../render/icons'
import { isArm, type Item, kindOf, type Material, MATERIALS, nameOf, wordFor } from '../profile/items'
import type { Gain, Profile } from '../profile/profile'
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
/** What picking something up means: a first one, steps up in temper, or ore once it melts. */
export const newsOf = ({ from, to, ore }: Gain) => (!from ? 'New' : to === from ? `${ore} ore` : `+${to - from}`)
/** What there is of each material, as a picture and a number. Hearts only show once there is one. */
export const purse = (p: Profile) => MATERIALS.filter((m) => m !== 'hearts' || p[m]).map((m) => el('span', {}, icon(m), el('b', { textContent: String(p[m]) }), wordFor(m, p[m])))
export const pips = (level: number) => el('span', { className: 'pips' }, ...Array.from({ length: level }, () => el('b')))
/** A name that says what it is, where there is no room for two. */
export const plainly = (item: Item) => (isArm(item) ? nameOf(item) : kindOf(item))
