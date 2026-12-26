import * as THREE from 'three'
import type { Pipeline } from '../render/pipeline'
import { dist, type Vec } from '../sim/math'
import type { Hero, Input, Run } from '../sim/run'
import type { Tune } from '../sim/tune'
import { ATTACK, type Button, CAST, castAhead, DASH, Pad, padInput, pointed, world } from './pad'
import { Press } from './press'
import type { Settings } from './settings'

/** Their bits in `PointerEvent.buttons`. */
const LEFT = 1, RIGHT = 2

/** Keyboard, mouse and controller, turned into one simulation input per step. */
export class Controls {
  /** Where the camera leans: toward the cursor, or the way the right stick points. */
  look = { x: 0, y: 0 }
  readonly pad = new Pad()
  /** Whatever was touched last. Only it is listened to, so an idle mouse never pulls a controller's aim away. */
  device: 'keys' | 'pad' = 'keys'
  private keys = new Set<string>()
  private mouse = { x: innerWidth / 2, y: innerHeight / 2 }
  /** The mouse's buttons as the browser last gave them, one bit each. A first finger is the left one. */
  private buttons = 0
  /** Those of them that were pressed on the game and count until they are let go. */
  private held = 0
  /** The last press was a finger's, and no key since. A finger has no keys to walk with, so wherever it presses, the hero goes. */
  private finger = false
  /** A second finger, while the first is down. It is the right button: it shoots where it is, until it lifts. */
  private second: { id: number; x: number; y: number } | null = null
  /** Presses since the last step, so a tap shorter than a frame still counts. */
  private tapped = { attack: false, cast: false, dash: false }
  /** The press for a spell came from the button on the page, which says nothing of where. */
  private ahead = false
  /** A pointer is held on the button that goes down into a dungeon. */
  private pressing = false
  /** For whoever walks by pressing. */
  private press = new Press()
  private aim = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, private pipe: Pipeline) {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest?.('textarea, input')) return
      if (e.code === 'Space') e.preventDefault()
      if (e.repeat) return
      this.use('keys')
      this.keys.add(e.code)
      this.finger = false
      if (e.code === 'Space') this.tapped.dash = true
      if (e.code === 'KeyE') this.tapped.cast = true
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.release())
    addEventListener('pointermove', (e) => this.point(e))
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && !e.isPrimary) {
        this.second ??= { id: e.pointerId, x: e.clientX, y: e.clientY }
        return
      }
      this.point(e)
      this.finger = e.pointerType === 'touch'
    })
    // While one button is down, another going down or up is only told as a move. So every event is asked which are down.
    // A cancel is the browser taking a finger over, for a gesture of its own.
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) addEventListener(type, (e) => this.hear(e, e.target === canvas))
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, (e) => { if (this.second?.id === e.pointerId) this.second = null })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  release() {
    this.keys.clear()
    this.held = 0
    this.tapped = { attack: false, cast: false, dash: false }
    this.ahead = false
    this.second = null
    this.pressing = false
    this.press.forget()
  }

  /** Makes a button on the page count for as long as it is held, by a mouse or a finger. */
  holds(button: HTMLElement) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault() // so that it never takes focus, or the space bar would press it
      this.use('keys')
      this.pressing = true
    })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => { this.pressing = false })
    button.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Makes a button on the page cast, at whoever is ahead. */
  casts(button: HTMLElement) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      this.use('keys')
      this.tapped.cast = this.ahead = true
    })
    button.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Takes in which buttons are down. One only counts if it went down on the game. */
  private hear({ buttons, pointerType, isPrimary }: PointerEvent, here: boolean) {
    if (pointerType === 'touch' && !isPrimary) return
    const pressed = here ? buttons & ~this.buttons : 0
    this.buttons = buttons
    this.held = (this.held & buttons) | pressed
    if (pressed) this.use('keys')
    this.tapped.attack ||= !!(pressed & LEFT)
  }

  private use(device: Controls['device']) {
    if (device === this.device) return
    this.device = device
    this.press.forget()
    document.body.dataset.device = device // shows its controls on the title screen, and hides the cursor
  }

  /** Whether any of these keys is down. */
  anyDown(codes: readonly string[]) { return codes.some((c) => this.keys.has(c)) }
  /** Looks at the controller. Call once per frame. Gives the buttons that just went down. */
  poll(tune: Tune): Button[] {
    const pressed = this.pad.poll(tune.deadZone)
    if (this.pad.active) this.use('pad')
    if (this.device === 'pad') this.look = this.pad.aim
    // Kept until the next step, because a frame may pass without one.
    this.tapped.attack ||= pressed.some((b) => ATTACK.includes(b))
    this.tapped.cast ||= pressed.some((b) => CAST.includes(b))
    this.tapped.dash ||= pressed.some((b) => DASH.includes(b))
    return pressed
  }

  /** Where the right stick is aiming, for the mark the stage draws. Null while it rests. */
  sight(hero: Vec) {
    return this.device === 'pad' && this.pad.aiming ? pointed(this.pad, hero) : null
  }

  private point(e: PointerEvent) {
    if (this.second?.id === e.pointerId) return void Object.assign(this.second, { x: e.clientX, y: e.clientY })
    // Browsers also report a still cursor when the page changes under it.
    if (e.type === 'pointermove' && !e.movementX && !e.movementY) return
    this.use('keys')
    this.mouse.x = e.clientX
    this.mouse.y = e.clientY
    this.look = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }
  }

  /** What the player asks of `hero`, who is theirs. */
  read(run: Run, hero: Hero, focus: THREE.Vector3, { scheme }: Settings): Input {
    const { tapped, ahead } = this
    this.tapped = { attack: false, cast: false, dash: false }
    this.ahead = false
    if (this.device === 'pad') return padInput(this.pad, run, hero, tapped)
    const down = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0)
    const on = ({ x, y }: { x: number; y: number }) => { const at = this.pipe.ground(x, y, focus, this.aim); return { x: at.x, z: at.z } }
    const at = on(this.mouse)
    const input: Input = {
      move: world(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')),
      goto: null,
      aim: this.second ? on(this.second) : at,
      attack: tapped.attack,
      hold: !!(this.held & LEFT),
      shoot: !!(this.held & RIGHT) || !!down('KeyQ') || !!this.second,
      ...(tapped.cast && { cast: ahead ? castAhead(this.pad, hero) : { at } }),
      dash: tapped.dash,
      use: this.pressing || !!down('KeyF'),
    }
    if (scheme === 'mouse' || this.finger) {
      input.move = { x: 0, z: 0 }
      const foe = run.foes.find((f) => dist(f, at) < 1.2)
      Object.assign(input, this.press.read({ pressed: tapped.attack, held: !!(this.held & LEFT), shift: !!down('ShiftLeft'), foe: foe ? dist(foe, hero) : null, at }))
    } else this.press.forget()
    return input
  }
}
