import { type Bad, isRoom, type Link, type LinkState, newRoom, viaRelay, worse } from '../net/link'
import { type Me, Session } from '../net/session'
import { pack, packNow, type Seat, unpack } from '../net/wire'
import type { Placed } from '../sim/run'
import { type Dive, findsOf } from '../sim/dive'
import { $ } from './page'

/**
 * Playing with a friend: the page's side of it. This has the link, the line and the panel on the title screen. What two pages agree on is
 * all in `src/net/`, and `main.ts` still decides what is on the screen.
 */

/** `#lead=…` is the page that made the link, and `#play=…` is the link. Either can be loaded again and comes back to its seat. */
const PLACES = { lead: 0, play: 1 } as const satisfies Record<string, Seat>
export function invited(): { room: string; seat: Seat } | null {
  const [, how, room] = /^#(lead|play)=(.+)$/.exec(location.hash) ?? []
  return isRoom(room) ? { room, seat: PLACES[how as keyof typeof PLACES] } : null
}
const linkTo = (room: string) => `${location.origin}${location.pathname}#play=${room}`

/** `?lag=80,20,0.01` makes everything heard late, uneven and incomplete, to feel what distance does. */
function badness(): Bad | null {
  const all = new URLSearchParams(location.search).get('lag')?.split(',').map(Number)
  if (!all?.length || !all.every((n) => n >= 0 && n < 5000)) return null
  const [trip, jitter = 0, loss = 0] = all
  return { trip, jitter, loss }
}

export class Friend {
  readonly net: Session
  private link: Link
  private line: LinkState = 'joining'
  /** Set while a message is being packed. A truth that is ready before the last one left would only wait behind it. */
  private packing = false
  private clock: Worker

  /** `beat` is called about thirty times a second, whether or not the page is in sight. */
  constructor(readonly room: string, readonly seat: Seat, beat: () => void) {
    this.net = new Session(seat, __VERSION__, () => performance.now())
    const ends = {
      heard: async (bytes: Uint8Array) => {
        const say = await unpack(bytes)
        if (say) this.net.hear(say, performance.now())
      },
      changed: (state: LinkState) => { this.line = state },
    }
    const bad = badness()
    this.link = viaRelay(room, seat, bad ? worse(ends, bad) : ends)
    this.clock = new Worker(new URL('./clock.worker.ts', import.meta.url), { type: 'module' })
    this.clock.onmessage = beat
    history.replaceState(null, '', `#${seat ? 'play' : 'lead'}=${room}`)
    sessionStorage.setItem('husk.room', room)
  }

  /** Says whatever is due. */
  async speak(me: Omit<Me, 'read'>) {
    if (this.packing) return
    const say = this.net.tell(performance.now(), me)
    if (!say) return
    this.packing = true
    try { this.link.send(await pack(say) as Uint8Array<ArrayBuffer>) } finally { this.packing = false }
  }

  /** The page is closing, or coming back in a moment. */
  hush(me: Omit<Me, 'read'>) { this.link.send(packNow(this.net.bye(me)) as Uint8Array<ArrayBuffer>) }
  /** For good. */
  leave(me: Omit<Me, 'read'>) {
    this.hush(me)
    this.link.close()
    this.clock.terminate()
    history.replaceState(null, '', location.pathname + location.search)
    sessionStorage.removeItem('husk.room')
  }

  /** What to say about the other side, or nothing while all is well. `sums` is how long this machine takes for a fixed calculation. */
  news(sums: number): string {
    if (this.line === 'replaced') return 'This link is open somewhere else, so you play on without your friend.'
    if (this.line === 'joining') return 'The line is down. Trying again.'
    if (this.net.stranger) return 'Your friend has another version of the game. Both of you, load the page again.'
    const where = this.net.where(performance.now())
    if (this.net.pause.on && where !== 'gone') return this.net.pause.by === this.seat ? 'Paused for both of you.' : 'Your friend paused the game. Either of you can resume.'
    // At the end each looks at what they found, and nobody plays for anyone.
    if (where === 'here' || (where === 'busy' && this.net.over(performance.now()))) return ''
    if (where === 'busy' && this.net.run) return 'Your friend is busy, so a bot plays for them.'
    if (where === 'busy') return !this.seat && sums && this.net.sums > sums * 2 ? 'Your friend is here. Their machine is the slower one, so it would go a little better if they made the link.' : this.seat ? 'You are there. Your friend starts the dive.' : 'Your friend is here.'
    return this.net.friend ? 'Your friend is gone. A bot plays for them until they are back.' : 'Your friend has not come yet. A bot plays for them until then.'
  }
}

/** Everything there is to find in a dive, by its id, from this page's own copy of it. */
let dealt: { of: string; all: Map<string, Placed> } | null = null
export function findIn(dive: Dive, id: string): Placed | undefined {
  const { where: _, hp, ammo, time, kills, ...way } = dive
  void [hp, ammo, time, kills]
  const of = JSON.stringify(way)
  if (dealt?.of !== of) dealt = { of, all: new Map(Object.values(findsOf(dive)).flat().map((f) => [f.id, f])) }
  return dealt!.all.get(id)
}

/** The panel. `sums` is how long this machine takes for a fixed calculation, in milliseconds, which is about 11 on a quick one. */
export function invitation(hooks: { make(): string; join(): void; dive(): void; sums(): number }) {
  const panel = $('#with-friend')
  const show = (part: 'make' | 'made' | 'come') => {
    panel.hidden = false
    for (const p of panel.querySelectorAll<HTMLElement>('[data-part]')) p.hidden = p.dataset.part !== part
    panel.querySelector<HTMLElement>(`[data-part=${part}] button`)?.focus()
  }
  $('#friend').onclick = () => {
    const sums = hooks.sums()
    $('#machine').textContent = sums < 20
      ? `Whoever opens the link has more to work out than whoever makes it. This machine is quick (${sums} ms for our sums), so if your friend's is slower, it is a little better if they make the link.`
      : `Whoever opens the link has more to work out than whoever makes it. This machine is slow at it (${sums} ms for our sums, where most take 11), so it is a little better if you make the link.`
    show('make')
  }
  $('#make-link').onclick = () => {
    $<HTMLInputElement>('#link').value = linkTo(hooks.make())
    show('made')
  }
  $('#copy-link').onclick = async () => {
    const link = $<HTMLInputElement>('#link')
    link.select()
    const copied = await navigator.clipboard?.writeText(link.value).then(() => true, () => false)
    $('#copy-link').textContent = copied ? 'Copied' : 'Press Ctrl+C'
  }
  $('#dive-two').onclick = () => hooks.dive()
  $('#join').onclick = () => hooks.join()
  return { made: (room: string) => { $<HTMLInputElement>('#link').value = linkTo(room); show('made') }, come: () => show('come'), hide: () => { panel.hidden = true } }
}
export { newRoom }
