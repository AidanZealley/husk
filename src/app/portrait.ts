import * as THREE from 'three'
import { type Arms, classesOf } from '../render/arms'
import type { View } from '../render/stage'
import { R, U } from '../render/view'
import { ARENAS } from '../sim/arenas'
import type { Vec } from '../sim/math'
import { newRun, type Run } from '../sim/run'
import { defaultTune } from '../sim/tune'

const EMPTY = newRun(ARENAS.crypt, 0, defaultTune())
/** Open floor in every arena, away from the strongest lamps. In a dive the hero stays where they are. */
const SPOT = { x: 4.4, z: 4.4 }

/** The hero on show for the wardrobe, the forge and the trader: alone on the floor of the current place, turning slowly until dragged. */
export class Portrait {
  facing = 0.9
  spot: Vec = SPOT
  private held = false

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', () => { this.held = true })
    addEventListener('pointerup', () => { this.held = false })
    addEventListener('pointercancel', () => { this.held = false })
    addEventListener('pointermove', (e) => { if (this.held) this.facing += e.movementX * 0.012 })
  }

  /** The hero's own run with everything else taken out, which is all the stage needs to draw them. */
  run({ area, groups }: Run, hero: Vec, arms: Arms, dt: number, me = 0): Run {
    this.spot = area.shape.kind === 'plan' ? { x: hero.x, z: hero.z } : SPOT
    if (!this.held) this.facing += dt * 0.5
    // In their own place, because the stage knows them by it. Any before them are left out.
    const heroes: Run['heroes'] = []
    heroes[me] = { ...EMPTY.heroes[0], ...this.spot, facing: this.facing, loadout: classesOf(arms) }
    return { ...EMPTY, area, groups, heroes }
  }

  /** Seen from `height` world units, or from however far fits the hero in one part of the window, and centred there. `near` fills that part with them and lets what they hold go past its edges. */
  view(frame: number | DOMRect, near = false): View {
    if (typeof frame === 'number') return { at: new THREE.Vector3(this.spot.x, 0.95, this.spot.z), height: frame }
    const { x, y, width, height } = frame
    const unit = near ? Math.max(3.05 / height, 1.7 / width) : Math.max(4.7 / height, 2.9 / width)
    const at = new THREE.Vector3(this.spot.x, 1.12, this.spot.z)
      .addScaledVector(R, (innerWidth / 2 - x - width / 2) * unit).addScaledVector(U, (y + height / 2 - innerHeight / 2) * unit)
    return { at, height: unit * innerHeight }
  }
}
