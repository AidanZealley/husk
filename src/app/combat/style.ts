import type { Moment } from '../../render/crowd'
import type { Area } from '../../sim/area'
import { isCamp } from '../../sim/camp.ts'
import type { Vec } from '../../sim/math'
import type { Blow, FoeKind, Hero, RunEvent } from '../../sim/run'

/** Who is fighting: where they stand, and with what. */
export type Fighter = Pick<Hero, 'x' | 'z' | 'loadout'>
/** Everyone who is fighting, in the run's order, and which of them is heard from. That is the player, or whoever they watch once they have fallen. */
export type Scene = { heroes: Fighter[]; ears: number }

type Struck = { id: number; dx: number; dz: number; foe: FoeKind; blow: Blow; hero?: number }
export type SignatureId = 'line' | 'undertow' | 'wings' | 'upheaval'
export type Part = 'stop' | 'open' | 'pull' | 'rip' | 'fly' | 'land' | 'tooth'
/** What the fight is about to say and does not yet, so that its sounds can be made first. Each goes from here once it is in `RunEvent`. */
export type Coming = Vec &
  (
    /** Gathering a weapon's signature, holding it, and giving it up. */
    | { type: 'charge' | 'charged' | 'uncharge'; hero: number }
    /** It is let go, and what comes of it: see `SIGNATURES` in the layered table. `n` is how many cuts open, or which tooth of stone it is. */
    | { type: 'signature'; signature: SignatureId; power: number; hero: number }
    | { type: 'part'; signature: SignatureId; part: Part; n: number; power: number; hero: number }
    /** A bloat heats up because someone is near, or cools down because they left. `heat` is how far it had got, from 0 to 1. */
    | { type: 'prime' | 'cool'; id: number; foe: FoeKind; heat?: number }
    | ({ type: 'ward' | 'resist' } & Struck)
  )
/** Everything that can be heard. */
export type Said = RunEvent | Moment | Coming

/** How a sound sits among everything else that is heard. */
export type Mix = {
  gain: number
  /** Who gives way when too much plays at once. 3 is never left out. */
  rank: 0 | 1 | 2 | 3
  /** How far it pushes down what lies under it: a blow the drone and the rush of the swing, a warning the blows. From 0 to 1. */
  dip?: number
  /** What leads up to a blow is `air`, and makes way when one lands. A `warning` is kept apart from the fight, without the place's echo. Anything else is the fight. */
  lane?: 'air' | 'warning'
  /** Goes on until something else happens to its `voice`. A `loop` has no end of its own. */
  held?: true
  loop?: true
  /** Seconds after which it is as loud as the first time. For what can happen over and over, and would tire the ear. */
  rests?: number
  /** Has a note of its own, so it is always played at the same pitch. */
  tuned?: true
  /** Grows with how many are caught at once. */
  many?: true
  /** Matters as much whoever it happens to, and wherever: a hero falling. */
  shared?: true
}

/** One sound to start now. What an event sounds like is a list of these. */
export type Note = {
  id: string
  loud?: number
  pitch?: number
  /** Seconds from now at which its loudest instant should come, for what leads up to a blow. */
  crest?: number
  /** How far in it starts, from 0 to 1. */
  from?: number
  /** Who or what makes it: a hero's blade, a bloat. Whatever that voice was holding stops, and this takes over from it. */
  voice?: string
}

/** One version of a sound, and where it lies on its tape. `crest` is how far in it is loudest, if it builds up to that. */
export type Take = { sound: AudioBuffer; at: number; length: number; crest?: number }
export type Tapes = Map<string, Take[]>

/** What answers a blow: open ground, or stone overhead. */
export type Hall = 'open' | 'deep'
/** What is underfoot. The zone's stones have grit and dust on them. */
export type Floor = 'stone' | 'grit' | 'earth'
/** The quiet sound under everything there. */
export type Bed = Hall | 'camp'
export type Place = { hall: Hall; floor: Floor; bed: Bed }
/** What a place sounds like, and the only place that says so. */
export const acousticsOf = (area: Area): Place =>
  isCamp(area) ? { hall: 'open', floor: 'grit', bed: 'camp' }
    : area.world === 'crypt-zone' && !area.deep ? { hall: 'open', floor: 'grit', bed: 'open' }
      : area.world === 'wilds' ? { hall: 'open', floor: 'earth', bed: 'open' }
        : { hall: 'deep', floor: 'stone', bed: 'deep' }
export type Echo = { walls: AudioBuffer; send: number; /** Nothing above this many hertz comes back. */ dark: number }

/** One way for combat to sound, ready to play. */
export type Style = {
  mixes: Record<string, Mix>
  tapes: Tapes
  /** What an event sounds like, or null if it is not this style's to play. `by` is the hero who did it, or the one heard from if nobody did. */
  notes(e: Said, by: Fighter, floor: Floor): Note[] | null
  echo(hall: Hall): Echo
  level: number
  /** How much louder the older warnings are made, to stand out from it, if it has none of its own. */
  warnings: number
  /** How far the heaviest warning pushes the blows down, from 0 to 1. */
  yields?: number
  /** How far the drone falls under the heaviest blow, from 0 to 1. */
  dip: number
  /** What a landing blow leaves of the swing, and for how many seconds. */
  hush: { to: number; hold: number }
}
