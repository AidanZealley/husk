import { type Exit, isEndless, isOpen } from './area.ts'
import { specOf, threatens } from './foes.ts'
import { asleep } from './horde.ts'
import { dist, random, type Vec } from './math.ts'
import { type Foe, type Hero, type Input, isDown, type Run } from './run.ts'
import { sees, steer, walk } from './space.ts'
import { canDescend, REACH_OUT } from './step.ts'
import { GUNS, WEAPONS } from './weapons.ts'

/** Where a bot goes: `direct` is only for the groups that keep the way out shut, and `dare` goes down into a dungeon it passes. `who` is the hero it plays. */
type Route = { direct?: boolean; dare?: boolean; who?: number }
/** With less health than this it looks for camps and orbs first. */
const BOLD = 70

export const still = (aim: Vec): Input => ({ move: { x: 0, z: 0 }, goto: null, aim, attack: false, shoot: false, dash: false })

/** Gets a bot out of the way of attacks. `skill` is the chance it reacts to each one, which is decided once. Gives nothing when there is nothing to dodge. */
export function makeDodge(s: { rng: number }, skill: () => number) {
  const judged = new Map<number, boolean>()
  return (h: Hero, foes: Foe[], input: Input): Input | null => {
    for (const f of foes) {
      if (f.action.kind !== 'windup') { judged.delete(f.id); continue }
      if (!threatens(f, h, 0.6) || f.action.t < specOf(f).windup * 0.6) continue
      if (!judged.has(f.id)) judged.set(f.id, random(s) < skill())
      if (!judged.get(f.id)) continue
      const away: Vec = { x: h.x - f.x, z: h.z - f.z }
      const l = Math.hypot(away.x, away.z) || 1
      // Backs away from most things, but steps out of the side of a lane.
      const back = specOf(f).warn === 'lane' ? 0 : 1
      const left = Math.sin(f.facing) * away.z - Math.cos(f.facing) * away.x
      const side = back ? 0.5 : left > 0 ? -1 : 1
      return { ...input, move: { x: (away.x / l) * back + (away.z / l) * side, z: (away.z / l) * back - (away.x / l) * side }, dash: h.dashWait <= 0 }
    }
    return null
  }
}

/** A stand-in player. `skill` is the chance it reacts to each attack it could dodge. It goes for the nearest group left. */
export function makeBot(seed: number, skill: number, { direct, dare, who = 0 }: Route = {}) {
  const s = { rng: seed }
  const dodge = makeDodge(s, () => skill)
  let chosen: Exit | undefined

  /** Where to go when there is no one to fight. In an endless arena it just waits. */
  const errand = (run: Run): Vec | null => {
    const { area, groups, orbs } = run
    const h = run.heroes[who]
    // Always measured to the hero, so that one map answers for every place.
    const near = <T>(all: T[], at: (o: T) => Vec) => all.reduce<T | null>((a, b) => (a !== null && walk(area, at(a), h) <= walk(area, at(b), h) ? a : b), null)
    const orb = h.hp < 70 ? near(orbs.filter((o) => walk(area, o, h) < 25), (o) => o) : null
    if (orb) return orb
    const find = near(run.finds.flatMap((f) => (f.now.kind === 'lying' && walk(area, f.now, h) < 25 ? [f.now] : [])), (f) => f)
    if (find) return find
    const left = groups.some(({ kind }) => kind !== 'clear')
    if (dare && run.pit?.now.kind === 'open' && ((h.hp >= BOLD && walk(area, area.pit!, h) < 14) || !left)) return area.pit!
    const wanted = direct ? area.exits.flatMap((e) => e.needs) : groups.map((_, i) => i)
    const next = near(wanted.filter((i) => groups[i].kind === 'waiting' || groups[i].kind === 'asleep'), (i) => area.groups[i].at)
    if (next !== null) return run.foes.filter((f) => f.group === next).sort((a, b) => dist(a, h) - dist(b, h))[0] ?? area.groups[next].at
    const open = area.exits.filter((e) => isOpen(run, e))
    if (!chosen || !open.includes(chosen)) chosen = open[Math.floor(random(s) * open.length)]
    return chosen?.at ?? null
  }

  return (run: Run): Input => {
    const { area } = run
    const h = run.heroes[who]
    const live = run.foes.filter((f) => f.action.kind !== 'rise' && !asleep(run, f)).sort((a, b) => dist(a, h) - dist(b, h))
    const input = still(live[0] ?? { x: 0, z: 0 })
    const escape = dodge(h, live, input)
    if (escape) return escape
    const near = live[0]
    const fallen = run.heroes.find((o) => o !== h && isDown(o))
    if (fallen) {
      if (dist(fallen, h) > REACH_OUT * 0.7) input.move = steer(h, fallen, area, 0.4, Infinity)
      else input.attack = !!near && dist(near, h) < 2.6
      return input
    }
    const caster = live.find((f) => (f.kind === 'acolyte' || f.kind === 'choir') && sees(area, f, h))
    if (!near) {
      const to = isEndless(area) ? null : errand(run)
      if (to && to === area.pit && canDescend(run, h)) input.use = true
      else if (to) input.move = steer(h, to, area, 0.4, Infinity)
      return input
    }
    const { cost } = GUNS[h.loadout.gun]
    const target = h.ammo < cost ? null : (caster ?? (h.ammo >= Math.max(6, cost) || h.action.kind === 'shoot' ? near : null))
    const { swings } = WEAPONS[h.loadout.weapon]
    const next = h.action.kind === 'swing' ? h.action.n + 1 : h.combo.t > 0 ? h.combo.next : 0
    if (dist(near, h) < 2.6 * swings[next % swings.length].reach) input.attack = true
    // Casters first. Otherwise a gun that is nearly full is worth emptying into whatever is on its way.
    else if (target && dist(target, h) > 2.5 && dist(target, h) < 9 && sees(area, target, h)) { input.aim = target; input.shoot = true }
    else input.move = steer(h, near, area, 0.4, Infinity)
    return input
  }
}
