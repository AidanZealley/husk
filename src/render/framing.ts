import type { Vector3 } from 'three'
import { ATTACKS, charges, isBoss } from '../sim/foes.ts'
import { asleep } from '../sim/horde.ts'
import { dist, type Vec } from '../sim/math.ts'
import type { BossKind, Foe, Hero, Run } from '../sim/run.ts'
import { F, R, U } from './view.ts'

/** World units visible from top to bottom during play. */
export const PLAY_HEIGHT = 13

/** What a body covers from the spot it stands on, in metres across the view and up it. */
type Cover = { side: number; low: number; top: number }
const HERO: Cover = { side: 0.9, low: 0.6, top: 2 }
/**
 * Each boss through every attack, whichever way it faces. `pnpm doorkeeper <folder> framing` measures the drawn model against it. `tops` is how high it
 * reaches in each stage, `calm` how high while it runs at somebody, or walks in from further off than it ever raises anything, and `wider` how much more the view shows than for the first boss.
 */
export const COVERS: Record<BossKind, Omit<Cover, 'top'> & { tops: Record<1 | 2, number>; calm: number; wider: number }> = {
  doorkeeper: { side: 5.3, low: 2.9, tops: { 1: 7.1, 2: 7.1 }, calm: 5, wider: 1 },
  stag: { side: 5.6, low: 3, tops: { 1: 8.4, 2: 10.4 }, calm: 8.2, wider: 1.25 },
}
const RAISES = 9
/** How near a boss has to be for the view to go over to it, and how far off to let it go again, so that nobody who runs is held at the edge of the screen. */
const [NEAR, LOST] = [14, 18]
/** How much of the view lies under the boss's health at the top, and under the hero's at the bottom. */
const [ABOVE, BELOW] = [0.11, 0.08]

/** How far toward the boss the view leans, as a share of the way there, and at most, in metres. */
const [LEAN, MOST] = [0.35, 2.5]
/** Seconds for the view to widen as it wakes, and to come back after it is gone. */
const EASE = 1.6
/** How fast the lean comes round, a second. Slow, so that a charge past the hero never swings the view. */
const TURN = 2.2

const smooth = (k: number) => k * k * (3 - 2 * k)
/** Metres of floor away from the camera that move the view up it by one. */
const DEEP = -1 / F.y

/**
 * Where the camera looks while a boss is awake, so that hero and boss are both in view with the door raised. It widens to one height and
 * stays there, because any change of height draws every pixel afresh. Only the player's own hero comes before the boss.
 */
export class Framing {
  /** The last boss that was awake, for as long as the view has not come back from it. */
  private boss: (Foe & { kind: BossKind }) | null = null
  /** How far the view has gone over to framing the boss, from 0 to 1. */
  private gone = 0
  private lean = { x: 0, z: 0 }
  private top = 0

  /** Moves `at`, where the view would be without a boss, and says how much it should show. `own` is the player's hero, wherever they lie, and `wide` the view's width for its height. */
  frame(run: Run, own: Hero, at: Vector3, wide: number, height: number, dt: number) {
    const awake = run.foes.filter(isBoss).find((f) => !asleep(run, f) && dist(f, at) < (f === this.boss ? LOST : NEAR))
    if (awake && awake !== this.boss) { this.boss = awake; this.lean = { x: 0, z: 0 }; this.top = COVERS[awake.kind].tops[1] }
    this.gone = Math.max(0, Math.min(1, this.gone + (awake ? dt : -dt) / EASE))
    const { boss } = this
    if (!boss) return PLAY_HEIGHT
    if (!this.gone) { this.boss = null; return PLAY_HEIGHT }

    const cover = COVERS[boss.kind]
    const tall = height * cover.wider
    const k = 1 - Math.exp(-dt * TURN)
    const far = dist(boss, at)
    const attack = 'attack' in boss.action ? boss.action.attack : null
    const top = (attack ? charges(ATTACKS[attack]) : far > RAISES) ? cover.calm : cover.tops[boss.stage ?? 1]
    this.top += (top - this.top) * k
    const away = { x: boss.x - at.x, z: boss.z - at.z }
    const share = Math.min(LEAN, MOST / Math.max(1e-6, far))
    this.lean.x += (away.x * share - this.lean.x) * k
    this.lean.z += (away.z * share - this.lean.z) * k

    const on = smooth(this.gone)
    const from = { x: at.x, z: at.z }
    at.x += this.lean.x
    at.z += this.lean.z
    keepIn(at, boss, { ...cover, top: this.top }, wide, tall)
    // Last, so that it always holds. The dead are nowhere.
    if (own.action.kind !== 'dead') keepIn(at, own, HERO, wide, tall)
    at.x = from.x + (at.x - from.x) * on
    at.z = from.z + (at.z - from.z) * on
    return PLAY_HEIGHT + (tall - PLAY_HEIGHT) * on
  }
}

/** Slides the view the least it takes to have all of a body in it. */
function keepIn(at: Vector3, body: Vec, cover: Cover, wide: number, height: number) {
  const [x, z] = [body.x - at.x, body.z - at.z]
  const [r, u] = [x * R.x + z * R.z, x * U.x + z * U.z]
  const side = Math.max(0, (wide * height) / 2 - cover.side)
  const across = r - Math.max(-side, Math.min(side, r))
  const up = u - Math.max(cover.low - height * (0.5 - BELOW), Math.min(height * (0.5 - ABOVE) - cover.top, u))
  // Along the floor, away from the camera.
  const d = up * DEEP
  at.x += R.x * across - Math.SQRT1_2 * d
  at.z += R.z * across - Math.SQRT1_2 * d
}
