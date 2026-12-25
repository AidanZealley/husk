// Passes messages between two players, at /play/<room>/<seat>. It never reads them and keeps nothing. The model is in docs/online.md.
import { WebSocketServer } from 'ws'

const PLACE = /^\/play\/([\w-]{22})\/([01])$/
/** What anyone may ask of it. A dive sends about 12 large and 60 small messages a second, 0.1 MB in all. */
const MOST = { rooms: 50, message: 64_000, messages: 250, bytes: 1_000_000, waiting: 256_000 }
/** Milliseconds between two looks at who is still there. */
const PULSE = 15_000
/** Why a line was closed. The page tells them apart, so that only the first is not tried again. */
export const REPLACED = 4000

/** Answers for the game on a server that has other things to do. `server` is Node's own. */
export function relay(server, most = MOST) {
  const rooms = new Map()
  const sockets = new WebSocketServer({ noServer: true, maxPayload: most.message, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    const [, room, seat] = PLACE.exec(req.url) ?? []
    // Somebody else's, such as the dev server's own.
    if (!room) { if (req.url?.startsWith('/play/') || server.listenerCount('upgrade') === 1) socket.destroy(); return }
    if (!rooms.has(room) && rooms.size >= most.rooms) return socket.end('HTTP/1.1 503 Full\r\n\r\n')
    sockets.handleUpgrade(req, socket, head, (ws) => join(ws, room, Number(seat)))
  })

  function join(ws, room, seat) {
    const seats = rooms.get(room) ?? [null, null]
    rooms.set(room, seats)
    // A page that was loaded again comes back before anyone has noticed that it left.
    seats[seat]?.close(REPLACED, 'Opened somewhere else')
    seats[seat] = ws
    const spent = { messages: 0, bytes: 0 }
    ws.alive = true
    ws.on('pong', () => { ws.alive = true })
    ws.on('error', () => ws.terminate())
    ws.on('message', (data, binary) => {
      spent.messages++
      spent.bytes += data.length
      if (!binary || spent.messages > most.messages || spent.bytes > most.bytes) return ws.close(1008, 'Too much')
      const other = seats[1 - seat]
      // Whoever cannot keep up misses some, because the next one says everything again.
      if (other?.readyState === 1 && other.bufferedAmount < most.waiting) other.send(data, { binary: true })
    })
    const second = setInterval(() => { spent.messages = spent.bytes = 0 }, 1000)
    ws.on('close', () => {
      clearInterval(second)
      if (seats[seat] === ws) seats[seat] = null
      if (!seats[0] && !seats[1] && rooms.get(room) === seats) rooms.delete(room)
    })
  }
  const pulse = setInterval(() => {
    for (const ws of sockets.clients) {
      if (!ws.alive) { ws.terminate(); continue }
      ws.alive = false
      ws.ping()
    }
  }, PULSE)
  server.on('close', () => { clearInterval(pulse); for (const ws of sockets.clients) ws.terminate() })
  return { rooms }
}
