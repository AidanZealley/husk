import * as THREE from 'three'
import { PLAY_HEIGHT } from '../render/pipeline'
import type { View } from '../render/stage'
import { type ArenaId, ARENAS } from '../sim/arenas'
import { dist } from '../sim/math'
import { type Input, newRun, type Run, type RunEvent, STEP } from '../sim/run'
import { step } from '../sim/step'
import { defaultTune } from '../sim/tune'
import { type Loadout, WEAPONS } from '../sim/weapons'

export const DOING = { stand: 'Stand', run: 'Run', attack: 'Attack' } as const
export type Doing = keyof typeof DOING
/** World units across the shorter side of the picture, close up. The same for every set, so that higher tiers look as much bigger as they are. */
const ACROSS: Record<Doing, number> = { stand: 4.2, run: 4.4, attack: 5.2 }
/** The height the view looks at, which leaves room for the crests and halos of the top tiers. */
const MIDDLE = 1.2
const [FRONT, BACK, SIDE] = [Math.PI / 4 + 0.35, Math.PI * 1.25 + 0.3, Math.PI * 0.75]
/** Where to stand to see one piece well: how close, how far above the middle, and which way the hero faces. */
export const PIECES = {
  helm: { name: 'Helm', zoom: 2.7, lift: 0.85, facing: FRONT },
  chest: { name: 'Chest', zoom: 2, lift: 0.3, facing: FRONT },
  cloak: { name: 'Cloak', zoom: 1.5, lift: 0, facing: BACK },
  arms: { name: 'Weapons', zoom: 1.35, lift: -0.55, facing: SIDE },
} as const
/** How tall the game's window is on a laptop, which sets the size things have in play. */
const LAPTOP = 843
/** The middle of the most open floor in each arena, and how far from it the hero runs. */
const HOMES: Record<ArenaId, { x: number; z: number; room: number }> = {
  crypt: { x: 3.5, z: 3.9, room: 1.4 },
  reliquary: { x: 1.4, z: 1.4, room: 3 },
  wilds: { x: 2.1, z: 0, room: 2.6 },
  gallery: { x: 0, z: 6, room: 3 },
  terrace: { x: 8, z: 6, room: 3 },
}
/** Never runs dry: ammo only comes back by hitting enemies, and there are none. */
const TUNE = { ...defaultTune(), ammo: 1e6 }

/**
 * The hero on show, turned with one finger, zoomed and moved up and down with two. Running and attacking are real play in an empty room:
 * this only decides what the player would press, and `step` does the rest.
 */
export class Showcase {
  facing: number = FRONT
  private zoom = 1
  /** How far above the hero's middle the view looks. */
  private lift = 0
  private place: ArenaId = 'crypt'
  private doing: Doing = 'stand'
  private run: Run = this.fresh()
  private clock = 0
  /** Fingers on the picture. */
  private fingers = new Map<number, { x: number; y: number }>()
  /** Turns by itself until someone takes over. */
  private turning = true

  constructor(private canvas: HTMLCanvasElement, touched: () => void) {
    const pair = () => {
      const [a, b] = [...this.fingers.values()]
      return { apart: Math.hypot(a.x - b.x, a.y - b.y), y: (a.y + b.y) / 2 }
    }
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId)
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      touched()
    })
    canvas.addEventListener('pointermove', (e) => {
      const at = this.fingers.get(e.pointerId)
      if (!at) return
      const before = this.fingers.size === 2 ? pair() : null
      if (this.fingers.size === 1) {
        this.facing += (e.clientX - at.x) * 0.012
        this.turning = false
      }
      Object.assign(at, { x: e.clientX, y: e.clientY })
      if (before) {
        const now = pair()
        this.scale(now.apart / before.apart)
        this.lift = THREE.MathUtils.clamp(this.lift + ((now.y - before.y) * this.frame(true).height) / canvas.clientHeight, -0.8, 1.8)
      }
      touched()
    })
    for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, (e) => this.fingers.delete(e.pointerId))
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.scale(Math.exp(-e.deltaY * 0.0015)); touched() }, { passive: false })
  }

  get held() {
    return this.fingers.size > 0
  }

  private scale(by: number) {
    this.zoom = THREE.MathUtils.clamp(this.zoom * by, 0.5, 3)
  }

  private fresh() {
    const run = newRun({ ...ARENAS[this.place], groups: [] }, 1, TUNE)
    const { x, z } = HOMES[this.place]
    Object.assign(run.heroes[0], { x, z, facing: this.facing })
    return run
  }

  /** Starts again from the middle of the floor. */
  begin(place: ArenaId, doing: Doing) {
    this.place = place
    this.doing = doing
    this.clock = 0
    this.run = this.fresh()
    this.whole()
  }

  /** Back to the whole hero. */
  whole() {
    this.zoom = 1
    this.lift = 0
  }

  /** Goes up to one piece, and stops turning so that it can be looked at. */
  inspect(piece: keyof typeof PIECES) {
    const { zoom, lift, facing } = PIECES[piece]
    Object.assign(this, { zoom, lift, facing, turning: false })
  }

  /** Moves on by `dt` seconds. */
  play(dt: number, loadout: Loadout): { run: Run; events: RunEvent[] } {
    const { run } = this
    if (this.doing === 'stand') {
      if (this.turning && !this.held) this.facing += dt * 0.5
      Object.assign(run.heroes[0], { facing: this.facing, loadout })
      return { run, events: [] }
    }
    const events: RunEvent[] = []
    for (let n = Math.round(dt / STEP); n > 0; n--) {
      step(run, [{ ...this.press(run, loadout), equip: loadout }], TUNE)
      events.push(...run.events)
      this.clock += STEP
    }
    return { run, events }
  }

  /** What the player presses: a lap of the room, or a whole chain, a few shots and a walk back to the middle. */
  private press({ heroes: [hero] }: Run, { weapon }: Loadout): Input {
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
    const back = shoot + 1.4
    input.attack = this.clock < chain - last * 0.7
    input.shoot = this.clock > shoot && this.clock < shoot + 0.8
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
    const { x, z } = this.run.heroes[0]
    return { at: new THREE.Vector3(x, MIDDLE + (close ? this.lift : 0), z), height: this.frame(close).height }
  }
}
