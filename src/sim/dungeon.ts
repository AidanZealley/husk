import type { Wave } from './area.ts'
import type { RegionId } from './regions.ts'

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
  /** The least and most temper the prize can have, which is a piece of the region's set. */
  temper: readonly [number, number]
  /** Half the time it pays in materials instead, and this is what the entrance tells of them. */
  stuff?: { item: string; n: number; prize: string }
  /** How many splinters lie beside the prize, whatever that is. They come from nowhere else. */
  splinters?: number
  /** Who can be in each room. The first never has more than four chargers. A seed deals one of the `fights`. The hand-drawn dungeon has the first, in a borrowed `layout`. */
  rooms: readonly { layout: string; fights: Wave[][] }[]
}

export const DUNGEONS: Record<Grade, Dungeon> = {
  low: {
    prize: 'A piece of gear', danger: 'Hard', temper: [1, 1], stuff: { item: 'ore', n: 40, prize: 'A load of ore' },
    rooms: [
      { layout: 'way-in', fights: [
        [{ husk: 12, ram: 3, brute: 1 }, { husk: 12, acolyte: 4, bulwark: 2, ram: 2 }],
        [{ husk: 10, bulwark: 4, brute: 1 }, { husk: 12, ram: 3, bloat: 2 }],
      ] },
      { layout: 'quiet-room', fights: [
        [{ husk: 10, brute: 3, acolyte: 3 }, { elite: 'ram', husk: 10, choir: 1, ram: 3 }],
        [{ husk: 12, bloat: 4, ram: 3 }, { elite: 'bulwark', husk: 10, acolyte: 4, brute: 1, ram: 1 }],
      ] },
      { layout: 'hard-room', fights: [
        [{ husk: 12, bloat: 4, brute: 2 }, { husk: 10, ram: 4, acolyte: 3 }, { elite: 'brute', husk: 12, mite: 20, choir: 1, ram: 2 }],
        [{ husk: 12, bulwark: 4, acolyte: 3 }, { husk: 10, brute: 3, bloat: 3 }, { elite: 'brute', husk: 14, ram: 4, acolyte: 3 }],
      ] },
    ],
  },
  middle: {
    prize: 'Gear already tempered', danger: 'Harder', temper: [2, 3], stuff: { item: 'cores', n: 3, prize: 'Three core fragments' },
    rooms: [
      { layout: 'way-in', fights: [
        [{ husk: 10, ram: 4, brute: 2 }, { elite: 'ram', husk: 10, acolyte: 5, bulwark: 4 }],
        [{ husk: 12, bloat: 5, bulwark: 4 }, { elite: 'bulwark', husk: 10, ram: 4, brute: 2 }],
      ] },
      { layout: 'quiet-room', fights: [
        [{ husk: 10, brute: 4, acolyte: 4 }, { elite: 'bulwark', husk: 10, choir: 2, ram: 5 }],
        [{ husk: 12, ram: 4, choir: 1, acolyte: 3 }, { elite: 'ram', husk: 10, brute: 3, bulwark: 4 }],
      ] },
      { layout: 'hard-room', fights: [
        [{ elite: 'ram', husk: 12, brute: 3, acolyte: 4 }, { husk: 10, ram: 6, choir: 2, bloat: 3 }, { elite: 'brute', husk: 12, mite: 25, acolyte: 5, ram: 3 }],
        [{ elite: 'bulwark', husk: 12, ram: 3, bloat: 4 }, { husk: 10, brute: 3, acolyte: 4 }, { elite: 'brute', husk: 14, ram: 4, choir: 2, acolyte: 2 }],
      ] },
    ],
  },
  high: {
    prize: 'Gear that glows already', danger: 'Brutal', temper: [4, 4], stuff: { item: 'cores', n: 6, prize: 'Six core fragments' }, splinters: 3,
    rooms: [
      { layout: 'way-in', fights: [
        [{ husk: 10, ram: 4, brute: 3 }, { elite: 'ram', husk: 10, acolyte: 5, bulwark: 4 }],
        [{ husk: 12, bulwark: 6, brute: 3 }, { elite: 'bulwark', husk: 10, ram: 4, bloat: 4 }],
      ] },
      { layout: 'quiet-room', fights: [
        [{ husk: 10, brute: 5, acolyte: 4 }, { elite: 'bulwark', husk: 10, choir: 3, ram: 6 }],
        [{ husk: 12, ram: 4, choir: 2, bloat: 5 }, { elite: 'ram', husk: 10, brute: 4, acolyte: 4 }],
      ] },
      { layout: 'two-doors', fights: [
        [{ husk: 12, bloat: 6, ram: 5 }, { elite: 'ram', husk: 12, acolyte: 5, bulwark: 5 }],
        [{ husk: 12, brute: 4, mite: 20 }, { elite: 'bulwark', husk: 12, ram: 5, bloat: 5 }],
      ] },
      { layout: 'hard-room', fights: [
        [{ elite: 'ram', husk: 12, brute: 4, acolyte: 5 }, { husk: 10, ram: 8, choir: 3 }, { elite: 'brute', husk: 12, mite: 25, acolyte: 6, ram: 5 }],
        [{ elite: 'bulwark', husk: 12, brute: 3, bloat: 6 }, { husk: 10, ram: 5, bulwark: 5 }, { elite: 'brute', husk: 14, ram: 6, choir: 2, acolyte: 3 }],
      ] },
    ],
  },
}

/** Who can be in each room of the second region's dungeons. Everything else about one is the same as above. */
const OPEN: Record<Grade, Wave[][][]> = {
  low: [
    [[{ husk: 14, hound: 5, brute: 1 }, { husk: 12, acolyte: 4, bulwark: 3, ram: 2 }], [{ husk: 12, mite: 20, hound: 4 }, { husk: 14, ram: 3, brute: 2 }]],
    [[{ husk: 12, brute: 3, acolyte: 4 }, { elite: 'ram', husk: 12, choir: 1, hound: 5 }], [{ husk: 14, bloat: 4, ram: 4 }, { elite: 'hound', husk: 12, hound: 5, brute: 2 }]],
    [
      [{ husk: 14, hound: 7, brute: 2 }, { husk: 12, ram: 4, acolyte: 4 }, { elite: 'brute', husk: 14, mite: 20, choir: 1, ram: 3 }],
      [{ husk: 14, bulwark: 4, acolyte: 4 }, { husk: 12, brute: 3, bloat: 3 }, { elite: 'ram', husk: 14, hound: 6, acolyte: 4 }],
    ],
  ],
  middle: [
    [[{ husk: 12, ram: 4, brute: 2 }, { elite: 'hound', husk: 12, hound: 6, bulwark: 4 }], [{ husk: 14, mite: 25, bulwark: 4 }, { elite: 'brute', husk: 12, hound: 7, acolyte: 2 }]],
    [[{ husk: 12, brute: 4, acolyte: 5 }, { elite: 'bulwark', husk: 12, choir: 2, hound: 7 }], [{ husk: 14, ram: 5, choir: 1, acolyte: 3 }, { elite: 'ram', husk: 12, brute: 3, bulwark: 4 }]],
    [
      [{ elite: 'ram', husk: 14, brute: 3, acolyte: 4 }, { husk: 12, hound: 9, choir: 1, brute: 1 }, { elite: 'brute', husk: 14, mite: 25, acolyte: 5, ram: 4 }],
      [{ elite: 'bulwark', husk: 14, ram: 4, bloat: 4 }, { husk: 12, brute: 4, acolyte: 4 }, { elite: 'hound', husk: 14, hound: 8, choir: 1, acolyte: 3 }],
    ],
  ],
  high: [
    [[{ husk: 12, hound: 9, brute: 3 }, { elite: 'ram', husk: 12, acolyte: 5, bulwark: 5 }], [{ husk: 14, bulwark: 6, brute: 3 }, { elite: 'brute', husk: 12, hound: 9, bloat: 3 }]],
    [[{ husk: 12, brute: 5, acolyte: 5 }, { elite: 'bulwark', husk: 12, choir: 3, ram: 6 }], [{ husk: 14, ram: 6, choir: 2, bloat: 4 }, { elite: 'hound', husk: 12, hound: 8, brute: 4 }]],
    [[{ husk: 14, mite: 25, ram: 6 }, { elite: 'ram', husk: 14, acolyte: 6, bulwark: 5 }], [{ husk: 14, brute: 5, mite: 20 }, { elite: 'bulwark', husk: 14, hound: 9, bloat: 4 }]],
    [
      [{ elite: 'ram', husk: 14, brute: 4, acolyte: 5 }, { husk: 12, hound: 9, ram: 3, choir: 2 }, { elite: ['brute', 'hound'], husk: 12, hound: 5, acolyte: 5 }],
      [{ elite: 'bulwark', husk: 14, brute: 4, bloat: 5 }, { husk: 12, ram: 6, bulwark: 5 }, { elite: ['ram', 'hound'], husk: 14, choir: 2, hound: 5 }],
    ],
  ],
}
/** For each room of a dungeon, the fights a seed can deal it. */
export const fightsIn = (region: RegionId, grade: Grade): readonly Wave[][][] => (region === 'crypt' ? DUNGEONS[grade].rooms.map((r) => r.fights) : OPEN[grade])
