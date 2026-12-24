import type { Wave } from './area.ts'
import type { Trove } from './loot.ts'

/**
 * Challenge dungeons: a few of the rooms, fuller than any camp above, with a prize at the end. This is only the table. `places.ts` makes
 * areas of it. A grade says both how hard one is and how good its prize is.
 */

export const GRADES = ['low', 'middle', 'high'] as const
export type Grade = (typeof GRADES)[number]

type Dungeon = {
  /** What the entrance tells of the prize and of the danger. It never says which piece. */
  prize: string
  danger: string
  /** Where the prize comes from, and the least and most temper it can have. */
  trove: Trove
  temper: readonly [number, number]
  /** Half the time it pays in materials instead, and this is what the entrance tells of them. */
  stuff?: { item: string; n: number; prize: string }
  /** Whose layout each room borrows, and who is in it. */
  rooms: readonly { layout: string; waves: Wave[] }[]
}

export const DUNGEONS: Record<Grade, Dungeon> = {
  low: {
    prize: 'A piece of gear', danger: 'Hard', trove: 'hound', temper: [1, 1], stuff: { item: 'ore', n: 40, prize: 'A load of ore' },
    rooms: [
      { layout: 'way-in', waves: [{ husk: 12, ram: 4, brute: 1 }, { husk: 10, acolyte: 4, bulwark: 3 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, brute: 3, acolyte: 3 }, { elite: 'ram', husk: 10, choir: 2, ram: 3 }] },
      { layout: 'hard-room', waves: [{ husk: 12, bloat: 4, brute: 3 }, { husk: 10, ram: 5, acolyte: 4 }, { elite: 'brute', husk: 12, mite: 20, choir: 2, ram: 2 }] },
    ],
  },
  middle: {
    prize: 'Gear already tempered', danger: 'Harder', trove: 'hound', temper: [2, 3], stuff: { item: 'cores', n: 3, prize: 'Cores' },
    rooms: [
      { layout: 'way-in', waves: [{ husk: 10, ram: 6, brute: 2 }, { elite: 'ram', husk: 10, acolyte: 5, bulwark: 4 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, brute: 5, acolyte: 5 }, { elite: 'bulwark', husk: 10, choir: 4, ram: 5 }] },
      { layout: 'hard-room', waves: [{ elite: 'ram', husk: 12, brute: 4, acolyte: 4 }, { husk: 10, ram: 7, choir: 3, bloat: 3 }, { elite: 'brute', husk: 12, mite: 25, acolyte: 5, ram: 2 }] },
    ],
  },
  high: {
    prize: 'Gear from the next set up', danger: 'Brutal', trove: 'drake', temper: [1, 1], stuff: { item: 'hearts', n: 1, prize: 'A heart' },
    rooms: [
      { layout: 'way-in', waves: [{ husk: 10, ram: 6, brute: 4 }, { elite: 'ram', husk: 10, acolyte: 6, bulwark: 4 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, brute: 5, acolyte: 5 }, { elite: 'bulwark', husk: 10, choir: 4, ram: 6 }] },
      { layout: 'two-doors', waves: [{ husk: 10, bloat: 6, ram: 6 }, { elite: 'ram', husk: 12, acolyte: 6, bulwark: 5 }] },
      { layout: 'hard-room', waves: [{ elite: 'ram', husk: 12, brute: 5, acolyte: 5 }, { husk: 10, ram: 8, choir: 4 }, { elite: 'brute', husk: 12, mite: 25, acolyte: 7, ram: 6 }] },
    ],
  },
}
