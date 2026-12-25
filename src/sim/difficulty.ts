import { defaultTune, type Tune, type TuneKey, TUNING } from './tune.ts'

/**
 * One dial over the sliders that decide how hard the game is, from 0 to 10. It only says where they start: every one of them can still be
 * moved by itself, and moving the dial again puts all of them where it says.
 */
export const NORMAL = 5
export const HARDEST = 10

/** Where each slider is at 0, at the middle and at 10, and in a straight line between. The middle is the default, so it is not said again here. */
const ENDS = {
  enemyDamage: [0.5, 3.5],
  attackers: [2, 8],
  warning: [1.4, 0.55],
  enemySpeed: [0.8, 1.4],
  crowd: [0.9, 2.2],
  eliteHealth: [0.6, 2],
  flinch: [0.6, 0],
  healthDrops: [0.12, 0],
  dashCooldown: [0.25, 0.6],
} as const satisfies Partial<Record<TuneKey, readonly [number, number]>>
const DIALLED = Object.keys(ENDS) as (keyof typeof ENDS)[]
/** How finely each can be set. How many may attack is a count. */
const stepOf = (key: TuneKey) => (key === 'attackers' ? 1 : 0.01)

/** Every slider as the dial has it. Those it does not touch are at their defaults. */
export function tuneAt(dial: number): Tune {
  const tune = defaultTune()
  const far = Math.abs(dial - NORMAL) / NORMAL
  for (const key of DIALLED) {
    const step = stepOf(key)
    const to = tune[key] + (ENDS[key][dial < NORMAL ? 0 : 1] - tune[key]) * far
    tune[key] = Number((Math.round(to / step) * step).toFixed(2))
  }
  return tune
}

/** Turns the dial. Only what it governs moves, so how the hero handles stays as the player has it. */
export function turned(tune: Tune, dial: number): Tune {
  const at = tuneAt(dial)
  return { ...tune, ...Object.fromEntries(DIALLED.map((key) => [key, at[key]])) }
}

const WORDS = ['A stroll', 'Gentle', 'Gentle', 'Easy', 'Easy', 'Normal', 'Tough', 'Hard', 'Very hard', 'Brutal', 'Cruel']
export const wordFor = (dial: number) => WORDS[Math.round(dial)]
/** For a test: nothing the dial says is off the end of its slider. */
export const within = (tune: Tune) => Object.values(TUNING).flatMap((group) => Object.entries(group)).every(([key, [, min, max]]) => tune[key as TuneKey] >= min && tune[key as TuneKey] <= max)
