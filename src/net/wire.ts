import { ARSENAL, type Arms } from '../render/arms/catalogue.ts'
import { BUILT, KNIGHTS } from '../render/gear/catalogue.ts'
import { LEVELS, type Look } from '../render/gear/look.ts'
import type { Area } from '../sim/area.ts'
import type { Dive, Kept, Spot, Where } from '../sim/dive.ts'
import { GRADES } from '../sim/dungeon.ts'
import { ATTACKS, blowOf, BOSSES, FOES } from '../sim/foes.ts'
import { DIVES } from '../sim/places.ts'
import { REGIONS } from '../sim/regions.ts'
import type { Aimed, Fight, Foe, FoeAction, FoeKind, GroupState, Hero, HeroAction, Input, Jump, LyingFind, Orb, Patch, Pit, Run, RunEvent, Shock, Shot, Strike } from '../sim/run.ts'
import type { Strength } from '../sim/strength.ts'
import { type Tune, type TuneKey, TUNING } from '../sim/tune.ts'
import { SKILL_LEVELS } from '../sim/skills.ts'
import { SPELLS } from '../sim/spells.ts'
import { type Follows, GUNS, type Loadout, SIGNATURES, swordKindOf, WEAPONS } from '../sim/weapons.ts'
import { both, flag, int, key, kinds, list, may, nil, num, one, pair, type Read, shape, text } from './read.ts'

/**
 * What two pages say to each other, and the only way it gets in. Each message says everything its sender owns, so none depends on
 * another. The model is in `docs/online.md`.
 */

export type Seat = 0 | 1
export type Kit = { look: Look; arms: Arms }
/** What was pressed for one step, by the step's number. */
export type Press = [tick: number, input: Input]

/** Whether the game is paused for both, and who said so last. Either may, so each change is numbered and the highest number holds. */
export type Halt = { n: number; on: boolean; by: Seat }

export type Say = {
  /** Later messages have a higher number, whatever order they arrive in. Milliseconds of the sender's own clock will do. */
  n: number
  /** The sender is leaving, and this is the last that will be heard of them. */
  bye: boolean
  build: string
  pause: Halt
  /** Whether somebody is at the keys. If not, the bot plays for them. */
  here: boolean
  kit: Kit
  equip: Loadout
  strength: Strength
  /** Milliseconds their machine takes for a fixed calculation, or 0 if nobody asked. */
  sums: number
  /** The last truth that arrived. */
  heard: number
  /** What was pressed since then, oldest first. */
  presses: Press[]
  /** From whoever leads, while there is a dive. */
  world: World | null
}

/** The truth: everything needed to go on from here. */
export type World = {
  /** Which run this is. A new area is another. */
  made: number
  tick: number
  run: Truth
  /** Whether nothing more will happen in this dive. */
  over: boolean
  dive: Dive
  tune: Tune
  /** The ids of everything found on this dive. */
  taken: string[]
  /** What each hero did in the last step. */
  inputs: [Input, Input]
  /** What happened, by step, since the last truth the other side had. */
  events: [tick: number, event: RunEvent][]
  /** How many steps early the latest press of the other side was, and which step it was for. Null before the first. */
  early: { tick: number; by: number } | null
}
/** A run without what the other side has already. `left` is the exit's place in the area. */
export type Truth = Omit<Run, 'area' | 'events' | 'left'> & { left: number | 'down' | null }

// ------------------------------------------------------------------ limits

/** The most a message may be, as sent and unpacked. Four times the largest seen. */
export const MOST = { sent: 64_000, unpacked: 256_000 }
/** How many presses, and how many steps of events, one message may hold. */
export const PRESSES = 120
export const EVENTS = 120

const far = num(-1e4, 1e4)
const time = num(-1e3, 1e6)
const amount = num(0, 1e6)
const share = num(0, 1)
const tick = int(0, 1e9)
const whole = int(-1e9, 1e9)
const nth = int(0, 1000)
const seat = int(0, 1)
const at = { x: far, z: far }
const vec = shape<{ x: number; z: number }>(at)
const seed = int(-(2 ** 31), 2 ** 31)
const name = text(80)

// ------------------------------------------------------------------ a run

const spell = { spell: key(SPELLS), level: one(...SKILL_LEVELS) }
const { level } = spell
const held = shape<Loadout>({ weapon: key(WEAPONS), gun: key(GUNS), signature: shape({ id: key(SIGNATURES), level }), spell: nil(shape({ id: spell.spell, level })) })
/** Nobody does with a quick sword what takes a heavy one. */
const loadout: Read<Loadout> = (v) => { const l = held(v); if (SIGNATURES[l.signature.id].for !== swordKindOf(l.weapon)) throw new Error('Expected a heavy attack for that sword'); return l }
/** No gear does more than this, so whoever says so is making it up. */
const strength = shape<Strength>({ taken: num(0.00001, 1), weapon: num(1, 1000), gun: num(1, 1000), dashWait: num(0.1, 1), gunOnHurt: num(1, 20) })

const thrown = shape({ t: time, way: far, free: time })
const heroAction = kinds<HeroAction>({
  free: shape({}),
  swing: shape({ breach: may(whole), n: int(0, 20), t: time, hit: list(whole, 500) }),
  signature: shape({ signature: key(SIGNATURES), level, t: time, to: may(vec) }),
  shoot: shape({ gun: key(GUNS), t: time, live: flag }),
  cast: shape({ ...spell, at: vec, t: time }),
  dash: shape({ t: time, dir: vec }),
  hurt: shape({ t: time }),
  thrown,
  down: shape({ t: time, done: amount, need: amount }),
  dead: shape({ t: time }),
})
/** A place, or a way. */
const aimed: Read<Aimed> = (v) => (typeof v === 'object' && v !== null && 'at' in v ? shape({ at: vec })(v) : shape({ way: vec, lean: num(-1, 0.999) })(v))
const buffer: Read<NonNullable<Hero['buffer']>> = (v) => ((v as { want?: unknown } | null)?.want === 'cast' ? shape({ want: one('cast'), t: time, to: aimed })(v) : shape({ want: one('dash', 'attack', 'heavy'), t: time })(v))
const hero = shape<Hero>({
  ...at, vx: far, vz: far, facing: far, hp: num(-1e6, 1e6), ammo: amount, dust: amount, loadout, strength, action: heroAction, points: flag, readies: nil(vec), held: time, gathers: flag, safe: time, dashWait: time,
  buffer: nil(buffer), combo: shape({ next: int(0, 20), t: time }),
})

const attack = key(ATTACKS)
const foeAction = kinds<FoeAction>({
  rise: shape({ t: time }),
  stagger: shape({ t: time }),
  move: shape({ t: time, last: may(attack) }),
  windup: shape({ t: time, attack: may(attack), then: may(list(attack, 9)), again: may(one(true)) }),
  strike: shape({ t: time, attack: may(attack), then: may(list(attack, 9)), again: may(one(true)) }),
  recover: shape({ t: time, attack: may(attack) }),
  stuck: shape({ t: time, time, attack: may(attack) }),
  dying: shape({ t: time }),
  daze: shape({ t: time, time }),
  thrown,
})
const kind: Read<FoeKind> = one(...([...Object.keys(BOSSES), ...Object.keys(FOES)] as FoeKind[]))
const foe = shape<Foe>({
  ...at, id: whole, group: nth, kind, vx: far, vz: far, facing: far, hp: num(-1e6, 1e6), full: amount, flash: time, held: time, quarry: seat, wait: time, phase: far,
  action: foeAction, elite: may(one(true)), tie: may(shape({ id: whole, bond: one('shared', 'burning') })), stage: may(one(1, 2)), holds: may(list(whole, 9)), heat: may(shape({ at: share, rises: flag })),
})
const shot = shape<Shot>({ ...at, id: whole, vx: far, vz: far, life: time, from: one('foe', ...Object.keys(GUNS) as Exclude<Shot['from'], 'foe'>[]), by: may(seat), hit: may(list(whole, 500)) })
const wave = shape<Shock>({ ...at, id: whole, by: whole, kind, elite: may(one(true)), attack: may(attack), from: far, r: far, turned: far })
/** Only from an attack that sends one. */
const shock: Read<Shock> = (v) => { const s = wave(v); if (!blowOf(s).shock) throw new Error('Expected an attack with a shockwave'); return s }
const patchy = shape<Patch>({ ...at, id: whole, kind, elite: may(one(true)), from: vec, t: time })
/** Only from someone who leaves one. */
const patch: Read<Patch> = (v) => { const p = patchy(v); if (!blowOf(p).leaves) throw new Error('Expected somebody who leaves something behind'); return p }
const orb = shape<Orb>({ ...at, id: whole, t: time, rests: may(one(true)) })
type Lashing = Extract<Strike, { kind: 'lash' }>
const FOLLOWS = ['back', 'across', 'behind', 'after'] as const satisfies Follows[]
const signed = { signature: key(SIGNATURES), level, facing: far, hit: list(whole, 500) }
const jump = shape<Jump>({ ...at, id: whole, from: int(-1, 99) })
const lash = shape({ level, hand: vec, path: list(jump, 100), now: kinds<Lashing['now']>({ out: shape({}), back: shape({ left: int(-1, 99) }) }) })
/** Only where each comes from one before it, because it goes back the same way. */
const lashing: typeof lash = (v) => {
  const s = lash(v)
  if (s.path.some((j, i) => j.from >= i) || (s.now.kind === 'back' && s.now.left >= s.path.length)) throw new Error('Expected a path')
  return s
}
const strike = both(
  shape({ ...at, by: seat, t: time }),
  kinds({ cuts: shape(signed), front: shape({ ...signed, as: one('out', ...FOLLOWS), gone: num(-100, 1e6), far: amount }), again: shape(signed), lash: lashing, gyre: shape({ level }), cinder: shape({ level, facing: far }) }),
) as Read<Strike>
const group = kinds<GroupState>({
  waiting: shape({}), asleep: shape({}), clear: shape({}), awake: shape({ wave: nth }), lull: shape({ wave: nth, t: time }),
})
const find = shape<LyingFind>({
  id: name, item: name, temper: may(int(1, 5)), n: may(nth), at: vec, after: may(nth), prize: may(one(true)),
  now: kinds<LyingFind['now']>({ guarded: shape({}), lying: shape({ ...at, vx: far, vz: far, t: time }), taken: shape({}) }),
})
const pit = shape<Pit>({ grade: one(...GRADES), stuff: flag, now: kinds<Pit['now']>({ open: shape({ held: time }), spent: shape({}) }) })
const fight = shape<Fight>({ heroes: list(shape({ ...at, hp: num(-1e6, 1e6), ammo: amount, dust: amount }), 2), from: whole, falls: nth })
const truth = shape<Truth>({
  seed, harder: shape({ damage: num(0, 10), health: num(0, 10) }), rng: seed, time, groups: list(group, 200), fight: nil(fight), pit: nil(pit), left: (v) => (v === 'down' || v === null ? v : nth(v)), broken: list(whole, 400), kills: nth, nextId: whole,
  heroes: list(hero, 2), foes: list(foe, 600), shots: list(shot, 400), strikes: list(strike, 40), shocks: list(shock, 60), patches: list(patch, 200), orbs: list(orb, 400), finds: list(find, 300),
})

// ------------------------------------------------------------------ what happened

/** Everything an event may say, and how to read it. */
const SAYS = {
  material: one('clay', 'wood', 'bone'), ...at, id: (v: unknown) => (typeof v === 'string' ? name(v) : whole(v)), dx: far, dz: far, speed: amount, push: far, foe: kind, blow: one('cut', 'back', 'slam', 'heave', 'thrust', 'signature', 'echo', 'bolt', 'blast', 'burst', 'zap', 'burn'),
  hero: seat, weapon: key(WEAPONS), n: nth, facing: far, signature: key(SIGNATURES), part: one('stop', 'open', 'pull', 'rip', 'fly', 'land', 'ring', 'tooth', 'turn', ...FOLLOWS),
  size: amount, gun: key(GUNS), ...spell, held: time, rich: one(true), leg: one(true), heat: share, attack, again: one(true), fork: one(true), back: nth, from: far, group: nth, prize: one(true), item: name, temper: int(1, 5),
}
const struck = ['id', 'dx', 'dz', 'foe', 'blow'] as const
/** What each kind of event always says. Anything else it says is optional. */
const NEEDS: Record<RunEvent['type'], readonly (keyof typeof SAYS)[]> = {
  swing: ['weapon', 'n', 'facing', 'hero'], sweep: ['weapon', 'n', 'facing', 'hero'],
  signature: ['signature', 'facing', 'hero'], part: ['signature', 'part', 'n', 'size', 'facing', 'hero'],
  dust: ['size', 'hero'], ready: ['n', 'hero'], unready: ['hero'], spell: ['spell', 'level', 'facing', 'hero'], zap: ['dx', 'dz', 'n', 'hero'], stun: ['hero'],
  slam: ['size', 'hero'], blast: ['size', 'hero'], shot: ['gun', 'facing', 'hero'],
  hit: struck, kill: [...struck, 'held'], block: struck, break: struck, ward: struck, resist: struck,
  prime: ['id', 'foe', 'heat'], cool: ['id', 'foe', 'heat'],
  dash: ['hero'], empty: ['hero'], heal: ['hero'], down: ['hero'], dead: ['hero'], up: ['hero'], hurt: ['dx', 'dz', 'hero'],
  spark: [], cast: [], rise: [], snap: [], omen: [], windup: ['foe'], strike: ['foe'], crash: ['foe'], shock: ['foe', 'from'], sprout: ['foe', 'size'],
  wave: ['n'], wake: ['group'], clear: ['group'], leave: [], descend: [], drop: [], smash: ['dx', 'dz', 'speed'], mend: [], fall: ['size'], find: ['id', 'item', 'hero'],
}
const said = shape<Record<string, unknown>>(Object.fromEntries(Object.entries(SAYS).map(([k, read]) => [k, may<unknown>(read)])))
const event: Read<RunEvent> = (v) => {
  const type = key(NEEDS)((v as { type?: unknown } | null)?.type)
  const got = said(v)
  for (const k of ['x', 'z', ...NEEDS[type]]) if (!(k in got)) throw new Error(`Expected ${k} with ${type}`)
  return { type, ...got } as RunEvent
}

// ------------------------------------------------------------------ a dive

// Each browser remembers its own view. It never travels with the twelve updates a second.
const kept = shape<Omit<Kept, 'explored'>>({ at: vec, clear: list(nth, 200), orbs: list(shape({ ...at, rests: may(one(true)) }), 400), lying: list(shape({ ...at, n: nth }), 300) })
const spot = { path: list(name, 40), kept: nil(kept) }
/** Only its shape. Whether there is such a place takes drawing it, and then `isDive` can tell. */
const dive = shape<Dive>({
  id: one(...DIVES), region: key(REGIONS), seed, floor: nth, grade: one(...GRADES), hp: amount, ammo: amount, dust: may(amount), time, kills: nth,
  where: kinds<Where>({ delve: shape(spot), dungeon: shape({ ...spot, above: shape<Spot>(spot) }) }),
})
/** Within what the sliders allow, doubled for two. */
const tune = shape<Tune>(Object.fromEntries(Object.values(TUNING).flatMap((g) => Object.entries(g).map(([k, [, least, most]]) => [k, num(least, most * 3)]))) as Record<TuneKey, Read<number>>)

// ------------------------------------------------------------------ the whole

const input = shape<Input>({ move: vec, goto: nil(vec), aim: vec, attack: flag, heavy: may(flag), readies: may(flag), shoot: flag, points: may(flag), cast: may(aimed), dash: flag, use: may(flag), equip: may(loadout), strength: may(strength), rise: may(flag) })
const built = one(...BUILT, 'bare')
const knight = one(...KNIGHTS, 'bare')
const kit = shape<Kit>({
  look: shape<Look>({ helm: built, chest: built, cloak: built, gloves: knight, legs: knight, boots: knight, level: one(...LEVELS) }),
  arms: shape<Arms>({ weapon: key(ARSENAL.weapon), gun: key(ARSENAL.gun) }),
})
const halt = shape<Halt>({ n: int(0, 1e9), on: flag, by: int(0, 1) as Read<Seat> })
const world = shape<World>({
  made: tick, tick, run: truth, over: flag, dive, tune, taken: list(name, 300), inputs: pair(input, input), events: list(pair(tick, event), 4000), early: nil(shape({ tick, by: whole })),
})
export const readSay = shape<Say>({ n: num(0, 1e15), bye: flag, build: name, pause: halt, here: flag, kit, equip: loadout, strength, sums: num(0, 1e5), heard: int(-1, 1e9), presses: list(pair(tick, input), PRESSES), world: nil(world) })

/** The truth as a run to go on from, or nothing if it is not one of this area. */
export function revive({ left, ...rest }: Truth, area: Area): Run {
  const ok = rest.heroes.length === 2 && rest.groups.length === area.groups.length && rest.foes.every((f) => f.group < area.groups.length)
    && (typeof left !== 'number' || left < area.exits.length) && !!rest.pit === !!area.pit && rest.finds.every((f) => f.after === undefined || f.after < area.groups.length)
    && (!rest.fight || rest.fight.heroes.length === 2)
  if (!ok) throw new Error('Not a run of this area')
  return { ...rest, area, left: typeof left === 'number' ? area.exits[left] : left, events: [] }
}
export function truthOf({ area, left, events: _, ...rest }: Run): Truth {
  return { ...rest, left: left === null || left === 'down' ? left : area.exits.indexOf(left) }
}

// ------------------------------------------------------------------ bytes

/** Four decimals are a tenth of a millimetre, and a third fewer bytes. */
const short = (key: string, v: unknown) => (key === 'explored' ? undefined : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v)
/** What a value is like once it has been sent. Presses are used as they will arrive, so that both sides use the same. */
export const sent = <T>(v: T): T => JSON.parse(JSON.stringify(v, short))

const [RAW, SMALL] = [0, 1]
const through = (bytes: BlobPart, way: ReadableWritablePair<Uint8Array, BufferSource>) => new Blob([bytes]).stream().pipeThrough(way)
const marked = (mark: number, body: Uint8Array) => { const all = new Uint8Array(body.length + 1); all[0] = mark; all.set(body, 1); return all }

export async function pack(say: Say): Promise<Uint8Array> {
  const plain = new TextEncoder().encode(JSON.stringify(say, short))
  return marked(SMALL, new Uint8Array(await new Response(through(plain, new CompressionStream('deflate-raw'))).arrayBuffer()))
}
/** Larger, but ready at once, for the last word of a page that is closing. */
export const packNow = (say: Say) => marked(RAW, new TextEncoder().encode(JSON.stringify(say, short)))

/** What a message says, or null if there is anything wrong with it. */
export async function unpack(bytes: Uint8Array): Promise<Say | null> {
  if (bytes.length > MOST.sent) return null
  try {
    const body = bytes.slice(1)
    if (bytes[0] === RAW) return readSay(JSON.parse(new TextDecoder().decode(body)))
    // Counted as it unpacks, because a small message can hold a very large one.
    const parts: Uint8Array[] = []
    let size = 0
    for await (const part of through(body, new DecompressionStream('deflate-raw')) as unknown as AsyncIterable<Uint8Array>) {
      if ((size += part.length) > MOST.unpacked) return null
      parts.push(part)
    }
    const all = new Uint8Array(size)
    let n = 0
    for (const p of parts) { all.set(p, n); n += p.length }
    return readSay(JSON.parse(new TextDecoder().decode(all)))
  } catch {
    return null
  }
}
