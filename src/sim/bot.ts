import { doorAt, type Exit, isEndless, isOpen, lastOf } from './area.ts'
import { best } from './casting.ts'
import { canPay, costOf } from './dust.ts'
import { charges, type FoeSpec, isBoss, isGreat, isLit, isWarded, laneTo, middleOf, partsOf, specOf, threatens } from './foes.ts'
import { asleep } from './horde.ts'
import { dist, random, type Vec } from './math.ts'
import { type Aimed, type Foe, type Hero, type Input, type Run, stands } from './run.ts'
import { inPatch, landed } from './patches.ts'
import { burnsAt } from './trios.ts'
import { inGap, rolls, waveOf } from './shocks.ts'
import { open, sees, steer, walk } from './space.ts'
import { canDescend } from './step.ts'
import { defaultTune, type Tune } from './tune.ts'
import { GUNS, signatureOf, WEAPONS } from './weapons.ts'

/** Where a bot goes: `direct` is only for the groups that keep the way out shut, and `dare` goes down into a dungeon it passes, and `spare` leaves the last crowd and the boss behind it alone. `who` is the hero it plays, and `tune` the sliders, if they are not where they start. */
type Route = { direct?: boolean; dare?: boolean; spare?: boolean; who?: number; tune?: Tune; spends?: Spends }
/** With less health than this it looks for camps and orbs first. */
const BOLD = 70

export const still = (aim: Vec): Input => ({ move: { x: 0, z: 0 }, goto: null, aim, attack: false, shoot: false, dash: false })

/** How long before a shockwave reaches it a bot dashes, in seconds. */
const THROUGH = 0.2

/** Gets a bot out of the way of attacks. `skill` is the chance it reacts to each one, which is decided once. Gives nothing when there is nothing to dodge. */
export function makeDodge(rng: { rng: number }, skill: () => number) {
  const judged = new Map<number, boolean>()
  return (h: Hero, foes: Foe[], input: Input, run: Pick<Run, 'shocks' | 'patches' | 'foes' | 'groups'> = { shocks: [], patches: [], foes: [], groups: [] }): Input | null => {
    const { shocks, patches } = run
    // Through a shockwave, not away from it, unless one of its gaps is coming.
    for (const s of shocks) {
      const off = dist(s, h) - s.r
      if (!rolls(s) || off < -0.5 || off > waveOf(s).speed * THROUGH || inGap(s, h)) continue
      if (!judged.has(s.id)) judged.set(s.id, random(rng) < skill())
      if (judged.get(s.id) && h.dashWait <= 0) return { ...input, attack: false, move: { x: s.x - h.x, z: s.z - h.z }, dash: true }
    }
    for (const f of foes) {
      const lane = specOf(f).warn === 'lane'
      // A charge is not over when it sets off, so nobody steps back in front of one.
      const charging = charges(specOf(f)) && f.action.kind === 'strike'
      const landing = charging || (isBoss(f) && f.action.kind === 'strike')
      // Too early to tell, and in a chain each attack is judged afresh.
      if (!landing && (f.action.kind !== 'windup' || f.action.t < specOf(f).windup * 0.6)) { judged.delete(f.id); continue }
      // Between two lines it has to make do with less.
      if (!threatens(f, h, specOf(f).lanes.length > 1 ? 0.35 : 0.6)) {
        // Clear of a boss, it lets the blow land before it goes back in.
        if (isBoss(f) && judged.get(f.id) && threatens(f, h, 1.6)) return input
        continue
      }
      if (!judged.has(f.id)) judged.set(f.id, random(rng) < skill())
      if (!judged.get(f.id)) continue
      const from = middleOf(f)
      const away: Vec = { x: h.x - from.x, z: h.z - from.z }
      const l = Math.hypot(away.x, away.z) || 1
      const { hole, reach, lanes } = specOf(f)
      // Backs away from most things, or goes in where the middle is nearer and safe, but steps out of the side of the lane it is in.
      const back = lane ? 0 : hole && l < (hole + reach) / 2 ? -1 : 1
      const across = lanes.map((way) => laneTo(f, h, way).across).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))
      const side = back ? 0.5 * back : across < 0 ? -1 : 1
      // Between two lines there is less room than a dash covers.
      return { ...input, move: { x: (away.x / l) * back + (away.z / l) * side, z: (away.z / l) * back - (away.x / l) * side }, dash: h.dashWait <= 0 && lanes.length < 2 }
    }
    // Out of whatever lies on the floor or is about to, by the nearest way.
    for (const p of patches) {
      if (!inPatch(p, h, 0.45)) continue
      if (!judged.has(p.id)) judged.set(p.id, random(rng) < skill())
      if (judged.get(p.id)) return { ...input, attack: false, move: dist(p, h) ? { x: h.x - p.x, z: h.z - p.z } : { x: 1, z: 0 }, dash: landed(p) > 0.8 && inPatch(p, h) && h.dashWait <= 0 }
    }
    // Back from a burning link that comes near, on the side it is on already.
    const link = burnsAt(run, h, 0.5)
    if (!link) judged.delete(LINK)
    else if (!judged.has(LINK)) judged.set(LINK, random(rng) < skill())
    if (link && judged.get(LINK)) return { ...input, move: { x: h.x - link.x, z: h.z - link.z } }
    return null
  }
}
/** Stands in for the number of an enemy or a patch, which a link has none of. */
const LINK = -1

/** What to strike an enemy at: the part of a boss that counts for most, from where the hero stands, or simply where anyone else is. `d` is how far off its edge is, as if it were as big as a husk. */
function markOf(f: Foe, h: Hero): Vec & { d: number } {
  if (!isBoss(f)) return { x: f.x, z: f.z, d: dist(f, h) }
  const off = (p: Vec & { r: number }) => dist(p, h) - p.r + EVERYDAY
  const [best] = partsOf(f).filter((p) => p.worth > 0).sort((a, b) => b.worth / (3 + off(b)) - a.worth / (3 + off(a)))
  return { x: best.x, z: best.z, d: off(best) }
}
/** How big whoever a blade was measured against is. */
const EVERYDAY = 1.25

/** The pips it takes to pull the trigger. */
export const shotCost = ({ loadout: { gun } }: Hero) => GUNS[gun].cost

/** How many a spell has to be good for, if none of them is anybody much. */
const WORTH = 4
/** Where a bot casts what it has saved up, or null if it is better kept. It keeps it for a boss, somebody great or a crowd. */
export function mark(run: Run, h: Hero, tune: Tune): Aimed | null {
  const { loadout: { spell }, action } = h
  if (!spell || !canPay(h, costOf(h, 'cast', tune)) || (action.kind !== 'free' && action.kind !== 'swing')) return null
  const found = best(run, h, spell, { x: 0, z: 1 }, -1, tune)
  if (!found || asleep(run, found.foe) || !(isBoss(found.foe) || isGreat(found.foe) || found.struck >= WORTH)) return null
  return { way: { x: found.at.x - h.x, z: found.at.z - h.z }, lean: 0.9 }
}

/** Whoever fights from far off, and so is worth going for first. */
const throws = (s: FoeSpec) => s.casts || !!s.tether || (!!s.leaves && !s.blast)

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
    if (!close && h.ammo >= shotCost(h)) Object.assign(input, { aim: first, shoot: true })
    // Out of a ring that is closing, before it has closed.
    else if (close > 2 && dash && h.dashWait <= 0) { input.dash = true; dash = false }
    return input
  }
}

/** Everyone in the strip a hero would strike by facing one enemy, as wide as a signature is about half way along it. */
const inLine = (h: Hero, f: Foe, foes: Foe[], far: number) => {
  const [x, z, d] = [f.x - h.x, f.z - h.z, dist(f, h) || 1]
  return foes.filter((o) => {
    const [ox, oz] = [o.x - h.x, o.z - h.z]
    const along = (ox * x + oz * z) / d
    return along > 0 && along < far && Math.abs(ox * z - oz * x) / d < 1.8
  }).length
}
/** Whom a heavy attack is best let go at: whoever has the most others in line with them. */
export function heart(run: Run, h: Hero, foes: Foe[]): Foe | null {
  const { far } = signatureOf(h.loadout.signature.id)
  // Neither whoever a choir protects nor what bursts takes any harm from it.
  const near = foes.filter((f) => dist(f, h) < far && !specOf(f).blast && !isWarded(run, f))
  return near.reduce<{ f: Foe; n: number } | null>((best, f) => { const n = inLine(h, f, near, far); return best && best.n >= n ? best : { f, n } }, null)?.f ?? null
}
/** How many a heavy attack has to be good for before it is worth its dust, and how near a boss it is sure to land. */
const [MANY, BESIDE] = [4, 4]
/** What a bot spends its dust on. With `both` it saves up for a spell while there is somebody great to cast it at. */
export type Spends = 'both' | 'heavy' | 'spell' | 'none'

/** Whom to let a heavy attack go at now, or null if the dust is better kept. It is for a crowd, for someone great, and for a blow about to land that nothing lighter would stop. */
export function heavyAt(run: Run, h: Hero, foes: Foe[], tune: Tune): Vec | null {
  const { action, loadout } = h
  const spec = signatureOf(loadout.signature.id)
  if ((action.kind !== 'free' && action.kind !== 'swing') || !canPay(h, costOf(h, 'heavy', tune))) return null
  const there = foes.filter((f) => dist(f, h) < spec.far && sees(run.area, h, f))
  const boss = there.find(isBoss)
  if (boss) { const at = markOf(boss, h); return at.d < BESIDE ? at : null }
  const threat = there.find((f) => f.action.kind === 'windup' && !isLit(f) && !isWarded(run, f) && threatens(f, h, 0.3) && f.action.t > specOf(f).windup * 0.45)
  if (threat) return threat
  const at = heart(run, h, there)
  if (!at) return null
  // One that comes down on a single spot is only for whoever is great.
  const many = spec.kind === 'leap' ? 0 : spec.kind === 'drag' || spec.kind === 'turns' ? there.length : inLine(h, at, there, spec.far)
  const great = there.find((f) => isGreat(f) && !isWarded(run, f) && dist(f, h) < BESIDE)
  if (spec.kind === 'leap' && canPay(h, 0.99)) return great ?? at
  return many >= MANY ? at : great ?? null
}

/** A stand-in player. `skill` is the chance it reacts to each attack it could dodge. It goes for the nearest group left. */
export function makeBot(seed: number, skill: number, { direct, dare, spare, who = 0, tune = defaultTune(), spends = 'both' }: Route = {}) {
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
    const last = lastOf(area)
    const first = wanted.filter((i) => up(i) && !last.includes(i))
    // Down in passing, or once there is nothing else to do before the way out opens.
    if (dare && run.pit?.now.kind === 'open' && ((h.hp >= BOLD && walk(area, area.pit!, h) < 14) || !first.length)) return area.pit!
    const next = near(first, (i) => area.groups[i].at) ?? (spare ? null : last.find((i) => wanted.includes(i) && up(i))) ?? null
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
    const escape = dodge(h, live, input, run)
    if (escape) return escape
    // Nothing harms whoever a choir protects, and no blade harms what bursts, so it only turns to those with nobody else left.
    const near = live.find((f) => !specOf(f).blast && !isWarded(run, f)) ?? live.find((f) => !isLit(f)) ?? live[0]
    // A friend who is down is saved by doing harm, so it fights on, until it is about to fall itself.
    const fallen = run.heroes.find((o) => o !== h && !stands(o))
    if (fallen && h.hp < FAINT && lastOut(run, h, fallen, live, input)) return input
    const caster = live.find((f) => throws(specOf(f)) && sees(area, f, h))
    if (!near) {
      // Waits for a dead friend before it starts anything new.
      const to = isEndless(area) || fallen ? null : errand(run)
      if (to && (to === area.pit ? canDescend(run, h) : doorAt(run, h)?.at === to)) input.use = true
      else if (to) input.move = steer(h, to, area, 0.4, Infinity)
      return input
    }
    const cost = shotCost(h)
    const to = spends === 'both' || spends === 'spell' ? mark(run, h, tune) : null
    if (to) return { ...input, cast: to }
    const saves = spends === 'both' && h.loadout.spell && live.some((f) => f.elite || isBoss(f))
    const at = spends !== 'none' && spends !== 'spell' && !saves ? heavyAt(run, h, live, tune) : null
    if (at) return { ...input, aim: at, heavy: true }
    // One shot into something that bursts is worth most with others around it, and only from out of its reach.
    const bomb = live.find((f) => specOf(f).blast && !isLit(f) && dist(f, h) > specOf(f).reach + 0.8 && sees(area, f, h) && live.some((o) => o !== f && dist(o, f) < specOf(f).reach))
    const target = h.ammo < cost ? null : (bomb ?? caster ?? (h.ammo >= Math.max(6, cost) || h.action.kind === 'shoot' ? near : null))
    const { swings } = WEAPONS[h.loadout.weapon]
    const next = h.action.kind === 'swing' ? h.action.n + 1 : h.combo.t > 0 ? h.combo.next : 0
    const there = markOf(near, h)
    if (there.d < 2.6 * swings[next % swings.length].reach) Object.assign(input, { attack: true, aim: there })
    // Casters first. Otherwise a gun that is nearly full is worth emptying into whatever is on its way.
    else if (target && dist(target, h) > 2.5 && dist(target, h) < 9 && sees(area, target, h)) { input.aim = isBoss(target) ? markOf(target, h) : target; input.shoot = true }
    else input.move = steer(h, there, area, 0.4, Infinity)
    return input
  }
}
