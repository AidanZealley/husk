import type { Vec } from './math.ts'
import type { Tune } from './tune.ts'
import { type GunId, type Loadout, STARTER, type WeaponId } from './weapons.ts'

export const STEP = 1 / 120

export type Arena = {
  radius: number
  /** How far toward the screen's bottom edge the floor extends. */
  front: number
  blockers: { x: number; z: number; r: number }[]
  /** Who lives here, and the first wave each appears in. */
  roster: Partial<Record<FoeKind, number>>
}

export type Input = {
  move: Vec
  /** Click-to-move destination. Used only when `move` is zero. */
  goto: Vec | null
  aim: Vec
  attack: boolean
  shoot: boolean
  dash: boolean
  /** Turn to face `aim` before firing, instead of only when a shot or blow begins. */
  brace?: boolean
  /** What the player wants to carry. Taken up as soon as the hero is free. */
  equip?: Loadout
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
  kind: FoeKind
  vx: number
  vz: number
  facing: number
  hp: number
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
export type Orb = Vec & { id: number; t: number }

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
  )

/** The whole state of a run. `step` is its only writer. */
export type Run = {
  seed: number
  rng: number
  time: number
  /** Remaining freeze on impact. */
  freeze: number
  wave: number
  /** Seconds until the next wave, once the floor is clear. */
  lull: number
  kills: number
  nextId: number
  hero: Hero
  foes: Foe[]
  shots: Shot[]
  orbs: Orb[]
  /** Emitted by the last `step` call. */
  events: RunEvent[]
}

export const emit = (run: Run, e: RunEvent) => run.events.push(e)

export function newRun(seed: number, tune: Tune, loadout = STARTER): Run {
  return {
    seed, rng: seed, time: 0, freeze: 0, wave: Math.round(tune.startingWave) - 1, lull: 1.2, kills: 0, nextId: 1,
    hero: {
      x: 3.1, z: 3.1, vx: 0, vz: 0, facing: Math.PI / 4, hp: tune.health, ammo: tune.ammo, loadout,
      action: { kind: 'free' }, safe: 0, dashWait: 0, buffer: null, combo: { next: 0, t: 0 },
    },
    foes: [], shots: [], orbs: [], events: [],
  }
}
