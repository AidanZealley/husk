import { mix, smooth, span } from './rig.ts'

/**
 * The show when the smith makes something, worked out from how long it has gone on and from nothing else. It starts after everything was paid for
 * and handed over, and nothing waits for it, so it can be cut short at any moment. The page, the anvil, the smith's arm and the hero all read it here.
 */
export type Show = {
  /** How often the smith strikes. */
  blows: number
  /** Whether it ends on the hero, who turns round once with it on. */
  worn: boolean
  t: number
}
/** Seconds in which the materials run into their moulds, until the first blow after that, and between two. */
const [POUR, FIRST, BETWEEN] = [0.75, 0.3, 0.5]
/** From the last blow until the hero is seen, and how long they are, by how many blows it took. The last temper has the dark before its light in that time. */
const [CUT, TURN, STAY] = [0.25, [0, 1.2, 1.7, 2.2, 4.2], 0.7]
/** How long before a blow the hammer comes down. */
const FALL = 0.12

/** One for each temper there is above the first. */
export const blowsFor = (temper: number) => temper - 1
export const landsAt = (n: number) => POUR + FIRST + BETWEEN * n
export const heroAt = ({ blows }: Show) => landsAt(blows - 1) + CUT
export const endOf = (show: Show) => (show.worn ? heroAt(show) + TURN[show.blows] : landsAt(show.blows - 1) + STAY)

export function sceneOf(show: Show) {
  const { blows, worn, t } = show
  const all = Array.from({ length: blows }, (_, n) => landsAt(n))
  const landed = all.filter((at) => at <= t)
  const next = all.find((at) => at > t)
  const from = landed.at(-1) ?? 0
  return {
    /** How full the moulds are. */
    poured: span(t, 0.1, POUR),
    landed: landed.length,
    done: next === undefined,
    /** What is left of the heat of the last blow. */
    heat: landed.length ? Math.exp((from - t) * 5) : 0,
    /** How high the hammer is. */
    hammer: next === undefined ? 0.25 * span(t, from, from + 0.4) : t > next - FALL ? (next - t) / FALL : mix(landed.length ? 0 : 0.25, 1, smooth(span(t, from, next - FALL))),
    onHero: worn && t >= heroAt(show),
    /** How far round the hero has turned. */
    turned: smooth(span(t, heroAt(show), endOf(show) - 0.2)),
  }
}
