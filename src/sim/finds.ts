import { isOpen } from './area.ts'
import { dist, random } from './math.ts'
import { emit, type LyingFind, type Run, STEP } from './run.ts'
import { contain } from './space.ts'

/** Things to pick up: they spring from the last enemy of a group, land, and come to the hero. The only writer of `run.finds`. */

/** Seconds in the air, and until it can be drawn in, which leaves time to see what it is. */
export const AIR = 0.55
const SETTLED = 0.95
/** How long the world holds its breath before a prize rises. */
const HUSH = 0.35
/** How long it waits to be run over before it comes by itself. */
const PATIENCE = 3
/** How fast it leaves the body, along the floor. */
const LEAP = 2.6
/** How near the hero has to come, how near is touching, and how fast it is drawn in. */
const [NEAR, TOUCH, PULL] = [3.2, 0.9, 9]

export function moveFinds(run: Run) {
  const { hero, area } = run
  // Nobody should have to walk back, so once the way out is open everything left lying comes by itself, from however far away.
  const done = area.exits.some((e) => isOpen(run, e))
  run.finds.forEach((f, i) => {
    const { after, at, prize } = area.finds[i]
    if (f.now.kind === 'guarded' && run.groups[after!].kind === 'clear') {
      if (prize) {
        // It rises where it was kept, for all to see, and not out of whoever happened to fall last.
        f.now = { kind: 'lying', ...at, vx: 0, vz: 0, t: 0 }
        run.freeze = Math.max(run.freeze, HUSH)
        emit(run, { type: 'drop', ...at, prize })
        return
      }
      const { x, z } = run.events.findLast((e) => e.type === 'kill') ?? at
      const way = random(run) * Math.PI * 2
      f.now = { kind: 'lying', x, z, vx: Math.sin(way) * LEAP, vz: Math.cos(way) * LEAP, t: 0 }
      emit(run, { type: 'drop', x, z })
    } else if (f.now.kind === 'lying') {
      const o = f.now
      o.t += STEP
      const d = dist(o, hero)
      if (o.t < AIR) {
        o.x += o.vx * STEP
        o.z += o.vz * STEP
        contain(o, 0.4, area)
      } else if (d < TOUCH) take(run, f, prize)
      else if (o.t > SETTLED && (d < NEAR || (done && o.t > PATIENCE))) {
        const by = Math.min(1, (Math.max(PULL, d * 4) * STEP) / d)
        o.x += (hero.x - o.x) * by
        o.z += (hero.z - o.z) * by
      }
    }
  })
}

/** Hands over whatever was won and still lies about, for when the hero falls or leaves. So nothing that was seen to drop can be lost. */
export function takeWon(run: Run) {
  run.finds.forEach((f, i) => { if (f.now.kind === 'lying' && (run.left || run.area.finds[i].after !== undefined)) take(run, f, run.area.finds[i].prize) })
}

function take(run: Run, f: LyingFind, prize?: true) {
  f.now = { kind: 'taken' }
  const { id, item, temper } = f
  emit(run, { type: 'find', id, item, temper, prize, x: run.hero.x, z: run.hero.z })
}
