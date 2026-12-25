import type * as THREE from 'three'
import { ATTACKS, isBoss, specOf } from '../../sim/foes'
import { asleep } from '../../sim/horde'
import { wrap } from '../../sim/math'
import type { AttackId, Foe, Run } from '../../sim/run'
import type { CrowdMoment } from '../crowd'
import { clamp01, mix, smooth } from '../rig'
import { type Beat, Figure, playTrack, type Stance, STILL } from './figure'
import { SHOWN } from './index'

/**
 * Draws the boss of a run, if it has one. Its timing is all the simulation's: a pose is looked up by how far through its state it is, so a blow
 * lands on the frame that hurts. What came before is carried in as an offset that fades out, as it is for every enemy.
 */

const KEYS = Object.keys(STILL) as (keyof Stance)[]
const FADE = 0.25
/** When its body starts to burn away as it falls, and how long after it is gone from the run the last of it takes. */
const BURNS = 1.3
const EMBERS = 0.45
/** How often sparks come off it in its second stage. */
const SEETHES = 0.12
/** The attacks that run at somebody. */
const RUNS: (AttackId | undefined)[] = ['charge', 'gore']
const endOf = (track: Beat[]) => track[track.length - 1][0]

export class BossView {
  private figure: Figure
  /** What is remembered between frames, about one boss in one run. */
  private run: Run | null = null
  private of: Foe | null = null
  private doing = ''
  private carry: Stance = { ...STILL }
  private fade = 0
  private cycle = 0
  private flash = 0
  private seethed = 0
  /** How much of it has burned away, from 0 to 1. */
  private burnt = 0
  private want: Stance = { ...STILL }

  constructor(scene: THREE.Scene, private tell: (m: CrowdMoment) => void) {
    this.figure = new Figure(SHOWN).addTo(scene)
    // In view for the first frame, which compiles every shader.
    this.figure.place(0, 0, 0)
  }

  draw(run: Run, time: number, dt: number, warning: number, shows: (f: Foe) => boolean) {
    const { figure } = this
    const f = run.foes.find((o) => isBoss(o) && shows(o))
    if (run !== this.run || (f && this.of && f.id !== this.of.id)) Object.assign(this, { run, of: null, doing: '', burnt: 0, flash: 0 })
    if (f) this.of = f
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

  private pose(f: Foe, run: Run, time: number, dt: number, warning: number) {
    const { want, figure } = this
    const { look } = figure
    const { kind, t } = f.action
    const attack = 'attack' in f.action ? f.action.attack : undefined
    const track = attack && look.attacks[attack]
    const spec = specOf(f)
    const speed = Math.hypot(f.vx, f.vz)
    const sleeps = asleep(run, f)

    if (kind === 'windup' && track) playTrack(track, Math.min(1, t / (spec.windup * warning)) * spec.windup, want)
    else if (kind === 'strike' && track) {
      playTrack(track, spec.windup + t, want)
      if (RUNS.includes(attack)) this.gallop(speed, t, dt)
    } else if (kind === 'stuck' && track && RUNS.includes(attack)) {
      // It ran into something, and hangs on the door with its head ringing.
      playTrack(track, spec.windup + spec.strike + Math.min(0.55, t * 1.6), want)
      want.roll += Math.sin(time * 4.2) * 0.1
      want.nod += Math.sin(time * 5.7) * 0.12
      want.heat = 2.2
    } else if (kind === 'stuck' && track) playTrack(track, spec.windup + spec.strike + t, want)
    else if (kind === 'recover' && track) playTrack(track, endOf(track) - spec.recover + t, want)
    else if (kind === 'dying') playTrack(look.fall, t, want)
    else {
      Object.assign(want, (f.stage === 2 && look.rage) || look.rest)
      this.step(speed * dt / (look.stride * look.size), f)
      look.walk(want, { time, cycle: this.cycle, amount: Math.min(1, speed / (spec.speed * 0.7)) })
      // Its lights are out until it wakes.
      if (sleeps) { want.heat *= 0.3; want.nod += 0.35 }
    }
    // The head stays on its hero for as long as the body can bear it.
    const hero = run.heroes[f.quarry]
    if (!sleeps && kind !== 'dying') want.look += Math.max(-0.7, Math.min(0.7, wrap(Math.atan2(hero.x - f.x, hero.z - f.z) - f.facing))) * (kind === 'stuck' ? 0.2 : 0.8)

    const doing = `${kind} ${attack ?? ''}`
    // An attack is one track from its warning to the end, so only a new one has to be faded into.
    const flows = attack && this.doing.endsWith(` ${attack}`) && kind !== 'windup' && !(RUNS.includes(attack) && kind !== 'strike')
    if (this.doing && doing !== this.doing && !flows) {
      for (const n of KEYS) this.carry[n] = figure.now[n] - want[n]
      this.fade = FADE
    }
    const say = (type: CrowdMoment['type']) => this.tell({ type, x: f.x, z: f.z, dx: 0, dz: 0 })
    if (doing !== this.doing && kind === 'dying') say('felled')
    else if (this.doing.startsWith('stuck') && kind !== 'stuck') say('loosed')
    this.doing = doing
    this.fade = Math.max(0, this.fade - dt)
    const left = smooth(this.fade / FADE)
    for (const n of KEYS) figure.now[n] = want[n] + this.carry[n] * left
    // What it holds is there or it is not.
    figure.now.broken = f.stage === 2 ? 1 : 0
    if (f.stage === 2 && kind !== 'dying' && dt) {
      this.seethed += dt
      if (this.seethed > SEETHES) { this.seethed = 0; say('seethe') }
    }

    this.burnt = kind === 'dying' ? clamp01((t - BURNS) / 0.6) * 0.5 : 0
    this.flash = f.flash > 0 ? 1 : this.flash * Math.exp(-dt * 12)
    this.stand(f, time, f.held > 0 && f.flash > 0 ? 1 : 0)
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
    if (Math.floor(this.cycle * 2) !== before) this.tell({ type: 'step', x: f.x, z: f.z, dx: 0, dz: 0 })
  }

  /** Long bounding strides under the leaning door, laid over a charge until it digs its feet in. */
  private gallop(speed: number, t: number, dt: number) {
    const { want, figure: { look } } = this
    this.step((speed * dt * 0.88) / (look.stride * look.size), this.of!)
    const w = 1 - clamp01((t - 0.62) / 0.12)
    for (const [y, z, off] of [['fry', 'frz', 0], ['fly', 'flz', 0.5]] as const) {
      const u = (this.cycle + off) % 1
      const down = u < 0.42
      const k = down ? u / 0.42 : (u - 0.42) / 0.58
      want[z] += (down ? mix(0.85, -1.05, k) : mix(-1.05, 0.85, smooth(k))) * w
      want[y] += down ? 0 : Math.sin(Math.PI * k) * 0.5 * w
    }
    const c = this.cycle * Math.PI * 4
    want.hipY += Math.sin(c) * 0.09 * w
    want.lean += Math.sin(c + 1) * 0.05 * w
    want.dy += (Math.sin(c + 0.6) * 0.07 + 0.08) * w
    want.roll += Math.sin(c / 2) * 0.07 * w
  }
}

/** How far the longest attack of a look is from the simulation's timing, in seconds, for `tools/doorkeeper.mjs` to warn of. */
export const drift = () => Math.max(...(Object.keys(ATTACKS) as AttackId[]).map((id) => {
  const { windup, strike, sticks, recover } = ATTACKS[id]
  const track = SHOWN.attacks[id]
  return track ? Math.abs(endOf(track) - windup - strike - sticks - recover) : Infinity
}))

/** How hard the fires around it are blown down, from 0 to 1, as it breaks its door. Worked out from the run, so nobody has to remember it. */
export function gustOf(run: Run) {
  const action = run.foes.find(isBoss)?.action
  if (!action || !('attack' in action) || action.attack !== 'shatter' || action.kind === 'windup') return 0
  const since = (action.kind === 'strike' ? 0 : ATTACKS.shatter.strike) + action.t
  return Math.min(1, since * 14) * Math.exp(-since * 1.8)
}
