import type { Area } from '../../sim/area.ts'
import { CRYPT } from './kinds.ts'
import type { Theme } from './theme.ts'

/** The theme of every world the kit draws. A world with none, such as the plain one, is dressed as the Crypt when something asks for it. */
const THEMES: Partial<Record<Area['world'], Theme>> = { 'crypt-zone': CRYPT }
export const themeOf = (area: Area): Theme => THEMES[area.world] ?? CRYPT
