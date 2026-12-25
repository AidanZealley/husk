import type { Seat } from './wire.ts'

/**
 * A way for bytes to reach the other player. It may lose, delay and reorder messages, but never alters one. It throws a message away
 * rather than queue it, because the next one says everything again. A relay is one way, and a direct connection could be another.
 */
export type Link = { send(bytes: Uint8Array<ArrayBuffer>): void; close(): void }
/** `replaced` is for good: the same seat was opened somewhere else. */
export type LinkState = 'joining' | 'open' | 'replaced'
export type Ends = { heard(bytes: Uint8Array): void; changed(state: LinkState): void }

/** More than this still waiting to leave means the line is not keeping up. */
const CLOGGED = 40_000
const REPLACED = 4000
const [SOON, LATEST] = [400, 4000]

/** Through our own server, which passes messages on and never reads them. It joins again by itself for as long as it takes. */
export function viaRelay(room: string, seat: Seat, ends: Ends, where = location.origin.replace(/^http/, 'ws')): Link {
  let socket: WebSocket
  let again: ReturnType<typeof setTimeout> | undefined
  let wait = SOON
  let done = false
  const join = () => {
    ends.changed('joining')
    socket = new WebSocket(`${where}/play/${room}/${seat}`)
    socket.binaryType = 'arraybuffer'
    socket.onopen = () => { wait = SOON; ends.changed('open') }
    socket.onmessage = ({ data }) => { if (!done && data instanceof ArrayBuffer) ends.heard(new Uint8Array(data)) }
    socket.onclose = ({ code }) => {
      if (done) return
      if (code === REPLACED) { done = true; return ends.changed('replaced') }
      ends.changed('joining')
      again = setTimeout(join, wait)
      wait = Math.min(LATEST, wait * 2)
    }
  }
  join()
  return {
    send(bytes) { if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < CLOGGED) socket.send(bytes) },
    close() { done = true; clearTimeout(again); socket.close() },
  }
}

/** How bad to make a line: milliseconds there and back, how much later than that a message may be, and the share that is lost. */
export type Bad = { trip: number; jitter: number; loss: number }
/** Makes everything one page hears later, uneven and incomplete, to feel what distance does. Both pages need it for the whole trip. */
export const worse = (ends: Ends, { trip, jitter, loss }: Bad): Ends => ({
  ...ends,
  heard(bytes) { if (Math.random() >= loss) setTimeout(() => ends.heard(bytes), trip / 2 + Math.random() * jitter) },
})

/** A name nobody could guess, 128 bits long. Whoever knows it can play. */
export function newRoom() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}
export const isRoom = (s: string | undefined | null): s is string => !!s && /^[\w-]{22}$/.test(s)
