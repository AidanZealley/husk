/** Every number worth feeling out by hand: [default, min, max]. The options panel builds its sliders from this. */
export const TUNING = {
  'Hero': {
    moveSpeed: [6.4, 3, 10],
    dashSpeed: [23, 12, 36],
    dashTime: [0.15, 0.08, 0.3],
    dashCooldown: [0.4, 0, 1.2],
    health: [100, 40, 300],
  },
  'Blade': {
    swingSpeed: [1, 0.5, 2],
    reach: [2.9, 1.8, 4],
    lunge: [6.5, 0, 14],
    knockback: [9, 0, 20],
    damage: [1, 0.5, 4],
  },
  'Impact': {
    hitstop: [0.055, 0, 0.15],
    shake: [1, 0, 2.5],
  },
  'Gun': {
    boltDamage: [1, 0.3, 4],
    shotGap: [0.15, 0.06, 0.5],
    ammo: [8, 2, 20],
    ammoPerHit: [1, 0, 4],
  },
  'Enemies': {
    /** Takes effect on the next run. */
    startingWave: [1, 1, 25],
    enemySpeed: [1, 0.4, 2],
    warning: [0.9, 0.5, 2],
    enemyDamage: [1, 0, 3],
    crowd: [1.4, 0.4, 3],
    attackers: [4, 1, 8],
  },
  'Controller': {
    /** How far off the right stick may point, in degrees, and still aim at an enemy. */
    aimHelp: [12, 0, 45],
    /** How far a stick moves before it counts. */
    deadZone: [0.15, 0.05, 0.4],
  },
} as const

type Groups = typeof TUNING
export type TuneKey = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups]
export type Tune = Record<TuneKey, number>

export const defaultTune = () =>
  Object.fromEntries(Object.values(TUNING).flatMap((g) => Object.entries(g).map(([k, v]) => [k, v[0]]))) as Tune
