import { specOf } from './foes.ts'
import { dist, random, type Vec, wrap } from './math.ts'
import type { Arena, Input, Run } from './run.ts'
import { steer } from './space.ts'
import { WEAPONS } from './weapons.ts'

/** A stand-in player. `skill` is the chance it reacts to each attack it could dodge. */
export function makeBot(seed: number, skill: number) {
  const s = { rng: seed }
  const judged = new Map<number, boolean>()
  return (run: Run, arena: Arena): Input => {
    const h = run.hero
    const live = run.foes.filter((f) => f.action.kind !== 'rise').sort((a, b) => dist(a, h) - dist(b, h))
    const input: Input = { move: { x: 0, z: 0 }, goto: null, aim: live[0] ?? { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
    for (const f of live) {
      if (f.action.kind !== 'windup') { judged.delete(f.id); continue }
      const spec = specOf(f)
      const near = spec.reach > 0 && dist(f, h) < spec.reach + 0.6 && Math.abs(wrap(Math.atan2(h.x - f.x, h.z - f.z) - f.facing)) < spec.arc + 0.3
      if (!near || f.action.t < spec.windup * 0.6) continue
      if (!judged.has(f.id)) judged.set(f.id, random(s) < skill)
      if (!judged.get(f.id)) continue
      const away: Vec = { x: h.x - f.x, z: h.z - f.z }
      const l = Math.hypot(away.x, away.z) || 1
      input.move = { x: away.x / l + (away.z / l) * 0.5, z: away.z / l - (away.x / l) * 0.5 }
      input.dash = h.dashWait <= 0
      return input
    }
    const near = live[0]
    const caster = live.find((f) => f.kind === 'acolyte')
    if (!near) return input
    const { swings } = WEAPONS[h.loadout.weapon]
    const next = h.action.kind === 'swing' ? h.action.n + 1 : h.combo.t > 0 ? h.combo.next : 0
    if (dist(near, h) < 2.6 * swings[next % swings.length].reach) input.attack = true
    else if (caster && h.ammo >= 1 && dist(caster, h) < 9) { input.aim = caster; input.shoot = true }
    else input.move = steer(h, near, arena, 0.4)
    return input
  }
}
