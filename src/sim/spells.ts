/** What the other hand can cast. How each works is in `casting.ts`, how it looks is in `render/spells/`, and why each level is what it is is in `docs/spells.md`. */

export const SPELL_LEVELS = [1, 2, 3, 4, 5] as const
export type SpellLevel = (typeof SPELL_LEVELS)[number]
export type SpellId = 'lash' | 'gyre' | 'cinder'

type Common<Level> = {
  name: string
  /** For the player, in one short line. */
  does: string
  /** Pips. */
  cost: number
  /** How far off it can be cast, in metres. */
  range: number
  /** Seconds from letting go until it leaves the hand, until the next cut may follow, and until the hero is free. */
  at: number
  chain: number
  time: number
  levels: readonly [Level, Level, Level, Level, Level]
}
/** What a level adds is what the player is told about it. */
type Adds = { adds: string; /** Multiplies `damage` in `tune.ts`. */ damage: number }

/** Lightning. `jumps` is how many it reaches, `leap` how far apart they may be, `ends` how many run at once, and `stuns` for how long the last one is. */
export type Lash = Adds & { jumps: number; leap: number; ends: number; back: boolean; stuns: number }
/** A whirl that is `wide` metres from its middle to its edge, for `lasts` seconds. `shuts` is how far around the clap at its end reaches, and `holds` for how many seconds before it nobody in the middle can move. */
export type Gyre = Adds & { wide: number; lasts: number; shuts: number; eats: boolean; holds: number }
/** Something that comes down. `falls` is how many, `wide` how far around each reaches, `great` what the last is multiplied by, and `burns` for how many seconds the floor does. */
export type Cinder = Adds & { wide: number; falls: number; burns: number; great: number }

const lash = { jumps: 4, leap: 3.6, ends: 1, back: false, stuns: 0, damage: 1.3 }
const gyre = { wide: 3.2, lasts: 2, shuts: 0, eats: false, holds: 0, damage: 0 }
const cinder = { wide: 2, falls: 1, burns: 0, great: 1, damage: 2.7 }

export const SPELLS = {
  lash: {
    name: 'Arc Lash', does: 'Lightning jumps from one to the next.', cost: 2, range: 8, at: 0.1, chain: 0.2, time: 0.34,
    levels: [
      { ...lash, adds: 'Jumps through four' },
      { ...lash, adds: 'Through six, and further apart', jumps: 6, leap: 4.6 },
      { ...lash, adds: 'Comes back through all of them', jumps: 6, leap: 4.6, back: true },
      { ...lash, adds: 'Stuns whoever it meets last', jumps: 6, leap: 4.6, back: true, stuns: 1.6, damage: 1.5 },
      { ...lash, adds: 'Forks in two, through ten', jumps: 10, leap: 5.2, back: true, stuns: 1.6, ends: 2, damage: 1.7 },
    ],
  },
  gyre: {
    name: 'Gyre', does: 'A slow whirl drags everyone toward its middle.', cost: 3, range: 8, at: 0.2, chain: 0.26, time: 0.46,
    levels: [
      { ...gyre, adds: 'Drags them together for two seconds' },
      { ...gyre, adds: 'Wider', wide: 4.4 },
      { ...gyre, adds: 'Shuts with a clap that stops them all', wide: 4.4, shuts: 2.2, damage: 3 },
      { ...gyre, adds: 'Lasts longer, and swallows what they throw', wide: 4.4, shuts: 2.2, damage: 3.5, lasts: 3, eats: true },
      { ...gyre, adds: 'Holds them helpless before it shuts', wide: 5, shuts: 2.8, damage: 5, lasts: 3, eats: true, holds: 1.1 },
    ],
  },
  cinder: {
    name: 'Cinderfall', does: 'The spot you mark bursts after a beat.', cost: 3, range: 9, at: 0.16, chain: 0.28, time: 0.44,
    levels: [
      { ...cinder, adds: 'One falls' },
      { ...cinder, adds: 'Wider', wide: 2.6 },
      { ...cinder, adds: 'Three fall, marching away from you', wide: 2.6, falls: 3 },
      { ...cinder, adds: 'The floor burns where they fell', wide: 2.6, falls: 3, burns: 3 },
      { ...cinder, adds: 'The last is a great one', wide: 2.6, falls: 3, burns: 3, great: 1.9, damage: 3 },
    ],
  },
} as const satisfies { lash: Common<Lash>; gyre: Common<Gyre>; cinder: Common<Cinder> }
/** The same numbers, for code that does not care which it has. */
export const spellOf = (id: SpellId): Common<Adds> => SPELLS[id]
export const lashAt = (level: SpellLevel): Lash => SPELLS.lash.levels[level - 1]
export const gyreAt = (level: SpellLevel): Gyre => SPELLS.gyre.levels[level - 1]
export const cinderAt = (level: SpellLevel): Cinder => SPELLS.cinder.levels[level - 1]

/** Share of normal speed the hero may still move at while they aim, and while they cast. */
export const AIM_PACE = 0.7
export const CAST_PACE = 0.35
