import { dist, type Vec } from '../sim/math.ts'
import { unit } from '../sim/space.ts'
import type { Aimed, Hero, Input, Run } from '../sim/run.ts'

const K = Math.SQRT1_2
/** Screen-relative (right, up) to world axes. */
export const world = (r: number, u: number) => ({ x: (r - u) * K, z: (-r - u) * K })

/** In the order of the browser's standard layout. */
const BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'] as const
export type Button = (typeof BUTTONS)[number]
export const DASH: Button[] = ['a', 'lt']
/** Held, it turns the trigger over to the spell. */
const LOADS: Button[] = ['lb']
export const HEAVY: Button[] = ['y']
export const ATTACK: Button[] = ['x', 'rb']
export const SHOOT: Button[] = ['rt']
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
  /** The trigger was pressed for a spell, and is the spell's until it is let go. Otherwise it would go on to shoot as LB comes up. */
  private loaded = false
  private down = new Set<Button>()

  /** Looks at the controller once per frame, and gives the buttons that went down since the last look. */
  poll(dead: number): Button[] {
    // One the browser has no standard layout for would have its sticks and buttons in unknown places.
    const g = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard')
    this.move = stick(g?.axes[0], g?.axes[1], dead)
    this.aim = stick(g?.axes[2], g?.axes[3], dead)
    const before = this.down
    this.down = new Set(BUTTONS.filter((_, i) => g?.buttons[i]?.pressed))
    const pressed = [...this.down].filter((b) => !before.has(b))
    this.loaded = this.held(...SHOOT) && (this.loaded || (this.casting && SHOOT.some((b) => pressed.includes(b))))
    return pressed
  }
  /** Whether there is one, which browsers only tell once a button on it was pressed. */
  get connected() { return !!navigator.getGamepads?.().some((g) => g?.connected && g.mapping === 'standard') }
  held(...buttons: Button[]) {
    return buttons.some((b) => this.down.has(b))
  }
  /** A short knock in the hands, on controllers and browsers that can. */
  knock(strong: number, weak: number, ms: number) {
    const g = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard')
    void g?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {})
  }
  /** Whether the trigger casts just now, instead of shooting. */
  get casting() { return this.held(...LOADS) }
  /** Whether the gun is being fired, by someone who has a spell or not. */
  shoots(spell: boolean) { return this.held(...SHOOT) && !(spell && (this.casting || this.loaded)) }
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

/** Whoever is nearest of those roughly one way, which is the way the hero faces unless it says another. If there is nobody, a place out there. */
export function ahead(run: Run, h: Hero, way: Vec = { x: Math.sin(h.facing), z: Math.cos(h.facing) }): Vec {
  const near = LEAN * Math.hypot(way.x, way.z)
  return run.foes
    .filter((f) => dist(f, h) < REACH && (f.x - h.x) * way.x + (f.z - h.z) * way.z > near * dist(f, h))
    .sort((a, b) => dist(a, h) - dist(b, h))[0] ?? { x: h.x + way.x * REACH, z: h.z + way.z * REACH }
}

/**
 * The right stick aims while the left one runs. Shots go exactly where it points, because the stage draws that line. Left
 * alone, the hero goes for whatever is roughly ahead. A heavy attack that is held is aimed with the left one, because the thumb that holds its
 * button is the one the right stick needs. `exact` says it is, and then it goes that way and looks for nobody.
 */
export function padInput(pad: Pad, run: Run, h: Hero, tapped: { attack: boolean; heavy: boolean; cast: boolean; dash: boolean }, exact = false): Input {
  const move = world(pad.move.x, pad.move.y)
  const way = pad.moving ? unit(move) : { x: Math.sin(h.facing), z: Math.cos(h.facing) }
  const aim = pad.aiming ? pointed(pad, h) : exact ? { x: h.x + way.x * REACH, z: h.z + way.z * REACH } : ahead(run, h, pad.moving ? move : undefined)
  return {
    move, goto: null, aim: { x: aim.x, z: aim.z },
    attack: tapped.attack, heavy: tapped.heavy, shoot: pad.shoots(!!h.loadout.spell), points: pad.aiming && !(h.loadout.spell && pad.casting), ...(tapped.cast && { cast: castAhead(pad, h) }), dash: tapped.dash, use: pad.held(...USE),
  }
}
