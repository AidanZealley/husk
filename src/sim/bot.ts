import { type Exit, isEndless, isOpen } from './area.ts'
import { middleOf, specOf, threatens } from './foes.ts'
import { asleep } from './horde.ts'
import { dist, random, type Vec } from './math.ts'
import { type Foe, type Hero, type Input, type Run, stands } from './run.ts'
import { open, sees, steer, walk } from './space.ts'
import { canDescend } from './step.ts'
import { GATHER, GUNS, signatureOf, WEAPONS } from './weapons.ts'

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
      const lane = specOf(f).warn === 'lane'
      // A charge is not over when it sets off, so nobody steps back in front of one.
      const charging = lane && f.action.kind === 'strike'
      if (f.action.kind !== 'windup' && !charging) { judged.delete(f.id); continue }
      if (!threatens(f, h, 0.6) || (!charging && f.action.t < specOf(f).windup * 0.6)) continue
      if (!judged.has(f.id)) judged.set(f.id, random(s) < skill())
      if (!judged.get(f.id)) continue
      const from = middleOf(f)
      const away: Vec = { x: h.x - from.x, z: h.z - from.z }
      const l = Math.hypot(away.x, away.z) || 1
      // Backs away from most things, but steps out of the side of a lane.
      const back = lane ? 0 : 1
      const left = Math.sin(f.facing) * away.z - Math.cos(f.facing) * away.x
      const side = back ? 0.5 : left > 0 ? -1 : 1
      return { ...input, move: { x: (away.x / l) * back + (away.z / l) * side, z: (away.z / l) * back - (away.x / l) * side }, dash: h.dashWait <= 0 }
    }
    return null
  }
}

/** Sixteen ways to run. */
const WAYS = Array.from({ length: 16 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 8), z: Math.cos((i * Math.PI) / 8) }))
/** How far from a place it runs, so that it does not leave a friend behind. */
const WATCH = 9
/** With less health than this it runs from a crowd instead of fighting it, if nobody else is standing. */
export const FAINT = 25

/**
 * Plays for time: runs for whatever is open without going far from `home`, shoots what is far enough off, and strikes only at one or two
 * that are alone. The lower its `skill`, the longer it runs one way before it looks again, and the less often it
 * thinks to dash. Gives nothing when no one is near enough to run from.
 */
export function makeLastOut(s: { rng: number }, skill: () => number) {
  let way = WAYS[0]
  let again = 0
  let dash = false
  return ({ area, time }: Run, h: Hero, home: Vec, foes: Foe[], input: Input): Input | null => {
    const near = foes.filter((f) => dist(f, h) < 8).sort((a, b) => dist(a, h) - dist(b, h))
    if (!near.length) return null
    const [first] = near
    const close = near.filter((f) => dist(f, h) < 3.4).length
    if (close <= 2 && dist(first, h) < 2.6) return Object.assign(input, { aim: first, attack: true })
    // `again` is only ever behind the clock or a moment ahead, and a new run starts its clock afresh.
    if (time >= again || again > time + 1) {
      again = time + 0.08 + (1 - skill()) * 0.45
      dash = random(s) < skill()
      // How crowded it is a stride and three strides that way. Turning back on itself is a waste, and a wall is no way at all.
      const costs = WAYS.map((w) => [1.3, 3.6].reduce((sum, k) => {
        const p = { x: h.x + w.x * k, z: h.z + w.z * k }
        const crowd = open(area, p) ? near.reduce((n, f) => n + 1 / Math.max(0.2, dist(f, p) - specOf(f).size) ** 2, 0) : 9
        return sum + crowd + Math.max(0, dist(p, home) - WATCH)
      }, -0.05 * (w.x * h.vx + w.z * h.vz)))
      way = WAYS[costs.indexOf(Math.min(...costs))]
    }
    input.move = way
    if (!close && h.ammo >= GUNS[h.loadout.gun].cost) Object.assign(input, { aim: first, shoot: true })
    // Out of a ring that is closing, before it has closed.
    else if (close > 2 && dash && h.dashWait <= 0) { input.dash = true; dash = false }
    return input
  }
}

/** How many have to be near for a signature to be worth its price, and how soon after another blow is due it is too late to begin one. */
const MANY = 3
/**
 * Whether to hold on to the button, for a bot that has just cut or is gathering already. It gathers for a crowd, or for someone a cut
 * would not stop, and lets go once it is full, or early when a blow is about to land on it.
 */
export function holds(run: Run, h: Hero, foes: Foe[]) {
  const { action, loadout } = h
  if (action.kind !== 'swing' && action.kind !== 'charge') return false
  const spec = signatureOf(loadout.signature)
  const far = spec.kind === 'drag' ? spec.far[1] : spec.far[1] * 0.8
  const there = foes.filter((f) => dist(f, h) < far && sees(run.area, h, f))
  const soon = there.some((f) => f.action.kind === 'windup' && threatens(f, h, 0.3) && f.action.t > specOf(f).windup * 0.5)
  if (action.kind === 'charge') return action.t < GATHER.full && !(soon && action.t > GATHER.least)
  return !soon && (there.length >= MANY || there.some((f) => f.elite || specOf(f).guard > 0 || specOf(f).hp > 8))
}
/** Whom a signature is best let go at: along whatever goes far, the way most of them are. */
export const heart = (h: Hero, foes: Foe[]): Vec => {
  const near = foes.filter((f) => dist(f, h) < 9)
  const beside = (f: Foe) => near.filter((o) => {
    const [x, z, d] = [f.x - h.x, f.z - h.z, dist(f, h) || 1]
    const [ox, oz] = [o.x - h.x, o.z - h.z]
    return ox * x + oz * z > 0 && Math.abs(ox * z - oz * x) / d < 1.8
  }).length
  return near.reduce<Foe | null>((a, b) => (a && beside(a) >= beside(b) ? a : b), null) ?? h
}

/** A stand-in player. `skill` is the chance it reacts to each attack it could dodge. It goes for the nearest group left. */
export function makeBot(seed: number, skill: number, { direct, dare, who = 0 }: Route = {}) {
  const s = { rng: seed }
  const dodge = makeDodge(s, () => skill)
  const lastOut = makeLastOut(s, () => skill)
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
    const wanted = direct ? area.exits.flatMap((e) => e.needs) : groups.map((_, i) => i)
    const up = (i: number) => groups[i].kind === 'waiting' || groups[i].kind === 'asleep'
    // A boss comes after the crowd it waits behind, and both come after everyone else, because the fight may end in the open way out.
    const last = wanted.flatMap((i) => area.groups[i].after ?? []).concat(wanted.filter((i) => area.groups[i].after !== undefined))
    const first = wanted.filter((i) => up(i) && !last.includes(i))
    // Down in passing, or once there is nothing else to do before the way out opens.
    if (dare && run.pit?.now.kind === 'open' && ((h.hp >= BOLD && walk(area, area.pit!, h) < 14) || !first.length)) return area.pit!
    const next = near(first, (i) => area.groups[i].at) ?? last.find((i) => up(i)) ?? null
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
    // A friend who is down is saved by doing harm, so it fights on, until it is about to fall itself.
    const fallen = run.heroes.find((o) => o !== h && !stands(o))
    if (fallen && h.hp < FAINT && lastOut(run, h, fallen, live, input)) return input
    const caster = live.find((f) => (f.kind === 'acolyte' || f.kind === 'choir') && sees(area, f, h))
    if (!near) {
      // Waits for a dead friend before it starts anything new.
      const to = isEndless(area) || fallen ? null : errand(run)
      if (to && to === area.pit && canDescend(run, h)) input.use = true
      else if (to) input.move = steer(h, to, area, 0.4, Infinity)
      return input
    }
    if (holds(run, h, live)) return { ...input, aim: heart(h, live), hold: true, move: h.action.kind === 'charge' && dist(near, h) > 3 ? steer(h, near, area, 0.4, Infinity) : input.move }
    if (h.action.kind === 'charge') return { ...input, aim: heart(h, live) }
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
