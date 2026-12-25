import type { Hero } from '../../sim/run'
import type { SpellId } from '../../sim/spells'
import type { Moment } from '../crowd'

/** What a hero is aiming, if they are. */
export const aimOf = ({ action }: Hero): SpellId | null => (action.kind === 'aim' ? action.spell : null)
/** What there is to tell of someone who was aiming one thing and now is another. However it ends, it ends here. */
export const aiming = (was: SpellId | null, now: SpellId | null, at: { hero: number; x: number; z: number }): Moment[] => (was === now ? [] : [now ? { type: 'aim', spell: now, ...at } : { type: 'unaim', ...at }])
