import { isAloft } from './thrown.ts'
import type { Wave } from './area.ts'
import { dist, type Vec, wrap } from './math.ts'
import type { AttackId, AttacksOf, BodyKind, BossKind, CommonKind, Foe, FoeAction, FoeKind, Role, Run, WorksKind } from './run.ts'
import type { Tune } from './tune.ts'

export type FoeSpec = {
  hp: number
  speed: number
  /** How fast it turns to face the hero, in radians a second. */
  turn: number
  size: number
  damage: number
  /** Distance at which it starts an attack, and the distance it tries to hold. */
  range: number
  hold: number
  windup: number
  strike: number
  recover: number
  /** Rest between attacks. */
  rest: number
  /** What the warning shows: the area that will be hit, the whole path of a charge, or a line of aim. */
  warn: 'zone' | 'lane' | 'aim'
  /** Danger area in front of the foe: a cone half-angle, or Math.PI for a full circle. */
  reach: number
  arc: number
  /** How wide its lane is, if that is not as wide as its body. A lane without a lunge is struck all along at once, like a whip. */
  wide: number
  /** How far ahead of it the middle of that area is. Below zero is behind it. */
  ahead: number
  /** How far from the middle it starts to hurt. Whoever is nearer is safe. */
  hole: number
  /** Which way each of its lanes goes, measured from the way it faces. */
  lanes: number[]
  /** Speed of the lunge during the strike. */
  lunge: number
  /** The share of the warning in which it still follows the hero, and how fast it turns to do so. The rest is the time to dodge. */
  locks: number
  aims: number
  /** Seconds it is stuck once its blow has landed. */
  sticks: number
  /** How fast it goes on ahead while it gets itself back in hand. */
  steps: number
  /** Half the angle it can turn through, for one that something holds where it lies. No wall moves it. Zero for everyone who is free. */
  bound: number
  /** How far ahead of its middle it meets a wall. */
  nose: number
  /** Whom its call brings: one of these. */
  calls: Wave[]
  /** Multiplies knockback. Below 0.3 a foe also shrugs off light hits. */
  give: number
  /** Half the angle its shield covers while raised. Zero for none. */
  guard: number
  /** For one in a shell: half the angle its head leaves open while it is out, from its bite until it is back in. Its back stays covered. Zero for everyone else. */
  bare: number
  /** Damage it does to its own side when it bursts. Zero if it does not. Whoever can burst has no health to lose: it is lit, or it is not. */
  blast: number
  /** How many others it can strengthen at once. */
  tether: number
  /** How fast it sends whoever it hits flying, if faster than usual, and how fast it comes after its hero while the warning still follows them. */
  throws: number
  chases: number
  /** For one that circles whoever it hunts: how fast it loses patience while they face it, as a share of how fast it does behind them. Zero for everyone else. */
  stalks: number
  /** Mire neither slows it nor stops it. */
  flies: boolean
  /** How long it waits after another of its kind has begun on the same hero, so that they come one after another. */
  apart: number
  /** How many of its kind may attack the same hero at once. */
  most: number
  /** For a charge that ends at whoever it hits, and turns for one more if it hits nobody: the warning it gives of that one, and how it aims it. */
  returns: Pick<FoeSpec, 'windup' | 'locks' | 'aims'> | null
  /** What rolls out across the floor as its blow lands: how many rings, how far the first lags behind the blow and each after it behind the one before, how fast and how far, how many gaps in each, and half the angle of one. */
  shock: { rings: number; wait: number; apart: number; speed: number; far: number; gaps: number; gap: number; damage: number } | null
  /** What its blow leaves on the floor where its hero stood, or where it burst: how far around, how long it flies there and lies there, and the harm it does to heroes and to its own side. */
  leaves: { size: number; flies: number; lasts: number; damage: number; foes: number } | null
  /** Lets go of a ball of light as its blow lands. */
  casts: boolean
  /** Always leaves health behind. */
  heals: boolean
  /** What each costs to include in a wave, and how many arrive together. */
  cost: number
  pack: number
  /** How much dust it holds for its health, against everyone else. The model is in `dust.ts`. */
  dust: number
}

const HUSK: FoeSpec = {
  hp: 3, speed: 3.5, turn: 8, size: 0.45, damage: 9, range: 1.9, hold: 1.2, windup: 0.5, strike: 0.14, recover: 0.6, rest: 0.8,
  warn: 'zone', reach: 2.1, arc: 0.75, wide: 0, ahead: 0, hole: 0, lanes: [0], lunge: 6, locks: 0.55, aims: 7, sticks: 0, steps: 0, bound: 0, nose: 0, calls: [], give: 1, guard: 0, bare: 0, blast: 0, tether: 0,
  throws: 0, chases: 0, stalks: 0, flies: false, apart: 0, most: Infinity, returns: null, shock: null, leaves: null, casts: false, heals: false, cost: 1, pack: 1, dust: 1,
}

/** The first wave each kind appears in is set by the arena's roster. */
const ROLES: Record<Role, FoeSpec> = {
  husk: HUSK,
  acolyte: {
    ...HUSK, speed: 2.6, damage: 12, range: 8.5, hold: 5.8, windup: 0.8, strike: 0.1, recover: 0.8, rest: 1.6,
    warn: 'aim', reach: 0, arc: 0, lunge: 0, give: 1.1, casts: true, cost: 2,
  },
  brute: {
    ...HUSK, hp: 16, speed: 2, size: 0.85, damage: 26, range: 2.4, hold: 1.7, windup: 0.95, strike: 0.12, recover: 1.2, rest: 0.9,
    reach: 3, arc: Math.PI, lunge: 0, give: 0.22, heals: true, cost: 5,
  },
  /** Vermin. One is nothing; the pack is the enemy. */
  mite: {
    ...HUSK, hp: 0.5, speed: 6.2, turn: 11, size: 0.27, damage: 6, range: 1.7, hold: 0.7, windup: 0.36, strike: 0.16, recover: 0.45, rest: 1.1,
    reach: 1, arc: 0.8, lunge: 9, give: 1.3, cost: 0.4, pack: 5,
  },
  /** Charges the length of its lane whether or not the hero is still there. No more than three at once, so that a pack of them leaves room for everyone else in the fight. */
  ram: {
    ...HUSK, hp: 9, speed: 2.9, turn: 5, size: 0.7, damage: 24, range: 8, hold: 5, windup: 0.8, strike: 0.72, recover: 1.15, rest: 1.6,
    warn: 'lane', reach: 1.25, arc: 0.9, lunge: 12.5, give: 0.35, most: 3, cost: 2.5,
  },
  /** Nothing gets through its shield from the front but a heavy blow. It turns slowly, and thrusting opens its guard. */
  bulwark: {
    ...HUSK, hp: 8, speed: 2.1, turn: 1.9, size: 0.55, damage: 17, range: 2.8, hold: 2, windup: 0.75, strike: 0.16, recover: 1, rest: 1.1,
    reach: 3.3, arc: 0.4, lunge: 4, give: 0.4, guard: 1.25, cost: 2.5,
  },
  /** Lit by any blow, by another blast, or by whoever stays within its `range` for too long. The blast does not care whose side anyone is on. It flies a long way when hit. */
  bloat: {
    ...HUSK, hp: 4, speed: 2.4, turn: 6, size: 0.6, damage: 24, range: 2.7, hold: 0.8, windup: 1.15,
    reach: 3, arc: Math.PI, lunge: 0, give: 1.5, blast: 6, cost: 2,
  },
  /** Sings to one great enemy, whom nothing can harm, and hides behind it. With none near, to three others, who take half the harm. They hurry and cannot be staggered, and killing it stuns them. Alone, it comes for the hero. */
  choir: {
    ...HUSK, hp: 5, speed: 2.7, turn: 5, size: 0.5, damage: 12, range: 2.6, hold: 6.4, windup: 0.85, strike: 0.14, recover: 1.1, rest: 1.4,
    reach: 2.9, arc: Math.PI, lunge: 0, give: 0.9, tether: 3, cost: 3,
  },
}
/** The Overgrown Works. Each is the role it plays, but for what is its own. See `docs/creatures.md`. */
const WORKS: Record<WorksKind, FoeSpec> = {
  /** Its whip is twice as long as a husk's reach and hardly wider than the hero. Step aside, because nobody backs out of it in time. */
  briarling: { ...ROLES.husk, range: 3.3, hold: 2.5, windup: 0.62, recover: 0.75, warn: 'lane', reach: 3.7, wide: 0.7, lunge: 0 },
  /** One after another they dive right through where the hero stands and up again on the far side. Step out of the first line and there is time for the next. */
  wasp: { ...ROLES.mite, range: 3.6, hold: 2.7, windup: 0.5, strike: 0.38, recover: 0.6, rest: 1.4, warn: 'lane', reach: 0.6, wide: 0.75, lunge: 11.5, locks: 0.6, flies: true, apart: 0.24 },
  /** Lobs a pod at wherever its hero stands, over anybody's head, and thorns grow there. It never hits whoever keeps moving, but there is less and less floor to move on. */
  owl: { ...ROLES.acolyte, flies: true, rest: 1.9, warn: 'zone', casts: false, leaves: { size: 1.55, flies: 0.75, lasts: 3.6, damage: 11, foes: 0 } },
  /** Dodging the slam is only half of it: roots roll out from there. Through them, or stand in a gap. Whoever stays at its feet has the slam to dash out of first. */
  bear: { ...ROLES.brute, size: 0.95, damage: 36, windup: 1.05, recover: 1.4, shock: { rings: 1, wait: 2.1, apart: 2.4, speed: 4.4, far: 7.6, gaps: 4, gap: 0.34, damage: 17 } },
  /** Whoever steps aside has only seen half of it. It is slower to gather itself after the second. */
  boar: { ...ROLES.ram, damage: 29, recover: 1.4, returns: { windup: 0.9, locks: 0.58, aims: 7.5 } },
  /** Nothing gets through its shell but a heavy blow, which turns it over. It bites wide and hard at whoever stands in front of it, and then its head is out for a while. */
  tortoise: { ...ROLES.bulwark, hp: 7, speed: 1.9, turn: 2.6, size: 0.75, damage: 30, range: 2.7, hold: 1.9, windup: 0.8, recover: 1.7, reach: 3.2, arc: 0.8, lunge: 0, guard: 4, bare: 1.15 },
  /** Bursts smaller than a bloat, and what comes out hangs there and hurts everyone in it, whichever side they are on. */
  toad: { ...ROLES.bloat, damage: 15, reach: 2.7, blast: 3, leaves: { size: 2.7, flies: 0, lasts: 3.4, damage: 10, foes: 1.5 } },
  doe: { ...ROLES.choir },
  /** Circles out of reach in a pack, so that one of them is always behind the hero, and hardly dares to leap at anyone who faces it. A leap runs into stone and mire like any charge. */
  hound: {
    ...ROLES.husk, hp: 4.5, speed: 5, turn: 9, size: 0.5, damage: 19, range: 6, hold: 4.6, windup: 0.62, strike: 0.36, recover: 1.05, rest: 1.5,
    warn: 'lane', reach: 0.9, arc: 0.9, lunge: 15.5, locks: 0.6, aims: 8, give: 1.1, stalks: 0.22, cost: 1.5, pack: 3,
  },
}
export const FOES: Record<CommonKind, FoeSpec> = { ...ROLES, ...WORKS }
/** Something to strike in the yard of a camp. Blows throw it about as they would a husk, and it hops back to its place. Nothing takes its health, and it is far too tough for a spell to look for someone else. */
const DUMMY: FoeSpec = { ...HUSK, hp: 60, speed: 2.6, damage: 0, range: 0, hold: 0, reach: 0, lunge: 0, cost: 0, dust: 0 }
/** Which way it faces, which is toward whoever looks on. */
export const FACES = Math.PI / 4
/** Whose part each creature plays. The hound's is its own. */
export const PLAYS: Record<Exclude<WorksKind, 'hound'>, Role> = { briarling: 'husk', wasp: 'mite', owl: 'acolyte', bear: 'brute', boar: 'ram', tortoise: 'bulwark', toad: 'bloat', doe: 'choir' }
/** Whose sounds an enemy makes in a style that has none for it. */
export const soundsAs = (kind: FoeKind): Role | 'doorkeeper' => (kind === 'hound' ? 'husk' : kind === 'stag' ? 'doorkeeper' : kind in PLAYS ? PLAYS[kind as keyof typeof PLAYS] : (kind as Role | 'doorkeeper'))

export const ORB_SPEED = 6.5

const crowned = (s: FoeSpec): FoeSpec => ({
  ...s, hp: s.hp * 2.2, speed: s.speed * 1.1, size: s.size * 1.3, damage: s.damage * 1.25, reach: s.reach * 1.25, wide: s.wide * 1.3, lunge: s.lunge * 1.1,
  shock: s.shock && { ...s.shock, rings: s.shock.rings + 1, damage: s.shock.damage * 1.25 }, leaves: s.leaves && { ...s.leaves, size: s.leaves.size * 1.15, damage: s.leaves.damage * 1.25 }, give: s.give * 0.5, blast: s.blast * 1.5, cost: s.cost * 2.2,
})
export const ELITES = Object.fromEntries(Object.entries(FOES).map(([kind, s]) => [kind, crowned(s)])) as Record<CommonKind, FoeSpec>

/** The numbers of a second charge. */
const returned = (all: Record<CommonKind, FoeSpec>) => Object.fromEntries(Object.entries(all).map(([kind, s]) => [kind, { ...s, ...s.returns }])) as Record<CommonKind, FoeSpec>
const AGAIN = { plain: returned(FOES), elite: returned(ELITES) }

/**
 * How much harder the Doorkeeper hits than the numbers below say on their own. The whole region is spent getting ready for it: this and its health are what
 * make it hopeless without armour, and fair in a whole set at the temper `regions.ts` asks for. Judge both by `pnpm pace boss`.
 */
const HEAVY = 3.3
/** The Doorkeeper between attacks. Nothing pushes it, so nothing knocks its door aside either. */
export const BOSS: FoeSpec = {
  ...HUSK, hp: 320, speed: 2.3, turn: 2.4, size: 1.25, hold: 2, rest: 0.9, reach: 0, lunge: 0, give: 0, guard: 1.25, cost: 5, dust: 2.25,
}
/** The same once its door is broken: nothing to hide behind, and nothing to slow it down. */
export const RAGE: FoeSpec = { ...BOSS, speed: 3.7, turn: 4, rest: 0.55, guard: 0 }
/**
 * What changes with the attack it has in hand. While the door is overhead it guards nothing. The poses in `render/boss/` last exactly this
 * long. Each belongs to one stage, and which follows which is in `boss.ts`.
 */
const DOORS: Record<AttacksOf['doorkeeper'], FoeSpec> = {
  /** Drives the door's foot into the floor. Dash out of the ring. */
  knock: { ...BOSS, damage: 20, windup: 1.2, strike: 0.12, recover: 1.18, reach: 4.4, arc: Math.PI, locks: 0.58, aims: 2, guard: 0, throws: 14 },
  /** Runs behind the door. Step out of its path. */
  charge: { ...BOSS, damage: 21, windup: 1.14, strike: 0.76, recover: 1.2, warn: 'lane', reach: 2.2, lunge: 10.3, locks: 0.74, aims: 3 },
  /** Follows the hero, stops, then falls there and sticks. Step out, then strike. */
  wedge: { ...BOSS, damage: 23, windup: 1.36, strike: 0.12, sticks: 2.05, recover: 0.87, reach: 2.1, arc: Math.PI, ahead: 4.1, locks: 0.59, aims: 3.4, guard: 0 },
  /** One hoof, for whoever stands at its feet. Quick, small, and it throws them clear. */
  stomp: { ...BOSS, damage: 17, windup: 0.74, strike: 0.1, recover: 0.76, reach: 3.1, arc: Math.PI, locks: 0.3, aims: 2, throws: 17 },
  /** Swings the door flat across everything ahead of it. Step back, or round behind. */
  sweep: { ...BOSS, damage: 16, windup: 1, strike: 0.16, recover: 0.98, reach: 4.2, arc: 1.3, locks: 0.6, aims: 4, guard: 0, throws: 14 },

  /** Breaks its own door on the floor. Everyone near is thrown clear, and the first shockwave rolls out. */
  shatter: { ...BOSS, damage: 18, windup: 1.8, strike: 0.12, recover: 1.4, reach: 5.2, arc: Math.PI, locks: 0.2, aims: 1, guard: 0, throws: 22, shock: { rings: 1, wait: 3, apart: 0, speed: 6, far: 12, gaps: 3, gap: 0.42, damage: 14 } },

  /** The same hoof, harder: it sends a shockwave out. */
  stamp: { ...RAGE, damage: 17, windup: 0.7, strike: 0.1, recover: 0.8, reach: 3.1, arc: Math.PI, locks: 0.3, aims: 2, throws: 17, shock: { rings: 1, wait: 3, apart: 0, speed: 6.5, far: 8.5, gaps: 3, gap: 0.4, damage: 14 } },
  /** Comes after the hero and swings the post across, then back. */
  cleave: { ...RAGE, damage: 16, windup: 0.86, strike: 0.14, recover: 0.95, reach: 4.4, arc: 1.35, locks: 0.52, aims: 6, chases: 5.6 },
  backhand: { ...RAGE, damage: 16, windup: 0.66, strike: 0.14, recover: 1.2, reach: 4.4, arc: 1.35, locks: 0.46, aims: 7, chases: 5.6 },
  /** Buries the post in the floor and is stuck there, with two shockwaves rolling out. Through them is the way in. */
  quake: { ...RAGE, damage: 23, windup: 1.04, strike: 0.12, sticks: 2, recover: 0.8, reach: 2.2, arc: Math.PI, ahead: 3.5, locks: 0.6, aims: 5, shock: { rings: 2, wait: 3, apart: 3.4, speed: 6.5, far: 11, gaps: 3, gap: 0.4, damage: 14 } },
  /** Drops its head and runs, further and faster than behind the door. */
  gore: { ...RAGE, damage: 21, windup: 0.92, strike: 0.8, recover: 1.2, warn: 'lane', reach: 1.9, lunge: 14, locks: 0.7, aims: 5 },
}

/** The same for the stag. Not every blow counts in full on it, so it has less health than it seems to. */
const WEIGHTY = 6.1
/** The Iron Stag while the hill holds it: it only turns, and not far. */
const HELD: FoeSpec = { ...HUSK, hp: 580, speed: 0, turn: 1.3, size: 1.6, hold: 0, rest: 0.55, reach: 0, lunge: 0, give: 0, bound: 1.05, cost: 5, dust: 1.25 }
/** On its feet. */
const LOOSE: FoeSpec = { ...HELD, speed: 3.3, turn: 1.9, size: 1.7, hold: 4.4, rest: 0.5, bound: 0, nose: 2.4 }
const ANTLERS: Record<AttacksOf['stag'], FoeSpec> = {
  /** Rakes the ground from one side to the other. Back, or in under its chin. Then an antler sticks. */
  rake: { ...HELD, damage: 19, windup: 1.3, strike: 0.3, sticks: 2.1, recover: 0.9, reach: 8.4, hole: 3.7, arc: 1.25, locks: 0.3, aims: 1, throws: 14 },
  /** Both hooves come down and roots run out in lines. Stand between them. */
  roots: { ...HELD, damage: 18, windup: 1.2, strike: 0.14, recover: 1.3, warn: 'lane', reach: 15.5, hole: 3.4, wide: 1.25, lanes: [-1, -0.5, 0, 0.5, 1], locks: 0.5, aims: 1.3 },
  /** And again, where there were none. */
  sprouts: { ...HELD, damage: 18, windup: 0.95, strike: 0.14, recover: 1.5, warn: 'lane', reach: 15.5, hole: 3.4, wide: 1.25, lanes: [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25], locks: 0, aims: 1 },
  /** One hoof, for whoever stays under its chin. */
  paw: { ...HELD, damage: 17, windup: 0.8, strike: 0.1, recover: 0.8, reach: 2.6, arc: Math.PI, ahead: 2.6, locks: 0.4, aims: 1.6, throws: 13 },
  /** Calls the forest. It hurts nobody by itself. */
  call: { ...HELD, windup: 1.3, strike: 0.12, recover: 0.9, calls: [{ hound: 3 }, { briarling: 4 }] },

  /** Tears itself out of the hill and steps down from it. */
  uproot: { ...HELD, damage: 18, windup: 2, strike: 0.14, recover: 1.5, reach: 6.4, arc: Math.PI, locks: 0, aims: 0, throws: 22, steps: 3, shock: { rings: 1, wait: 3, apart: 0, speed: 6, far: 13, gaps: 3, gap: 0.42, damage: 14 } },

  /** Most of the length of the hall. Let it meet the wall. */
  run: { ...LOOSE, damage: 23, windup: 1.15, strike: 1.1, recover: 1.2, warn: 'lane', reach: 3.4, wide: 3.4, lunge: 14, locks: 0.66, aims: 2.6 },
  /** Rears, with its heart bare for as long as the warning lasts, and comes down on whoever is still there. */
  rear: { ...LOOSE, damage: 24, windup: 1.75, strike: 0.12, recover: 1.2, reach: 5.4, arc: Math.PI, ahead: 1, locks: 0.45, aims: 1.8, throws: 14, shock: { rings: 1, wait: 3, apart: 0, speed: 6.5, far: 11, gaps: 3, gap: 0.4, damage: 14 } },
  /** Scoops up whatever is ahead of it. */
  toss: { ...LOOSE, damage: 19, windup: 1.1, strike: 0.16, recover: 1.1, reach: 6.6, arc: 0.8, locks: 0.55, aims: 3, throws: 17 },
  /** For whoever stays behind it. */
  kick: { ...LOOSE, damage: 16, windup: 0.75, strike: 0.1, recover: 0.7, reach: 2.7, arc: Math.PI, ahead: -3.6, locks: 0.3, aims: 1, throws: 16 },
}

/** A place a boss can be hit, from its middle and the way it faces, and what a blow there counts for. Nobody can walk through a `solid` one. */
type Part = { side?: number; ahead?: number; r: number; worth: number; solid?: true; /** A foreleg, which is iron right through. */ leg?: true }
/** What is wedged in the floor beside the Doorkeeper. It is only in the way. */
const door = (ahead: number): Part => ({ ahead, r: 0.5, worth: 0, solid: true })
/** All there is to say about each boss that is not one of its attacks, which are in `ATTACKS`, or how it chooses, which is in `boss.ts`. */
export const BOSSES: Record<BossKind, {
  /** Between attacks, in each stage. */
  stages: Record<1 | 2, FoeSpec>
  /** The attack that takes it from the first stage to the second. */
  breaks: AttackId
  /** How long it takes to fall, and how long it takes to come to itself once it is woken. */
  throes: number
  rouses: number
  parts: Record<1 | 2, Part[]>
  /** The same while it is winding something up, or stuck after it, where that differs. */
  shows: Partial<Record<AttackId, { windup?: Part[]; stuck?: Part[] }>>
}> = {
  doorkeeper: {
    stages: { 1: BOSS, 2: RAGE }, breaks: 'shatter', throes: 1.9, rouses: 0.9,
    parts: { 1: [{ r: BOSS.size, worth: 1, solid: true }], 2: [{ r: BOSS.size, worth: 1, solid: true }] },
    shows: { wedge: { stuck: [{ r: BOSS.size, worth: 1, solid: true }, door(2.8), door(3.9)] }, quake: { stuck: [{ r: BOSS.size, worth: 1, solid: true }, door(2.9)] } },
  },
  stag: {
    stages: { 1: HELD, 2: LOOSE }, breaks: 'uproot', throes: 5.2, rouses: 1.9,
    parts: {
      1: [{ ahead: 3.1, r: 1.1, worth: 1 }, { side: 1.9, ahead: 2.3, r: 0.5, worth: 0.5, leg: true }, { side: -1.9, ahead: 2.3, r: 0.5, worth: 0.5, leg: true }, { ahead: 0.2, r: 1.6, worth: 0.5, solid: true }],
      2: [{ ahead: 3.4, r: 1, worth: 0.9 }, { r: 1.5, worth: 0.6, solid: true }, { ahead: -2.4, r: 1.3, worth: 0.5, solid: true }],
    },
    shows: {
      // Its head lies on the ground beside it.
      rake: { stuck: [{ side: 1.5, ahead: 3, r: 1.3, worth: 1 }, { ahead: 0.2, r: 1.6, worth: 0.5, solid: true }] },
      rear: { windup: [{ ahead: 0.9, r: 1.5, worth: 2.4 }, { ahead: -1, r: 1.3, worth: 0.5, solid: true }] },
      run: { stuck: [{ r: 1.6, worth: 1.25, solid: true }, { ahead: 3, r: 1, worth: 0.8 }, { ahead: -2.4, r: 1.3, worth: 0.5, solid: true }] },
    },
  },
}
/** What the stage in hand makes of what it can do is in the row itself, so an attack is all anyone has to name. */
const heavier = (all: Record<string, FoeSpec>, by: number) => Object.entries(all).map(([id, a]) => [id, { ...a, damage: a.damage * by, ...(a.shock && { shock: { ...a.shock, damage: a.shock.damage * by } }) }] as const)
export const ATTACKS = Object.fromEntries([...heavier(DOORS, HEAVY), ...heavier(ANTLERS, WEIGHTY)]) as Record<AttackId, FoeSpec>
/** Whose each attack is. */
export const ATTACKS_OF = { doorkeeper: Object.keys(DOORS), stag: Object.keys(ANTLERS) } as { [B in BossKind]: AttacksOf[B][] }
export const isBoss = <F extends { kind: FoeKind }>(f: F): f is F & { kind: BossKind } => f.kind in BOSSES

type Kind = Pick<Foe, 'kind' | 'elite' | 'stage'> & { action?: FoeAction }
/** The numbers for one particular enemy and the attack it has in hand. Ask this rather than `FOES`, which only knows the ordinary kinds. */
export function specOf({ kind, elite, stage, action }: Kind): FoeSpec {
  if (kind in BOSSES) return action && 'attack' in action && action.attack ? ATTACKS[action.attack] : BOSSES[kind as BossKind].stages[stage ?? 1]
  if (kind === 'dummy') return DUMMY
  const common = kind as CommonKind
  return action && 'again' in action && action.again ? AGAIN[elite ? 'elite' : 'plain'][common] : (elite ? ELITES : FOES)[common]
}

/** The same for a blow that has left its hand, by whose it was and which. */
export const blowOf = ({ kind, elite, attack }: Pick<Foe, 'kind' | 'elite'> & { attack?: AttackId }) => specOf({ kind, elite, action: { kind: 'strike', t: 0, attack } })

/** What it starts with. Elites and bosses are given more in a dive with a partner. */
export const healthOf = (f: Kind, tune: Tune) => specOf(f).hp * (isBoss(f) ? tune.eliteHealth * tune.bossHealth : f.elite ? tune.eliteHealth : tune.enemyHealth)

/** Whether its shield is up. A door is too big to get past until it is stuck. */
export const guarding = (f: Foe) => specOf(f).guard > 0 && (isBoss(f) ? f.action.kind !== 'stuck' : f.action.kind === 'move' || f.action.kind === 'windup')

/** Whether what comes from this way, measured from where it faces, lands on a shield or a shell. */
export function covered(f: Foe, way: number) {
  const { guard, bare } = specOf(f)
  const out = bare > 0 && (f.action.kind === 'strike' || f.action.kind === 'recover')
  return out ? Math.abs(way) > bare : guarding(f) && Math.abs(way) < guard
}

/** Whether blows and shots find anything to hit. */
export const canHit = ({ action }: Foe) => action.kind !== 'rise' && action.kind !== 'dying' && !isAloft(action)

/** Whether a choir is singing to this enemy. */
export const heldBy = (run: Run, f: Foe) => run.foes.some((o) => o.holds?.includes(f.id))
/** Big enough that a choir gives it the whole song. A song to anyone else is shared, and only halves harm. */
export const isGreat = (f: Foe) => !!f.elite || specOf(f).cost >= 2.5
/** Whether nothing can harm it until its choir is dealt with. */
export const isWarded = (run: Run, f: Foe) => isGreat(f) && heldBy(run, f)

/** Whether it is about to burst and nothing can stop it any more. */
export const isLit = (f: Foe) => specOf(f).blast > 0 && f.action.kind === 'windup'

/** Whether it runs along its lane. Stone and mire stop it, and nothing stops a whip. */
export const charges = (s: FoeSpec) => s.warn === 'lane' && s.lunge > 0

/** The strip of floor a charge or a whip covers. */
export const laneOf = (s: FoeSpec) => ({ length: s.lunge * s.strike + s.reach, width: s.wide || s.size * 2 + 0.5 })

/** Half the angle a hero watches: whoever is inside it is being faced. */
const WATCHED = 1.15
/** Whether a hero is turned toward an enemy. */
export const faces = (h: Vec & { facing: number }, f: Vec) => Math.abs(wrap(Math.atan2(f.x - h.x, f.z - h.z) - h.facing)) < WATCHED

/** Where the middle of its blow falls. */
export const middleOf = (f: Foe, { ahead } = specOf(f)): Vec => ({ x: f.x + Math.sin(f.facing) * ahead, z: f.z + Math.cos(f.facing) * ahead })

/** How far along a lane of its a point is, and how far to the side of the middle of it. */
export function laneTo(f: Foe, p: Vec, lane: number) {
  const [x, z, s, c] = [p.x - f.x, p.z - f.z, Math.sin(f.facing + lane), Math.cos(f.facing + lane)]
  return { along: x * s + z * c, across: x * c - z * s }
}
/** Whether a point is in a strip as wide as its lane, up to this far ahead of it. */
const inLane = (f: Foe, p: Vec, spec: FoeSpec, length: number, margin: number) => spec.lanes.some((lane) => {
  const { along, across } = laneTo(f, p, lane)
  return along > Math.max(0, spec.hole - margin) && along < length + margin && Math.abs(across) < laneOf(spec).width / 2 + margin
})

/** Whether a point is in the round area it hits, or the slice of one. */
function inZone(f: Foe, p: Vec, spec: FoeSpec, margin: number, wider = 0) {
  const m = middleOf(f, spec)
  const far = dist(m, p)
  return spec.reach > 0 && far < spec.reach + margin && far >= spec.hole - margin && (spec.arc >= Math.PI || Math.abs(wrap(Math.atan2(p.x - m.x, p.z - m.z) - f.facing)) < spec.arc + wider)
}

/** Whether the attack an enemy is winding up would touch a point, give or take a margin. */
export function threatens(f: Foe, p: Vec, margin: number) {
  const spec = specOf(f)
  return spec.warn === 'lane' ? inLane(f, p, spec, laneOf(spec).length, margin) : inZone(f, p, spec, margin, margin / 2)
}

/** Whether the blow an enemy is landing right now touches a hero. A charge only hurts whoever it has reached. */
export function touches(f: Foe, p: Vec) {
  const spec = specOf(f)
  return spec.warn === 'lane' ? inLane(f, p, spec, spec.reach, 0.2) && Math.hypot(p.x - f.x, p.z - f.z) < spec.reach + 0.2 : inZone(f, p, spec, 0.2)
}

/** Where a boss can be hit, and what is in the way of heroes. Everyone else is one circle, and can be walked through. */
export function partsOf(f: Foe & { kind: BossKind }): (Vec & Omit<Part, 'side' | 'ahead'>)[] {
  const { parts, shows } = BOSSES[f.kind]
  const { kind } = f.action
  const now = 'attack' in f.action && f.action.attack && (kind === 'windup' || kind === 'stuck') ? shows[f.action.attack]?.[kind] : undefined
  const [s, c] = [Math.sin(f.facing), Math.cos(f.facing)]
  return (now ?? parts[f.stage ?? 1]).map(({ side = 0, ahead = 0, ...p }) => ({ ...p, x: f.x + s * ahead + c * side, z: f.z + c * ahead - s * side }))
}
/** Whether what a boss is hurt most by lies open just now: whoever goes in, goes in for this. */
export const isBare = (f: Foe) => isBoss(f) && partsOf(f).some((p) => p.worth > 1)
/** The circles of floor an enemy keeps heroes off. */
export const bodyOf = (f: Foe) => (isBoss(f) ? partsOf(f).filter((p) => p.solid) : [])

/** Where a blow lands on somebody, and what it counts for there. */
export type Struck = Vec & Pick<Part, 'worth' | 'leg'>
/** How far off the nearest edge of an enemy is from a point, and where whatever crosses that distance to it lands. Of the parts of a boss, only those a blow counts on. */
export function nearestOf(f: Foe, at: Vec): { d: number; on: Struck } {
  const all = isBoss(f) ? partsOf(f).filter((p) => p.worth) : [{ x: f.x, z: f.z, r: specOf(f).size }]
  const d = Math.max(0, Math.min(...all.map((p) => dist(p, at) - p.r)))
  return { d, on: struckAt(f, (p, size) => dist(p, at) - size <= d)! }
}
/** The best part of an enemy that a blow touches, or null when it misses. `meets` is asked about a circle: where its middle is, and how big it is. */
export function struckAt(f: Foe, meets: (at: Vec, size: number) => boolean): Struck | null {
  if (!isBoss(f)) return meets(f, specOf(f).size) ? { x: f.x, z: f.z, worth: 1 } : null
  return partsOf(f).reduce<Struck | null>((best, p) => (p.worth > (best?.worth ?? 0) && meets(p, p.r) ? p : best), null)
}
