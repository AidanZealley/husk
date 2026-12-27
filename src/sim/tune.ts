import { SIGNATURES } from './weapons.ts'

const DAMAGE = 'Multiplies the damage it does at every level.'
const COST = 'How much of a full dust bar it takes.'
const TARGETS = 'How many enemies each blow hurts in full, nearest first.'

/** Every number worth feeling out by hand: [default, min, max, what it does]. The Workshop builds its sliders and what they say from this. */
export const TUNING = {
  'Hero': {
    moveSpeed: [6.4, 3, 10, 'How fast you run.'],
    dashSpeed: [23, 12, 36, 'How fast you go during a dash. Faster also means further.'],
    dashTime: [0.15, 0.08, 0.3, 'How many seconds a dash lasts. Longer also means further.'],
    dashCooldown: [0.4, 0, 1.2, 'Seconds before you can dash again.'],
    health: [100, 40, 300, 'Your health when it is full.'],
  },
  'Sword': {
    swingSpeed: [1, 0.5, 2, 'How fast every swing is, with any weapon.'],
    reach: [2.9, 1.8, 4, 'How far your swings reach, in metres.'],
    lunge: [6.5, 0, 14, 'How far you step into a swing.'],
    knockback: [9, 0, 20, 'How hard your blows push enemies. A harder push also breaks more of a barrier.'],
    damage: [1, 0.5, 4, 'Multiplies the damage of swings, heavy attacks and spells.'],
  },
  'Impact': {
    hitstop: [0.055, 0, 0.15, 'How long everything halts for a moment as a blow lands, in seconds. More feels heavier.'],
    shake: [1, 0, 2.5, 'How much the view shakes from blows and explosions.'],
  },
  'Breaking': {
    brittleness: [1.5, 0.3, 4, 'How easily things break. Higher means weaker blows break barriers, and strong ones open wider gaps.'],
  },
  'Gun': {
    boltDamage: [1, 0.3, 4, 'Multiplies the damage of every gun.'],
    shotGap: [0.15, 0.06, 0.5, 'Seconds between shots while you hold the trigger.'],
    ammo: [8, 2, 20, 'How many shots you can carry.'],
    ammoPerHit: [1, 0, 4, 'How many shots you get back for each enemy your sword hits.'],
  },
  'Dust': {
    healthToFill: [180, 30, 600, 'How much enemy health you have to cut down to fill the dust bar. Lower fills it sooner.'],
  },
  'Heavy attacks': {
    pastTargets: [0.25, 0, 1, 'The share of the damage that enemies past the target count take. All of them are thrown.'],
  },
  'Clean Line': { lineDamage: [1, 0.2, 4, DAMAGE], lineCost: [SIGNATURES.line.costs, 0.05, 1, COST], lineTargets: [SIGNATURES.line.full, 1, 40, TARGETS] },
  'Undertow': { undertowDamage: [1, 0.2, 4, DAMAGE], undertowCost: [SIGNATURES.undertow.costs, 0.05, 1, COST], undertowTargets: [SIGNATURES.undertow.full, 1, 40, TARGETS] },
  'Oathwings': { wingsDamage: [1, 0.2, 4, DAMAGE], wingsCost: [SIGNATURES.wings.costs, 0.05, 1, COST], wingsTargets: [SIGNATURES.wings.full, 1, 40, TARGETS] },
  'Upheaval': { upheavalDamage: [1, 0.2, 4, DAMAGE], upheavalCost: [SIGNATURES.upheaval.costs, 0.05, 1, COST], upheavalTargets: [SIGNATURES.upheaval.full, 1, 40, TARGETS] },
  'Millstone': { millstoneDamage: [1, 0.2, 4, DAMAGE], millstoneCost: [SIGNATURES.millstone.costs, 0.05, 1, COST], millstoneTargets: [SIGNATURES.millstone.full, 1, 40, TARGETS] },
  'Headsman': { headsmanDamage: [1, 0.2, 4, DAMAGE], headsmanCost: [SIGNATURES.headsman.costs, 0.05, 1, COST], headsmanTargets: [SIGNATURES.headsman.full, 1, 40, TARGETS] },
  'Arc Lash': { lashDamage: [1, 0.2, 4, DAMAGE], lashCost: [1, 0.05, 1, COST], lashStrikes: [0, -8, 24, 'Added to how many times it strikes.'] },
  'Gyre': { gyreDamage: [1, 0.2, 4, DAMAGE], gyreCost: [1, 0.05, 1, COST] },
  'Cinderfall': { cinderDamage: [1, 0.2, 4, DAMAGE], cinderCost: [1, 0.05, 1, COST] },
  'Enemies': {
    startingWave: [1, 1, 25, 'The wave an endless arena begins with. Takes effect on the next run.'],
    enemySpeed: [1, 0.4, 2, 'Multiplies how fast enemies move.'],
    warning: [0.9, 0.5, 2, 'Multiplies how long red warnings show before a blow lands. Higher gives you more time.'],
    enemyDamage: [2, 0, 4, 'Multiplies the damage enemies do to you.'],
    crowd: [1.4, 0.4, 3, 'Multiplies how many enemies come.'],
    attackers: [5, 1, 8, 'How many may attack one hero at the same time.'],
    flinch: [0, 0, 1, 'How far into its warning a normal cut can still stop an attack. At 1 it always can. At 0 only a slam or a blast does.'],
    healthDrops: [0.02, 0, 0.2, 'The chance that an ordinary enemy leaves health behind. Brutes and elites always do.'],
    enemyHealth: [1.25, 0.3, 4, 'Multiplies the health of ordinary enemies that appear from now on.'],
    eliteHealth: [1, 0.5, 4, 'Multiplies the health of elites and bosses that appear from now on.'],
  },
  'Ground': {
    mire: [0.5, 0.2, 1, 'How fast anyone moves in water or bog, as a share of normal.'],
  },
  'Boss': {
    bossHealth: [1, 0.3, 4, 'Multiplies the health of a boss, on top of elite health.'],
    bossView: [14.5, 13, 16, 'How much you see during a boss fight, in metres from top to bottom. It is 13 elsewhere.'],
  },
  'Partner': {
    partnerCrowd: [2, 1, 2, 'Multiplies the crowd when you have a partner. Takes effect from the next wave.'],
    partnerElites: [2, 1, 3, 'Multiplies elite health when you have a partner. Takes effect from the next wave.'],
    partnerSkill: [0.55, 0, 1, 'How well the computer partner fights: how often it dodges, and how soon it strikes again.'],
    harmToSave: [85, 20, 300, 'How much damage the other has to do to save someone who is down. Damage to elites counts five times.'],
  },
  'Controller': {
    deadZone: [0.15, 0.05, 0.4, 'How far a stick moves before it counts. Raise it if you drift.'],
  },
} as const

type Groups = typeof TUNING
export type TuneKey = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups]
export type Tune = Record<TuneKey, number>

export const defaultTune = () =>
  Object.fromEntries(Object.values(TUNING).flatMap((g) => Object.entries(g).map(([k, v]) => [k, v[0]]))) as Tune

/** The numbers for a dive with a partner. The simulation only ever sees the result, so it never asks which kind of dive it is in. */
export const together = (t: Tune): Tune => ({ ...t, crowd: t.crowd * t.partnerCrowd, eliteHealth: t.eliteHealth * t.partnerElites })
