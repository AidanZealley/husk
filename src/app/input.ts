import * as THREE from 'three'
import type { Pipeline } from '../render/pipeline'
import { dist } from '../sim/math'
import type { Aimed, Hero, Input, Run } from '../sim/run'
import type { Tune } from '../sim/tune'
import { canPay, costOf } from '../sim/dust'
import { Draw } from './draw'
import { ahead, ATTACK, type Button, castAhead, DASH, HEAVY, Pad, padInput, pointed, SHOOT, world } from './pad'
import { Press } from './press'
import type { Settings } from './settings'

/** Their bits in `PointerEvent.buttons`. */
const LEFT = 1, RIGHT = 2
/** What was pressed since the last step. */
type Tapped = { attack: boolean; heavy: boolean; cast: boolean; dash: boolean; use: boolean }
const NOTHING: Tapped = { attack: false, heavy: false, cast: false, dash: false, use: false }
const KEYS: Partial<Record<string, keyof Tapped>> = { Space: 'dash', KeyR: 'cast' }
const DRAWS = 'KeyE'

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
  private tapped = NOTHING
  /** The press for a heavy attack or a spell came from its button on the page, which says nothing of where. */
  private blind = false
  /** A pointer is held on the button that goes through a door or down into a dungeon. */
  private pressing = false
  /** The heavy attack's key or button. */
  private draw = new Draw()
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
      const does = KEYS[e.code]
      if (does) this.tapped = { ...this.tapped, [does]: true }
      if (e.code === DRAWS) this.draw.press(performance.now())
    })
    addEventListener('keyup', (e) => {
      this.keys.delete(e.code)
      if (e.code === DRAWS) this.draw.letGo(performance.now())
    })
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
    this.tapped = NOTHING
    this.blind = false
    this.second = null
    this.pressing = false
    this.press.forget()
    this.draw.callOff()
  }

  /** Makes a button on the page count for as long as it is held, by a mouse or a finger. */
  holds(button: HTMLElement) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault() // so that it never takes focus, or the space bar would press it
      this.use('keys')
      this.pressing = true
      // However short, it counts.
      this.tapped = { ...this.tapped, use: true }
    })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, () => { this.pressing = false })
    button.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  /** Makes a button on the page a heavy attack or a spell, at whoever is ahead. A finger on it has nothing left to aim with, so it does not wait to be let go. */
  does(button: HTMLElement, what: 'heavy' | 'cast') {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      this.use('keys')
      this.tapped = { ...this.tapped, [what]: true }
      this.blind = true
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
    if (pressed & LEFT) this.tapped = { ...this.tapped, attack: true }
  }

  private use(device: Controls['device']) {
    if (device === this.device) return
    this.device = device
    this.press.forget()
    this.draw.callOff()
    document.body.dataset.device = device // shows its buttons wherever one is named, and hides the cursor
  }

  /** Whether any of these keys is down. */
  anyDown(codes: readonly string[]) { return codes.some((c) => this.keys.has(c)) }
  /** Looks at the controller. Call once per frame. Gives the buttons that just went down. */
  poll(tune: Tune): Button[] {
    const pressed = this.pad.poll(tune.deadZone)
    if (this.pad.active) this.use('pad')
    if (this.device === 'pad') this.look = this.pad.aim
    // Kept until the next step, because a frame may pass without one.
    const any = (buttons: readonly Button[]) => pressed.some((b) => buttons.includes(b))
    const { attack, heavy, cast, dash, use } = this.tapped
    this.tapped = { attack: attack || any(ATTACK), heavy, cast: cast || (this.pad.casting && any(SHOOT)), dash: dash || any(DASH), use }
    if (any(HEAVY)) this.draw.press(performance.now())
    else if (this.device === 'pad' && !this.pad.held(...HEAVY)) this.draw.letGo(performance.now())
    return pressed
  }

  /** Where the right stick is aiming the gun, for the light the stage draws. Null while it rests, or while the trigger is the spell's. */
  sight(hero: Hero) {
    return this.device === 'pad' && this.pad.aiming && !this.spell(hero) ? pointed(this.pad, hero) : null
  }
  /** Where the spell would be sent, while LB is held. */
  spell(hero: Hero): Aimed | null {
    return this.device === 'pad' && this.pad.casting && hero.loadout.spell ? castAhead(this.pad, hero) : null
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
  read(run: Run, hero: Hero, focus: THREE.Vector3, { tune }: Settings): Input {
    const { blind } = this
    // The one way out of an attack that is being aimed, and it costs nothing.
    if (this.tapped.dash) this.draw.callOff()
    const busy = hero.buffer?.want === 'heavy' || hero.action.kind === 'signature'
    const drawn = this.draw.read(performance.now(), canPay(hero, costOf(hero, 'heavy', tune)), busy)
    const tapped = { ...this.tapped, heavy: this.tapped.heavy || drawn.heavy }
    this.tapped = NOTHING
    this.blind = false
    if (this.device === 'pad') return { ...padInput(this.pad, run, hero, tapped, drawn.exact), readies: drawn.readies }
    const down = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0)
    const on = ({ x, y }: { x: number; y: number }) => { const at = this.pipe.ground(x, y, focus, this.aim); return { x: at.x, z: at.z } }
    const at = on(this.mouse)
    const near = ahead(run, hero)
    const input: Input = {
      move: world(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')),
      goto: null,
      aim: tapped.heavy && blind ? { x: near.x, z: near.z } : this.second ? on(this.second) : at,
      attack: tapped.attack,
      heavy: tapped.heavy,
      readies: drawn.readies,
      shoot: !!(this.held & RIGHT) || !!down('KeyQ') || !!this.second,
      ...(tapped.cast && { cast: blind ? castAhead(this.pad, hero) : { at } }),
      dash: tapped.dash,
      use: tapped.use || this.pressing || !!down('KeyF'),
    }
    if (this.finger) {
      input.move = { x: 0, z: 0 }
      const foe = run.foes.find((f) => dist(f, at) < 1.2)
      Object.assign(input, this.press.read({ pressed: tapped.attack, held: !!(this.held & LEFT), foe: foe ? dist(foe, hero) : null, at }))
    } else this.press.forget()
    return input
  }
}
