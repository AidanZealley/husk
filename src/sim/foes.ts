import type { Foe, FoeKind } from './run.ts'

export type FoeSpec = {
  hp: number
  speed: number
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
  /** Danger area in front of the foe: a cone half-angle, or Math.PI for a full circle. */
  reach: number
  arc: number
  /** Speed of the lunge during the strike. */
  lunge: number
  /** Multiplies knockback. Below 0.3 a foe also shrugs off light hits. */
  give: number
  /** What it costs to include in a wave, and the first wave it appears in. */
  cost: number
  from: number
}

export const FOES: Record<FoeKind, FoeSpec> = {
  husk: {
    hp: 3, speed: 3.5, size: 0.45, damage: 9, range: 1.9, hold: 1.2, windup: 0.5, strike: 0.14, recover: 0.6, rest: 0.8,
    reach: 2.1, arc: 0.75, lunge: 6, give: 1, cost: 1, from: 1,
  },
  acolyte: {
    hp: 3, speed: 2.6, size: 0.45, damage: 12, range: 8.5, hold: 5.8, windup: 0.8, strike: 0.1, recover: 0.8, rest: 1.6,
    reach: 0, arc: 0, lunge: 0, give: 1.1, cost: 2.5, from: 2,
  },
  brute: {
    hp: 16, speed: 2, size: 0.85, damage: 26, range: 2.4, hold: 1.7, windup: 0.95, strike: 0.12, recover: 1.2, rest: 0.9,
    reach: 3, arc: Math.PI, lunge: 0, give: 0.22, cost: 6, from: 3,
  },
}
/** The numbers for one particular enemy. Ask this rather than `FOES`, which only knows the ordinary kind. */
export const specOf = (f: Foe): FoeSpec => FOES[f.kind]
export const ORB_SPEED = 6.5
