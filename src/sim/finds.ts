import { isOpen } from './area.ts'
import { dist, random } from './math.ts'
import { hold } from './harm.ts'
import { emit, type Hero, isDown, type LyingFind, nearest, type Run, STEP } from './run.ts'
import { contain } from './space.ts'

/** Things to pick up: they spring from the last enemy of a group, land, and come to the hero. The only writer of `run.finds`. */

/** Seconds in the air, and until it can be drawn in, which leaves time to see what it is. */
export const AIR = 0.55
const SETTLED = 0.95
/** How long everyone holds their breath before a prize rises. */
const HUSH = 0.35
/** How long it waits to be run over before it comes by itself. */
const PATIENCE = 3
/** How fast it leaves the body, along the floor. */
const LEAP = 2.6
/** How near the hero has to come, how near is touching, and how fast it is drawn in. */
const [NEAR, TOUCH, PULL] = [3.2, 0.9, 9]

export function moveFinds(run: Run) {
  const { area } = run
  // Nobody should have to walk back, so once the way out is open everything left lying comes by itself, from however far away.
  const done = area.exits.some((e) => isOpen(run, e))
  run.finds.forEach((f, i) => {
    const { after, at, prize } = area.finds[i]
    if (f.now.kind === 'guarded' && run.groups[after!].kind === 'clear') {
      if (prize) {
        // It rises where it was kept, for all to see, and not out of whoever happened to fall last.
        f.now = { kind: 'lying', ...at, vx: 0, vz: 0, t: -HUSH }
        for (const h of run.heroes) hold(h, HUSH)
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
      const hero = nearest(run.heroes, o, (h) => h.gathers && !isDown(h))
      const d = hero ? dist(o, hero) : Infinity
      if (o.t < AIR) {
        o.x += o.vx * STEP
        o.z += o.vz * STEP
        contain(o, 0.4, area)
      } else if (!hero) return
      else if (d < TOUCH) take(run, f, hero, prize)
      else if (o.t > SETTLED && (d < NEAR || (done && o.t > PATIENCE))) {
        const by = Math.min(1, (Math.max(PULL, d * 4) * STEP) / d)
        o.x += (hero.x - o.x) * by
        o.z += (hero.z - o.z) * by
      }
    }
  })
}

/** Hands over whatever was won and still lies about, for when everyone falls or leaves. So nothing that was seen to drop can be lost. */
export function takeWon(run: Run) {
  run.finds.forEach((f, i) => { if (f.now.kind === 'lying' && (run.left || run.area.finds[i].after !== undefined)) take(run, f, nearest(run.heroes, f.now, (h) => h.gathers)!, run.area.finds[i].prize) })
}

function take(run: Run, f: LyingFind, hero: Hero, prize?: true) {
  f.now = { kind: 'taken' }
  const { id, item, temper } = f
  emit(run, { type: 'find', id, item, temper, prize, hero: run.heroes.indexOf(hero), x: hero.x, z: hero.z })
}
