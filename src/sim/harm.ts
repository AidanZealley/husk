import { specOf } from './foes.ts'
import { random, type Vec } from './math.ts'
import { type Blow, emit, type Foe, type Run } from './run.ts'
import { toward } from './space.ts'
import type { Tune } from './tune.ts'
import { WEAPONS } from './weapons.ts'

/** Everything that takes health, from either side. */

const SAFE_TIME = 0.8

export function hurtHero(run: Run, from: Vec, damage: number, tune: Tune) {
  const h = run.hero
  if (h.safe > 0 || h.action.kind === 'dead') return false
  const d = toward(from, h) ?? { x: 0, z: 1 }
  h.hp = Math.max(0, h.hp - damage * tune.enemyDamage)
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

export function hurtFoe(run: Run, f: Foe, dir: Vec, damage: number, push: number, stop: number, blow: Blow) {
  const spec = specOf(f)
  f.hp -= damage
  f.flash = 0.09
  f.vx = dir.x * push * spec.give
  f.vz = dir.z * push * spec.give
  run.freeze = Math.max(run.freeze, stop)
  const at = { id: f.id, x: f.x, z: f.z, dx: dir.x, dz: dir.z, foe: f.kind, blow }
  if (f.hp > 0) {
    if (spec.give > 0.3) f.action = { kind: 'stagger', t: 0 }
    emit(run, { type: 'hit', ...at })
    return
  }
  run.freeze = Math.max(run.freeze, stop * 1.5)
  run.foes = run.foes.filter((o) => o !== f)
  run.kills++
  if (f.kind === 'brute' || random(run) < 0.09) run.orbs.push({ id: run.nextId++, x: f.x, z: f.z, t: 0 })
  emit(run, { type: 'kill', ...at })
}
