/** The heart under the Works, which is light and sound both. This is its only clock: how bright it is, and when it is heard, are read from the same two blows. */

/** Where in a beat its two blows fall, and how strong each is. */
const BLOWS = [{ at: 0.16, power: 1 }, { at: 0.4, power: 0.6 }] as const
/** Beats a second. More than twice as fast once somebody has come for it. */
const paceOf = (fast: boolean) => (fast ? 1.9 : 0.8)

/** How bright it is. */
export function beatOf(time: number, fast: boolean) {
  const t = (time * paceOf(fast)) % 1
  return BLOWS.reduce((sum, { at, power }) => sum + power * Math.exp(-(((t - at) / 0.07) ** 2)), 0.12)
}
/** Which of its blows were at their brightest between two instants, by how strong they are. */
export const blowsBetween = (before: number, now: number, fast: boolean) =>
  BLOWS.filter(({ at }) => Math.floor(now * paceOf(fast) - at) > Math.floor(before * paceOf(fast) - at)).map(({ power }) => power)
