import type { Moment } from '../../render/crowd'
import type { RunEvent } from '../../sim/run'
import type { Loadout } from '../../sim/weapons'

/**
 * Held blows have no sounds of their own yet, so each of their moments borrows the nearest there is. Everything that plays combat only
 * ever hears the result. Once one has a sound, take it out of here.
 */
export function standIn(e: RunEvent | Moment, { weapon }: Loadout): (RunEvent | Moment)[] {
  if ((e.type === 'hit' || e.type === 'kill') && e.blow === 'signature') return [{ ...e, blow: weapon === 'heavy' ? 'heave' : 'cut' }]
  if (!('hero' in e) || e.hero === undefined) return [e]
  const at = { x: e.x, z: e.z, hero: e.hero }
  switch (e.type) {
    case 'charge': return [{ ...at, type: 'dash' }]
    case 'charged': return [{ ...at, type: 'spark' }]
    case 'uncharge': return [{ ...at, type: 'empty' }]
    // The first of the chain, whose rush comes soonest.
    case 'signature': return e.signature === 'line' ? [{ ...at, type: 'dash' }] : [{ ...at, type: 'swing', weapon, n: 0, facing: e.facing }]
    case 'part':
      if (e.part === 'stop') return []
      if (e.part === 'pull') return [{ ...at, type: 'dash' }]
      if (e.part === 'fly') return [{ ...at, type: 'swing', weapon, n: 1, facing: e.facing }]
      // A tooth is a small slam. The last is as big as the first blow.
      return [{ ...at, type: 'slam', size: e.part === 'land' ? 1.3 : e.part === 'tooth' ? 0.6 : 0.9 }]
    default: return [e]
  }
}
