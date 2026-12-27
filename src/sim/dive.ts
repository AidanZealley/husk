import { type Area, isOpen, lastOf } from './area.ts'
import { DUNGEONS, type Grade, GRADES } from './dungeon.ts'
import { asleep } from './horde.ts'
import { PILE, TROVES } from './loot.ts'
import { random, type Vec } from './math.ts'
import { type DiveId, DIVES, floorOf, isLast, placesOf, seedOn, under, wayTo } from './places.ts'
import { FIRST_REGION, type RegionId, REGIONS } from './regions.ts'
import { newRun, type Placed, type Run, stands } from './run.ts'
import { spoilsOf, spoilsOn } from './spoils.ts'
import type { Tune } from './tune.ts'
import type { Loadout } from './weapons.ts'

/** One hero's way down, through one area or several, and perhaps a dungeon. Each area is a run of its own, and this is all that passes between them. */
export type Dive = {
  id: DiveId
  region: RegionId
  seed: number
  /** Which floor of its region they are on, from 0. Each is a zone of its own, and nothing leads back up. */
  floor: number
  /** Of the dungeon there is on this floor. */
  grade: Grade
  where: Where
  hp: number
  ammo: number
  /** The dust they have. One from before it was kept says nothing. */
  dust?: number
  /** Totals so far, from before the run that `enter` makes. */
  time: number
  kills: number
}

/** Where the hero is: on the way down, or in a dungeon that knows where it will let them out again. */
export type Where = ({ kind: 'delve' } & Spot) | ({ kind: 'dungeon'; above: Spot } & Spot)
export type Spot = {
  /** The areas entered so far. The last is this one. */
  path: string[]
  /** How this area was left, or null if the hero has only just come in. */
  kept: Kept | null
}

/** All that is needed to make an area again as it was. The seed gives the rest, and what was taken is known from the finds themselves. */
export type Kept = {
  /** What the page has shown of this place. Older saves have none. */
  explored?: string
  at: Vec
  /** The groups that are beaten, by their place in the area's list. Any other starts afresh. */
  clear: number[]
  orbs: (Vec & { rests?: true })[]
  /** Finds on the floor, by their place in the area's list. */
  lying: (Vec & { n: number })[]
}

/** What says which way a dive goes, before it has begun. */
export type Way = Pick<Dive, 'id' | 'region' | 'seed' | 'floor' | 'grade'>
const startOf = (way: Way): Where => ({ kind: 'delve', path: [placesOf(way).above[0].id], kept: null })
export function begin(id: DiveId, seed: number, tune: Tune, grade: Grade = 'low', region: RegionId = FIRST_REGION, floor = 0): Dive {
  const way: Way = wayTo(id, seed, region, floor, grade)
  return { ...way, where: startOf(way), hp: tune.health, ammo: tune.ammo, time: 0, kills: 0 }
}

export const placeOf = (dive: Dive): Area => {
  const { above, deep } = placesOf(dive)
  return (dive.where.kind === 'dungeon' ? deep : above).find((a) => a.id === dive.where.path.at(-1))!
}

/** A dive that has come as far as its last fight, with everyone else beaten, for trying that one by itself. */
export function atBoss(id: DiveId, seed: number, tune: Tune, region?: RegionId): Dive {
  const dive = begin(id, seed, tune, 'low', region, id === 'delve' ? REGIONS[region ?? FIRST_REGION].floors.length - 1 : 0)
  const area = placesOf(dive).above.find((a) => a.exits.some((e) => !e.to))!
  const boss = lastOf(area).at(-1)!
  // From the door in a room. In a zone, where the start is minutes away, from the middle of its hall, where its crowd was if it had one.
  const at = id === 'rooms' ? area.start : area.groups[area.groups[boss].after ?? boss].at
  const kept: Kept = { at, clear: area.groups.flatMap((_, i) => (i === boss ? [] : [i])), orbs: area.orbs.map((o) => ({ ...o, rests: true })), lying: [] }
  return { ...dive, where: { kind: 'delve', path: [area.id], kept } }
}

/** Leaves a boss nobody has met yet half its health, so that breaking its door is the first thing it does. For trying its second stage by itself. */
export function halve(run: Run) {
  for (const f of run.foes) if (f.stage === 1 && f.hp === f.full && asleep(run, f)) f.hp = f.full / 2
}

/** What the enemies before a boss were carrying, which counts as taken by a dive that starts in front of it. */
export const beforeBoss = (dive: Dive) => {
  const area = placeOf(dive)
  return findsOf(dive)[area.id].filter(({ after }) => after !== undefined && after !== lastOf(area).at(-1))
}

/**
 * Everything one floor of a dive has to find, by area. It depends on the seed, the floor and the grade alone, so loading a dive again gives the same. Each
 * trove of the region is shuffled once and dealt out over the whole dive, so no two finds are the same thing until the trove runs out. The dungeon is dealt
 * last, so its grade never changes what lies above. Materials come after an area's own finds, so those keep their places in the list.
 */
export function findsOf(way: Way): Record<string, Placed[]> {
  const { region, seed, floor, grade } = way
  const own = seedOn(seed, floor)
  const s = { rng: own ^ 0x5eed }
  const { above, deep } = placesOf(way)
  const decks = Object.fromEntries(Object.entries(REGIONS[region].troves).map(([hoard, trove]) => {
    const deck: string[] = [...TROVES[trove]]
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(random(s) * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] }
    return [hoard, deck]
  })) as Record<'set' | 'arms', string[]>
  const deal = (hoard: 'set' | 'arms') => { const item = decks[hoard].shift()!; decks[hoard].push(item); return item }
  const { stuff, splinters } = DUNGEONS[grade]
  return Object.fromEntries([...above, ...deep].map((area) => [area.id, [...area.finds.map(({ hoard, temper, ...place }, n): Placed => {
    const find = { ...place, id: `${seed}:${area.id}:${n}` }
    if (place.prize && stuff && random(s) < 0.5) return { ...find, item: stuff.item, n: stuff.n }
    if (hoard === 'ore') return { ...find, item: 'ore', n: PILE }
    if (hoard === 'splinters') return { ...find, item: hoard, n: splinters }
    const item = deal(hoard)
    const t = temper ? temper[0] + Math.floor(random(s) * (temper[1] - temper[0] + 1)) : 1
    return t > 1 ? { ...find, item, temper: t } : { ...find, item }
  }), ...spoilsOn(area, own).map((f) => ({ ...f, id: `${seed}:${area.id}:${f.prize ? 'prize' : f.item}-${f.after}` }))]]))
}

/** The run for the area a dive has reached, as it was left, without the finds already `taken`. The same dive always gives the same run. */
export function enter(dive: Dive, tune: Tune, loadout?: Loadout, taken: readonly { id: string }[] = []): Run {
  const { region, seed, floor, grade, where: { kind, path, kept }, hp, ammo, dust } = dive
  const area = placeOf(dive)
  const finds = findsOf(dive)
  const has = (f: Placed) => taken.some(({ id }) => id === f.id)
  const run = newRun(area, (seedOn(seed, floor) + (path.length + (kind === 'dungeon' ? 50 : 0)) * 7919) | 0, tune, loadout, finds[area.id])
  const [all, here] = [REGIONS[region].foes, floorOf(dive)]
  run.harder = { damage: all.damage * here.damage, health: all.health * here.health }
  const [hero] = run.heroes
  // One that says nothing of it has only just begun, or was kept before dust was.
  Object.assign(hero, { hp, ammo, dust: dust ?? (kept ? 0 : hero.dust) })
  if (kept) {
    Object.assign(hero, kept.at)
    for (const i of kept.clear) run.groups[i] = { kind: 'clear' }
    run.orbs = kept.orbs.map((o, i) => ({ ...o, id: -1 - i, t: 9 }))
    for (const { n, x, z } of kept.lying) run.finds[n].now = { kind: 'lying', x, z, vx: 0, vz: 0, t: 9 }
  }
  for (const f of run.finds) if (has(f)) f.now = { kind: 'taken' }
  // The way down is used up once its prize is in hand, and there is no coming back up without it.
  if (area.pit) {
    const prizes = finds[placesOf(dive).deep.at(-1)!.id].filter((f) => f.prize)
    run.pit = { grade, stuff: prizes.some((f) => f.n), now: prizes.every(has) ? { kind: 'spent' } : { kind: 'open', held: 0 } }
  }
  return run
}

const totals = (dive: Dive, { heroes, time, kills }: Run, me: number) => ({ hp: heroes[me].hp, ammo: heroes[me].ammo, dust: heroes[me].dust, time: dive.time + time, kills: dive.kills + kills })

/** How an area stands. A fight that is not over counts as not begun, apart from what is dead, eaten or lost for good. */
function keep({ heroes, fight, groups, orbs, finds }: Run, me: number, explored?: string): Kept {
  const { x, z } = (fight?.heroes ?? heroes)[me]
  return {
    at: { x, z }, ...(explored && { explored }),
    clear: groups.flatMap(({ kind }, i) => (kind === 'clear' ? [i] : [])),
    orbs: orbs.filter((o) => !fight || o.id < fight.from).map(({ x, z, rests }) => ({ x, z, ...(rests && { rests }) })),
    lying: finds.flatMap(({ now }, n) => (now.kind === 'lying' ? [{ n, x: now.x, z: now.z }] : [])),
  }
}

/**
 * The dive as it stands in the middle of a run, for when the page is closed. A fight that is not over starts again, where it began, with
 * the least health, ammo and dust the hero has had in it. A dive is one player's, so whoever keeps it says which hero is theirs with `me`. So closing the page never gives anything that playing on would not.
 */
export function mark(dive: Dive, run: Run, tune: Tune, me = 0, explored?: string): Dive {
  const now = { ...dive, ...totals(dive, run, me), ...(run.fight && { dust: run.fight.heroes[me].dust }), where: { ...dive.where, kept: keep(run, me, explored) } }
  // Loading does for the fallen what standing up does.
  if (!stands(run.heroes[me])) return { ...now, hp: tune.health, where: { ...now.where, kept: { ...now.where.kept, at: run.area.start } } }
  const had = run.fight?.heroes[me]
  return had ? { ...now, hp: had.hp, ammo: had.ammo } : now
}

/** Whether the region is beaten: nobody is left who keeps the way home from its last floor shut. A dungeon only leads back up, and only a delve counts: the others are for trying things out. */
export const isBeaten = (dive: Dive, run: Run) => dive.id === 'delve' && dive.where.kind === 'delve' && isLast(dive) && run.area.exits.some((e) => !e.to && isOpen(run, e))

/** Whether this is down in a dungeon, which nobody leaves before its end. */
export const inDungeon = (dive: Dive) => dive.where.kind === 'dungeon'

/** On from a run that was left: to the next area or floor, down into the dungeon or back up out of it. Null once that leads home. */
export function onward(dive: Dive, run: Run, me = 0, explored?: string): Dive | null {
  const { left } = run
  if (!left) return null
  const { where } = dive
  const gone = { ...dive, ...totals(dive, run, me) }
  if (left === 'down') return { ...gone, where: { kind: 'dungeon', path: [placesOf(dive).deep[0].id], kept: null, above: { path: where.path, kept: keep(run, me, explored) } } }
  if (left.deeper) { const way = under(dive); return { ...gone, ...way, where: startOf(way) } }
  if (left.to) return { ...gone, where: { ...where, path: [...where.path, left.to], kept: null } }
  return where.kind === 'dungeon' ? { ...gone, where: { kind: 'delve', ...where.above } } : null
}

// ------------------------------------------------------------------ out of a save

const isVec = (p: Vec) => Number.isFinite(p.x) && Number.isFinite(p.z)
function isSpot({ path, kept }: Spot, places: readonly Area[]) {
  const area = Array.isArray(path) && path.length > 0 && path.every((id) => places.some((a) => a.id === id)) && places.find((a) => a.id === path.at(-1))
  if (!area) return false
  return kept === null || (isVec(kept.at) && kept.clear.every((i) => i in area.groups) && kept.orbs.every(isVec) && kept.lying.every((f) => isVec(f) && f.n < area.finds.length + spoilsOf(area).length))
}

/** Whether something out of a save says which places a dive goes through. */
export const isNamed = ({ id, region, floor, grade, seed }: Way) => DIVES.includes(id) && Object.hasOwn(REGIONS, region) && (id === 'delve' ? floor in REGIONS[region].floors : floor === 0) && GRADES.includes(grade) && Number.isFinite(seed)
/** Whether something out of a save is a dive this build can carry on with. */
export function isDive({ where, hp, ammo, dust = 0, time, kills, ...way }: Dive) {
  // A floor has one dungeon, whatever a save says.
  if (!isNamed(way) || wayTo(way.id, way.seed, way.region, way.floor, way.grade).grade !== way.grade || ![hp, ammo, dust, time, kills].every(Number.isFinite)) return false
  const { above, deep } = placesOf(way)
  return where.kind === 'dungeon' ? isSpot(where, deep) && isSpot(where.above, above) : where.kind === 'delve' && isSpot(where, above)
}
