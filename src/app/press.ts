import type { Vec } from '../sim/math.ts'
import type { Input } from '../sim/run.ts'

/** How near an enemy has to be to be struck from where the hero stands. */
const NEAR = 2.5

/**
 * What the button means to whoever walks by pressing, with a mouse or a finger. The press decides, once, what the button is for until it
 * is let go. The floor is for walking. An enemy, or Shift, is for striking, after going up to it if it is too far. So nobody on their way
 * begins to gather because an enemy came under the cursor, and nobody who gathers walks off because it left.
 */
export class Press {
  private errand: 'walk' | 'approach' | 'strike' = 'walk'
  private goto: Vec | null = null

  forget() {
    this.goto = null
  }

  /** `pressed` is since the last step, and `foe` is how far off the enemy under the cursor is, if there is one. */
  read({ pressed, held, shift, foe, at }: { pressed: boolean; held: boolean; shift: boolean; foe: number | null; at: Vec }): Pick<Input, 'attack' | 'hold' | 'goto'> {
    const near = foe !== null && foe < NEAR
    if (pressed) this.errand = shift || near ? 'strike' : foe !== null ? 'approach' : 'walk'
    const arrived = this.errand === 'approach' && held && near
    if (arrived) this.errand = 'strike'
    const strikes = this.errand === 'strike'
    if (pressed || held) this.goto = strikes ? null : at
    return { attack: strikes && (pressed || arrived), hold: strikes && held, goto: this.goto }
  }
}
