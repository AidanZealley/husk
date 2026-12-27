import * as THREE from 'three'
import { type Arms, classesOf } from '../render/arms'
import type { Place } from '../profile/items'
import type { Thing } from '../profile/profile'
import { FACING } from '../render/bench'
import type { View } from '../render/stage'
import { R, U } from '../render/view'
import { ARENAS } from '../sim/arenas'
import { type Vec, wrap } from '../sim/math'
import { newRun, type Run } from '../sim/run'
import { defaultTune } from '../sim/tune'

const EMPTY = newRun(ARENAS.crypt, 0, defaultTune())
/** Open floor in every arena, away from the strongest lamps. In a dive the hero stays where they are. */
const SPOT = { x: 4.4, z: 4.4 }
/** Seconds that a look rests on something before the hero puts it on. */
const REST = 0.15
type Tried = Pick<Thing, 'kind' | 'temper'> | null
/** Seconds the camera is taken to be on its way. Nothing is put on meanwhile, because a frame that takes long would be seen in it. */
const GLIDE = 0.45
/** What the camera is on: the whole hero, or one thing they wear or hold. */
export type Shot = Place | 'whole'
/**
 * How each is shown: how far round the hero is turned from facing the eye, and how much is in sight round the points of it that `spots` gives, in
 * metres across and up. `up` moves the middle of the picture from the middle of those.
 */
const SHOTS: Record<Shot, { turn: number; wide: number; tall: number; up?: number }> = {
  whole: { turn: 0.12, wide: 1.7, tall: 2.9 },
  helm: { turn: 0.3, wide: 0.85, tall: 1.2, up: -0.05 },
  chest: { turn: 0.2, wide: 0.85, tall: 0.9, up: -0.12 },
  gloves: { turn: 0.7, wide: 0.5, tall: 0.75 },
  legs: { turn: 0.2, wide: 0.45, tall: 0.7 },
  boots: { turn: 0.45, wide: 0.35, tall: 0.55, up: -0.05 },
  cloak: { turn: Math.PI, wide: 0.75, tall: 0.6 },
  weapon: { turn: 0.9, wide: 0.45, tall: 0.6 },
  gun: { turn: 0.75, wide: 0.45, tall: 0.6 },
}

/** The hero on show for the inventory, the smith and the trader: alone on the floor of the current place, turning slowly until dragged, or turned to show what is looked at. */
export class Portrait {
  facing = 0.9
  spot: Vec = SPOT
  private floor = 0
  private held = false
  /** What the camera is on, since when, and how far the hero was dragged round from how that shows them. */
  private shot: Shot | 'anvil' | 'piece' | undefined
  private since = 0
  private dragged = 0
  /** What the hero has on of what is looked at, or undefined while nobody is on show. */
  private on: Tried | undefined
  private wanted: Tried = null
  private rested = 0

  constructor(canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', () => { this.held = true })
    addEventListener('pointerup', () => { this.held = false })
    addEventListener('pointercancel', () => { this.held = false })
    addEventListener('pointermove', (e) => { if (!this.held) return; this.facing += e.movementX * 0.012; this.dragged += e.movementX * 0.012 })
  }

  /**
   * Says what the hero tries on, for what is looked at. Cutting them anew takes a slow machine a tenth of a second, so what is only passed by is never
   * put on: it has to be rested on, with no direction held and the camera there. The same thing at another temper is on at once, and so is anything that is `sure`. Call every frame.
   */
  fit(looked: Tried, passing: boolean, sure: boolean, dt: number): Tried {
    this.rested = passing || looked?.kind !== this.wanted?.kind ? 0 : this.rested + dt
    this.wanted = looked
    const there = !this.shot || this.since >= GLIDE
    if (this.on === undefined || sure || (this.rested >= REST && there) || looked?.kind === this.on?.kind) this.on = looked
    return this.on
  }
  /** Nobody is on show any more. */
  leave() { this.on = this.shot = undefined }

  /** The view of the whole hero or of one place of theirs, in one part of the window, and the hero turned to show it. `spots` is where it is. The stage glides there from wherever it was. Call every frame. */
  show(shot: Shot, hole: DOMRect, spots: readonly THREE.Vector3[], dt: number): View {
    const { turn, wide, tall, up = 0 } = SHOTS[shot]
    if (this.aim(shot, dt)) this.facing = FACING + turn
    if (!this.held) this.facing += wrap(FACING + turn + this.dragged - this.facing) * (1 - Math.exp(-dt * 7))
    if (!spots.length) return this.look(new THREE.Vector3(this.spot.x, this.floor + 1.12, this.spot.z), hole, tall, wide)
    const [across, high] = [R, U].map((axis) => { const all = spots.map((s) => s.dot(axis)); return Math.max(...all) - Math.min(...all) })
    const middle = spots.reduce((sum, s) => sum.add(s), new THREE.Vector3()).divideScalar(spots.length)
    return this.look(middle.addScaledVector(U, up), hole, high + tall, across + wide)
  }

  /** The same for what lies on the smith's anvil, whose top is `at`: with the anvil round it, or `close` to it, with room under it for what it takes. */
  piece(at: THREE.Vector3, hole: DOMRect, close: boolean, dt: number): View {
    this.aim(close ? 'piece' : 'anvil', dt)
    return this.look(at.clone().addScaledVector(U, close ? 0.12 : 0.36), hole, close ? 2.15 : 2, close ? 1.35 : 1.4)
  }
  /** Notes what the camera is on now. True if it was on nothing, and so is there at once. */
  private aim(shot: NonNullable<typeof this.shot>, dt: number) {
    const first = !this.shot
    if (shot !== this.shot) { this.dragged = 0; this.since = first ? GLIDE : 0 }
    this.shot = shot
    this.since += dt
    return first
  }

  /** The hero's own run with everything else taken out, which is all the stage needs to draw them. */
  run({ area, groups }: Run, hero: Vec, arms: Arms, dt: number, me = 0): Run {
    this.floor = area.terrain?.height(hero) ?? 0
    this.spot = area.shape.kind === 'plan' ? { x: hero.x, z: hero.z } : SPOT
    if (!this.held) this.facing += dt * 0.5
    // In their own place, because the stage knows them by it. Any before them are left out. On the hip a gun is hardly to be seen, so they hold it up.
    const heroes: Run['heroes'] = []
    heroes[me] = { ...EMPTY.heroes[0], ...this.spot, facing: this.facing, loadout: classesOf(arms), points: this.shot === 'gun' }
    return { ...EMPTY, area, groups, heroes }
  }

  /** A place in the world in the middle of one part of the window, with at least so much of what is round it in sight. */
  look(at: THREE.Vector3, { x, y, width, height }: DOMRect, tall: number, wide: number): View {
    const unit = Math.max(tall / height, wide / width)
    return { at: at.clone().addScaledVector(R, (innerWidth / 2 - x - width / 2) * unit).addScaledVector(U, (y + height / 2 - innerHeight / 2) * unit), height: unit * innerHeight }
  }

  /** Seen from `height` world units, or from however far fits the hero in one part of the window, and centred there. `near` fills that part with them and lets what they hold go past its edges. */
  view(frame: number | DOMRect, near = false): View {
    if (typeof frame === 'number') return { at: new THREE.Vector3(this.spot.x, this.floor + 0.95, this.spot.z), height: frame }
    const [tall, wide] = near ? [3.05, 1.7] : [4.7, 2.9]
    return this.look(new THREE.Vector3(this.spot.x, this.floor + 1.12, this.spot.z), frame, tall, wide)
  }
}
