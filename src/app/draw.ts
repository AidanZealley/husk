/** Held longer than this, in milliseconds, the heavy attack's button aims. Anything shorter is a tap, which finds its own target. */
const TAP = 150

/**
 * The heavy attack's button, which goes off when it is let go. This is the one place that knows whether it is down and since when. A tap goes at
 * whoever is ahead. Held on, it aims, and then it goes exactly where it was pointed.
 */
export class Draw {
  private now: { is: 'up' } | { is: 'down'; since: number } | /** Not yet read. */ { is: 'let go'; aimed: boolean } | /** Read, and the attack may still be turning. */ { is: 'gone' } = { is: 'up' }

  press(at: number) { this.now = { is: 'down', since: at } }
  /** Does nothing if it was called off since it went down. */
  letGo(at: number) { if (this.now.is === 'down') this.now = { is: 'let go', aimed: at - this.now.since >= TAP } }
  callOff() { this.now = { is: 'up' } }

  /**
   * What it asks for in this step. `pays` is whether there is dust enough: without it a press is passed on at once, for the soft no. `busy` is whether the
   * attack that was asked for has yet to end. Until then it stays where it was aimed, or it would swing round to somebody else.
   */
  read(at: number, pays: boolean, busy: boolean): { heavy: boolean; readies: boolean; exact: boolean } {
    const { now } = this
    const readies = now.is === 'down' && pays && at - now.since >= TAP
    const heavy = now.is === 'let go' || (now.is === 'down' && !pays)
    const exact = readies || (now.is === 'let go' && now.aimed) || (now.is === 'gone' && busy)
    if (heavy || (now.is === 'gone' && !busy)) this.now = { is: heavy && exact ? 'gone' : 'up' }
    return { heavy, readies, exact }
  }
}
