import * as THREE from 'three'
import { dist, type Vec } from '../sim/math'
import type { Run, RunEvent, Shot } from '../sim/run'
import { type GunId, GUNS } from '../sim/weapons'
import { smooth } from './rig'
import { MUZZLE } from './swings'

/** How far a shot has come, in world units, once it is on its true path. */
const SETTLED = 1.6
/** How long a shot is still drawn that hit before there was a picture of it. */
const BLINK = 0.05
/** The part of the way from the barrel to the true path that is left after coming this far. */
export const astray = (far: number) => 1 - smooth(Math.min(1, far / SETTLED))
/** How high a shell is, from 0 as it leaves the mortar to 1 as it lands. */
export const lobHeight = (k: number) => MUZZLE * (1 - k) + 7 * k * (1 - k)

export type Fired = RunEvent & { type: 'shot' }
/**
 * One shot to draw. `long` is the most of it there is room for: it grows out of the barrel, or is stretched from there to what it hit.
 * `k` is how far through a lob it is.
 */
export type Flight = { gun: GunId; by: number; at: THREE.Vector3; way: THREE.Vector3; long: number; hit?: true; k?: number }
type Seen = { off: THREE.Vector3; from: Vec }

/**
 * Where the shots of heroes are drawn. The simulation starts them on the middle of the hero, so that aim is fair, but the gun is out in
 * the left hand. So the first picture of a shot has it at the end of the drawn barrel, and it joins its true path within a step or two.
 * This owns how far each shot is still off its path, and nothing else writes that. `Stage` tells it what happened and draws the answer.
 */
export class Flights {
  private seen = new Map<number, Seen>()
  private blinks: { flight: Flight; left: number }[] = []
  private heard: RunEvent[] = []

  hear(events: RunEvent[]) {
    this.heard.push(...events)
  }
  clear() {
    this.seen.clear()
    this.blinks = []
    this.heard = []
  }

  /** Every shot as it is now, and those that have just been fired. `barrel` gives the end of a hero's, as drawn in this very picture. */
  draw({ shots }: Run, dt: number, barrel: (hero: number) => THREE.Vector3): { flights: Flight[]; fired: Fired[] } {
    const mine = shots.filter((s): s is Shot & { from: GunId } => s.from !== 'foe')
    const fresh = mine.filter((s) => !this.seen.has(s.id))
    const fired: Fired[] = []
    this.blinks = this.blinks.filter((b) => (b.left -= dt) > 0)
    this.heard.forEach((e, i) => {
      if (e.type !== 'shot') return
      fired.push(e)
      const shot = fresh.find((s) => (s.by ?? 0) === e.hero && !this.seen.has(s.id))
      if (shot) this.seen.set(shot.id, { off: barrel(e.hero).clone().sub(path(shot)), from: { x: shot.x, z: shot.z } })
      else if (!GUNS[e.gun].blast) {
        // It has hit already, so all there is to show is the line it took.
        const end = this.heard.slice(i).find((o) => o.type === 'spark' || (('blow' in o && o.blow === 'bolt') && o.hero === e.hero)) ?? e
        const [a, b] = [barrel(e.hero), new THREE.Vector3(end.x, 1.1, end.z)]
        this.blinks.push({ left: BLINK, flight: { gun: e.gun, by: e.hero, at: a.clone().add(b).multiplyScalar(0.5), way: b.clone().sub(a), long: a.distanceTo(b), hit: true } })
      }
    })
    this.heard = []
    // One nobody saw leave, as when a run is joined halfway, is simply on its path.
    for (const s of fresh) if (!this.seen.has(s.id)) this.seen.set(s.id, { off: new THREE.Vector3(), from: { x: s.x, z: s.z } })
    for (const id of this.seen.keys()) if (!mine.some((s) => s.id === id)) this.seen.delete(id)
    const flying = mine.map((s): Flight => {
      const { off, from } = this.seen.get(s.id)!
      const far = dist(s, from)
      return { gun: s.from, by: s.by ?? 0, long: 0.5 + 2 * far, at: path(s).addScaledVector(off, astray(far)), way: new THREE.Vector3(s.vx, 0, s.vz), ...(GUNS[s.from].blast && { k: through(s) }) }
    })
    return { flights: [...flying, ...this.blinks.map((b) => b.flight)], fired }
  }
}

/** A lob always lands as its time runs out, so how far through it is can be read from what is left. */
const through = (s: Shot & { from: GunId }) => 1 - s.life / GUNS[s.from].life
const path = (s: Shot & { from: GunId }) => new THREE.Vector3(s.x, GUNS[s.from].blast ? lobHeight(through(s)) : MUZZLE, s.z)
