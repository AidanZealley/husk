import type { Moment } from '../../render/crowd'
import type { Area } from '../../sim/area'
import { ZONE } from '../../sim/places.ts'
import type { Hero, RunEvent } from '../../sim/run'

/** Who is fighting: where they stand, and with what. */
export type Fighter = Pick<Hero, 'x' | 'z' | 'loadout'>
/** Everyone who is fighting, in the run's order, and which of them is heard from. That is the player, or whoever they watch once they have fallen. */
export type Scene = { heroes: Fighter[]; ears: number }

/** How a sound sits among everything else that is heard. */
export type Mix = {
  gain: number
  /** Who gives way when too much plays at once. 3 is never left out. */
  rank: 0 | 1 | 2 | 3
  /** How far it pushes the drone down, as a share of what the style allows. Whatever does also hushes the rush of the swing. */
  dip?: number
  /** Leads into a blow, so it makes way when one lands. */
  air?: true
  /** Grows with how many are caught at once. */
  many?: true
}

/** One sound to start now. What an event sounds like is a list of these. */
export type Note = {
  id: string
  loud?: number
  pitch?: number
  /** Seconds from now at which its loudest instant should come, for what leads up to a blow. */
  crest?: number
}

/** One version of a sound, and where it lies on its tape. `crest` is how far in it is loudest, if it builds up to that. */
export type Take = { sound: AudioBuffer; at: number; length: number; crest?: number }
export type Tapes = Map<string, Take[]>

/** What kind of place answers a blow. */
export type Place = 'open' | 'deep'
export const echoOf = ({ id, world }: Pick<Area, 'id' | 'world'>): Place => (id === ZONE.id || world === 'wilds' ? 'open' : 'deep')
export type Echo = { walls: AudioBuffer; send: number; /** Nothing above this many hertz comes back. */ dark: number }

/** One way for combat to sound, ready to play. */
export type Style = {
  mixes: Record<string, Mix>
  tapes: Tapes
  /** What an event sounds like, or null if it is not this style's to play. `by` is the hero who did it, or the one heard from if nobody did. */
  notes(e: RunEvent | Moment, by: Fighter): Note[] | null
  echo(place: Place): Echo
  level: number
  /** How much louder warnings are made, to stand out from it. */
  warnings: number
  /** How far the drone falls under the heaviest blow, from 0 to 1. */
  dip: number
  /** What a landing blow leaves of the swing, and for how many seconds. */
  hush: { to: number; hold: number }
}
