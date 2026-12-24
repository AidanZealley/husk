import { guarding, heldBy, specOf } from './foes.ts'
import { dist, random, type Vec, wrap } from './math.ts'
import { type Blow, emit, type Foe, type FoeKind, type Run } from './run.ts'
import { toward } from './space.ts'
import type { Tune } from './tune.ts'
import { WEAPONS } from './weapons.ts'

/** Everything that takes health, from either side. */

const SAFE_TIME = 0.8

export function hurtHero(run: Run, from: Vec, damage: number, tune: Tune) {
  const h = run.hero
  if (h.safe > 0 || h.action.kind === 'dead') return false
  const d = toward(from, h) ?? { x: 0, z: 1 }
  h.hp = Math.max(0, h.hp - damage * tune.enemyDamage * h.strength.taken)
  h.safe = SAFE_TIME
  if (h.hp <= 0 || h.action.kind !== 'swing' || !WEAPONS[h.loadout.weapon].steady) {
    h.vx = d.x * 9
    h.vz = d.z * 9
    h.buffer = null
    h.action = h.hp > 0 ? { kind: 'hurt', t: 0 } : { kind: 'dead', t: 0 }
  }
  run.freeze = Math.max(run.freeze, h.hp > 0 ? 0.07 : 0.25)
  emit(run, h.hp > 0 ? { type: 'hurt', x: h.x, z: h.z, dx: d.x, dz: d.z } : { type: 'dead', x: h.x, z: h.z })
  return true
}

/** Blows heavy enough to knock a shield aside. */
const BREAKS_GUARD: Blow[] = ['slam', 'heave', 'blast', 'burst']
/** The most damage a shield soaks up entirely. Half of any stronger blow gets through: a piercing shot, or the far end of a staff. */
const SOAKS = 1.5
/** How long an enemy whose guard was broken stays helpless. */
const BROKEN = 2.2
/** How long the death of a choir stuns everyone it was singing to. */
const SILENCED = 1.2

/** `power` is what gear multiplies the damage by. A shield doesn't care for it, so tempering never changes which blows get through. */
export function hurtFoe(run: Run, f: Foe, dir: Vec, damage: number, push: number, stop: number, blow: Blow, power = 1) {
  const spec = specOf(f)
  const at = { id: f.id, x: f.x, z: f.z, dx: dir.x, dz: dir.z, foe: f.kind, blow }
  const shielded = guarding(f) && Math.abs(wrap(Math.atan2(-dir.x, -dir.z) - f.facing)) < spec.guard
  if (shielded && !BREAKS_GUARD.includes(blow)) {
    f.vx += dir.x * push * 0.12
    f.vz += dir.z * push * 0.12
    run.freeze = Math.max(run.freeze, stop * 0.6)
    emit(run, { type: 'block', ...at })
    if (damage > SOAKS) {
      f.hp -= (damage * power) / 2
      f.flash = 0.09
      if (f.hp <= 0) slay(run, f, at, stop)
    }
    return
  }
  // At no health and still here, its fuse is burning. It can be knocked about but not put out.
  const lit = f.hp <= 0
  const held = heldBy(run, f)
  f.hp = Math.max(0, f.hp - damage * power * (held ? 0.5 : 1))
  f.flash = 0.09
  f.vx = dir.x * push * spec.give
  f.vz = dir.z * push * spec.give
  run.freeze = Math.max(run.freeze, stop)
  if (f.hp <= 0 && !spec.blast) {
    slay(run, f, at, stop)
    return
  }
  emit(run, { type: 'hit', ...at })
  if (shielded) {
    f.action = { kind: 'daze', t: 0, time: BROKEN }
    emit(run, { type: 'break', ...at })
  } else if (f.hp > 0) {
    if (spec.give > 0.3 && !held && f.action.kind !== 'daze') f.action = { kind: 'stagger', t: 0 }
  } else if (!lit) {
    f.action = { kind: 'windup', t: 0 }
    emit(run, { type: 'windup', x: f.x, z: f.z, foe: f.kind })
  }
}

function slay(run: Run, f: Foe, at: Vec & { id: number; dx: number; dz: number; foe: FoeKind; blow: Blow }, stop: number) {
  run.freeze = Math.max(run.freeze, stop * 1.5)
  run.foes = run.foes.filter((o) => o !== f)
  run.kills++
  if (f.kind === 'brute' || f.elite || random(run) < 0.09) run.orbs.push({ id: run.nextId++, x: f.x, z: f.z, t: 0 })
  emit(run, { type: 'kill', ...at })
  for (const o of run.foes)
    if (f.holds?.includes(o.id) && o.hp > 0) {
      o.action = { kind: 'daze', t: 0, time: SILENCED }
      emit(run, { type: 'snap', x: o.x, z: o.z })
    }
}

/** Goes off, hurting everyone near it. Others like it are lit in turn, so they go one after another. */
export function burst(run: Run, f: Foe, tune: Tune) {
  const spec = specOf(f)
  slay(run, f, { id: f.id, x: f.x, z: f.z, dx: 0, dz: 0, foe: f.kind, blow: 'burst' }, 0.04)
  if (dist(f, run.hero) < spec.reach) hurtHero(run, f, spec.damage, tune)
  for (const o of [...run.foes])
    if (o.action.kind !== 'rise' && dist(f, o) < spec.reach + specOf(o).size) hurtFoe(run, o, toward(f, o) ?? { x: 0, z: 1 }, spec.blast, 11, 0, 'burst')
}
