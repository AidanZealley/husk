import type { Roster, Wave } from './area.ts'
import { ELITES, FOES } from './foes.ts'
import type { Bond, CommonKind } from './run.ts'

/**
 * Who comes in an endless place. Waves come in rounds of four, each with a shape of its own: a crowd of small ones, a mix, a harder mix and
 * then whoever wears a crown. Every round is larger than the one before, and its crowns are more: one, then three that belong together, then
 * more of those. Which round it is follows from the number of the wave, so nobody keeps it.
 */

export const PARTS = ['crowd', 'mix', 'harder', 'crowns'] as const
export type Part = (typeof PARTS)[number]
export const roundOf = (wave: number) => Math.max(1, Math.ceil(wave / PARTS.length))
export const partOf = (wave: number): Part => PARTS[(Math.max(1, wave) - 1) % PARTS.length]

/** Seconds before a wave comes, and before one that begins another round, which is when what was broken is mended. */
export const LULL = 1.6
const BREATHER = 4
export const beginsRound = (wave: number) => wave > 1 && partOf(wave) === 'crowd'
export const lullBefore = (wave: number) => (beginsRound(wave) ? BREATHER : LULL)

/** What a wave has to spend, against its share by number alone, and how much of that goes to large ones before anybody else is asked. */
const SPENDS: Record<Part, readonly [all: number, large: number]> = { crowd: [1.1, 0], mix: [1, 0.3], harder: [1.1, 0.6], crowns: [0.65, 0.15] }
/** The most who can come at once, so that a late wave is hard and not only slow. */
const MOST = 40
/** More than this and it is a large one. */
const SMALL = 1

type Coming = Omit<Wave, 'elite' | 'trio'> & { elites: CommonKind[]; trios: { kind: CommonKind; bond: Bond }[] }

/** How many of each kind come, and who wears a crown. `roll` gives chance, from 0 to 1. */
export function endless(roster: Roster, wave: number, crowd: number, roll: () => number): Coming {
  const [part, round] = [partOf(wave), roundOf(wave)]
  const pick = <T>(all: readonly T[]) => all[Math.floor(roll() * all.length)]
  const all = Object.keys(roster) as CommonKind[]
  const price = (kind: CommonKind) => FOES[kind].cost * FOES[kind].pack
  const here = all.filter((k) => roster[k]! <= wave)
  const small = here.filter((k) => FOES[k].cost <= SMALL)
  const large = here.filter((k) => FOES[k].cost > SMALL)
  const [share, heavy] = SPENDS[part]
  let budget = (4 + wave * 1.8) * share * crowd
  let room = MOST
  const coming: Coming = { elites: [], trios: [] }
  const send = (kind: CommonKind) => { coming[kind] = (coming[kind] ?? 0) + FOES[kind].pack; budget -= price(kind); room -= FOES[kind].pack }

  if (part === 'crowns') {
    // Nobody that bursts, because it has no health to be tougher with, and no choir, who only stands behind the others.
    const worthy = here.filter((k) => FOES[k].pack === 1 && !FOES[k].blast && !FOES[k].tether)
    const [sharing, burning] = [worthy.filter((k) => FOES[k].cost <= 2), worthy.filter((k) => FOES[k].cost > 2)]
    // The first is somebody more than a small one, if there is anyone, and not yet the toughest.
    if (round === 1) coming.elites.push(pick([worthy.filter((k) => large.includes(k) && ELITES[k].cost < 8), worthy].find((all) => all.length)!))
    // The kind of link goes to and fro, so there are both when there are several.
    else for (let i = 0; i < Math.min(3, Math.max(1, round - 2)); i++) {
      const bond: Bond = ((round + i) % 2 && burning.length) || !sharing.length ? 'burning' : 'shared'
      coming.trios.push({ kind: pick(bond === 'burning' ? burning : sharing), bond })
    }
    room -= coming.elites.length + coming.trios.length * 3
  }
  if (heavy) {
    // Whoever is new since the last mix is sure to be in this one.
    const since = part === 'mix' ? wave - 3 : wave - 1
    for (const k of large) if (roster[k]! > since && price(k) <= budget) send(k)
    for (const least = budget * (1 - heavy); ;) {
      const can = large.filter((k) => price(k) <= budget - least + 1 && FOES[k].pack <= room)
      if (!can.length) break
      send(pick(can))
    }
  }
  for (;;) {
    const can = small.filter((k) => price(k) <= budget && FOES[k].pack <= room)
    if (!can.length) break
    send(pick(can))
  }
  return coming
}
