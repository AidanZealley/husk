import { dist, type Vec, wrap } from './math.ts'
import type { Foe, FoeKind, Run } from './run.ts'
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
  /** Speed of the lunge during the strike. */
  lunge: number
  /** Multiplies knockback. Below 0.3 a foe also shrugs off light hits. */
  give: number
  /** Half the angle its shield covers while raised. Zero for none. */
  guard: number
  /** Damage it does to its own side when it bursts. Zero if it does not. */
  blast: number
  /** How many others it can strengthen at once. */
  tether: number
  /** What each costs to include in a wave, and how many arrive together. */
  cost: number
  pack: number
}

const HUSK: FoeSpec = {
  hp: 3, speed: 3.5, turn: 8, size: 0.45, damage: 9, range: 1.9, hold: 1.2, windup: 0.5, strike: 0.14, recover: 0.6, rest: 0.8,
  warn: 'zone', reach: 2.1, arc: 0.75, lunge: 6, give: 1, guard: 0, blast: 0, tether: 0, cost: 1, pack: 1,
}

/** The first wave each kind appears in is set by the arena's roster. */
export const FOES: Record<FoeKind, FoeSpec> = {
  husk: HUSK,
  acolyte: {
    ...HUSK, speed: 2.6, damage: 12, range: 8.5, hold: 5.8, windup: 0.8, strike: 0.1, recover: 0.8, rest: 1.6,
    warn: 'aim', reach: 0, arc: 0, lunge: 0, give: 1.1, cost: 2,
  },
  brute: {
    ...HUSK, hp: 16, speed: 2, size: 0.85, damage: 26, range: 2.4, hold: 1.7, windup: 0.95, strike: 0.12, recover: 1.2, rest: 0.9,
    reach: 3, arc: Math.PI, lunge: 0, give: 0.22, cost: 5,
  },
  /** Vermin. One is nothing; the pack is the enemy. */
  mite: {
    ...HUSK, hp: 0.5, speed: 6.2, turn: 11, size: 0.27, damage: 6, range: 1.7, hold: 0.7, windup: 0.36, strike: 0.16, recover: 0.45, rest: 1.1,
    reach: 1, arc: 0.8, lunge: 9, give: 1.3, cost: 0.4, pack: 5,
  },
  /** Charges the length of its lane whether or not the hero is still there. */
  ram: {
    ...HUSK, hp: 9, speed: 2.9, turn: 5, size: 0.7, damage: 24, range: 8, hold: 5, windup: 0.8, strike: 0.72, recover: 1.15, rest: 0.8,
    warn: 'lane', reach: 1.25, arc: 0.9, lunge: 12.5, give: 0.35, cost: 2.5,
  },
  /** Nothing gets through its shield from the front but a heavy blow. It turns slowly, and thrusting opens its guard. */
  bulwark: {
    ...HUSK, hp: 8, speed: 2.1, turn: 1.9, size: 0.55, damage: 17, range: 2.8, hold: 2, windup: 0.75, strike: 0.16, recover: 1, rest: 1.1,
    reach: 3.3, arc: 0.4, lunge: 4, give: 0.4, guard: 1.25, cost: 2.5,
  },
  /** Killing it only lights the fuse, and the blast does not care whose side anyone is on. It flies a long way when hit. */
  bloat: {
    ...HUSK, hp: 4, speed: 2.4, turn: 6, size: 0.6, damage: 24, range: 2, hold: 0.8, windup: 1.15,
    reach: 3, arc: Math.PI, lunge: 0, give: 1.5, blast: 6, cost: 2,
  },
  /** Stays back and sings to three others, who hurry, take half the harm and cannot be staggered. Killing it stuns them. Alone, it comes for the hero. */
  choir: {
    ...HUSK, hp: 5, speed: 2.7, turn: 5, size: 0.5, damage: 12, range: 2.6, hold: 6.4, windup: 0.85, strike: 0.14, recover: 1.1, rest: 1.4,
    reach: 2.9, arc: Math.PI, lunge: 0, give: 0.9, tether: 3, cost: 3,
  },
}
export const ORB_SPEED = 6.5

const crowned = (s: FoeSpec): FoeSpec => ({
  ...s, hp: s.hp * 2.2, speed: s.speed * 1.1, size: s.size * 1.3, damage: s.damage * 1.25, reach: s.reach * 1.25, lunge: s.lunge * 1.1,
  give: s.give * 0.5, blast: s.blast * 1.5, cost: s.cost * 2.2,
})
export const ELITES = Object.fromEntries(Object.entries(FOES).map(([kind, s]) => [kind, crowned(s)])) as Record<FoeKind, FoeSpec>

/** The numbers for one particular enemy. Ask this rather than `FOES`, which only knows the ordinary kind. */
export const specOf = (f: Pick<Foe, 'kind' | 'elite'>): FoeSpec => (f.elite ? ELITES : FOES)[f.kind]

/** What it starts with. Elites are given more in a dive with a partner. */
export const healthOf = (f: Pick<Foe, 'kind' | 'elite'>, tune: Tune) => specOf(f).hp * (f.elite ? tune.eliteHealth : 1)

/** Whether its shield is up. */
export const guarding = (f: Foe) => specOf(f).guard > 0 && (f.action.kind === 'move' || f.action.kind === 'windup')

/** Whether a choir is singing to this enemy. */
export const heldBy = (run: Run, f: Foe) => run.foes.some((o) => o.holds?.includes(f.id))

/** The strip of floor a charge covers. */
export const laneOf = (s: FoeSpec) => ({ length: s.lunge * s.strike + s.reach, width: s.size * 2 + 0.5 })

/** Whether the attack an enemy is winding up would touch a point, give or take a margin. */
export function threatens(f: Foe, p: Vec, margin: number) {
  const spec = specOf(f)
  const d = dist(f, p)
  const off = Math.abs(wrap(Math.atan2(p.x - f.x, p.z - f.z) - f.facing))
  if (spec.warn === 'lane') {
    const lane = laneOf(spec)
    return off < Math.PI / 2 && d * Math.cos(off) < lane.length + margin && d * Math.sin(off) < lane.width / 2 + margin
  }
  return spec.reach > 0 && d < spec.reach + margin && off < spec.arc + margin / 2
}
