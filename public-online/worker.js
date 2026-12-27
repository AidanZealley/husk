// The public copy's server: the same relay as tools/relay.mjs, on Cloudflare. It passes messages between two players and never reads them.
// Each room is one object, and the only state is who is connected to it.
import { DurableObject } from 'cloudflare:workers'

const PLACE = /^\/play\/([\w-]{22})\/([01])$/
const MOST = { message: 64_000, messages: 250, bytes: 1_000_000 }
const REPLACED = 4000

export class Room extends DurableObject {
  /** What each line has sent this second. Forgetting it does no harm. */
  spent = new WeakMap()

  fetch(request) {
    const [, , seat] = PLACE.exec(new URL(request.url).pathname)
    // A page that was loaded again comes back before anyone has noticed that it left.
    for (const old of this.ctx.getWebSockets(seat)) old.close(REPLACED, 'Opened somewhere else')
    const [theirs, ours] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ours, [seat])
    return new Response(null, { status: 101, webSocket: theirs })
  }

  webSocketMessage(ws, data) {
    const second = Math.floor(Date.now() / 1000)
    let spent = this.spent.get(ws)
    if (spent?.second !== second) this.spent.set(ws, spent = { second, messages: 0, bytes: 0 })
    spent.messages++
    spent.bytes += data.byteLength ?? data.length
    if (typeof data === 'string' || data.byteLength > MOST.message || spent.messages > MOST.messages || spent.bytes > MOST.bytes) return ws.close(1008, 'Too much')
    const seat = this.ctx.getTags(ws)[0]
    for (const other of this.ctx.getWebSockets(seat === '0' ? '1' : '0')) if (other.readyState === WebSocket.OPEN) other.send(data)
  }
}

export default {
  fetch(request, env) {
    const [, room] = PLACE.exec(new URL(request.url).pathname) ?? []
    if (!room || request.headers.get('upgrade') !== 'websocket') return new Response('Not found', { status: 404 })
    return env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(request)
  },
}
