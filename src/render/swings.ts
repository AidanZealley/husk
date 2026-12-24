import { WEAPONS, type WeaponId } from '../sim/weapons'
import { clamp01, mix, smooth, span } from './rig'

/**
 * Where the blade points through a swing, in the hero's own space.
 * `az` turns around the body (0 is forward), `el` lifts the tip, `lift` raises the whole body.
 * Timing comes from the simulation's active window, so the blade crosses the target as the hit lands.
 */
export type Blade = { az: number; el: number; lift: number }
const BLADE = [
  { wind: { az: -2.3, el: 0.45 }, end: { az: 1.75, el: -0.3 }, rest: { az: 2.15, el: -0.5 } },
  { wind: { az: 2.5, el: -0.55 }, end: { az: -1.7, el: 0.55 }, rest: { az: -2.1, el: 0.75 } },
  { wind: { az: 0, el: 2.5 }, end: { az: 0, el: -0.42 }, rest: { az: 0, el: -0.34 } },
] as const
const PATHS = { blade: BLADE, hammer: BLADE, polearm: BLADE } satisfies Record<WeaponId, unknown>

export function bladeAt(weapon: WeaponId, n: 0 | 1 | 2, t: number): Blade {
  const p = PATHS[weapon][n]
  const { active: [from, to], blow } = WEAPONS[weapon].swings[n]
  const lift = blow === 'slam' ? Math.sin(Math.PI * clamp01(t / (from + 0.04))) * 0.95 : 0
  if (t < from) {
    // Anticipation: draw back past the start, then hang for a beat.
    const k = smooth(span(t, 0, from * 0.75))
    const over = 1 + 0.08 * k
    return { az: p.wind.az * over, el: mix(p.wind.el * 0.8, p.wind.el, k), lift }
  }
  const strike = 1 - (1 - span(t, from, to)) ** 2.4
  const settle = smooth(span(t, to, 1))
  const [a, b] = settle > 0 ? [p.end, p.rest] : [p.wind, p.end]
  const k = settle > 0 ? settle : strike
  return { az: mix(a.az, b.az, k), el: mix(a.el, b.el, k), lift }
}
