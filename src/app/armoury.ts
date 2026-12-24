import * as THREE from 'three'
import { type Arms, classesOf } from '../render/arms'
import type { View } from '../render/stage'
import { PLAY_HEIGHT } from '../render/pipeline'
import { R } from '../render/view'
import { newRun, type Run } from '../sim/run'
import { defaultTune } from '../sim/tune'

const EMPTY = newRun(0, defaultTune())
/** Open floor in every arena, away from the strongest lamps. */
const SPOT = { x: 4.4, z: 4.4 }
const CLOSE = 4.9

/** The hero on show: alone on the floor of the current arena, turning slowly until dragged. */
export class Armoury {
  facing = 0.9
  private held = false

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', () => { this.held = true })
    addEventListener('pointerup', () => { this.held = false })
    addEventListener('pointermove', (e) => { if (this.held) this.facing += e.movementX * 0.012 })
  }

  /** A run in which nothing happens, which is all the stage needs to draw the hero. */
  run(arms: Arms, dt: number): Run {
    if (!this.held) this.facing += dt * 0.5
    return { ...EMPTY, hero: { ...EMPTY.hero, ...SPOT, facing: this.facing, loadout: classesOf(arms) } }
  }

  /** Centres the hero in the part of the window the panel leaves free. */
  view(panel: number, close: boolean): View {
    const height = close ? CLOSE : PLAY_HEIGHT
    return { at: new THREE.Vector3(SPOT.x, 0.95, SPOT.z).addScaledVector(R, ((panel / 2) * height) / innerHeight), height }
  }
}
