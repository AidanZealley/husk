import * as THREE from 'three'
import { type Arms, classesOf } from '../render/arms'
import type { View } from '../render/stage'
import { PLAY_HEIGHT } from '../render/pipeline'
import { R } from '../render/view'
import { ARENAS } from '../sim/arenas'
import type { Vec } from '../sim/math'
import { newRun, type Run } from '../sim/run'
import { defaultTune } from '../sim/tune'

const EMPTY = newRun(ARENAS.crypt, 0, defaultTune())
/** Open floor in every arena, away from the strongest lamps. In a dive the hero stays where they are. */
const SPOT = { x: 4.4, z: 4.4 }
const CLOSE = 4.9

/** The hero on show: alone on the floor of the current arena, turning slowly until dragged. */
export class Armoury {
  facing = 0.9
  private spot: Vec = SPOT
  private held = false

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', () => { this.held = true })
    addEventListener('pointerup', () => { this.held = false })
    addEventListener('pointermove', (e) => { if (this.held) this.facing += e.movementX * 0.012 })
  }

  /** The hero's own run with everything else taken out, which is all the stage needs to draw them. */
  run({ area, groups, hero }: Run, arms: Arms, dt: number): Run {
    this.spot = area.shape.kind === 'plan' ? { x: hero.x, z: hero.z } : SPOT
    if (!this.held) this.facing += dt * 0.5
    return { ...EMPTY, area, groups, hero: { ...EMPTY.hero, ...this.spot, facing: this.facing, loadout: classesOf(arms) } }
  }

  /** Centres the hero in the part of the window the panel leaves free. */
  view(panel: number, close: boolean): View {
    const height = close ? CLOSE : PLAY_HEIGHT
    return { at: new THREE.Vector3(this.spot.x, 0.95, this.spot.z).addScaledVector(R, ((panel / 2) * height) / innerHeight), height }
  }
}
