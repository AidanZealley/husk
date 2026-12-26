import type { SkillLevel } from './skills.ts'
import type { Tune } from './tune.ts'

/** The spells there are. How each works is in `casting.ts`, how it looks is in `render/spells/`, and why each level is what it is is in `docs/skills.md`. */

export type SpellId = 'lash' | 'gyre' | 'cinder'
/** One that somebody knows, and how well. */
export type Spell = { id: SpellId; level: SkillLevel }

type Common<Level> = {
  name: string
  /** For the player, in one short line. */
  does: string
  /** How far off it can be cast, in metres. */
  range: number
  /** Seconds from the press until it leaves the hand, until the next cut may follow, and until the hero is free. A dash may follow as soon as it has left. */
  at: number
  chain: number
  time: number
  levels: readonly [Level, Level, Level]
}
/** What a level adds is what the player is told about it. */
type Adds = { adds: string; /** Multiplies `damage` in `tune.ts`, and the weapon's temper multiplies that. */ damage: number }

/** Lightning. `jumps` is how many times it strikes, `leap` how far apart they may be, `ends` how many run at once, and `stuns` for how long the last one is. */
export type Lash = Adds & { jumps: number; leap: number; ends: number; back: boolean; stuns: number }
/** A whirl that is `wide` metres from its middle to its edge, for `lasts` seconds. `shuts` is how far around the clap at its end reaches, and `holds` for how many seconds before it nobody in the middle can move. */
export type Gyre = Adds & { wide: number; lasts: number; shuts: number; eats: boolean; holds: number }
/** Something that comes down. `falls` is how many, `wide` how far around each reaches, `great` what the last is multiplied by, and `burns` for how many seconds the floor does. */
export type Cinder = Adds & { wide: number; falls: number; burns: number; great: number }

const lash = { jumps: 10, leap: 4.6, ends: 1, back: false, stuns: 0 }
const gyre = { wide: 4.8, lasts: 1.4, shuts: 3.4, eats: false, holds: 0 }
const cinder = { wide: 3.4, falls: 1, burns: 0, great: 1 }

export const SPELLS = {
  lash: {
    name: 'Arc Lash', does: 'Lightning jumps from one to the next, and strikes again if there are few.', range: 8, at: 0.1, chain: 0.2, time: 0.34,
    levels: [
      { ...lash, adds: 'Strikes ten times', damage: 15 },
      { ...lash, adds: 'Comes back through all of them, and stuns the last', back: true, stuns: 1.6, damage: 15 },
      { ...lash, adds: 'Forks in two, and strikes sixteen times', jumps: 16, leap: 5.2, back: true, stuns: 1.6, ends: 2, damage: 17 },
    ],
  },
  gyre: {
    name: 'Gyre', does: 'A whirl drags everyone toward its middle, then shuts with a clap.', range: 8, at: 0.12, chain: 0.22, time: 0.42,
    levels: [
      { ...gyre, adds: 'Drags them together, then shuts', damage: 17 },
      { ...gyre, adds: 'Wider and longer, and swallows what they throw', wide: 5.4, lasts: 2.4, eats: true, damage: 20 },
      { ...gyre, adds: 'Holds them helpless before it shuts', wide: 5.8, shuts: 3.8, lasts: 2.4, eats: true, holds: 1.1, damage: 26 },
    ],
  },
  cinder: {
    name: 'Cinderfall', does: 'Something burning falls on them after a beat.', range: 9, at: 0.12, chain: 0.24, time: 0.42,
    levels: [
      { ...cinder, adds: 'One falls', damage: 17 },
      { ...cinder, adds: 'Three fall, marching away from you', falls: 3, damage: 17 },
      { ...cinder, adds: 'The last is a great one, and the floor burns', falls: 3, burns: 3, great: 1.6, damage: 18 },
    ],
  },
} as const satisfies { lash: Common<Lash>; gyre: Common<Gyre>; cinder: Common<Cinder> }
/** The same numbers, for code that does not care which it has. */
export const spellOf = (id: SpellId): Common<Adds> => SPELLS[id]
/** What each is at a level, with what the sliders make of it. How wide something is has no slider, so whoever only draws it needs none. */
export const lashAt = (level: SkillLevel, tune: Tune): Lash => { const l: Lash = SPELLS.lash.levels[level - 1]; return { ...l, damage: l.damage * tune.lashDamage, jumps: Math.max(1, l.jumps + tune.lashStrikes) } }
export const gyreAt = (level: SkillLevel, tune?: Tune): Gyre => { const g: Gyre = SPELLS.gyre.levels[level - 1]; return { ...g, damage: g.damage * (tune?.gyreDamage ?? 1) } }
export const cinderAt = (level: SkillLevel, tune?: Tune): Cinder => { const c: Cinder = SPELLS.cinder.levels[level - 1]; return { ...c, damage: c.damage * (tune?.cinderDamage ?? 1) } }

/** Share of normal speed the hero may still move at while they cast. */
export const CAST_PACE = 0.5
