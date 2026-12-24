import type { Item } from '../profile/items'
import url from './icons.png'
import sheet from './icons.json'

/** The picture of everything that can be owned, drawn from its model by `pnpm icons`. */
const cells: Record<string, number> = sheet.cells
export const SHEET = { url, columns: sheet.columns, rows: sheet.rows }
/** Which column and row of the sheet an item is in. Something from another build has none, and shows as the first. */
export const cellOf = (item: Item | string) => {
  const n = cells[item] ?? 0
  return [n % sheet.columns, Math.floor(n / sheet.columns)] as const
}
