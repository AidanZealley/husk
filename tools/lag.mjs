// What a friend sees of a dive for two at several delays: `pnpm lag [seconds] [seeds]`. Two real sessions with bots at the keys, and a line
// between them that is slow, uneven and loses messages. The model is in docs/online.md.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { two } from '../test/two.ts'
import { specOf } from '../src/sim/foes.ts'

const LINES = [{ trip: 40, jitter: 8, loss: 0 }, { trip: 80, jitter: 15, loss: 0.01 }, { trip: 150, jitter: 30, loss: 0.02 }, { trip: 300, jitter: 60, loss: 0.05 }]
const at = (all, q) => all.sort((a, b) => a - b)[Math.floor(all.length * q)] ?? 0

if (isMainThread) {
  const [seconds = 30, seeds = 3] = process.argv.slice(2).map(Number)
  const jobs = LINES.flatMap((line) => Array.from({ length: seeds }, (_, i) => ({ line, seed: 5 + i * 72, seconds })))
  const results = []
  // Two at a time, because others use this machine too.
  await Promise.all([0, 1].map(async () => {
    for (let job; (job = jobs.shift());) results.push(await new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: job }).on('message', done).on('error', fail)))
  }))
  console.log('There and back  Friend moved by  Leader moved by  Enemy moved by   Warnings seen from their start / half gone  Blows that landed / shown / only once the truth came  Up from leader')
  for (const line of LINES) {
    const of = results.filter((r) => r.line.trip === line.trip)
    const all = (k) => of.flatMap((r) => r[k])
    const cm = (k) => `${Math.round(at(all(k), 0.5) * 100)} / ${Math.round(at(all(k), 0.95) * 100)} cm`
    const late = all('late')
    const share = (n, d) => `${d ? Math.round((n / d) * 100) : 0}%`
    console.log([`${line.trip} ms`.padEnd(15), cm('mine').padEnd(16), cm('theirs').padEnd(16), cm('foes').padEnd(16),
      `${share(late.filter((l) => l.t < 0.034).length, late.length)} / ${share(late.filter((l) => l.t / l.of > 0.5).length, late.length)} of ${late.length}`.padEnd(41),
      `${all('hurts').length} / ${all('felt').length} / ${all('blind').length}`.padEnd(53), `${Math.round(all('bytes').reduce((a, b) => a + b, 0) / of.length / 1024)} KB/s as text`].join(' '))
  }
  console.log('Moved by is how far a correction shifts someone, for half of them and for 19 in 20.')
} else {
  const { line, seed, seconds } = workerData
  const out = { line, mine: [], theirs: [], foes: [], late: [], hurts: [], felt: [], blind: [], bytes: [] }
  const { a, b, world } = two(line, { seed, foreign: true, skill: 0.5 })
  const { net } = b
  const winding = new Map()
  const replace = net.replace.bind(net)
  net.replace = (fresh) => {
    const before = net.guess?.run
    const events = replace(fresh)
    const now = net.guess.run
    for (const e of events) if (e.type === 'hurt' && e.hero === 1) out.blind.push(1)
    if (before) {
      const gap = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
      out.mine.push(gap(before.heroes[1], now.heroes[1]))
      out.theirs.push(gap(before.heroes[0], now.heroes[0]))
      for (const f of now.foes) { const was = before.foes.find((o) => o.id === f.id); if (was && (f.vx || f.vz)) out.foes.push(gap(was, f)) }
    }
    return events
  }
  world.after = (p, events) => {
    for (const e of events) if (e.type === 'hurt' && e.hero === 1) (p === a ? out.hurts : out.felt).push(1)
    if (p === a || !net.run) return
    for (const f of net.run.foes) {
      if (f.action.kind !== 'windup') winding.delete(f.id)
      else if (!winding.has(f.id)) { winding.set(f.id, 1); out.late.push({ t: f.action.t, of: specOf(f).windup * a.tune.warning }) }
    }
  }
  const send = world.send.bind(world)
  let bytes = 0
  world.send = (p, say) => { if (p === a) bytes += JSON.stringify(say).length; send(p, say) }
  a.tune = { ...a.tune, lives: 6, enemyDamage: a.tune.enemyDamage * 0.4 }
  world.run(seconds, () => a.net.over(world.now))
  out.bytes.push(bytes / (world.now / 1000))
  parentPort.postMessage(out)
}
