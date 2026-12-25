import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { test } from 'node:test'
import { type LinkState, newRoom, viaRelay } from '../src/net/link.ts'
import type { Seat } from '../src/net/wire.ts'
// @ts-expect-error plain JavaScript, shared with the live server
import { relay } from '../tools/relay.mjs'

const until = async (what: () => boolean) => { for (let i = 0; i < 300 && !what(); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(what(), String(what)) }
async function open(most?: object) {
  const server = createServer((_, res) => res.end())
  const { rooms } = relay(server, most)
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  const where = `ws://127.0.0.1:${(server.address() as AddressInfo).port}`
  const ends: { close(): void }[] = []
  const join = (room: string, seat: Seat) => {
    const got: Uint8Array[] = []
    const states: LinkState[] = []
    const link = viaRelay(room, seat, { heard: (b) => got.push(b), changed: (s) => states.push(s) }, where)
    ends.push(link)
    return { ...link, got, states }
  }
  return { where, rooms: rooms as Map<string, unknown>, join, close: () => { for (const e of ends) e.close(); server.close() } }
}

test('relay: passes bytes to the other seat of the same room and nobody else, and forgets an empty room', async () => {
  const { rooms, join, close } = await open()
  const [room, elsewhere] = [newRoom(), newRoom()]
  const [a, b, c] = [join(room, 0), join(room, 1), join(elsewhere, 1)]
  await until(() => [a, b, c].every((l) => l.states.at(-1) === 'open'))
  a.send(new Uint8Array([1, 2, 3]))
  await until(() => b.got.length === 1)
  assert.deepEqual([...b.got[0]], [1, 2, 3])
  assert.equal(a.got.length + c.got.length, 0)
  a.close(); b.close(); c.close()
  await until(() => rooms.size === 0)
  close()
})

test('relay: a newer page takes the seat, and the older one does not fight for it', async () => {
  const { join, close } = await open()
  const room = newRoom()
  const old = join(room, 1)
  await until(() => old.states.at(-1) === 'open')
  const now = join(room, 1)
  const friend = join(room, 0)
  await until(() => old.states.at(-1) === 'replaced' && now.states.at(-1) === 'open' && friend.states.at(-1) === 'open')
  friend.send(new Uint8Array([7]))
  await until(() => now.got.length === 1)
  assert.equal(old.got.length, 0)
  close()
})

test('relay: turns away what is too large, too much, or not a room', async () => {
  const { where, join, close } = await open({ rooms: 1, message: 1000, messages: 20, bytes: 5000, waiting: 1e5 })
  const room = newRoom()
  const a = join(room, 0)
  await until(() => a.states.at(-1) === 'open')
  const refused = (path: string) => new Promise<boolean>((done) => { const s = new WebSocket(where + path); s.onopen = () => { s.close(); done(false) }; s.onerror = () => done(true) })
  assert.ok(await refused(`/play/${newRoom()}/0`), 'one room too many')
  assert.ok(await refused('/play/short/0'))
  assert.ok(await refused(`/play/${room}/2`))
  assert.ok(await refused('/'))
  a.send(new Uint8Array(2000))
  await until(() => a.states.filter((s) => s === 'joining').length === 2)
  await until(() => a.states.at(-1) === 'open')
  for (let i = 0; i < 40; i++) a.send(new Uint8Array(10))
  await until(() => a.states.filter((s) => s === 'joining').length === 4 || a.states.filter((s) => s === 'open').length === 3)
  close()
})
