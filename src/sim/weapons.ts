import type { Blow } from './run.ts'

/**
 * One blow of a weapon's chain. `active` is the part of the swing that hurts and `chain` is when the next press may cut it short.
 * `arc` is how far to each side it hits. Reach, damage, push, stop and lunge multiply the sliders in `tune.ts`.
 */
export type Swing = {
  time: number
  active: readonly [number, number]
  chain: number
  arc: number
  reach: number
  damage: number
  /** Multiplies damage and hit-stop for an enemy caught by the far end, which rewards keeping distance. */
  tip?: number
  push: number
  stop: number
  lunge: number
  blow: Blow
  /** Leaves the ground, so the lunge carries the hero until it lands. */
  leap?: boolean
  /** Strikes the floor this far ahead as it lands, cracking it. */
  ground?: { ahead: number; size: number }
}
export type Weapon = {
  name: string
  /** Share of normal speed the hero may still move at while swinging. */
  drift: number
  /** A hit taken mid-swing still hurts, but does not knock the hero out of it. */
  steady?: boolean
  /** Any number of blows. The last is the finisher. */
  swings: readonly Swing[]
}
export type Gun = {
  name: string
  /** Multiplies the time between shots, and the share of that time before the shot leaves. */
  gap: number
  fires: number
  /** Ammo spent by one shot. */
  cost: number
  /** Share of normal speed the hero may still move at while firing. */
  pace: number
  /** How fast a shot flies and for how long. A lobbed shot always takes this long, however far it goes. */
  speed: number
  life: number
  spread: number
  /** How far ahead of the hero a shot appears. */
  muzzle: number
  /** Damage and stop multiply the sliders. Push does not, so guns never knock as hard as weapons. */
  damage: number
  push: number
  stop: number
  /** Speed at which firing shoves the hero back. */
  kick: number
  /** How many enemies a shot passes through before it stops. */
  pierce: number
  /** A shot that is lobbed over everything to where the player aims, and hurts this far around where it lands. */
  blast?: number
}

export type WeaponId = 'blade' | 'hammer' | 'polearm'
export type GunId = 'sidearm' | 'rifle' | 'launcher'

/** Quick and close. Two wide cuts, then a leaping slam that hits all around. */
const BLADE: Weapon = {
  name: 'Blade',
  drift: 0.2,
  swings: [
    { time: 0.36, active: [0.22, 0.5], chain: 0.66, arc: 1.75, reach: 1, damage: 1, push: 1, stop: 1, lunge: 1, blow: 'cut' },
    { time: 0.36, active: [0.2, 0.48], chain: 0.66, arc: 1.75, reach: 1, damage: 1.2, push: 1.1, stop: 1.1, lunge: 1, blow: 'back' },
    { time: 0.66, active: [0.46, 0.56], chain: 0.86, arc: Math.PI, reach: 1, damage: 3, push: 2.1, stop: 2.4, lunge: 1.5, blow: 'slam', leap: true, ground: { ahead: 1.3, size: 1 } },
  ],
}

/** How each class of weapon fights. How it moves is in `render/swings.ts` and how it looks is in `render/gear/`. */
export const WEAPONS: Record<WeaponId, Weapon> = {
  blade: BLADE,
  /** Slow and huge. A haul across, a scoop that throws them, then the floor gives way. */
  hammer: {
    name: 'Hammer',
    drift: 0.12,
    steady: true,
    swings: [
      { time: 0.74, active: [0.42, 0.56], chain: 0.84, arc: 1.8, reach: 0.95, damage: 3, push: 1.8, stop: 1.7, lunge: 1.2, blow: 'heave' },
      { time: 0.68, active: [0.36, 0.5], chain: 0.8, arc: 1.6, reach: 0.95, damage: 3, push: 2.1, stop: 1.9, lunge: 1.1, blow: 'heave' },
      { time: 1, active: [0.5, 0.57], chain: 0.86, arc: Math.PI, reach: 1.3, damage: 6, push: 2.8, stop: 3, lunge: 1.1, blow: 'slam', ground: { ahead: 2.1, size: 1.45 } },
    ],
  },
  /** Long and rhythmic. Two thrusts, a wide sweep, then a whirl that clears the ring. The point hits hardest. */
  polearm: {
    name: 'Polearm',
    drift: 0.3,
    swings: [
      { time: 0.4, active: [0.34, 0.5], chain: 0.68, arc: 0.32, reach: 1.38, damage: 1.2, tip: 1.5, push: 1.4, stop: 0.9, lunge: 0.7, blow: 'thrust' },
      { time: 0.36, active: [0.3, 0.46], chain: 0.7, arc: 0.32, reach: 1.38, damage: 1.2, tip: 1.5, push: 1.5, stop: 0.9, lunge: 0.7, blow: 'thrust' },
      { time: 0.56, active: [0.32, 0.54], chain: 0.76, arc: 2, reach: 1.25, damage: 1.2, tip: 1.5, push: 1.6, stop: 1.2, lunge: 0.5, blow: 'cut' },
      { time: 0.9, active: [0.36, 0.62], chain: 0.84, arc: Math.PI, reach: 1.25, damage: 2.4, tip: 1.5, push: 2.4, stop: 2, lunge: 0.9, blow: 'heave', leap: true },
    ],
  },
}

/** Ammo only comes back through melee hits, so every gun is a way to spend a fight's momentum. */
export const GUNS: Record<GunId, Gun> = {
  /** Fired on the move, straight away, at whatever is close. */
  sidearm: { name: 'Sidearm', gap: 1, fires: 0, cost: 1, pace: 0.65, speed: 24, life: 0.45, spread: 0.035, muzzle: 0.7, damage: 1, push: 3, stop: 0, kick: 0, pierce: 0 },
  /** Planted, steady fire that carries across the room and through the first enemy. */
  rifle: { name: 'Rifle', gap: 1.8, fires: 0.1, cost: 1, pace: 0.35, speed: 34, life: 0.55, spread: 0.012, muzzle: 1.4, damage: 1.5, push: 4.5, stop: 0.35, kick: 1.2, pierce: 1 },
  /** A slow shell that drops where the player points and throws everything around it. */
  launcher: { name: 'Launcher', gap: 6, fires: 0.22, cost: 4, pace: 0.2, speed: 0, life: 0.5, spread: 0, muzzle: 1.1, damage: 3, push: 13, stop: 1.8, kick: 7, pierce: 0, blast: 2.4 },
}

/** What the left hand carries: a gun, or a catalyst for spells. Nothing can be cast yet, so a catalyst only looks the part. */
export type OffhandId = GunId | 'catalyst'
export const OFFHANDS: Record<OffhandId, { name: string }> = { ...GUNS, catalyst: { name: 'Catalyst' } }
export type ArmId = WeaponId | OffhandId
export const isWeapon = (id: ArmId): id is WeaponId => id in WEAPONS

/** The parts of the equipment that change how the hero fights. */
export type Loadout = { weapon: WeaponId; offhand: OffhandId }
export const STARTER: Loadout = { weapon: 'blade', offhand: 'sidearm' }
/** The gun in hand, if that is what the off-hand is. */
export const gunOf = ({ offhand }: Loadout): Gun | null => (offhand === 'catalyst' ? null : GUNS[offhand])

/** How long before a blow lands the hero steps into it. Until then the player can still turn it. */
const STEP_IN = 0.08
/** How far out the far end of a weapon starts, as a share of its reach. */
export const TIP = 0.6
/** When in a swing the hero steps in. A leap has to start at once to be there in time. */
export const stepIn = ({ time, active, leap }: Swing) => (leap ? 0 : Math.max(0, active[0] - STEP_IN / time))
