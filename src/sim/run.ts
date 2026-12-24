import { type Area, type Exit } from './area.ts'
import type { Grade } from './dungeon.ts'
import type { Vec } from './math.ts'
import { NO_GEAR, type Strength } from './strength.ts'
import type { Tune } from './tune.ts'
import { type GunId, type Loadout, STARTER, type WeaponId } from './weapons.ts'

export const STEP = 1 / 120

export type Input = {
  move: Vec
  /** Click-to-move destination. Used only when `move` is zero. */
  goto: Vec | null
  aim: Vec
  attack: boolean
  shoot: boolean
  dash: boolean
  /** Held to go down into a dungeon. */
  use?: boolean
  /** What the player wants to carry. Taken up as soon as the hero is free. */
  equip?: Loadout
  /** What everything the player owns does for the hero. Taken up at the same moment. */
  strength?: Strength
  /** Stand up again at the start of the area, for trying a whole dive out. Ignored by the living. */
  rise?: boolean
}

export type HeroAction =
  | { kind: 'free' }
  | { kind: 'swing'; n: number; t: number; hit: number[] }
  /** One shot, from raising the gun to being ready for the next. `t` runs from 0 to 1, and it is not live when the gun is empty. */
  | { kind: 'shoot'; t: number; live: boolean }
  | { kind: 'dash'; t: number; dir: Vec }
  | { kind: 'hurt'; t: number }
  | { kind: 'dead'; t: number }

export type Hero = Vec & {
  vx: number
  vz: number
  facing: number
  hp: number
  ammo: number
  loadout: Loadout
  strength: Strength
  action: HeroAction
  /** Seconds of safety left after being hit. */
  safe: number
  dashWait: number
  /** The latest press, held briefly so an early press still counts. */
  buffer: { want: 'dash' | 'attack'; t: number } | null
  /** Which blow of the chain comes next, while the chain is still alive. */
  combo: { next: number; t: number }
}

export type FoeKind = 'husk' | 'acolyte' | 'brute' | 'mite' | 'ram' | 'bulwark' | 'bloat' | 'choir'
export type FoeAction =
  | { kind: 'rise' | 'move' | 'windup' | 'strike' | 'recover' | 'stagger'; t: number }
  /** Helpless for a while: the reward for beating an enemy at its own game. */
  | { kind: 'daze'; t: number; time: number }
export type Foe = Vec & {
  id: number
  /** Which of the area's groups it came with. */
  group: number
  kind: FoeKind
  vx: number
  vz: number
  facing: number
  hp: number
  /** The health it came with. */
  full: number
  flash: number
  /** Time until this foe may attack again. */
  wait: number
  phase: number
  action: FoeAction
  /** Larger, tougher and crowned. */
  elite?: true
  /** The enemies a choir is singing to. Only a choir has this. */
  holds?: number[]
}
export type Shot = Vec & { id: number; vx: number; vz: number; life: number; from: GunId | 'foe'; /** Enemies a shot has already gone through. */ hit?: number[] }
export type Orb = Vec & { id: number; t: number; /** Lying about since the start, so it waits until it is needed. */ rests?: true }

/** Something to pick up. `item` is a name the simulation carries and never reads. */
export type Find = { id: string; item: string; /** Its temper, if it is not as made. */ temper?: number }
export type LyingFind = Find & {
  now:
    /** The group that has it still stands. */
    | { kind: 'guarded' }
    /** On the floor, or for the first moment in the air above it. `t` counts from when it sprang up. */
    | { kind: 'lying'; x: number; z: number; vx: number; vz: number; t: number }
    /** The player has it. */
    | { kind: 'taken' }
}

/** The way down into a dungeon. */
export type Pit = { grade: Grade; now: { kind: 'open'; /** Seconds that going down has been held. */ held: number } | { kind: 'spent' } }

/** What a fight began with. */
export type Fight = Vec & {
  /** The least the hero has had since. */
  hp: number
  ammo: number
  /** Anything with this number or a later one came after it began. */
  from: number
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

/** How a blow lands: a cut, a backhand, a slam from above, a heavy blow that throws the whole body, a thrust, a gun bolt, an explosion, or a bloat bursting. */
export type Blow = 'cut' | 'back' | 'slam' | 'heave' | 'thrust' | 'bolt' | 'blast' | 'burst'

export type RunEvent = Vec &
  (
    /** The press, then the moment the weapon comes through. */
    | { type: 'swing' | 'sweep'; weapon: WeaponId; n: number; facing: number }
    | { type: 'slam' | 'blast'; size: number }
    | { type: 'shot'; gun: GunId; facing: number }
    | { type: 'hit'; id: number; dx: number; dz: number; foe: FoeKind; blow: Blow }
    | { type: 'kill'; id: number; dx: number; dz: number; foe: FoeKind; blow: Blow }
    /** A blow stopped by a shield, and one that knocked it aside. */
    | { type: 'block' | 'break'; id: number; dx: number; dz: number; foe: FoeKind; blow: Blow }
    | { type: 'dash' | 'empty' | 'spark' | 'heal' | 'dead' | 'cast' | 'rise' }
    /** An enemy whose choir just died. */
    | { type: 'snap' }
    /** An elite is on its way. */
    | { type: 'omen' }
    | { type: 'hurt'; dx: number; dz: number }
    | { type: 'windup' | 'strike' | 'crash'; foe: FoeKind }
    | { type: 'wave'; n: number }
    /** A group notices the hero, and the last of a group dies. */
    | { type: 'wake' | 'clear'; group: number }
    | { type: 'leave' | 'descend' }
    /** Something springs from a body, and the hero picks something up. */
    | { type: 'drop'; prize?: true }
    | ({ type: 'find'; prize?: true } & Find)
  )

/** The whole state of a run. `step` is its only writer. */
export type Run = {
  seed: number
  area: Area
  rng: number
  time: number
  /** Remaining freeze on impact. */
  freeze: number
  /** One for each of the area's groups, in the same order. */
  groups: GroupState[]
  /** Null while nobody is after the hero. */
  fight: Fight | null
  pit: Pit | null
  /** The way out that was taken, or down into the dungeon. Nothing happens after that. */
  left: Exit | 'down' | null
  kills: number
  nextId: number
  hero: Hero
  foes: Foe[]
  shots: Shot[]
  orbs: Orb[]
  /** One for each of the area's finds, in the same order. */
  finds: LyingFind[]
  /** Emitted by the last `step` call. */
  events: RunEvent[]
}

export const emit = (run: Run, e: RunEvent) => run.events.push(e)

export function newRun(area: Area, seed: number, tune: Tune, loadout = STARTER, finds: Find[] = []): Run {
  return {
    seed, area, rng: seed, time: 0, freeze: 0, fight: null, pit: null, left: null, kills: 0, nextId: 1,
    groups: area.groups.map((g) => (Array.isArray(g.waves) ? { kind: 'waiting' } : { kind: 'lull', wave: Math.round(tune.startingWave) - 1, t: 1.2 })),
    hero: {
      ...area.start, vx: 0, vz: 0, facing: Math.PI / 4, hp: tune.health, ammo: tune.ammo, loadout, strength: NO_GEAR,
      action: { kind: 'free' }, safe: 0, dashWait: 0, buffer: null, combo: { next: 0, t: 0 },
    },
    foes: [], shots: [], orbs: area.orbs.map((at, i) => ({ ...at, id: -1 - i, t: 0, rests: true })),
    finds: finds.map((f, i) => {
      const { after, at } = area.finds[i]
      return { ...f, now: after === undefined ? { kind: 'lying', ...at, vx: 0, vz: 0, t: 9 } : { kind: 'guarded' } }
    }),
    events: [],
  }
}
