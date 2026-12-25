import { coif } from './body'
import type { KnightSet } from './kit'
import { leather } from './leather'

/** Nothing put on yet: the arming suit under every set and a cloth coif, a little paler than under a set, so that a hero in nothing else is still seen and the first pieces stand out. It is not in the catalogue, because nobody can find it. */
export const bare: KnightSet = {
  colors: { ...leather.colors, body: '#4a4032', bone: '#a08a68' }, finish: leather.finish, cloak: leather.cloak,
  helm: coif, chest() {}, gloves() {}, legs() {}, boots() {},
}
