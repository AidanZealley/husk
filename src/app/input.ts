import * as THREE from 'three'
import type { Pipeline } from '../render/pipeline'
import { dist, type Vec } from '../sim/math'
import type { Hero, Input, Run } from '../sim/run'
import type { Tune } from '../sim/tune'
import { ATTACK, type Button, DASH, Pad, padInput, pointed, world } from './pad'
import { Press } from './press'
import type { Settings } from './settings'

/** Keyboard, mouse and controller, turned into one simulation input per step. */
export class Controls {
  /** Where the camera leans: toward the cursor, or the way the right stick points. */
  look = { x: 0, y: 0 }
  readonly pad = new Pad()
  /** Whatever was touched last. Only it is listened to, so an idle mouse never pulls a controller's aim away. */
  device: 'keys' | 'pad' = 'keys'
  private keys = new Set<string>()
  private mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false }
  /** The last press was a finger's, and no key since. A finger has no keys to walk with, so wherever it presses, the hero goes. */
  private finger = false
  /** Presses since the last step, so a tap shorter than a frame still counts. */
  private tapped = { attack: false, dash: false }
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
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.release())
    addEventListener('pointermove', (e) => this.point(e))
    canvas.addEventListener('pointerdown', (e) => {
      this.point(e)
      this.finger = e.pointerType === 'touch'
      if (e.button === 0) this.mouse.left = this.tapped.attack = true
      if (e.button === 2) this.mouse.right = true
    })
    addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouse.left = false
      if (e.button === 2) this.mouse.right = false
    })
    // The browser took a finger over, for a gesture of its own.
    addEventListener('pointercancel', () => { this.mouse.left = this.mouse.right = false })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  release() {
    this.keys.clear()
    this.mouse.left = this.mouse.right = this.tapped.attack = this.tapped.dash = false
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

  private use(device: Controls['device']) {
    if (device === this.device) return
    this.device = device
    this.press.forget()
    document.body.dataset.device = device // shows its controls on the title screen, and hides the cursor
  }

  /** Looks at the controller. Call once per frame. Gives the buttons that just went down. */
  poll(tune: Tune): Button[] {
    const pressed = this.pad.poll(tune.deadZone)
    if (this.pad.active) this.use('pad')
    if (this.device === 'pad') this.look = this.pad.aim
    // Kept until the next step, because a frame may pass without one.
    this.tapped.attack ||= pressed.some((b) => ATTACK.includes(b))
    this.tapped.dash ||= pressed.some((b) => DASH.includes(b))
    return pressed
  }

  /** Where the right stick is aiming, for the mark the stage draws. Null while it rests. */
  sight(hero: Vec) {
    return this.device === 'pad' && this.pad.aiming ? pointed(this.pad, hero) : null
  }

  private point(e: PointerEvent) {
    // Browsers also report a still cursor when the page changes under it.
    if (e.type === 'pointermove' && !e.movementX && !e.movementY) return
    this.use('keys')
    this.mouse.x = e.clientX
    this.mouse.y = e.clientY
    this.look = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }
  }

  /** What the player asks of `hero`, who is theirs. */
  read(run: Run, hero: Hero, focus: THREE.Vector3, { scheme }: Settings): Input {
    const { tapped } = this
    this.tapped = { attack: false, dash: false }
    if (this.device === 'pad') return padInput(this.pad, run, hero, tapped)
    const down = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0)
    const aim = this.pipe.ground(this.mouse.x, this.mouse.y, focus, this.aim)
    const input: Input = {
      move: world(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')),
      goto: null,
      aim: { x: aim.x, z: aim.z },
      attack: tapped.attack,
      hold: this.mouse.left,
      shoot: this.mouse.right || !!down('KeyQ'),
      dash: tapped.dash,
      use: this.pressing || !!down('KeyF'),
    }
    if (scheme === 'mouse' || this.finger) {
      input.move = { x: 0, z: 0 }
      const foe = run.foes.find((f) => dist(f, input.aim) < 1.2)
      Object.assign(input, this.press.read({ pressed: tapped.attack, held: this.mouse.left, shift: !!down('ShiftLeft'), foe: foe ? dist(foe, hero) : null, at: input.aim }))
    } else this.press.forget()
    return input
  }
}
