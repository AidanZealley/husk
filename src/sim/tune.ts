import { SIGNATURES } from './weapons.ts'

/** Every number worth feeling out by hand: [default, min, max]. The options panel builds its sliders from this. */
export const TUNING = {
  'Hero': {
    moveSpeed: [6.4, 3, 10],
    dashSpeed: [23, 12, 36],
    dashTime: [0.15, 0.08, 0.3],
    dashCooldown: [0.4, 0, 1.2],
    health: [100, 40, 300],
  },
  'Sword': {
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
  'Dust': {
    /** How much health the dead had between them for a full bar, as the table of enemies has it, whatever makes them tougher. */
    healthToFill: [180, 30, 600],
  },
  /** `Damage` multiplies what each level of a skill does, and the weapon's temper multiplies that. `Cost` is a share of a full bar. `Targets` is how many each blow of a heavy attack does all its harm to, nearest first. */
  'Heavy attacks': {
    /** The share of its harm that everyone past `Targets` takes. They are thrown all the same. */
    pastTargets: [0.25, 0, 1],
  },
  'Clean Line': { lineDamage: [1, 0.2, 4], lineCost: [SIGNATURES.line.costs, 0.05, 1], lineTargets: [SIGNATURES.line.full, 1, 40] },
  'Undertow': { undertowDamage: [1, 0.2, 4], undertowCost: [SIGNATURES.undertow.costs, 0.05, 1], undertowTargets: [SIGNATURES.undertow.full, 1, 40] },
  'Oathwings': { wingsDamage: [1, 0.2, 4], wingsCost: [SIGNATURES.wings.costs, 0.05, 1], wingsTargets: [SIGNATURES.wings.full, 1, 40] },
  'Upheaval': { upheavalDamage: [1, 0.2, 4], upheavalCost: [SIGNATURES.upheaval.costs, 0.05, 1], upheavalTargets: [SIGNATURES.upheaval.full, 1, 40] },
  'Millstone': { millstoneDamage: [1, 0.2, 4], millstoneCost: [SIGNATURES.millstone.costs, 0.05, 1], millstoneTargets: [SIGNATURES.millstone.full, 1, 40] },
  'Headsman': { headsmanDamage: [1, 0.2, 4], headsmanCost: [SIGNATURES.headsman.costs, 0.05, 1], headsmanTargets: [SIGNATURES.headsman.full, 1, 40] },
  'Arc Lash': { lashDamage: [1, 0.2, 4], lashCost: [1, 0.05, 1], /** Added to how often it strikes. */ lashStrikes: [0, -8, 24] },
  'Gyre': { gyreDamage: [1, 0.2, 4], gyreCost: [1, 0.05, 1] },
  'Cinderfall': { cinderDamage: [1, 0.2, 4], cinderCost: [1, 0.05, 1] },
  'Enemies': {
    /** Takes effect on the next run. */
    startingWave: [1, 1, 25],
    enemySpeed: [1, 0.4, 2],
    warning: [0.9, 0.5, 2],
    enemyDamage: [2, 0, 4],
    crowd: [1.4, 0.4, 3],
    /** How many may attack one hero at once. */
    attackers: [5, 1, 8],
    /** How far into its warning a cut can still stop an attack. At 1 it always can, and at 0 only a slam or a blast does. */
    flinch: [0, 0, 1],
    /** The chance that an ordinary enemy leaves health behind. Brutes and elites always do. */
    healthDrops: [0.02, 0, 0.2],
    /** These multiply the health of whoever appears from then on: everyone who is not an elite or a boss, and elites and bosses. */
    enemyHealth: [1.25, 0.3, 4],
    eliteHealth: [1, 0.5, 4],
  },
  'Ground': {
    /** How fast anyone walks in mire, as a share of what they do elsewhere. */
    mire: [0.5, 0.2, 1],
  },
  'Boss': {
    /** Multiplies the health of a boss, on top of `eliteHealth`. */
    bossHealth: [1, 0.3, 4],
    /** Metres the view shows from top to bottom while a boss is awake. Otherwise it shows 13. */
    bossView: [14.5, 13, 16],
  },
  /** Only for a dive with a partner. The first two multiply the sliders above, and take effect from the next wave. */
  'Partner': {
    partnerCrowd: [2, 1, 2],
    partnerElites: [2, 1, 3],
    /** The chance it dodges an attack it could, and how soon it strikes again. A careful bot has 0.9. */
    partnerSkill: [0.55, 0, 1],
    /** How long a fallen hero can still be saved. */
    secondsDown: [20, 5, 40],
    /** The harm the other has to do to save them, where harm to an elite counts five times. Half as much again for each fall before it in the same fight. */
    harmToSave: [110, 20, 300],
    /** How long the dead are gone. */
    secondsDead: [5, 2, 60],
    /** How many deaths the two of them have between them. Takes effect on the next delve. */
    lives: [3, 1, 6],
  },
  'Controller': {
    /** How far a stick moves before it counts. */
    deadZone: [0.15, 0.05, 0.4],
  },
} as const

type Groups = typeof TUNING
export type TuneKey = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups]
export type Tune = Record<TuneKey, number>

export const defaultTune = () =>
  Object.fromEntries(Object.values(TUNING).flatMap((g) => Object.entries(g).map(([k, v]) => [k, v[0]]))) as Tune

/** The numbers for a dive with a partner. The simulation only ever sees the result, so it never asks which kind of dive it is in. */
export const together = (t: Tune): Tune => ({ ...t, crowd: t.crowd * t.partnerCrowd, eliteHealth: t.eliteHealth * t.partnerElites })
