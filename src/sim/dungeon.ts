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
  /** Whose layout each room borrows, and who is in it. */
  rooms: readonly { layout: string; waves: Wave[] }[]
}

export const DUNGEONS: Record<Grade, Dungeon> = {
  low: {
    prize: 'A piece of gear', danger: 'Hard', trove: 'hound', temper: [1, 1],
    rooms: [
      { layout: 'way-in', waves: [{ husk: 12, ram: 2 }, { husk: 10, acolyte: 3, bulwark: 2 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, mite: 20, brute: 1 }, { husk: 10, choir: 2, ram: 3 }] },
      { layout: 'hard-room', waves: [{ husk: 12, bloat: 3, brute: 2 }, { elite: 'ram', husk: 12, acolyte: 3, bulwark: 2 }] },
    ],
  },
  middle: {
    prize: 'Gear already tempered', danger: 'Harder', trove: 'hound', temper: [2, 3],
    rooms: [
      { layout: 'way-in', waves: [{ husk: 12, ram: 4, brute: 1 }, { husk: 10, acolyte: 4, bulwark: 3 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, brute: 3, acolyte: 3 }, { elite: 'bulwark', husk: 10, choir: 2, ram: 3 }] },
      { layout: 'hard-room', waves: [{ husk: 12, bloat: 4, brute: 3 }, { husk: 10, ram: 5, acolyte: 4 }, { elite: 'brute', husk: 12, mite: 20, choir: 2 }] },
    ],
  },
  high: {
    prize: 'Gear from the next set up', danger: 'Brutal', trove: 'drake', temper: [1, 1],
    rooms: [
      { layout: 'way-in', waves: [{ husk: 10, ram: 5, brute: 2 }, { elite: 'ram', husk: 10, acolyte: 4, bulwark: 3 }] },
      { layout: 'quiet-room', waves: [{ husk: 10, brute: 4, acolyte: 4 }, { elite: 'bulwark', husk: 10, choir: 3, ram: 4 }] },
      { layout: 'two-doors', waves: [{ husk: 10, bloat: 5, ram: 4 }, { elite: 'acolyte', husk: 12, brute: 3, bulwark: 3 }] },
      { layout: 'hard-room', waves: [{ elite: 'ram', husk: 12, brute: 3, acolyte: 3 }, { husk: 10, ram: 5, choir: 3 }, { elite: 'brute', husk: 12, mite: 20, acolyte: 4 }] },
    ],
  },
}
