import * as THREE from 'three'
import { PLAY_HEIGHT } from '../render/pipeline'
import type { View } from '../render/stage'
import { type ArenaId, ARENAS } from '../sim/arenas'
import { dist } from '../sim/math'
import { type Input, newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { GUNS, type Loadout, WEAPONS } from '../sim/weapons'

export const DOING = { stand: 'Stand', run: 'Run', attack: 'Attack' } as const
export type Doing = keyof typeof DOING
/** World units across the shorter side of the picture, close up. Blows need more room than standing. */
const ACROSS: Record<Doing, number> = { stand: 3.5, run: 3.8, attack: 5 }
/** How tall the game's window is on a laptop, which sets the size things have in play. */
const LAPTOP = 843
/** The middle of the most open floor in each arena, and how far from it the hero runs. */
const HOMES: Record<ArenaId, { x: number; z: number; room: number }> = {
  crypt: { x: 3.5, z: 3.9, room: 1.4 },
  reliquary: { x: 1.4, z: 1.4, room: 3 },
  wilds: { x: 2.1, z: 0, room: 2.6 },
}
/** Never runs dry: ammo only comes back by hitting enemies, and there are none. */
const TUNE = { ...defaultTune(), ammo: 1e6 }

/**
 * The hero on show, turned with one finger and zoomed with two. Running and attacking are real play in an empty room:
 * this only decides what the player would press, and `step` does the rest.
 */
export class Showcase {
  facing = Math.PI / 4 + 0.35
  private zoom = 1
  private place: ArenaId = 'crypt'
  private doing: Doing = 'stand'
  private run: Run = this.fresh()
  private clock = 0
  /** Fingers on the picture. */
  private fingers = new Map<number, { x: number; y: number }>()
  /** Turns by itself until someone takes over. */
  private turning = true

  constructor(private canvas: HTMLCanvasElement, touched: () => void) {
    const spread = () => {
      const [a, b] = [...this.fingers.values()]
      return Math.hypot(a.x - b.x, a.y - b.y)
    }
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId)
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      touched()
    })
    canvas.addEventListener('pointermove', (e) => {
      const at = this.fingers.get(e.pointerId)
      if (!at) return
      const before = this.fingers.size === 2 ? spread() : 0
      if (this.fingers.size === 1) {
        this.facing += (e.clientX - at.x) * 0.012
        this.turning = false
      }
      Object.assign(at, { x: e.clientX, y: e.clientY })
      if (before) this.scale(spread() / before)
      touched()
    })
    for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, (e) => this.fingers.delete(e.pointerId))
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.scale(Math.exp(-e.deltaY * 0.0015)); touched() }, { passive: false })
  }

  get held() {
    return this.fingers.size > 0
  }

  private scale(by: number) {
    this.zoom = THREE.MathUtils.clamp(this.zoom * by, 0.5, 2.6)
  }

  private fresh() {
    const run = newRun(1, TUNE)
    run.lull = Infinity // nobody comes
    const { x, z } = HOMES[this.place]
    Object.assign(run.hero, { x, z, facing: this.facing })
    return run
  }

  /** Starts again from the middle of the floor. */
  begin(place: ArenaId, doing: Doing) {
    this.place = place
    this.doing = doing
    this.zoom = 1
    this.clock = 0
    this.run = this.fresh()
  }

  /** Moves on by `dt` seconds. */
  play(dt: number, loadout: Loadout): { run: Run; events: RunEvent[] } {
    const { run } = this
    if (this.doing === 'stand') {
      if (this.turning && !this.held) this.facing += dt * 0.5
      Object.assign(run.hero, { facing: this.facing, loadout })
      return { run, events: [] }
    }
    const events: RunEvent[] = []
    for (let n = Math.round(dt / STEP); n > 0; n--) {
      step(run, { ...this.press(run, loadout), equip: loadout }, ARENAS[this.place], TUNE)
      events.push(...run.events)
      this.clock += STEP
    }
    return { run, events }
  }

  /** What the player presses: a lap of the room, or a whole chain, a few shots and a walk back to the middle. */
  private press({ hero }: Run, { weapon, offhand }: Loadout): Input {
    const home = HOMES[this.place]
    const input: Input = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
    if (this.doing === 'run') {
      const out = dist(hero, home)
      const leaving = Math.sin(this.facing) * (hero.x - home.x) + Math.cos(this.facing) * (hero.z - home.z) > 0
      if (!this.held) this.facing += STEP * (out > home.room && leaving ? 7 : 1.7)
      input.move = { x: Math.sin(this.facing), z: Math.cos(this.facing) }
    }
    input.aim = { x: hero.x + Math.sin(this.facing) * 6, z: hero.z + Math.cos(this.facing) * 6 }
    if (this.doing === 'run') return input
    const { swings } = WEAPONS[weapon]
    const last = swings[swings.length - 1].time
    const chain = swings.reduce((sum, s) => sum + s.time * s.chain, 0)
    const shoot = chain + 0.8
    const back = shoot + (offhand in GUNS ? 1.4 : 0)
    input.attack = this.clock < chain - last * 0.7
    input.shoot = offhand in GUNS && this.clock > shoot && this.clock < shoot + 0.8
    if (this.clock > back) input.goto = home
    if (this.clock > back + 1.2) this.clock = 0
    return input
  }

  /** How finely the picture is drawn and what it shows: close up, or exactly as large as on a laptop in play. */
  frame(close: boolean) {
    const { clientWidth: w, clientHeight: h } = this.canvas
    const rows = close ? Math.min(540, h / 1.33) : (h * 360) / LAPTOP
    const height = close ? (ACROSS[this.doing] * Math.max(1, h / w)) / this.zoom : (h * PLAY_HEIGHT) / LAPTOP
    return { rows, play: (rows * PLAY_HEIGHT) / 360, height }
  }

  view(close: boolean): View {
    const { x, z } = this.run.hero
    return { at: new THREE.Vector3(x, 0.92, z), height: this.frame(close).height }
  }
}
