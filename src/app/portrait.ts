import * as THREE from 'three'
import { type Arms, classesOf } from '../render/arms'
import type { Thing } from '../profile/profile'
import type { View } from '../render/stage'
import { R, U } from '../render/view'
import { ARENAS } from '../sim/arenas'
import type { Vec } from '../sim/math'
import { newRun, type Run } from '../sim/run'
import { defaultTune } from '../sim/tune'

const EMPTY = newRun(ARENAS.crypt, 0, defaultTune())
/** Open floor in every arena, away from the strongest lamps. In a dive the hero stays where they are. */
const SPOT = { x: 4.4, z: 4.4 }
/** Seconds that a look rests on something before the hero puts it on. */
const REST = 0.15
type Tried = Pick<Thing, 'kind' | 'temper'> | null

/** The hero on show for the inventory, the smith and the trader: alone on the floor of the current place, turning slowly until dragged. */
export class Portrait {
  facing = 0.9
  spot: Vec = SPOT
  private held = false
  /** What the hero has on of what is looked at, or undefined while nobody is on show. */
  private on: Tried | undefined
  private wanted: Tried = null
  private rested = 0

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', () => { this.held = true })
    addEventListener('pointerup', () => { this.held = false })
    addEventListener('pointercancel', () => { this.held = false })
    addEventListener('pointermove', (e) => { if (this.held) this.facing += e.movementX * 0.012 })
  }

  /**
   * Says what the hero tries on, for what is looked at. Cutting them anew takes a slow machine a tenth of a second, so what is only passed by is never
   * put on: it has to be rested on, with no direction held. The same thing at another temper is on at once, and so is anything that is `sure`. Call every frame.
   */
  fit(looked: Tried, passing: boolean, sure: boolean, dt: number): Tried {
    this.rested = passing || looked?.kind !== this.wanted?.kind ? 0 : this.rested + dt
    this.wanted = looked
    if (this.on === undefined || sure || this.rested >= REST || looked?.kind === this.on?.kind) this.on = looked
    return this.on
  }
  /** Nobody is on show any more. */
  leave() { this.on = undefined }

  /** The hero's own run with everything else taken out, which is all the stage needs to draw them. */
  run({ area, groups }: Run, hero: Vec, arms: Arms, dt: number, me = 0): Run {
    this.spot = area.shape.kind === 'plan' ? { x: hero.x, z: hero.z } : SPOT
    if (!this.held) this.facing += dt * 0.5
    // In their own place, because the stage knows them by it. Any before them are left out.
    const heroes: Run['heroes'] = []
    heroes[me] = { ...EMPTY.heroes[0], ...this.spot, facing: this.facing, loadout: classesOf(arms) }
    return { ...EMPTY, area, groups, heroes }
  }

  /** A place in the world in the middle of one part of the window, with at least so much of what is round it in sight. */
  look(at: THREE.Vector3, { x, y, width, height }: DOMRect, tall: number, wide: number): View {
    const unit = Math.max(tall / height, wide / width)
    return { at: at.clone().addScaledVector(R, (innerWidth / 2 - x - width / 2) * unit).addScaledVector(U, (y + height / 2 - innerHeight / 2) * unit), height: unit * innerHeight }
  }

  /** Seen from `height` world units, or from however far fits the hero in one part of the window, and centred there. `near` fills that part with them and lets what they hold go past its edges. */
  view(frame: number | DOMRect, near = false): View {
    if (typeof frame === 'number') return { at: new THREE.Vector3(this.spot.x, 0.95, this.spot.z), height: frame }
    const [tall, wide] = near ? [3.05, 1.7] : [4.7, 2.9]
    return this.look(new THREE.Vector3(this.spot.x, 1.12, this.spot.z), frame, tall, wide)
  }
}
