import { isOpen } from './area.ts'
import { specOf } from './foes.ts'
import { dist, random } from './math.ts'
import { emit, type Hero, type LyingFind, nearest, type Run, stands, STEP } from './run.ts'
import { contain } from './space.ts'

/** Things to pick up: they spring from the last enemy of a group, land, and come to the hero. The only writer of `run.finds`. */

/** Seconds from the body to where it comes to rest, with one bounce on the way, and until it can be drawn in, which leaves time to see what it is. */
export const AIR = 0.7
const SETTLED = 0.95
/** The hush before a prize rises. */
const HUSH = 0.35
/** How long it waits to be run over before it comes by itself. */
const PATIENCE = 3
/** How far from the middle of the body it comes to rest, and how many times the size of that body further, or a great one would lie on top of it. */
const [LEAP, CLEAR] = [0.94, 1.1]
/** How far round from one thing the next is thrown, so that no two land on each other. */
const APART = 2.4
/** How near the hero has to come, how near is touching, and how fast it is drawn in. */
const [NEAR, TOUCH, PULL] = [3.2, 0.9, 9]

export function moveFinds(run: Run) {
  const { area } = run
  // Nobody should have to walk back, so once the way out is open everything left lying comes by itself, from however far away.
  const done = area.exits.some((e) => isOpen(run, e))
  let way: number | undefined
  run.finds.forEach((f) => {
    const { after, at, prize } = f
    if (f.now.kind === 'guarded' && run.groups[after!].kind === 'clear') {
      if (prize) {
        // It rises where it was kept, for all to see, and not out of whoever happened to fall last.
        f.now = { kind: 'lying', ...at, vx: 0, vz: 0, t: -HUSH }
        emit(run, { type: 'drop', ...at, prize })
        return
      }
      const body = run.events.findLast((e) => e.type === 'kill')
      const { x, z } = body ?? at
      const fast = (LEAP + CLEAR * (body ? specOf({ kind: body.foe }).size : 0)) / AIR
      way = way === undefined ? random(run) * Math.PI * 2 : way + APART
      f.now = { kind: 'lying', x, z, vx: Math.sin(way) * fast, vz: Math.cos(way) * fast, t: 0 }
      emit(run, { type: 'drop', x, z })
    } else if (f.now.kind === 'lying') {
      const o = f.now
      o.t += STEP
      const hero = nearest(run.heroes, o, (h) => h.gathers && stands(h))
      const d = hero ? dist(o, hero) : Infinity
      if (o.t < AIR) {
        o.x += o.vx * STEP
        o.z += o.vz * STEP
        contain(o, 0.4, area)
      } else if (!hero) return
      else if (d < TOUCH) take(run, f, hero)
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
  for (const f of run.finds) if (f.now.kind === 'lying' && (run.left || f.after !== undefined)) take(run, f, nearest(run.heroes, f.now, (h) => h.gathers)!)
}

function take(run: Run, f: LyingFind, hero: Hero) {
  f.now = { kind: 'taken' }
  const { id, item, temper, n, prize } = f
  emit(run, { type: 'find', id, item, temper, n, prize, hero: run.heroes.indexOf(hero), x: hero.x, z: hero.z })
}
