import * as THREE from 'three'
import type { Pipeline } from '../render/pipeline'
import { dist } from '../sim/math'
import type { Input, Run } from '../sim/run'
import type { Settings } from './settings'

const K = Math.SQRT1_2
/** Screen-relative (right, up) to world axes. */
const world = (r: number, u: number) => ({ x: (r - u) * K, z: (-r - u) * K })

const pad = () => navigator.getGamepads?.().find((g) => g?.connected)
const held = (p: Gamepad, ...buttons: number[]) => buttons.some((n) => p.buttons[n]?.pressed)

/** Keyboard, mouse and controller, turned into one simulation input per step. */
export class Controls {
  look = { x: 0, y: 0 }
  private keys = new Set<string>()
  private mouse = { x: innerWidth / 2, y: innerHeight / 2, left: false, right: false }
  /** Presses since the last step, so a tap shorter than a frame still counts. */
  private tapped = { attack: false, dash: false }
  private goto: Input['goto'] = null
  private padDash = false
  /** Controller buttons that were down when `menu` last looked, and when a direction held down moves on again. */
  private padHeld = new Set<string>()
  private padNext = 0
  private aim = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, private pipe: Pipeline) {
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest?.('textarea, input')) return
      if (e.code === 'Space') e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      if (e.code === 'Space') this.tapped.dash = true
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.release())
    addEventListener('pointermove', (e) => this.point(e))
    canvas.addEventListener('pointerdown', (e) => {
      this.point(e)
      if (e.button === 0) this.mouse.left = this.tapped.attack = true
      if (e.button === 2) this.mouse.right = true
    })
    addEventListener('pointerup', (e) => {
      if (e.button === 0) this.mouse.left = false
      if (e.button === 2) this.mouse.right = false
    })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }

  release() {
    this.keys.clear()
    this.mouse.left = this.mouse.right = this.tapped.attack = this.tapped.dash = false
    this.goto = null
    // A button still held from a menu is not a dash.
    this.padDash = true
  }

  /** What was pressed on the controller since the last frame, for opening and using the bag. */
  menu(now: number): Set<'bag' | 'back' | 'press' | 'left' | 'right' | 'up' | 'down' | 'before' | 'after'> {
    const p = pad()
    if (!p) return new Set()
    const [x, y] = [p.axes[0] ?? 0, p.axes[1] ?? 0]
    const down = {
      bag: held(p, 8), back: held(p, 1), press: held(p, 0), before: held(p, 4), after: held(p, 5),
      left: held(p, 14) || x < -0.6, right: held(p, 15) || x > 0.6, up: held(p, 12) || y < -0.6, down: held(p, 13) || y > 0.6,
    }
    const names = (Object.keys(down) as (keyof typeof down)[]).filter((k) => down[k])
    const pressed = new Set(names.filter((k) => !this.padHeld.has(k)))
    if (pressed.size) this.padNext = now + 380
    else if (now > this.padNext) {
      for (const k of ['left', 'right', 'up', 'down'] as const) if (down[k]) pressed.add(k)
      this.padNext = now + 120
    }
    this.padHeld = new Set(names)
    return pressed
  }

  private point(e: PointerEvent) {
    this.mouse.x = e.clientX
    this.mouse.y = e.clientY
    this.look = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 }
  }

  read(run: Run, focus: THREE.Vector3, scheme: Settings['scheme']): Input {
    const down = (...codes: string[]) => (codes.some((c) => this.keys.has(c)) ? 1 : 0)
    const aim = this.pipe.ground(this.mouse.x, this.mouse.y, focus, this.aim)
    const press = this.mouse.left || this.tapped.attack
    const input: Input = {
      move: world(down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')),
      goto: null,
      aim: { x: aim.x, z: aim.z },
      attack: press,
      shoot: this.mouse.right || !!down('KeyQ'),
      dash: this.tapped.dash,
    }
    if (scheme === 'mouse') {
      input.move = { x: 0, z: 0 }
      input.attack = false
      if (press) {
        const foe = run.foes.find((f) => dist(f, input.aim) < 1.2)
        if (down('ShiftLeft') || (foe && dist(foe, run.hero) < 2.5)) {
          input.attack = true
          this.goto = null
        } else this.goto = input.aim
      }
      input.goto = this.goto
    } else this.goto = null
    this.pad(run, input)
    this.tapped.attack = this.tapped.dash = false
    return input
  }

  private pad(run: Run, input: Input) {
    const p = pad()
    if (!p) return
    const [lx, ly, rx, ry] = [p.axes[0] ?? 0, p.axes[1] ?? 0, p.axes[2] ?? 0, p.axes[3] ?? 0]
    const moving = Math.hypot(lx, ly) > 0.2
    const aiming = Math.hypot(rx, ry) > 0.3
    if (moving) input.move = world(lx, -ly)
    const dash = held(p, 0, 5)
    if (moving || aiming || dash || held(p, 2, 3, 7)) {
      const h = run.hero
      const d = aiming ? world(rx, -ry) : moving ? input.move : { x: Math.sin(h.facing), z: Math.cos(h.facing) }
      input.aim = { x: h.x + d.x * 5, z: h.z + d.z * 5 }
      if (!aiming) {
        // Without a second stick, lean toward the nearest foe roughly ahead.
        const l = Math.hypot(d.x, d.z) || 1
        const foe = run.foes
          .filter((f) => dist(f, h) < 8 && ((f.x - h.x) * d.x + (f.z - h.z) * d.z) / (dist(f, h) * l || 1) > 0.6)
          .sort((a, b) => dist(a, h) - dist(b, h))[0]
        if (foe) input.aim = { x: foe.x, z: foe.z }
      }
    }
    input.attack ||= held(p, 2)
    input.shoot ||= held(p, 7, 3)
    input.dash ||= dash && !this.padDash
    this.padDash = dash
  }
}
