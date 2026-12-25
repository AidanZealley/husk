import type { Style, Theme } from './theme.ts'
import * as part from './works-parts.ts'
import { ROCK } from './works-parts.ts'

/**
 * What sets one part of the Overgrown Works apart from another. They have the same names as the Crypt's, because a drawing may ask for one, and
 * each is this region's own answer to it.
 */

const hall: Style = { tones: [ROCK.plate, ROCK.earth], kept: 1, wet: 0, bay: part.alcove, pier: part.monolith }
const KINDS: Theme['kinds'] = {
  hall,
  god: hall, chapel: hall, ossuary: hall, engine: hall, flooded: hall,
  threshold: { ...hall, kept: 1.5, ring: 4.6, bright: true },
}

export const WORKS: Theme = { parts: part, kinds: KINDS, place: 420, along: ['god', 'hall', 'chapel'], aside: ['ossuary', 'engine', 'flooded'] }
