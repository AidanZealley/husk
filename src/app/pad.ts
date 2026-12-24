import { dist, type Vec } from '../sim/math.ts'
import type { Input, Run } from '../sim/run.ts'
import type { Tune } from '../sim/tune.ts'

const K = Math.SQRT1_2
/** Screen-relative (right, up) to world axes. */
export const world = (r: number, u: number) => ({ x: (r - u) * K, z: (-r - u) * K })

/** In the order of the browser's standard layout. */
const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'] as const
export type Button = (typeof BUTTONS)[number]
export const DASH: Button[] = ['a', 'lb']
export const ATTACK: Button[] = ['x', 'rb']
const SHOOT: Button[] = ['rt', 'y']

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
  get moving() { return !!(this.move.x || this.move.y) }
  get aiming() { return !!(this.aim.x || this.aim.y) }
  get active() { return this.moving || this.aiming || this.down.size > 0 }
}

/** As far as a shell flies, so the right stick covers every place one can land. */
const REACH = 9
/** How far to either side of where the hero is heading a blow finds its own target, in degrees. */
const LEAN = 53

function ahead(run: Run, way: Vec, degrees: number) {
  const h = run.hero
  const near = Math.cos((degrees * Math.PI) / 180) * Math.hypot(way.x, way.z)
  return run.foes
    .filter((f) => dist(f, h) < REACH && (f.x - h.x) * way.x + (f.z - h.z) * way.z > near * dist(f, h))
    .sort((a, b) => dist(a, h) - dist(b, h))[0]
}

/**
 * Holding LT stands still and aims with the left stick, so the right thumb can stay on the buttons. The right stick aims
 * on the move. Both get a little help. With neither, the hero goes for whatever is roughly ahead.
 */
export function padInput(pad: Pad, run: Run, tune: Tune, tapped: { attack: boolean; dash: boolean }): Input {
  const h = run.hero
  const left = world(pad.move.x, pad.move.y)
  const brace = pad.held('lt') && !pad.aiming
  const way = pad.aiming ? world(pad.aim.x, pad.aim.y) : pad.moving ? left : { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  const aim = ahead(run, way, pad.aiming || brace ? tune.aimHelp : LEAN) ?? { x: h.x + way.x * REACH, z: h.z + way.z * REACH }
  return {
    move: brace ? { x: 0, z: 0 } : left, goto: null, aim: { x: aim.x, z: aim.z }, brace,
    attack: tapped.attack || pad.held(...ATTACK), shoot: pad.held(...SHOOT), dash: tapped.dash,
  }
}
