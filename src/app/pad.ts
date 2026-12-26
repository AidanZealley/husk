import { dist, type Vec } from '../sim/math.ts'
import type { Aimed, Hero, Input, Run } from '../sim/run.ts'

const K = Math.SQRT1_2
/** Screen-relative (right, up) to world axes. */
export const world = (r: number, u: number) => ({ x: (r - u) * K, z: (-r - u) * K })

/** In the order of the browser's standard layout. */
const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'] as const
export type Button = (typeof BUTTONS)[number]
export const DASH: Button[] = ['a', 'lt']
export const CAST: Button[] = ['lb']
export const ATTACK: Button[] = ['x', 'rb']
export const SHOOT: Button[] = ['rt', 'y']
const USE: Button[] = ['b']

/** How far the stick is pushed, from 0 at the edge of the dead zone to 1 just short of the rim, which worn sticks never reach. */
function stick(x = 0, y = 0, dead: number) {
  const far = Math.hypot(x, y)
  if (far <= dead) return { x: 0, y: 0 }
  const push = Math.min(1, (far - dead) / (0.95 - dead)) / far
  return { x: x * push, y: -y * push }
}

/** The controller as it was at the last look. Sticks point right and up. */
export class Pad {
  move = { x: 0, y: 0 }
  aim = { x: 0, y: 0 }
  private down = new Set<Button>()

  /** Looks at the controller once per frame, and gives the buttons that went down since the last look. */
  poll(dead: number): Button[] {
    // One the browser has no standard layout for would have its sticks and buttons in unknown places.
    const g = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard')
    this.move = stick(g?.axes[0], g?.axes[1], dead)
    this.aim = stick(g?.axes[2], g?.axes[3], dead)
    const before = this.down
    this.down = new Set(BUTTONS.filter((_, i) => g?.buttons[i]?.pressed))
    return [...this.down].filter((b) => !before.has(b))
  }
  held(...buttons: Button[]) {
    return buttons.some((b) => this.down.has(b))
  }
  /** A short knock in the hands, on controllers and browsers that can. */
  knock(strong: number, weak: number, ms: number) {
    const g = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard')
    void g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {})
  }
  get moving() { return !!(this.move.x || this.move.y) }
  get aiming() { return !!(this.aim.x || this.aim.y) }
  get active() { return this.moving || this.aiming || this.down.size > 0 }
}

/** As far as a shell flies, so the right stick covers every place one can land. */
const REACH = 9
/** How far to either side of where the hero is heading a blow finds its own target, as a cosine. */
const LEAN = 0.6
/** The same for a spell that is pointed with the right stick, which is meant more exactly. */
const POINTED = 0.85

/** The place the right stick points at. */
export const pointed = (pad: Pad, h: Vec): Vec => {
  const way = world(pad.aim.x, pad.aim.y)
  return { x: h.x + way.x * REACH, z: h.z + way.z * REACH }
}

/** Where a spell goes for whoever has no cursor: to someone near the way the right stick points, or else near the way they are heading. */
export function castAhead(pad: Pad, h: Hero): Aimed {
  if (pad.aiming) return { way: world(pad.aim.x, pad.aim.y), lean: POINTED }
  return { way: pad.moving ? world(pad.move.x, pad.move.y) : { x: Math.sin(h.facing), z: Math.cos(h.facing) }, lean: LEAN }
}

/**
 * The right stick aims while the left one runs. Shots go exactly where it points, because the stage draws that line. Left
 * alone, the hero goes for whatever is roughly ahead.
 */
export function padInput(pad: Pad, run: Run, h: Hero, tapped: { attack: boolean; cast: boolean; dash: boolean }): Input {
  const move = world(pad.move.x, pad.move.y)
  let aim = pointed(pad, h)
  if (!pad.aiming) {
    const way = pad.moving ? move : { x: Math.sin(h.facing), z: Math.cos(h.facing) }
    const near = LEAN * Math.hypot(way.x, way.z)
    aim = run.foes
      .filter((f) => dist(f, h) < REACH && (f.x - h.x) * way.x + (f.z - h.z) * way.z > near * dist(f, h))
      .sort((a, b) => dist(a, h) - dist(b, h))[0] ?? { x: h.x + way.x * REACH, z: h.z + way.z * REACH }
  }
  return {
    move, goto: null, aim: { x: aim.x, z: aim.z },
    attack: tapped.attack, hold: pad.held(...ATTACK), shoot: pad.held(...SHOOT), ...(tapped.cast && { cast: castAhead(pad, h) }), dash: tapped.dash, use: pad.held(...USE),
  }
}
