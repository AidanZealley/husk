import type * as THREE from 'three'
import { denOf, lastOf } from '../../sim/area'
import { ATTACKS, ATTACKS_OF, BOSSES, charges, isBare, isBoss, specOf } from '../../sim/foes'
import { asleep } from '../../sim/horde'
import { type Vec, wrap } from '../../sim/math'
import type { AttackId, BossKind, Foe, Run } from '../../sim/run'
import type { Beating, CrowdMoment, Stirring } from '../crowd'
import { beatOf, beatsIn, blowsBetween } from '../kit/heart'
import { clamp01, smooth } from '../rig'
import { type Beat, Figure, type Posed, playTrack } from './figure'
import { SHOWN } from './index'

/**
 * Draws the boss of a run, if it has one. Its timing is all the simulation's: a pose is looked up by how far through its state it is, so a blow
 * lands on the frame that hurts. What came before is carried in as an offset that fades out, as it is for every enemy. How each boss looks and moves
 * is all in its `Look`.
 */

const FADE = 0.25
/** When its body starts to burn away as it falls, and how long after it is gone from the run the last of it takes. */
const BURNS = 1.3
const EMBERS = 0.45
/** How often sparks come off it in its second stage. */
const SEETHES = 0.12
/** How far in front of where it lay one that stays is found by somebody who comes back. */
const AWAY = 5
const endOf = (track: Beat<never>[]) => track[track.length - 1][0]
/** A pose, by the names its own look has for things. */
type Pose = Posed & Record<string, number>

export class BossView {
  private figure: Figure<Pose>
  /** What is remembered between frames, about one boss in one run. */
  private run: Run | null = null
  private of: Foe | null = null
  private doing = ''
  private carry: Pose
  private want: Pose
  private fade = 0
  private cycle = 0
  private flash = 0
  private seethed = 0
  /** Since it woke, in seconds. */
  private woke = Infinity
  /** The instant its heart was last listened to, and how many beats it had made. Counted, because it quickens in the middle of one. */
  private heard = 0
  private beats = 0
  /** How much of it has burned away, from 0 to 1. */
  private burnt = 0

  constructor(scene: THREE.Scene, private kind: BossKind, private tell: (m: CrowdMoment | Beating | Stirring) => void) {
    this.figure = new Figure<Pose>(SHOWN[kind]).addTo(scene)
    this.carry = { ...this.figure.look.rest }
    this.want = { ...this.figure.look.rest }
    // In view for the first frame, which compiles every shader.
    this.figure.place(0, 0, 0)
  }

  draw(run: Run, time: number, dt: number, warning: number, shows: (f: Foe) => boolean) {
    const { figure } = this
    const { stays } = figure.look
    const f = run.foes.find((o) => o.kind === this.kind && shows(o))
    if (run !== this.run || (f && this.of && f.id !== this.of.id)) Object.assign(this, { run, of: null, doing: '', burnt: 0, flash: 0, woke: Infinity })
    if (f) this.of = f
    else if (stays) {
      const lies = this.lies(run)
      figure.show(!!lies)
      if (lies) this.rest(lies)
      return
    }
    // Gone from the run, and the last of it is still burning.
    else if (this.of && this.burnt > 0) {
      this.burnt += dt / EMBERS
      if (this.burnt >= 1) this.of = null
    } else this.of = null
    figure.show(!!this.of)
    if (!this.of) return
    if (f) this.pose(f, run, time, f.held > 0 ? 0 : dt, warning)
    else this.stand(this.of, time)
  }

  /** Where one that stays is lying dead: where it fell, or near its den for somebody who was not there. */
  private lies(run: Run): (Vec & { facing: number }) | null {
    if (this.of) return this.of
    const den = denOf(run.area)
    if (!den || run.groups[lastOf(run.area).at(-1)!]?.kind !== 'clear') return null
    return { x: den.x + Math.sin(den.facing) * AWAY, z: den.z + Math.cos(den.facing) * AWAY, facing: den.facing }
  }
  private rest({ x, z, facing }: Vec & { facing: number }) {
    const { figure } = this
    playTrack(figure.look.fall, Infinity, figure.now)
    figure.lights.uBright.value = 0.95
    figure.lights.uGone.value = 0
    figure.place(x, z, facing)
  }

  private pose(f: Foe, run: Run, time: number, dt: number, warning: number) {
    const { want, figure } = this
    const { look } = figure
    const { kind, t } = f.action
    const attack = 'attack' in f.action ? f.action.attack : undefined
    const track = attack && look.attacks[attack]
    const spec = specOf(f)
    const speed = Math.hypot(f.vx, f.vz)
    const sleeps = asleep(run, f)
    const runs = charges(spec)
    const stage = f.stage ?? 1
    if (sleeps) this.woke = 0
    else {
      if (!this.woke) this.tell({ type: 'stirs', foe: this.kind, x: f.x, z: f.z })
      this.woke += dt || 1e-9
    }

    if (kind === 'windup' && track) playTrack(track, Math.min(1, t / (spec.windup * warning)) * spec.windup, want)
    else if (kind === 'strike' && track) {
      playTrack(track, spec.windup + t, want)
      if (runs) {
        this.step((speed * dt * 0.88) / (look.stride * look.size), f)
        look.gallop?.(want, this.cycle, t)
      }
    } else if (kind === 'stuck' && track && runs) {
      playTrack(track, spec.windup + spec.strike + Math.min(0.55, t * 1.6), want)
      look.dazed?.(want, time)
    } else if (kind === 'stuck' && track) playTrack(track, spec.windup + spec.strike + t, want)
    else if (kind === 'recover' && track) playTrack(track, endOf(track as Beat<never>[]) - spec.recover + t, want)
    else if (kind === 'dying') playTrack(look.fall, t, want)
    else if (!sleeps && look.wakes && this.woke < endOf(look.wakes as Beat<never>[])) playTrack(look.wakes, this.woke, want)
    else {
      Object.assign(want, (stage === 2 && look.rage) || look.rest)
      this.step(speed * dt / (look.stride * look.size), f)
      if (!sleeps) look.walk(want, { time, cycle: this.cycle, amount: spec.speed ? Math.min(1, speed / (spec.speed * 0.7)) : 0 })
      // Its lights are out until it wakes.
      else look.sleeps(want)
    }
    // The head stays on its hero for as long as the body can bear it.
    const hero = run.heroes[f.quarry]
    const gaze = look.gaze[kind === 'move' ? 0 : 1]
    if (!sleeps && kind !== 'dying') want.look += Math.max(-0.7, Math.min(0.7, wrap(Math.atan2(hero.x - f.x, hero.z - f.z) - f.facing))) * gaze * (kind === 'stuck' ? 0.25 : 1)

    const doing = `${kind} ${attack ?? ''}`
    // An attack is one track from its warning to the end, so only a new one has to be faded into.
    const flows = attack && this.doing.endsWith(` ${attack}`) && kind !== 'windup' && !(runs && kind !== 'strike')
    if (this.doing && doing !== this.doing && !flows) {
      for (const n in want) this.carry[n] = figure.now[n] - want[n]
      this.fade = FADE
    }
    const say = (type: 'felled' | 'loosed' | 'seethe') => this.tell({ type, foe: this.kind, x: f.x, z: f.z, dx: 0, dz: 0 })
    if (doing !== this.doing && kind === 'dying') say('felled')
    else if (this.doing.startsWith('stuck') && kind !== 'stuck') say('loosed')
    this.doing = doing
    this.fade = Math.max(0, this.fade - dt)
    const left = smooth(this.fade / FADE)
    for (const n in want) figure.now[n] = want[n] + this.carry[n] * left
    look.always?.(figure.now, stage, this.beat(f, time, dt, sleeps))
    if (look.seethes && stage === 2 && kind !== 'dying' && dt) {
      this.seethed += dt
      if (this.seethed > SEETHES) { this.seethed = 0; say('seethe') }
    }

    this.burnt = kind === 'dying' && !look.stays ? clamp01((t - BURNS) / 0.6) * 0.5 : 0
    this.flash = f.flash > 0 ? 1 : this.flash * Math.exp(-dt * 12)
    this.stand(f, time, f.held > 0 && f.flash > 0 ? 1 : 0)
  }

  /** How strongly its heart beats just now, which is told as it is seen: slowly, then fast once it is loose, faster still while it is bare, and as it dies slower and slower. */
  private beat(f: Foe, time: number, dt: number, sleeps: boolean) {
    const { heart } = this.figure.look
    const since = time - this.heard
    this.heard = time
    if (!heart || sleeps || !dt) return 0
    const bare = f.action.kind !== 'dying' && isBare(f)
    const tell = (power: number) => this.tell({ type: 'beat', x: f.x, z: f.z, power, ...(bare && { bare }) })
    if (f.action.kind === 'dying') {
      const { t } = f.action
      if (heart.some((at) => t >= at && t - dt < at)) tell(1.6)
      return heart.reduce((sum, at) => sum + Math.exp(-(((t - at) / 0.09) ** 2)), 0)
    }
    const before = this.beats
    if (since < 0.5) this.beats += beatsIn(since, bare ? 'bare' : f.stage === 2 ? 'fast' : 'slow')
    for (const power of blowsBetween(before, this.beats)) tell(power)
    return beatOf(this.beats)
  }

  private stand(f: Foe, time: number, shudder = 0) {
    const { figure } = this
    const by = Math.sin(time * 120) * 0.05 * shudder
    figure.place(f.x + by, f.z - by, f.facing)
    figure.lights.uBright.value = 0.95 + this.flash * 1.6
    figure.lights.uGone.value = this.burnt
  }

  /** Moves its feet on, and says when one lands. */
  private step(by: number, f: Foe) {
    const before = Math.floor(this.cycle * 2)
    this.cycle += by
    if (Math.floor(this.cycle * 2) !== before) this.tell({ type: 'step', foe: this.kind, x: f.x, z: f.z, dx: 0, dz: 0 })
  }
}

/** How far the longest attack of a boss is from the simulation's timing, in seconds, for `tools/doorkeeper.mjs` to warn of. */
export const drift = (kind: BossKind) => Math.max(...(ATTACKS_OF[kind] as AttackId[]).map((id) => {
  const { windup, strike, sticks, recover } = ATTACKS[id]
  const track = SHOWN[kind].attacks[id]
  return track ? Math.abs(endOf(track as Beat<never>[]) - windup - strike - sticks - recover) : Infinity
}))

/** How hard the fires around it are blown down, from 0 to 1, as it goes into its second stage. Worked out from the run, so nobody has to remember it. */
export function gustOf(run: Run) {
  const boss = run.foes.find(isBoss)
  if (!boss || !('attack' in boss.action)) return 0
  const { breaks } = BOSSES[boss.kind]
  const { attack, kind, t } = boss.action
  if (attack !== breaks || kind === 'windup') return 0
  const since = (kind === 'strike' ? 0 : ATTACKS[breaks].strike) + t
  return Math.min(1, since * 14) * Math.exp(-since * 1.8)
}
