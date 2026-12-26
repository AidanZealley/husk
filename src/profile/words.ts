import { entry } from '../render/gear/catalogue.ts'
import { TROVES } from '../sim/loot.ts'
import { REGION_IDS, REGIONS } from '../sim/regions.ts'
import { damageOf, isArm, isBare, type Item, kindOf, nameOf, piecesOf, placeOf, setOf, type Shown } from './items.ts'
import { armour, guardOf, ownedOf, type Profile, shownIn } from './profile.ts'

/** What a choice changes, said against what is so now. Worked out from the profile, and never stored. */

const percent = (k: number) => `${Math.round(k * 100)}%`
export const round = (n: number) => String(Number(n.toFixed(1)))
/** A name that says what it is, with its temper. */
const called = (p: Profile, item: Item) => `${isArm(item) ? nameOf(item) : kindOf(item)}, temper ${p.owned[item]}`

/** What putting something on changes. Armour is nearly always only a look, because the best piece owned protects whatever is worn. */
export function changes(p: Profile, item: Shown): string[] {
  const now = shownIn(p, placeOf(item))
  const lines: string[] = []
  if (isBare(item)) lines.push(now === item ? 'Your back is bare.' : 'Your back is bared. Only your look changes.')
  else if (isArm(item)) {
    if (now === item) lines.push(`It is in your hand. Damage +${percent(damageOf(item, p.owned[item]) - 1)}.`)
    else {
      const by = damageOf(item, p.owned[item]) / damageOf(now as Item, p.owned[now]) - 1
      const than = `the ${nameOf(now as Item)} in your hand`
      lines.push(Math.abs(by) < 0.005 ? `Hits as hard as ${than}.` : by >= 1 ? `Hits ${round(by + 1)} times as hard as ${than}.` : `Hits ${percent(Math.abs(by))} ${by > 0 ? 'harder' : 'softer'} than ${than}.`)
    }
  } else lines.push(now === item ? 'You are wearing it.' : `Only your look changes. Your armour stays ${round(armour(p))}.`)
  const guard = isArm(item) || isBare(item) ? null : guardOf(p, placeOf(item))
  if (guard) lines.push(guard === item ? 'It is the best you own for this place, so it protects you even when you wear another.' : `Your ${called(p, guard)}, protects you here, whatever you wear.`)
  return lines
}
/** The region where something turns up, if there is one. */
export const foundIn = (item: Item) => REGION_IDS.find((id) => Object.values(REGIONS[id].troves).some((trove) => (TROVES[trove] as readonly string[]).includes(item)))
/** How much of a piece's set is owned, and what is missing of it. */
export function setSoFar(p: Profile, item: Item) {
  const set = setOf(item)
  const pieces = piecesOf(set)
  const missing = pieces.filter((piece) => !p.owned[piece])
  const region = missing.length ? foundIn(missing[0]) : undefined
  return { set, name: entry(set).name, own: ownedOf(p, pieces).length, of: pieces.length, missing, where: region && REGIONS[region].name.replace(/^The/, 'the') }
}
