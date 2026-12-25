import type { Blow } from './run.ts'
import { type SpellId, type SpellLevel, spellOf } from './spells.ts'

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

/** The classes. The simulation never hears of a particular sword or gun, only of its class. */
export type WeaponId = 'sword' | 'heavy' | 'staff'
export type GunId = 'pistol' | 'piercer' | 'mortar'

/** Quick and close. Two wide cuts, then a leaping slam that hits all around. */
const SWORD: Weapon = {
  name: 'Sword',
  drift: 0.2,
  swings: [
    { time: 0.36, active: [0.22, 0.5], chain: 0.66, arc: 1.75, reach: 1, damage: 1, push: 1, stop: 1, lunge: 1, blow: 'cut' },
    { time: 0.36, active: [0.2, 0.48], chain: 0.66, arc: 1.75, reach: 1, damage: 1.2, push: 1.1, stop: 1.1, lunge: 1, blow: 'back' },
    { time: 0.66, active: [0.46, 0.56], chain: 0.86, arc: Math.PI, reach: 1, damage: 3, push: 2.1, stop: 2.4, lunge: 1.5, blow: 'slam', leap: true, ground: { ahead: 1.3, size: 1 } },
  ],
}

/** How each class of weapon fights. How it moves is in `render/swings.ts` and how it looks is in `render/gear/`. */
export const WEAPONS: Record<WeaponId, Weapon> = {
  sword: SWORD,
  /** Slow and huge, in both hands. A haul across, a rising cut that throws them, then the floor gives way. */
  heavy: {
    name: 'Heavy sword',
    drift: 0.12,
    steady: true,
    swings: [
      { time: 0.74, active: [0.42, 0.56], chain: 0.84, arc: 1.8, reach: 1.05, damage: 3, push: 1.8, stop: 1.7, lunge: 1.2, blow: 'heave' },
      { time: 0.68, active: [0.36, 0.5], chain: 0.8, arc: 1.6, reach: 1.05, damage: 3, push: 2.1, stop: 1.9, lunge: 1.1, blow: 'heave' },
      { time: 1, active: [0.5, 0.57], chain: 0.86, arc: Math.PI, reach: 1.3, damage: 6, push: 2.8, stop: 3, lunge: 1.1, blow: 'slam', ground: { ahead: 2.1, size: 1.45 } },
    ],
  },
  /** Long and rhythmic. Two thrusts, a wide sweep, then a whirl that clears the ring. The point hits hardest. Nobody can carry one until there are spells. */
  staff: {
    name: 'Staff',
    drift: 0.3,
    swings: [
      { time: 0.4, active: [0.34, 0.5], chain: 0.68, arc: 0.32, reach: 1.38, damage: 1.2, tip: 1.5, push: 1.4, stop: 0.9, lunge: 0.7, blow: 'thrust' },
      { time: 0.36, active: [0.3, 0.46], chain: 0.7, arc: 0.32, reach: 1.38, damage: 1.2, tip: 1.5, push: 1.5, stop: 0.9, lunge: 0.7, blow: 'thrust' },
      { time: 0.56, active: [0.32, 0.54], chain: 0.76, arc: 2, reach: 1.25, damage: 1.2, tip: 1.5, push: 1.6, stop: 1.2, lunge: 0.5, blow: 'cut' },
      { time: 0.9, active: [0.36, 0.62], chain: 0.84, arc: Math.PI, reach: 1.25, damage: 2.4, tip: 1.5, push: 2.4, stop: 2, lunge: 0.9, blow: 'heave', leap: true },
    ],
  },
}

/**
 * Ammo only comes back through melee hits, so every gun is a way to spend a fight's momentum. All are held in one hand, so the
 * heavier ones slow the hero down but never root them.
 */
export const GUNS: Record<GunId, Gun> = {
  /** Fired on the move, straight away, at whatever is close. */
  pistol: { name: 'Pistol', gap: 1, fires: 0, cost: 1, pace: 0.8, speed: 24, life: 0.45, spread: 0.035, muzzle: 0.9, damage: 1.5, push: 3, stop: 0, kick: 0, pierce: 0 },
  /** Steady fire that carries across the room and through the first enemy. */
  piercer: { name: 'Piercing gun', gap: 1.8, fires: 0.1, cost: 1, pace: 0.55, speed: 34, life: 0.55, spread: 0.012, muzzle: 1.2, damage: 3, push: 4.5, stop: 0.35, kick: 1.2, pierce: 1 },
  /** A slow shell that drops where the player points and throws everything around it. */
  mortar: { name: 'Mortar', gap: 6, fires: 0.22, cost: 4, pace: 0.35, speed: 0, life: 0.5, spread: 0, muzzle: 1, damage: 3, push: 13, stop: 1.8, kick: 7, pierce: 0, blast: 2.4 },
}

/** What the other hand holds. `moveHero` is the one place that asks which, as a right click begins something. After that the action, the shot or the strike says what it is itself. */
export type OffHand = { kind: 'gun'; gun: GunId } | { kind: 'spell'; spell: SpellId; level: SpellLevel }
/** The pips that a right click takes. */
export const costOf = (off: OffHand) => (off.kind === 'gun' ? GUNS[off.gun].cost : spellOf(off.spell).cost)
export const gun = (id: GunId): OffHand => ({ kind: 'gun', gun: id })
/** The parts of the equipment that change how the hero fights: what left click does, held and not, and what right click does. */
export type Loadout = { weapon: WeaponId; off: OffHand; signature: SignatureId }
export const STARTER: Loadout = { weapon: 'sword', off: gun('pistol'), signature: 'line' }

// ------------------------------------------------------------------ signatures

/** A number for the weakest one that comes to anything, and for a full one. */
type Range = readonly [weak: number, full: number]
type Common = {
  name: string
  /** For the player, in one short line. */
  does: string
  /** Seconds from letting go until the hero is free again, and until it goes off. Up to then the player can still turn it. */
  time: number
  at: number
  /** Multiply the sliders in `tune.ts`, as those of a `Swing` do. */
  damage: Range
  push: Range
  stop: number
  /** How far it goes, in metres. */
  far: Range
}
/** Runs through everyone in the way, and what it cut opens later. */
export type Through = Common & { kind: 'through'; /** Seconds the run takes. */ runs: number; /** How far to each side it cuts. */ wide: number; /** Seconds from the end of the run until the cuts open. */ opens: number }
/** One turn drags everyone within `far` into a heap, and the second rips through whoever is within `wide`. */
export type Drag = Common & { kind: 'drag'; /** When the first turn bites. */ pulls: number; tug: number; /** How far ahead of the hero the heap is. */ heap: number; wide: Range }
/** Sends something out along the floor that goes through everyone. `wide` is how far to each side it reaches as it sets off and at its end. */
export type Front = Common & { kind: 'front'; speed: number; wide: Range; /** Whoever is this near as it sets off is struck too, on every side, so that it can be used with someone at their back. */ round: number; /** How many teeth of stone come up on the way, one after another. */ teeth?: number }
export type Signature = Through | Drag | Front

/**
 * What a weapon does when it is held back and let go. The class does not decide which: the catalogue names one for each weapon.
 * How each moves is in `render/signatures/moves.ts` and how it looks is in `view.ts` beside it.
 */
export type SignatureId = 'line' | 'undertow' | 'wings' | 'upheaval'
export const SIGNATURES = {
  line: {
    name: 'Clean Line', does: 'Run straight through everyone in the way. A moment later, every cut opens at once.', kind: 'through',
    time: 0.66, at: 0.1, damage: [2.4, 6], push: [1.4, 2.2], stop: 2.2, far: [2.5, 7], runs: 0.16, wide: 1.3, opens: 0.3,
  },
  undertow: {
    name: 'Undertow', does: 'One turn hooks everyone around you into a heap. The next rips through it.', kind: 'drag',
    time: 1.2, at: 0.66, damage: [2.2, 5.8], push: [1.7, 2.6], stop: 3, far: [3.4, 5.4], pulls: 0.2, tug: 0.25, heap: 1.5, wide: [2.7, 3.4],
  },
  wings: {
    name: 'Oathwings', does: 'Two wings of light fly out from the blade, through everyone, wider as they go.', kind: 'front',
    time: 0.8, at: 0.3, damage: [2.4, 6], push: [1.6, 2.4], stop: 1.2, far: [5.5, 9.5], speed: 17, wide: [1.7, 3.6], round: 2,
  },
  upheaval: {
    name: 'Upheaval', does: 'Teeth of stone burst from the floor in a widening row, and throw whoever stands there.', kind: 'front',
    time: 1.24, at: 0.62, damage: [5, 12], push: [1.2, 2], stop: 2.6, far: [4.5, 8.5], speed: 16, wide: [1.4, 2.5], round: 2.8, teeth: 7,
  },
} as const satisfies Record<SignatureId, Signature>
/** The same numbers, for code that does not care which it has. */
export const signatureOf = (id: SignatureId): Signature => SIGNATURES[id]

/** Holding on gathers. Anything shorter than `least` comes to nothing, and from `full` on it gets no stronger. The hero walks at `pace` meanwhile. */
export const GATHER = { least: 0.18, full: 0.7, pace: 0.35 }
/** How strong it has got after so many seconds, from 0 to 1. */
export const powerAt = (t: number) => Math.min(1, Math.max(0, (t - GATHER.least) / (GATHER.full - GATHER.least)))
export const between = ([weak, full]: Range, power: number) => weak + (full - weak) * power

/** How long before a blow lands the hero steps into it. Until then the player can still turn it. */
const STEP_IN = 0.08
/** How far out the far end of a weapon starts, as a share of its reach. */
export const TIP = 0.6
/** When in a swing the hero steps in. A leap has to start at once to be there in time. */
export const stepIn = ({ time, active, leap }: Swing) => (leap ? 0 : Math.max(0, active[0] - STEP_IN / time))
