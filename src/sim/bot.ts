import { specOf, threatens } from './foes.ts'
import { dist, random, type Vec } from './math.ts'
import type { Arena, Input, Run } from './run.ts'
import { steer } from './space.ts'
import { gunOf, WEAPONS } from './weapons.ts'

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
      if (!threatens(f, h, 0.6) || f.action.t < specOf(f).windup * 0.6) continue
      if (!judged.has(f.id)) judged.set(f.id, random(s) < skill)
      if (!judged.get(f.id)) continue
      const away: Vec = { x: h.x - f.x, z: h.z - f.z }
      const l = Math.hypot(away.x, away.z) || 1
      // Backs away from most things, but steps out of the side of a lane.
      const back = specOf(f).warn === 'lane' ? 0 : 1
      const left = Math.sin(f.facing) * away.z - Math.cos(f.facing) * away.x
      const side = back ? 0.5 : left > 0 ? -1 : 1
      input.move = { x: (away.x / l) * back + (away.z / l) * side, z: (away.z / l) * back - (away.x / l) * side }
      input.dash = h.dashWait <= 0
      return input
    }
    const near = live[0]
    const caster = live.find((f) => f.kind === 'acolyte' || f.kind === 'choir')
    if (!near) return input
    const cost = gunOf(h.loadout)?.cost ?? Infinity
    const target = h.ammo < cost ? null : (caster ?? (h.ammo >= Math.max(6, cost) || h.action.kind === 'shoot' ? near : null))
    const { swings } = WEAPONS[h.loadout.weapon]
    const next = h.action.kind === 'swing' ? h.action.n + 1 : h.combo.t > 0 ? h.combo.next : 0
    if (dist(near, h) < 2.6 * swings[next % swings.length].reach) input.attack = true
    // Casters first. Otherwise a gun that is nearly full is worth emptying into whatever is on its way.
    else if (target && dist(target, h) > 2.5 && dist(target, h) < 9) { input.aim = target; input.shoot = true }
    else input.move = steer(h, near, arena, 0.4)
    return input
  }
}
