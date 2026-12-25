import { blowOf, canHit, struckAt } from './foes.ts'
import { hurtFoe, hurtHero } from './harm.ts'
import { dist, type Vec } from './math.ts'
import { emit, type Foe, type Patch, type Run, STEP } from './run.ts'
import { open } from './space.ts'
import type { Tune } from './tune.ts'

/**
 * What a blow leaves lying on the floor for a while: thorns, or a cloud. The only writer of `run.patches`. How far along one is, is its age and
 * nothing else: in the air until it has flown, harmful from then on, and gone once it has lasted.
 */

/** What one is like, from whoever left it. */
export const leavesOf = (p: Pick<Patch, 'kind' | 'elite'>) => blowOf(p).leaves!

/** How far one is on its way down, from 0 to 1. */
export const landed = (p: Patch) => { const { flies } = leavesOf(p); return flies ? Math.min(1, p.t / flies) : 1 }

/** Whether a point is where one hurts, or will once it has landed, give or take a margin. */
export const inPatch = (p: Patch, at: Vec, margin = 0) => dist(p, at) < leavesOf(p).size + margin

/** How often a patch harms the side it came from. Heroes are safe for a moment after every hit, and enemies are not. */
const BITES = 0.5
/** How far apart the three of an elite land, as a share of their size. */
const SPREAD = 1.75

/** Leaves one at a place, or an elite three in a row across the way there. */
export function sow(run: Run, f: Foe, at: Vec) {
  const { size } = leavesOf(f)
  for (const off of f.elite && at !== f ? [0, -1, 1] : [0]) {
    const p = { x: at.x + Math.cos(f.facing) * off * size * SPREAD, z: at.z - Math.sin(f.facing) * off * size * SPREAD }
    if (off && !open(run.area, p)) continue
    run.patches.push({ ...p, id: run.nextId++, kind: f.kind, elite: f.elite, from: { x: f.x, z: f.z }, t: 0 })
  }
}

/** Ages them, and hurts whoever is in one that is down and is not dashing through. */
export function movePatches(run: Run, tune: Tune) {
  if (!run.patches.length) return
  run.patches = run.patches.filter((p) => {
    const { flies, lasts, damage, foes, size } = leavesOf(p)
    const was = p.t
    p.t += STEP
    if (p.t < flies) return true
    if (was < flies || !was) emit(run, { type: 'sprout', x: p.x, z: p.z, foe: p.kind, size })
    for (const h of run.heroes) if (h.action.kind !== 'dash' && inPatch(p, h, 0.1)) hurtHero(run, h, p, damage, tune)
    if (foes && Math.floor((p.t - flies) / BITES) > Math.floor((was - flies) / BITES))
      for (const o of [...run.foes]) {
        const on = canHit(o) && struckAt(o, (at, size) => inPatch(p, at, size * 0.5))
        if (on) hurtFoe(run, o, { x: 0, z: 0 }, foes, 0, 0, 'burst', tune, 1, undefined, on)
      }
    return p.t < flies + lasts
  })
}
