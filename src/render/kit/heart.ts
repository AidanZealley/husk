/** The heart under the Works, which is light and sound both. This is its only clock: how bright it is, and when it is heard, are read from the same two blows. */

/** Where in a beat its two blows fall, and how strong each is. */
const BLOWS = [{ at: 0.16, power: 1 }, { at: 0.4, power: 0.6 }] as const
/** Beats a second. More than twice as fast once somebody has come for it, and faster still while it lies bare. */
const PACES = { slow: 0.8, fast: 1.9, bare: 2.6 }
/** How many beats go by in so many seconds. */
export const beatsIn = (seconds: number, pace: keyof typeof PACES) => seconds * PACES[pace]

/** How bright it is after so many beats. */
export function beatOf(beats: number) {
  const t = beats % 1
  return BLOWS.reduce((sum, { at, power }) => sum + power * Math.exp(-(((t - at) / 0.07) ** 2)), 0.12)
}
/** Which of its blows were at their brightest between so many beats and so many, by how strong they are. */
export const blowsBetween = (before: number, now: number) =>
  BLOWS.filter(({ at }) => Math.floor(now - at) > Math.floor(before - at)).map(({ power }) => power)
