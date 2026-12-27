import { type Area, type Exit } from './area.ts'
import { FACES, specOf } from './foes.ts'
import type { Grade } from './dungeon.ts'
import { BEGINS } from './dust.ts'
import { dist, type Vec } from './math.ts'
import { contain, HERO_SIZE } from './space.ts'
import { NO_GEAR, type Strength } from './strength.ts'
import type { Tune } from './tune.ts'
import type { SkillLevel } from './skills.ts'
import type { SpellId } from './spells.ts'
import { type Follows, type GunId, type Loadout, type SignatureId, STARTER, type WeaponId } from './weapons.ts'

export const STEP = 1 / 120

/** Where a spell should go: a place, as a cursor has, or only a way, as a stick or a tap has. Then it finds whom it does most to, no further to either side of that way than `lean`, a cosine. */
export type Aimed = { at: Vec } | { way: Vec; lean: number }

export type Input = {
  move: Vec
  /** Click-to-move destination. Used only when `move` is zero. */
  goto: Vec | null
  aim: Vec
  /** The button went down since the last step, which is one cut. */
  attack: boolean
  /** A heavy attack was asked for since the last step. It goes where `aim` is. */
  heavy?: boolean
  /** One is being aimed. The hero turns to `aim`, walks slowly and draws back for it, if they have the dust. */
  readies?: boolean
  /** The gun's button is down, and it goes on firing. */
  shoot: boolean
  /** The gun is pointed at `aim`, whether it fires or not. The hero turns to it and keeps running the way they were. */
  points?: boolean
  /** The spell's button went down since the last step. One press is one spell, and there is nothing to hold. */
  cast?: Aimed
  dash: boolean
  /** Held to go down into a dungeon. */
  use?: boolean
  /** What the player wants to carry. Taken up as soon as the hero is free. */
  equip?: Loadout
  /** What everything the player owns does for the hero. Taken up at the same moment. */
  strength?: Strength
  /** Stand up again at the start of the area, for bots that measure. Ignored by the living. */
  rise?: boolean
}

export type HeroAction =
  | { kind: 'free' }
  | { kind: 'swing'; n: number; t: number; hit: number[] }
  /** The heavy attack of what is in hand, `t` seconds after the press. It is paid for already. */
  | { kind: 'signature'; signature: SignatureId; level: SkillLevel; /** Where a leap comes down. */ to?: Vec; t: number }
  /** One shot, from raising the gun to being ready for the next. `t` runs from 0 to 1, and it is not live when the gun is empty. */
  | { kind: 'shoot'; gun: GunId; t: number; live: boolean }
  /** Casting a spell at a spot, `t` seconds after the press. It is paid for as it leaves the hand. */
  | { kind: 'cast'; spell: SpellId; level: SkillLevel; at: Vec; t: number }
  | { kind: 'dash'; t: number; dir: Vec }
  | { kind: 'hurt'; t: number }
  /** On the floor for `t` seconds, while the others do harm to save them: `done` so far, of the `need` that gets them up. */
  | { kind: 'down'; t: number; done: number; need: number }
  /** Out of the run for `t` seconds. */
  | { kind: 'dead'; t: number }

export type Hero = Vec & {
  vx: number
  vz: number
  facing: number
  hp: number
  ammo: number
  /** What pays for heavy attacks and spells, as a share of a full bar. See `dust.ts`. */
  dust: number
  loadout: Loadout
  strength: Strength
  action: HeroAction
  /** Whether their gun is out and pointed, without firing. Only while they are free. */
  points: boolean
  /** Where they are aiming a heavy attack, which has not begun and costs nothing yet, or null. Only while they are free. */
  readies: Vec | null
  /** Seconds of hit pause left for this hero alone. */
  held: number
  /** Whether finds come to them. A hero who does not gather leaves them for the others. */
  gathers: boolean
  /** Seconds of safety left after being hit. */
  safe: number
  dashWait: number
  /** The latest press, held briefly so an early press still counts. */
  buffer: { want: 'dash' | 'attack' | 'heavy'; t: number } | { want: 'cast'; t: number; to: Aimed } | null
  /** Which blow of the chain comes next, while the chain is still alive. */
  combo: { next: number; t: number }
}

/** The parts there are to play in a fight, by the names of those who play them in the Crypt. */
export type Role = 'husk' | 'acolyte' | 'brute' | 'mite' | 'ram' | 'bulwark' | 'bloat' | 'choir'
/** Who lives in the Overgrown Works. */
export type WorksKind = 'briarling' | 'owl' | 'bear' | 'wasp' | 'boar' | 'tortoise' | 'toad' | 'doe' | 'hound'
export type CommonKind = Role | WorksKind
export type BossKind = 'doorkeeper' | 'stag'
/** Everyone who is drawn from a design of their own in `render/foes/`. A dummy stands in the yard of a camp to be struck, and never strikes. */
export type BodyKind = CommonKind | 'dummy'
export type FoeKind = BodyKind | BossKind
/** What a boss can do with its door, how it breaks it, and what it can do after that. Everyone else has one attack, so theirs needs no name. */
export type AttacksOf = {
  doorkeeper: 'knock' | 'charge' | 'wedge' | 'stomp' | 'sweep' | 'shatter' | 'stamp' | 'cleave' | 'backhand' | 'quake' | 'gore'
  stag: 'rake' | 'roots' | 'sprouts' | 'paw' | 'call' | 'uproot' | 'run' | 'rear' | 'toss' | 'kick'
}
export type AttackId = AttacksOf[BossKind]
export type FoeAction =
  | { kind: 'rise' | 'stagger'; t: number }
  /** Free to choose. A boss knows which attack it did `last`. */
  | { kind: 'move'; t: number; last?: AttackId }
  /** `then` is what else a boss will do before it leaves itself open. `again` is the second charge of one that hit nobody with its first. */
  | { kind: 'windup' | 'strike'; t: number; attack?: AttackId; then?: AttackId[]; again?: true }
  | { kind: 'recover'; t: number; attack?: AttackId }
  /** Caught by its own blow: a door wedged in the floor, or a charge into a wall. Helpless, unguarded, and takes more harm. */
  | { kind: 'stuck'; t: number; time: number; attack?: AttackId }
  /** A boss with no health left. It can neither hurt nor be hurt, and still stands in the way. */
  | { kind: 'dying'; t: number }
  /** Helpless for a while: the reward for beating an enemy at its own game. */
  | { kind: 'daze'; t: number; time: number }
export type Foe = Vec & {
  id: number
  /** Which of the area's groups it came with, or -1 for a dummy. */
  group: number
  kind: FoeKind
  vx: number
  vz: number
  facing: number
  hp: number
  /** The health it came with. */
  full: number
  flash: number
  /** Seconds of hit pause left for this enemy alone. */
  held: number
  /** The hero it is after, by their place in the run. */
  quarry: number
  /** Time until this foe may attack again. */
  wait: number
  phase: number
  action: FoeAction
  /** Larger, tougher and crowned. */
  elite?: true
  /** One of three elites that belong together: which three, and what links them. `trios.ts` says what that does. */
  tie?: { id: number; bond: Bond }
  /** 1 while a boss has its door, and 2 once it has broken it. Only a boss has this. */
  stage?: 1 | 2
  /** The enemies a choir is singing to: one great one, or up to three others. Only a choir has this. */
  holds?: number[]
  /** How near something that can burst is to being lit, from 0 to 1, and whether it is getting nearer. Only `smoulder` writes it. */
  heat?: { at: number; rises: boolean }
}
/** What a trio's links do. `shared`: each takes a third of whatever any of them is dealt. `burning`: whoever touches one is hurt. */
export type Bond = 'shared' | 'burning'
export type Shot = Vec & { id: number; vx: number; vz: number; life: number; from: GunId | 'foe'; /** The hero who fired it. */ by?: number; /** Enemies a shot has already gone through. */ hit?: number[] }
/** A shockwave on the floor. `x` and `z` are where it started, `from` how far out, and `r` how far its front edge has come. `turned` is where its first gap is. What it is like is with whoever sent it, `by`, and with their attack if they have several: ask `waveOf`. */
export type Shock = Vec & { id: number; by: number; kind: FoeKind; elite?: true; attack?: AttackId; from: number; r: number; turned: number }
/** Something a blow left on the floor, or that is still on its way there `from` whoever sent it. `t` is its age. What it is like is with whoever left it: ask `leavesOf`. */
export type Patch = Vec & { id: number; kind: FoeKind; elite?: true; from: Vec; t: number }
export type Orb = Vec & { id: number; t: number; /** Lying about since the start, so it waits until it is needed. */ rests?: true }

/** What lives on after the hand that did it, whatever becomes of the hero. `t` is how old it is. */
export type Strike = Vec & { by: number; t: number } & (SignatureStrike | SpellStrike)
/** The part of a signature that does. `hit` is whom it has reached. */
export type SignatureStrike = { signature: SignatureId; level: SkillLevel; facing: number; hit: number[] } & (
  /** The cuts left by running through people. They follow the hero, whose last place is `x`, `z`, until the run is over, and open together later. */
  | { kind: 'cuts' }
  /** Something going out along the floor from `x`, `z`, `gone` metres so far, until it has gone `far`. `as` is which: the attack itself, or what follows it. One that still waits has less than nothing behind it. */
  | { kind: 'front'; as: 'out' | Follows; gone: number; far: number }
  /** The end of it once more by itself, where it was: a tide that comes in again, or a wheel of light that goes round. */
  | { kind: 'again' }
)
/** Someone lightning went through, where they were then, and whom it came from by their place in the path. From the hand, that is -1. */
export type Jump = Vec & { id: number; from: number }
/** A spell at work, at the spot `x`, `z` that was marked for it. */
export type SpellStrike = { level: SkillLevel } & (
  /** Lightning on its way out from `hand`, or on its way back with so many of its path still to go. */
  | { kind: 'lash'; hand: Vec; path: Jump[]; now: { kind: 'out' } | { kind: 'back'; left: number } }
  | { kind: 'gyre' }
  /** Something that comes down there, and then further along the way it faces. */
  | { kind: 'cinder'; facing: number }
)

/** Something to pick up. `item` is a name the simulation carries and never reads. */
export type Find = { id: string; item: string; /** Its temper, if it is not as made. */ temper?: number; /** How much of it there is. Only materials say. */ n?: number }
/** A find and where it comes from: it lies there from the start, or the last of a group drops it. */
export type Placed = Find & { at: Vec; after?: number; /** What a dungeon was fought for, or what a boss leaves now and then. */ prize?: true }
export type LyingFind = Placed & {
  now:
    /** The group that has it still stands. */
    | { kind: 'guarded' }
    /** On the floor, or for the first moment in the air above it. `t` counts from when it sprang up. */
    | { kind: 'lying'; x: number; z: number; vx: number; vz: number; t: number }
    /** The player has it. */
    | { kind: 'taken' }
}

/** The way down into a dungeon. */
export type Pit = { grade: Grade; /** Whether materials wait down there, and not gear. */ stuff: boolean; now: { kind: 'open'; /** Seconds that going down has been held. */ held: number } | { kind: 'spent' } }

/** What a fight began with. */
export type Fight = {
  /** Where each hero stood, and the least they have had since. */
  heroes: (Vec & { hp: number; ammo: number; dust: number })[]
  /** Anything with this number or a later one came after it began. */
  from: number
  /** How many times a hero has gone down in it. */
  falls: number
}

/** How far a group of enemies has got. `wave` counts from 1. */
export type GroupState =
  /** Nobody is there yet, because the hero has not been near. */
  | { kind: 'waiting' }
  /** Its first wave stands where it was placed, and has not noticed anything. */
  | { kind: 'asleep' }
  | { kind: 'awake'; wave: number }
  /** That wave is dead, or there was none, and the next comes in `t` seconds. */
  | { kind: 'lull'; wave: number; t: number }
  | { kind: 'clear' }

/** How a blow lands: a cut, a backhand, a slam from above, a heavy blow that throws the whole body, a thrust, a weapon's signature, whatever of one is not its main blow (`echo`), a gun bolt, an explosion, a bloat bursting, lightning, or a floor on fire. */
export type Blow = 'cut' | 'back' | 'slam' | 'heave' | 'thrust' | 'signature' | 'echo' | 'bolt' | 'blast' | 'burst' | 'zap' | 'burn'

/** The moments of a signature. */
export type Part = 'stop' | 'open' | 'pull' | 'rip' | 'fly' | 'land' | 'ring' | 'tooth' | 'turn' | Follows
/** Who did it, or whom it happened to, by their place in the run. */
type Who = { hero: number }
/** A blow, by a hero or by an enemy that burst. `rich` is one that met a boss where it is hurt most, and `leg` one that met its foreleg. */
type Struck = { id: number; dx: number; dz: number; foe: FoeKind; blow: Blow; hero?: number; rich?: true; leg?: true }

export type RunEvent = Vec &
  (
    /** The press, then the moment the weapon comes through. */
    | ({ type: 'swing' | 'sweep'; weapon: WeaponId; n: number; facing: number } & Who)
    /** The press for a heavy attack. */
    | ({ type: 'signature'; signature: SignatureId; facing: number } & Who)
    /**
     * What comes of it. Clean Line: the run ends (`stop`) and `n` cuts `open`. Undertow: `pull`, then `rip`. Oathwings: `fly`.
     * Upheaval: `land`, then each `tooth`, where `n` counts from 0. `size` is how far to each side it reaches, in metres.
     */
    | ({ type: 'part'; signature: SignatureId; part: Part; n: number; size: number; facing: number } & Who)
    /** An enemy lets go of so much dust, as a share of a full bar, which flies to a hero from where it stood. */
    | ({ type: 'dust'; size: number } & Who)
    /** Their dust has come to be enough for `n` heavy attacks, and for their spell if it says which. */
    | ({ type: 'ready'; n: number; spell?: SpellId } & Who)
    /** Something was asked for that they have too little dust for. */
    | ({ type: 'unready' } & Who)
    /** A spell leaves the hand. */
    | ({ type: 'spell'; spell: SpellId; level: SkillLevel; facing: number } & Who)
    /** Lightning reaches its `n`th here, from as far off as `dx`, `dz` says. */
    | ({ type: 'zap'; dx: number; dz: number; n: number; /** The second of two that run at once. */ fork?: true; /** On its way back, and whose place in the path it has come back to. */ back?: number } & Who)
    /** The lightning leaves someone standing there, unable to move. */
    | ({ type: 'stun' } & Who)
    /** Of a mortar's shell, unless it says which spell. */
    | ({ type: 'slam' | 'blast'; size: number; spell?: SpellId; level?: SkillLevel } & Who)
    | ({ type: 'shot'; gun: GunId; facing: number } & Who)
    | ({ type: 'hit' } & Struck)
    /** `held` is how long the body hangs in its hit pause, since it is no longer in the run to count that itself. */
    | ({ type: 'kill'; held: number } & Struck)
    /** A blow stopped by a shield, and one that knocked it aside. */
    | ({ type: 'block' | 'break' } & Struck)
    /** A blow that did nothing, because a choir protects whoever it struck. */
    | ({ type: 'ward' } & Struck)
    /** Comes with a `hit` that did not stop the attack it landed in. */
    | ({ type: 'resist' } & Struck)
    /** Something that can burst begins to heat up because someone is near, or to cool down because they left. */
    | { type: 'prime' | 'cool'; id: number; foe: FoeKind; /** How hot it is already. */ heat: number }
    /** A blow that fells a hero leaves them `down` or, with nobody to save them, `dead`. `lost` is when nobody did in time, and `up` is back on their feet. */
    | ({ type: 'dash' | 'empty' | 'heal' | 'down' | 'dead' | 'lost' | 'up' } & Who)
    | { type: 'spark' | 'cast' | 'rise' }
    /** An enemy whose choir just died. */
    | { type: 'snap' }
    /** An elite is on its way. */
    | { type: 'omen' }
    | ({ type: 'hurt'; dx: number; dz: number } & Who)
    /** A boss also says which attack it is, and which way it faces. */
    | { type: 'windup' | 'strike' | 'crash'; /** Only something that bursts says which one it is, because its fuse takes over from the sound of its heating. */ id?: number; foe: FoeKind; attack?: AttackId; facing?: number; /** A charge that comes round for one more. */ again?: true }
    /** A shockwave sets off, this far out. */
    | { type: 'shock'; foe: FoeKind; attack?: AttackId; from: number }
    /** What a blow left on the floor begins to hurt, this far around. */
    | { type: 'sprout'; foe: FoeKind; size: number }
    | { type: 'wave'; n: number }
    /** A group notices the hero, and the last of a group dies. */
    | { type: 'wake' | 'clear'; group: number }
    | { type: 'leave' | 'descend' }
    /** Something springs from a body, and a hero picks something up. */
    | { type: 'drop'; prize?: true }
    | ({ type: 'find'; prize?: true } & Find & Who)
  )

/** The whole state of a run. `step` is its only writer. */
export type Run = {
  seed: number
  area: Area
  rng: number
  time: number
  /** What multiplies the damage and the health of its enemies, from the region it is in. It never changes. */
  harder: { damage: number; health: number }
  /** One for each of the area's groups, in the same order. */
  groups: GroupState[]
  /** Null while nobody is after anyone. */
  fight: Fight | null
  pit: Pit | null
  /** The way out that was taken, or down into the dungeon. Nothing happens after that. */
  left: Exit | 'down' | null
  kills: number
  /** How many times someone may still die. Shared by everyone. */
  lives: number
  nextId: number
  /** One input of every step belongs to each, in this order, which never changes. */
  heroes: Hero[]
  foes: Foe[]
  shots: Shot[]
  strikes: Strike[]
  shocks: Shock[]
  patches: Patch[]
  orbs: Orb[]
  finds: LyingFind[]
  /** Emitted by the last `step` call. */
  events: RunEvent[]
}

export const emit = (run: Run, e: RunEvent) => run.events.push(e)

const newHero = (at: Vec, tune: Tune, loadout: Loadout): Hero => ({
  ...at, vx: 0, vz: 0, facing: Math.PI / 4, hp: tune.health, ammo: tune.ammo, dust: BEGINS, loadout, strength: NO_GEAR,
  action: { kind: 'free' }, points: false, readies: null, held: 0, gathers: true, safe: 0, dashWait: 0, buffer: null, combo: { next: 0, t: 0 },
})
/** Adds a hero beside the first. Only before the first step, because every machine has to agree on who is there. */
export function join(run: Run, tune: Tune, loadout = STARTER, more: Partial<Pick<Hero, 'hp' | 'ammo' | 'dust' | 'gathers'>> = {}) {
  const at = { x: run.heroes[0].x - 1.2, z: run.heroes[0].z + 1.2 }
  contain(at, HERO_SIZE, run.area)
  run.heroes.push({ ...newHero(at, tune, loadout), ...more })
  return run
}

/** Brings everyone into a new area as they left the last one. Nobody leaves one while someone is down, but the dead come along and wait on. */
export function carry(run: Run, { lives, heroes }: Run) {
  run.lives = lives
  run.heroes.forEach((h, i) => {
    const { hp, ammo, dust, action } = heroes[i]
    Object.assign(h, { hp, ammo, dust }, action.kind === 'dead' && { action: { ...action } })
  })
  return run
}

/** Whether a hero is on their feet, neither down nor dead. */
export const stands = ({ action }: Hero) => action.kind !== 'down' && action.kind !== 'dead'
/** How long someone who is down can still be saved, or someone dead is still gone. */
export const secondsLeft = ({ action }: Hero, tune: Tune) =>
  action.kind === 'down' ? Math.max(0, tune.secondsDown - action.t) : action.kind === 'dead' ? Math.max(0, tune.secondsDead - action.t) : 0
/** Whether the delve is lost: the last life is gone, or nobody is left standing. */
export const isOver = (run: Run) => run.lives <= 0 || !run.heroes.some(stands)
/** The one nearest to a point, of those that will do. */
export function nearest<T extends Vec>(all: T[], p: Vec, fits: (o: T) => boolean = () => true): T | null {
  let best: T | null = null
  for (const o of all) if (fits(o) && (!best || dist(o, p) < dist(best, p))) best = o
  return best
}

/** The dummies of a camp's yard, which stand there from the start. They are the only enemies where there are any, so each is known by its place in the list. */
const dummiesIn = ({ yard }: Area): Foe[] => (yard?.dummies ?? []).map((at, i) => {
  const { hp } = specOf({ kind: 'dummy' })
  return { ...at, id: i + 1, group: -1, kind: 'dummy', vx: 0, vz: 0, facing: FACES, hp, full: hp, flash: 0, held: 0, quarry: 0, wait: 0, phase: i * 2.1, action: { kind: 'move', t: 0 } }
})

export function newRun(area: Area, seed: number, tune: Tune, loadout = STARTER, finds: Placed[] = []): Run {
  const foes = dummiesIn(area)
  return {
    seed, area, harder: { damage: 1, health: 1 }, rng: seed, time: 0, fight: null, pit: null, left: null, kills: 0, lives: Math.round(tune.lives), nextId: foes.length + 1,
    groups: area.groups.map((g) => (Array.isArray(g.waves) ? { kind: 'waiting' } : { kind: 'lull', wave: Math.round(tune.startingWave) - 1, t: 1.2 })),
    heroes: [newHero(area.start, tune, loadout)],
    foes, shots: [], strikes: [], shocks: [], patches: [], orbs: area.orbs.map((at, i) => ({ ...at, id: -1 - i, t: 0, rests: true })),
    finds: finds.map((f) => ({ ...f, now: f.after === undefined ? { kind: 'lying', ...f.at, vx: 0, vz: 0, t: 9 } : { kind: 'guarded' } })),
    events: [],
  }
}
