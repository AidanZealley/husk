import { ARSENAL, type Arms, type Hand, HANDS } from '../render/arms/catalogue.ts'
import { entry, type KnightId } from '../render/gear/catalogue.ts'
import { specOf } from '../sim/foes.ts'
import { TROVES } from '../sim/loot.ts'
import { playerIn, REGION_IDS, REGIONS } from '../sim/regions.ts'
import type { Tune } from '../sim/tune.ts'
import { GUNS, WEAPONS } from '../sim/weapons.ts'
import type { Material } from './economy.ts'
import { GIFTS, idOf, isArm, type Item, piecesOf, placeOf, takenWith } from './items.ts'
import { armour, carriedOf, equipped, giftOf, type Profile, strengthOf, type Thing, trying, wholeSets, wornIn } from './profile.ts'
import { readyFor } from './ready.ts'

/** What a choice means for the player. Everything here is worked out by comparing the profile as it is with the one it would be, so what is said can never disagree with the rules. */

export type Numbers = Pick<Tune, 'health' | 'enemyDamage' | 'damage' | 'boltDamage'>
/** One thing that changes. `way` is null for what is only different. A set's `gift` that is won or lost says so. */
export type Change = { text: string; way: 'better' | 'worse' | null; gift?: true }
const percent = (k: number) => `${Math.max(1, Math.round(Math.abs(k) * 100))}%`
/** So much more or less of something, which past twice as much is easier to grasp as times. */
const asMuch = (by: number) => (by >= 1 ? `${Number((by + 1).toFixed(1))} times the` : `${percent(by)} ${by > 0 ? 'more' : 'less'}`)
const times = (n: number) => (n === 1 ? 'one blow' : `${n} blows`)
const shots = (n: number) => (n === 1 ? 'one shot' : `${n} shots`)

/** How something fights: its class. Two of the same class only differ in how good they are. */
export const classOf = (kind: Item) => { const hand = placeOf(kind) as Hand; return hand === 'weapon' ? ARSENAL.weapon[idOf(kind) as Arms['weapon']].class : ARSENAL.gun[idOf(kind) as Arms['gun']].class }
/** The damage of each blow of a chain, or of each shot. */
function blowsOf(hand: Hand, p: Profile, tune: Numbers) {
  const { arms, strength } = equipped(p)
  return hand === 'weapon' ? WEAPONS[ARSENAL.weapon[arms.weapon].class].swings.map((s) => s.damage * tune.damage * strength.weapon) : [GUNS[ARSENAL.gun[arms.gun].class].damage * tune.boltDamage * strength.gun]
}
/** What a weapon does in a second of swinging without a pause, which is the only fair way to hold a slow one against a quick one. */
const steadily = (p: Profile, tune: Numbers) => { const { swings } = WEAPONS[ARSENAL.weapon[equipped(p).arms.weapon].class]; return sum(blowsOf('weapon', p, tune)) / sum(swings.map((s) => s.time * s.chain)) }
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)
const mean = (all: readonly number[]) => sum(all) / all.length
/** Who there is most of in the region somebody has got to, and how many blows in a row one takes. */
function ordinary(p: Profile) {
  const { world, foes } = REGIONS[p.open.at(-1)!]
  const kind = playerIn(world, 'husk')
  return { kind, hp: specOf({ kind }).hp * foes.health }
}
export function fells(hand: Hand, p: Profile, tune: Numbers) {
  const blows = blowsOf(hand, p, tune)
  let { hp } = ordinary(p)
  for (let n = 1; ; n++) if ((hp -= blows[(n - 1) % blows.length]) <= 1e-6) return n
}

/** Everything that is different for the player between two profiles, with what matters most first. */
export function changes(before: Profile, after: Profile, tune: Numbers): Change[] {
  const out: Change[] = []
  const say = (better: boolean, text: string) => out.push({ text, way: better ? 'better' : 'worse' })
  const [was, is] = [armour(before), armour(after)]
  if (was !== is) {
    const region = before.open.at(-1)!
    const [a, b] = [readyFor(before, region, tune), readyFor(after, region, tune)]
    if (a && b && a.blows !== b.blows) say(is > was, `${a.boss[0].toUpperCase()}${a.boss.slice(1)} fells you in ${times(b.blows)}, not ${a.blows}.`)
    const by = takenWith(is) / takenWith(was) - 1
    say(is > was, `Blows hurt ${percent(by)} ${by < 0 ? 'less' : 'more'}.`)
  }
  for (const hand of HANDS) {
    const [from, to] = [wornIn(before, hand), wornIn(after, hand)]
    if (from.kind === to.kind && from.temper === to.temper) continue
    const { kind } = ordinary(before)
    const [a, b] = [fells(hand, before, tune), fells(hand, after, tune)]
    if (classOf(from.kind) !== classOf(to.kind)) {
      out.push({ text: `It fights as a ${(hand === 'weapon' ? WEAPONS[classOf(to.kind) as keyof typeof WEAPONS] : GUNS[classOf(to.kind) as keyof typeof GUNS]).name.toLowerCase()}, with another reach and speed.`, way: null })
      const by = hand === 'weapon' ? steadily(after, tune) / steadily(before, tune) - 1 : 0
      if (Math.abs(by) > 0.005) say(by > 0, `Swung without a pause, it does ${asMuch(by)} damage.`)
      // One blow of a slow weapon is no better for being a large one.
      if (a !== b) out.push({ text: `A ${kind} falls to ${hand === 'weapon' ? times(b) : shots(b)}, not ${a}.`, way: null })
      continue
    }
    const by = mean(blowsOf(hand, after, tune)) / mean(blowsOf(hand, before, tune)) - 1
    if (a !== b) say(b < a, `A ${kind} falls to ${hand === 'weapon' ? times(b) : shots(b)}, not ${a}.`)
    if (Math.abs(by) > 0.005) say(by > 0, `Each ${hand === 'weapon' ? 'blow' : 'shot'} does ${asMuch(by)} damage.`)
  }
  const [lost, won] = [giftOf(before), giftOf(after)]
  if (lost !== won) {
    if (won) out.push({ text: `You wear all of ${entry(won).name}. ${GIFTS[won].text}.`, way: 'better', gift: true })
    if (lost) out.push({ text: `You no longer wear all of ${entry(lost).name}, and lose its gift: ${giftText(lost)}.`, way: 'worse', gift: true })
  }
  return out
}
/** The one thing to say where there is room for no more. A gift goes before all else, because nothing else on the screen would tell of it. */
export const gist = (all: readonly Change[]): Change | undefined => all.find((c) => c.gift) ?? all[0]
/** A set's gift, to go on with in a sentence. */
export const giftText = (set: KnightId) => `${GIFTS[set].text[0].toLowerCase()}${GIFTS[set].text.slice(1)}`
/** The number on a thing's card: its armour, or what each of its blows or shots does, which for a chain of blows is their middle. */
export function numberOf({ kind, temper }: Thing, p: Profile, tune: Numbers) {
  if (!isArm(kind)) return { n: strengthOf({ id: 0, kind, temper }), unit: 'armour' }
  const hand = placeOf(kind) as Hand
  return { n: Number(mean(blowsOf(hand, trying(p, { kind, temper }), tune)).toFixed(1)), unit: hand === 'weapon' ? 'a blow' : 'a shot' }
}

// ------------------------------------------------------------------ what can go

/** Whether a carried thing is stronger, weaker or as good as what is worn there, from 1 to -1. Arms that fight in different ways can't be told apart by that, which is null. A bare place is worse than anything. */
export function against(p: Profile, thing: Thing): number | null {
  const worn = wornIn(p, placeOf(thing.kind))
  if (!worn) return 1
  if (isArm(thing.kind) && classOf(thing.kind) !== classOf(worn.kind)) return null
  return Math.sign(strengthOf(thing) - strengthOf(worn))
}
export type QuickPick = 'none' | 'weaker' | 'copies'
/** What a quick pick marks: what is weaker than what is worn, and with `copies` also what is only as good. The best piece of each set that is whole is left out, unless one like it is worn. */
export function picked(p: Profile, pick: QuickPick): number[] {
  if (pick === 'none') return []
  const spared = wholeSets(p).flatMap((set) => piecesOf(set)).flatMap((kind) => (wornIn(p, placeOf(kind))?.kind === kind ? [] : best(carriedOf(p).filter((t) => t.kind === kind))))
  return carriedOf(p).filter((t) => { const by = against(p, t); return by !== null && by <= (pick === 'copies' ? 0 : -1) && !spared.includes(t) }).map((t) => t.id)
}
const best = (all: readonly Thing[]) => all.toSorted((a, b) => b.temper - a.temper).slice(0, 1)
/** The sets that are whole now and would not be without these. */
export function breaks(p: Profile, ids: readonly number[]): KnightId[] {
  const left = wholeSets({ ...p, carried: p.carried.filter((t) => !ids.includes(t.id)) })
  return wholeSets(p).filter((set) => !left.includes(set))
}
/** What somebody should know before one thing is dismantled. Without anything to say it goes at once. */
export function regrets(p: Profile, thing: Thing): string[] {
  const by = against(p, thing)
  return [
    ...(thing.temper > 1 ? [`It is at temper ${thing.temper}.`] : []),
    ...(by === null ? ['It fights in another way than what you hold.'] : by > 0 ? ['It is stronger than what you wear.'] : []),
    ...broken(p, [thing.id]),
  ]
}
/** What it means for a set that is whole now to lose these. */
export const broken = (p: Profile, ids: readonly number[]) => breaks(p, ids).map((set) => `This breaks up ${entry(set).name}${GIFTS[set].gives ? `, whose gift is: ${giftText(set)}` : ''}.`)

// ------------------------------------------------------------------ where things come from

/** The region where something turns up, if there is one. */
export const foundIn = (kind: Item) => REGION_IDS.find((id) => Object.values(REGIONS[id].troves).some((trove) => (TROVES[trove] as readonly string[]).includes(kind)))
/** Where more of a material comes from. */
export const SOURCES: Record<Material, string> = {
  ore: 'From camps, and from armour and swords you dismantle.',
  scrap: 'From camps, and from guns you dismantle.',
  cores: 'From crowned enemies and bosses.',
  hearts: 'From deep dungeons, or from six core fragments.',
}
