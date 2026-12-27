/**
 * Somebody sent off their feet: through the air if they went over an edge, then rolling, then lying there, then getting up. One clock runs
 * through all of it, so everything else follows from `t`: how high they are, whether anyone can touch them, and when they are up again.
 * Whoever is knocked over by a body that comes rolling starts at the landing.
 */
export type Thrown = {
  kind: 'thrown'
  t: number
  /** Which way they went, as an angle like `facing`. */
  way: number
  /** Until when they are still over the ground they left, where no wall holds them. */
  free: number
}

/** When they land, and when they have stopped rolling. */
export const [AIR, ROLLED] = [0.42, 0.95]
/** When an enemy begins to get up, and is up. A hero rolls straight on to their feet. */
export const [STIRS, UP, HERO_UP] = [1.6, 2.1, 0.86]
/** How much higher they would go before they fall, if this were a flat line and not a fall. */
const HOP = 2.4

type Doing = { kind: string; t?: number }
export const isAloft = (action: Doing) => action.kind === 'thrown' && action.t! < AIR
/** How high above the floor someone is who left it from `high` above it, `t` seconds ago. */
export const lift = (t: number, high: number) => (t >= AIR ? 0 : (1 - t / AIR) * (high + (HOP * t) / AIR))
