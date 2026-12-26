import type { Blow } from './run.ts'
import type { SkillLevel } from './skills.ts'
import type { Spell } from './spells.ts'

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

/** The parts of the equipment that change how the hero fights: what left click does, what right click does, their heavy attack, and their spell, if they know one. */
export type Loadout = { weapon: WeaponId; gun: GunId; signature: { id: SignatureId; level: SkillLevel }; spell: Spell | null }
export const STARTER: Loadout = { weapon: 'sword', gun: 'pistol', signature: { id: 'line', level: 1 }, spell: null }

// ------------------------------------------------------------------ signatures

type Common = {
  name: string
  /** The kind of sword it takes. A staff does what a quick one does, until it has some of its own. */
  for: 'sword' | 'heavy'
  /** For the player, in one short line. */
  does: string
  /** The share of a full bar of dust it costs, and how many each of its blows does all its harm to, nearest first. Where their sliders start, which is what the simulation reads. */
  costs: number
  full: number
  /** Seconds from the press until it goes off, until a cut or a dash may follow, and until the hero is free. Until `at` the player can still turn it. */
  at: number
  chain: number
  time: number
  /** Multiply the sliders in `tune.ts`, as those of a `Swing` do. */
  damage: number
  push: number
  stop: number
  /** How far it goes, in metres. */
  far: number
  /** What each level there is adds, for the player and in numbers. */
  levels: readonly SignatureLevel[]
  /** What goes out along the floor besides the attack itself, once a level has it. */
  then?: Partial<Record<Follows, Sent>>
}
/** What a heavy attack sends after itself: something that comes `back`, a cut `across` the first, a pair flying the other way, `behind`, or a second one `after` the first. */
export type Follows = 'back' | 'across' | 'behind' | 'after'
/** Something that goes out along the floor through everyone. `wide` is how far to each side it reaches as it sets off and at its end, `worth` its share of the damage, and `waits` how many seconds go by before it sets off. */
export type Sent = { speed: number; far: number; wide: readonly [number, number]; worth: number; waits?: number; round?: number; teeth?: number }
/** `worth` multiplies the damage. What the others mean is with the one kind that reads each. */
export type SignatureLevel = {
  adds: string
  worth?: number
  then?: readonly Follows[]
  /** Reaches this far instead. */
  far?: number
  /** Seconds that whoever is left is stunned for. */
  stuns?: number
  /** The end of it happens once more by itself. */
  again?: boolean
  /** Everyone struck is pulled in, and not thrown out, until the last. */
  pulls?: boolean
  /** The share of its cost that comes back if it kills. */
  refunds?: number
  /** Teeth come up on every side, and strike whoever is this near. */
  ring?: number
}
/** Runs through everyone in the way, and what it cut opens later. */
export type Through = Common & { kind: 'through'; /** Seconds the run takes. */ runs: number; /** How far to each side it cuts. */ wide: number; /** Seconds from the end of the run until the cuts open. */ opens: number }
/** One turn drags everyone within `far` into a heap, and the second rips through whoever is within `wide`. */
export type Drag = Common & { kind: 'drag'; /** When the first turn bites. */ pulls: number; tug: number; /** How far ahead of the hero the heap is. */ heap: number; wide: number }
/** Sends something out along the floor that goes through everyone. `wide` is how far to each side it reaches as it sets off and at its end. */
export type Front = Common & { kind: 'front'; speed: number; wide: readonly [number, number]; /** Whoever is this near as it sets off is struck too, on every side, so that it can be used with someone at their back. */ round: number; /** How many teeth of stone come up on the way, one after another. */ teeth?: number }
/** Goes round with the hero in the middle of it, who may walk at `pace` of their usual. Only the last turn is its main blow. */
export type Turns = Common & { kind: 'turns'; turns: readonly { at: number; wide: number }[]; pace: number }
/** A leap from `lifts` seconds on, over everyone but a boss, to where the blade comes down `ahead` of the hero on whoever is within `wide` of there. Everyone else within `shakes` of it is thrown back and hardly hurt, so that landing among them is not the end of it. */
export type Leap = Common & { kind: 'leap'; lifts: number; ahead: number; wide: number; shakes: number; tug: number }
export type Signature = Through | Drag | Front | Turns | Leap

/**
 * A heavy attack, which players know by that name and the code as a signature. Dust pays for it, and it goes off almost at once. Quick swords have
 * smaller ones for a quarter of the bar, and heavy swords bigger ones for half. All of a kind are worth about the same, and differ in how they are played.
 * How each moves is in `render/signatures/moves.ts` and how it looks is in `view.ts` beside it.
 */
export type SignatureId = 'line' | 'undertow' | 'wings' | 'upheaval' | 'millstone' | 'headsman'
export const SIGNATURES = {
  line: {
    name: 'Clean Line', for: 'sword', does: 'Run straight through everyone in the way. A moment later, every cut opens at once.', kind: 'through', costs: 1 / 4, full: 5,
    at: 0.12, chain: 0.34, time: 0.5, damage: 4, push: 2.2, stop: 2.2, far: 4.8, runs: 0.12, wide: 1.3, opens: 0.22,
    then: { back: { speed: 26, far: 5.6, wide: [1.3, 1.3], worth: 0.25 }, across: { speed: 26, far: 6.4, wide: [1.2, 1.2], worth: 0.25, waits: 0.2 } },
    levels: [
      { adds: 'Runs through them, and every cut opens at once' },
      { adds: 'Your shadow runs back through them', then: ['back'] },
      { adds: 'A last cut crosses the first', then: ['back', 'across'] },
    ],
  },
  undertow: {
    name: 'Undertow', for: 'sword', does: 'One turn hooks everyone around you into a heap. The next rips through it.', kind: 'drag', costs: 1 / 4, full: 6,
    at: 0.44, chain: 0.64, time: 0.84, damage: 3.8, push: 2.6, stop: 3, far: 4.8, pulls: 0.12, tug: 0.25, heap: 1.5, wide: 3.2,
    levels: [
      { adds: 'Hooks them into a heap, then rips through it' },
      { adds: 'Reaches further, and stuns whoever is left', far: 5, stuns: 0.9 },
      { adds: 'The tide comes in again by itself', far: 5, stuns: 0.9, again: true },
    ],
  },
  wings: {
    name: 'Oathwings', for: 'sword', does: 'Two wings of light fly out from the blade, through everyone, wider as they go.', kind: 'front', costs: 1 / 4, full: 6,
    at: 0.14, chain: 0.34, time: 0.54, damage: 4, push: 2.4, stop: 1.2, far: 8, speed: 17, wide: [1.6, 3], round: 2,
    then: { back: { speed: 19, far: 8, wide: [2.4, 1.6], worth: 0.25 }, behind: { speed: 17, far: 8, wide: [1.6, 3], worth: 0.25 } },
    levels: [
      { adds: 'One pair flies out, through everyone' },
      { adds: 'They turn, and fly back to you', then: ['back'] },
      { adds: 'A second pair flies out behind you', then: ['back', 'behind'] },
    ],
  },
  upheaval: {
    name: 'Upheaval', for: 'heavy', does: 'Teeth of stone burst from the floor in a widening row, and throw whoever stands there.', kind: 'front', costs: 1 / 2, full: 8,
    at: 0.3, chain: 0.66, time: 0.9, damage: 8, push: 2, stop: 2.6, far: 8.5, speed: 16, wide: [1.4, 2.5], round: 2.8, teeth: 7,
    then: { after: { speed: 16, far: 8.5, wide: [1.6, 3], worth: 0.3, waits: 0.34, teeth: 7 } },
    levels: [
      { adds: 'One row of teeth, straight ahead' },
      { adds: 'Teeth come up all round you too', ring: 4.2 },
      { adds: 'A second row follows the first', ring: 4.2, then: ['after'] },
    ],
  },
  millstone: {
    name: 'Millstone', for: 'heavy', does: 'Go round three times with everyone near caught in it. You can walk as you turn.', kind: 'turns', costs: 1 / 2, full: 8,
    at: 0.3, chain: 1.14, time: 1.4, damage: 3, push: 2.6, stop: 1.4, far: 4.2, pace: 0.5, turns: [{ at: 0.3, wide: 3.6 }, { at: 0.65, wide: 3.8 }, { at: 1, wide: 4.2 }],
    levels: [
      { adds: 'Three turns, each wider than the last' },
      { adds: 'Each turn pulls them in for the next', pulls: true },
      { adds: 'The blade\'s light goes round once more, wider still', pulls: true, again: true },
    ],
  },
  headsman: {
    name: 'Headsman', for: 'heavy', does: 'Leap at one enemy, the greatest one near, and bring the whole sword down on it.', kind: 'leap', costs: 1 / 2, full: 2,
    at: 0.36, chain: 0.8, time: 1.1, damage: 12, push: 2.4, stop: 3.4, far: 5, lifts: 0.1, ahead: 1.3, wide: 1.1, shakes: 3, tug: 0.25,
    then: { after: { speed: 20, far: 6, wide: [0.8, 1.4], worth: 0.4, waits: 0.05, teeth: 5 } },
    levels: [
      { adds: 'One great blow, where you land' },
      { adds: 'The floor cracks on, through whoever is behind', worth: 1.1, then: ['after'] },
      { adds: 'If it kills, half the dust it took comes back', worth: 1.1, then: ['after'], refunds: 0.5 },
    ],
  },
} as const satisfies Record<SignatureId, Signature>
/** What each class of weapon does before anything else is learned, and the class whose attacks it can use. */
export const KNOWN_FROM_THE_START = { sword: 'line', heavy: 'upheaval' } as const satisfies Record<Common['for'], SignatureId>
export const swordKindOf = (weapon: WeaponId): Common['for'] => (weapon === 'heavy' ? 'heavy' : 'sword')
/** The same numbers, for code that does not care which it has. */
export const signatureOf = (id: SignatureId): Signature => SIGNATURES[id]
export const levelOf = ({ id, level }: { id: SignatureId; level: number }): SignatureLevel => SIGNATURES[id].levels[level - 1]

/** How long before a blow lands the hero steps into it. Until then the player can still turn it. */
const STEP_IN = 0.08
/** How far out the far end of a weapon starts, as a share of its reach. */
export const TIP = 0.6
/** When in a swing the hero steps in. A leap has to start at once to be there in time. */
export const stepIn = ({ time, active, leap }: Swing) => (leap ? 0 : Math.max(0, active[0] - STEP_IN / time))
