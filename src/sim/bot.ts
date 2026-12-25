import { type Exit, isEndless, isOpen, lastOf } from './area.ts'
import { charges, type FoeSpec, isBoss, isLit, isWarded, laneTo, middleOf, partsOf, specOf, threatens } from './foes.ts'
import { asleep } from './horde.ts'
import { dist, random, type Vec } from './math.ts'
import { type Foe, type Hero, type Input, type Run, stands } from './run.ts'
import { inPatch, landed } from './patches.ts'
import { inGap, rolls, waveOf } from './shocks.ts'
import { open, sees, steer, walk } from './space.ts'
import { canDescend } from './step.ts'
import { cinderAt, gyreAt, lashAt, spellOf } from './spells.ts'
import { GATHER, GUNS, signatureOf, WEAPONS } from './weapons.ts'

/** Where a bot goes: `direct` is only for the groups that keep the way out shut, and `dare` goes down into a dungeon it passes, and `spare` leaves the last crowd and the boss behind it alone. `who` is the hero it plays. */
type Route = { direct?: boolean; dare?: boolean; spare?: boolean; who?: number }
/** With less health than this it looks for camps and orbs first. */
const BOLD = 70

export const still = (aim: Vec): Input => ({ move: { x: 0, z: 0 }, goto: null, aim, attack: false, shoot: false, dash: false })

/** How long before a shockwave reaches it a bot dashes, in seconds. */
const THROUGH = 0.2

/** Gets a bot out of the way of attacks. `skill` is the chance it reacts to each one, which is decided once. Gives nothing when there is nothing to dodge. */
export function makeDodge(rng: { rng: number }, skill: () => number) {
  const judged = new Map<number, boolean>()
  return (h: Hero, foes: Foe[], input: Input, { shocks, patches }: Pick<Run, 'shocks' | 'patches'> = { shocks: [], patches: [] }): Input | null => {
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
      // Until they can dash they walk off with what they have gathered, and only a run is worth letting go for.
      const hold = h.action.kind === 'charge' && signatureOf(h.loadout.signature).kind !== 'through'
      // Between two lines there is less room than a dash covers.
      return { ...input, hold, move: { x: (away.x / l) * back + (away.z / l) * side, z: (away.z / l) * back - (away.x / l) * side }, dash: h.dashWait <= 0 && lanes.length < 2 }
    }
    // Out of whatever lies on the floor or is about to, by the nearest way.
    for (const p of patches) {
      if (!inPatch(p, h, 0.45)) continue
      if (!judged.has(p.id)) judged.set(p.id, random(rng) < skill())
      if (judged.get(p.id)) return { ...input, attack: false, move: dist(p, h) ? { x: h.x - p.x, z: h.z - p.z } : { x: 1, z: 0 }, dash: landed(p) > 0.8 && inPatch(p, h) && h.dashWait <= 0 }
    }
    return null
  }
}

/** What to strike an enemy at: the part of a boss that counts for most, from where the hero stands, or simply where anyone else is. `d` is how far off its edge is, as if it were as big as a husk. */
function markOf(f: Foe, h: Hero): Vec & { d: number } {
  if (!isBoss(f)) return { x: f.x, z: f.z, d: dist(f, h) }
  const off = (p: Vec & { r: number }) => dist(p, h) - p.r + EVERYDAY
  const [best] = partsOf(f).filter((p) => p.worth > 0).sort((a, b) => b.worth / (3 + off(b)) - a.worth / (3 + off(a)))
  return { x: best.x, z: best.z, d: off(best) }
}
/** How big whoever a blade was measured against is. */
const EVERYDAY = 1.25

/** The pips it takes to pull the trigger, if there is one. */
export const shotCost = ({ loadout: { off } }: Hero) => (off.kind === 'gun' ? GUNS[off.gun].cost : Infinity)

/** How many a spell has to be good for. With every pip there is, fewer will do. */
const [WORTH, SPARE] = [3, 8]
/** Where a bot casts what it has, or null if it is not worth the pips. A boss is always worth it, to a spell that does harm. It never holds one to aim, because it knows where it wants it. */
export function mark(run: Run, h: Hero, foes: Foe[]): Vec | null {
  const { loadout: { off }, action } = h
  if (off.kind !== 'spell' || h.ammo < spellOf(off.spell).cost || (action.kind !== 'free' && action.kind !== 'swing')) return null
  // One at a time.
  if (run.strikes.some((s) => s.kind === off.spell && run.heroes[s.by] === h)) return null
  const boss = foes.find(isBoss)
  if (boss && spellOf(off.spell).levels[off.level - 1].damage) {
    const at = markOf(boss, h)
    if (dist(at, h) < spellOf(off.spell).range) return at
  }
  const near = foes.filter((f) => !specOf(f).blast && !isWarded(run, f) && !isBoss(f) && dist(f, h) < spellOf(off.spell).range && sees(run.area, f, h))
  const wide = off.spell === 'lash' ? lashAt(off.level).leap : off.spell === 'gyre' ? gyreAt(off.level).wide * 0.8 : cinderAt(off.level).wide
  const best = near.reduce<{ f: Foe; n: number } | null>((best, f) => { const n = near.filter((o) => dist(o, f) < wide).length; return best && best.n >= n ? best : { f, n } }, null)
  return best && best.n >= (h.ammo >= SPARE && off.spell !== 'gyre' ? WORTH - 1 : WORTH) ? best.f : null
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
/** Whom a signature is best let go at: whoever has the most others in line with them. */
export function heart(run: Run, h: Hero, foes: Foe[]): Foe | null {
  const far = signatureOf(h.loadout.signature).far[1]
  // Neither whoever a choir protects nor what bursts takes any harm from it.
  const near = foes.filter((f) => dist(f, h) < far && !specOf(f).blast && !isWarded(run, f))
  return near.reduce<{ f: Foe; n: number } | null>((best, f) => { const n = inLine(h, f, near, far); return best && best.n >= n ? best : { f, n } }, null)?.f ?? null
}
/** How many a signature has to be good for before it is worth its price, and how near nobody may be for one that has to be stood still for. */
const [MANY, ARM] = [4, 4]
/** How long after it is let go even the slowest has landed, and how near a boss it is sure to. */
const [LANDS, BESIDE] = [0.65, 4]
/**
 * Whether to hold on to the button, for a bot that has just cut or is gathering already. It gathers for a crowd, or for someone cuts
 * would not stop, where there is room to, and lets go when it is full. A run also gets it out of the way of a blow, so that goes early.
 */
export function holds(run: Run, h: Hero, foes: Foe[]) {
  const { action, loadout } = h
  if (action.kind !== 'swing' && action.kind !== 'charge') return false
  const { kind, far } = signatureOf(loadout.signature)
  const threat = foes.some((f) => f.action.kind === 'windup' && threatens(f, h, 0.3) && f.action.t > specOf(f).windup * 0.5)
  if (action.kind === 'charge') return action.t < GATHER.full && !(kind === 'through' && threat && action.t > GATHER.least)
  const there = foes.filter((f) => dist(f, h) < far[1] && sees(run.area, h, f))
  const at = heart(run, h, there)
  // A boss leaves no time for it except while it is stuck.
  const boss = foes.find(isBoss)
  if (boss) return boss.action.kind === 'stuck' && boss.action.time - boss.action.t > GATHER.full + LANDS && dist(boss, h) < BESIDE
  if (threat || !at || (kind !== 'through' && there.some((f) => dist(f, h) < ARM))) return false
  return (kind === 'drag' ? there.length : inLine(h, at, there, far[1])) >= MANY || there.some((f) => dist(f, h) < ARM + 2 && (f.elite || specOf(f).guard > 0))
}

/** A stand-in player. `skill` is the chance it reacts to each attack it could dodge. It goes for the nearest group left. */
export function makeBot(seed: number, skill: number, { direct, dare, spare, who = 0 }: Route = {}) {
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
      if (to && to === area.pit && canDescend(run, h)) input.use = true
      else if (to) input.move = steer(h, to, area, 0.4, Infinity)
      return input
    }
    if (holds(run, h, live)) return { ...input, aim: heart(run, h, live) ?? near, hold: true, move: h.action.kind === 'charge' && dist(near, h) > 3 ? steer(h, near, area, 0.4, Infinity) : input.move }
    if (h.action.kind === 'charge') return { ...input, aim: heart(run, h, live) ?? near }
    const cost = shotCost(h)
    const spot = mark(run, h, live)
    if (spot) return { ...input, aim: spot, cast: true }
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
