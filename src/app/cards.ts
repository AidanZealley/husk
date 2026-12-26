import { HUES } from '../render/spells/looks'
import { isSpell, type SkillId, type SkillKind, skillOf } from '../sim/skills'
import { SIGNATURES } from '../sim/weapons'
import { el } from './page'

/**
 * How a heavy attack or a spell looks as a card, wherever one is shown: this and `cards.css`. A heavy attack is a forged plate and a spell a window. The pictures are
 * `cards/<skill id>.png`, made as `docs/cards.md` says, and where there is none the card has a flat colour. What it takes to learn one is said by the screen it is on.
 */

/** `new` is one that can be learned and `far` one that can't yet. `small` is only the picture and the level. `free` is a place for a card with none in it. */
export type Card = { id: SkillId; level: number; state: 'far' | 'new' | 'known' | 'used'; small?: boolean } | { free: SkillKind }

const PICTURES = new Map(Object.entries(import.meta.glob<string>('./cards/*.png', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice('./cards/'.length, -'.png'.length), url]))
/** A plate is this wide in pixels of its own, which are as large as the picture's. All of a card goes by them. */
const WIDE = 60

/** The outline of a card, stepped in whole pixels: cut corners for a plate, and an arch for a window. */
function outline(spell: boolean, w: number, h: number) {
  const cut = (x: number, by: number) => Math.max(0, by - Math.min(x, w - 1 - x))
  const arch = (x: number) => { const d = Math.abs(x + 0.5 - w / 2) / (w / 2); return Math.round((w / 2) * 1.05 * (1 - Math.sqrt(1 - (d * 0.86) ** 2))) + (d > 0.93 ? 1 : 0) }
  const columns = Array.from({ length: w }, (_, x) => x)
  const at = (x: number, y: number) => `${((100 * x) / w).toFixed(2)}% ${((100 * y) / h).toFixed(2)}%`
  const edge = (y: (x: number) => number) => columns.flatMap((x) => [at(x, y(x)), at(x + 1, y(x))])
  return `polygon(${[...edge((x) => (spell ? arch(x) : cut(x, 5))), ...edge((x) => h - cut(x, spell ? 2 : 5)).reverse()].join()})`
}
const SHAPES = [false, true].map((spell) => ({ '--out': outline(spell, WIDE, WIDE * 1.5), '--in': outline(spell, WIDE - 6, WIDE * 1.5 - 6) }))

/** What a card says, for whoever has it read out. */
export const read = (of: Card) => ('free' in of ? 'nothing' : [skillOf(of.id).name, of.level ? `level ${of.level}` : 'not learned', ...(of.state === 'used' ? ['in use'] : [])].join(', '))

const row = (className: string, full: number, of: number) => el('span', { className }, ...Array.from({ length: of }, (_, i) => el('u', { className: i < full ? 'full' : '' })))
export function card(of: Card): HTMLElement {
  const [id, state, small] = 'free' in of ? [null, 'far', true] : [of.id, of.state, of.small]
  const spell = 'free' in of ? of.free === 'spell' : isSpell(of.id)
  const face = el('i', { className: 'face' }), picture = el('i', { className: 'picture' }), url = id && PICTURES.get(id)
  if (url) picture.style.backgroundImage = `url(${url})`
  face.append(picture, ...(id && !small ? [el('b', { textContent: skillOf(id).name })] : []))
  const all = el('span', { className: ['card', spell ? 'spell' : 'skill', state, ...(small ? ['small'] : [])].join(' ') }, el('i', { className: 'edge' }), face)
  for (const [name, value] of Object.entries({ ...SHAPES[Number(spell)], ...(id && isSpell(id) && { '--hue': HUES[id] }) })) all.style.setProperty(name, value)
  // A spell always takes all the dust there is, so only a heavy attack says how much.
  if (id && !isSpell(id) && !small) all.append(row('cost', SIGNATURES[id].costs * 4, 4))
  if (id && state !== 'far') all.append(row('level', (of as { level: number }).level, skillOf(id).levels.length))
  return all
}
