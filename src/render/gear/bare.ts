import { coif } from './body'
import type { KnightSet } from './kit'
import { leather } from './leather'

/** Nothing put on yet: the arming suit under every set and a cloth coif, with the colours it has under Leather, so that the first pieces belong on it. It is not in the catalogue, because nobody can find it. */
export const bare: KnightSet = {
  colors: { ...leather.colors, bone: '#7d6a50' }, finish: leather.finish, cloak: leather.cloak,
  helm: coif, chest() {}, gloves() {}, legs() {}, boots() {},
}
