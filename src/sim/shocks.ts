import { ATTACKS, middleOf } from './foes.ts'
import { hurtHero } from './harm.ts'
import { dist, random, type Vec, wrap } from './math.ts'
import { emit, type Foe, type Run, type Shock, STEP } from './run.ts'
import type { Tune } from './tune.ts'

/** Shockwaves: rings that roll out across the floor from where a boss struck it, with gaps to stand in. The only writer of `run.shocks`. */

/** How wide the band is that hurts, in metres, from its front edge back. */
export const BAND = 0.9

/** Starts what an attack that just landed sends out. The first lags behind the blow, so whoever dashed out of that can dash again, and each ring sets off behind the one before, and its gaps are where that one had none. */
export function loose(run: Run, f: Foe) {
  const attack = 'attack' in f.action ? f.action.attack : undefined
  const spec = attack && ATTACKS[attack]
  if (!spec || !spec.shock) return
  const { rings, wait, apart, gaps } = spec.shock
  const turned = random(run) * Math.PI * 2
  for (let i = 0; i < rings; i++) run.shocks.push({ ...middleOf(f), id: run.nextId++, by: f.id, attack, from: spec.reach, r: spec.reach - wait - i * apart, turned: turned + (i * Math.PI) / gaps })
}

/** Whether one is on the floor yet. The later rings of an attack wait inside the blow until it is their turn. */
export const rolls = (s: Shock) => s.r > s.from

/** Whether a point is in line with one of its gaps, and so safe from it however near it is. */
export function inGap({ x, z, turned, attack }: Shock, p: Vec) {
  const { gaps, gap } = ATTACKS[attack].shock!
  const every = (Math.PI * 2) / gaps
  return Math.abs(wrap((Math.atan2(p.x - x, p.z - z) - turned) * gaps)) / gaps < Math.min(gap, every / 2)
}

/** Whether one is over a point right now, give or take a margin. */
export function covers(s: Shock, p: Vec, margin = 0) {
  const d = dist(s, p)
  return rolls(s) && d < s.r + margin && d > Math.max(s.from, s.r - BAND) - margin && !inGap(s, p)
}

/** Rolls them on, and hurts whoever they reach and is not dashing. They end with whoever sent them, so nothing hurts once a boss is beaten. */
export function moveShocks(run: Run, tune: Tune) {
  if (!run.shocks.length) return
  run.shocks = run.shocks.filter((s) => {
    const by = run.foes.find((f) => f.id === s.by)
    const { shock, pierces } = ATTACKS[s.attack]
    if (!by || by.action.kind === 'dying' || !shock) return false
    const waited = !rolls(s)
    s.r += shock.speed * STEP
    if (waited && rolls(s)) emit(run, { type: 'shock', x: s.x, z: s.z, foe: by.kind, attack: s.attack })
    for (const h of run.heroes) if (h.action.kind !== 'dash' && covers(s, h, 0.1)) hurtHero(run, h, s, shock.damage, tune, { pierces })
    return s.r - BAND < shock.far
  })
}
