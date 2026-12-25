// Draws the zones and dungeons of thousands of seeds and checks each. Usage: pnpm layouts [how many] [from] [dressed] [second]
// `test/layout-rules.ts` says what must hold for every seed, and `test/kit-rules.ts` what the dressing needs, which is asked of the first tenth, or of all with `dressed`. With `second` it does the second region.
import { availableParallelism } from 'node:os'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { GRADES } from '../src/sim/dungeon.ts'
import { deepFrom, zoneFrom } from '../src/sim/places.ts'
import { REGION_IDS } from '../src/sim/regions.ts'
import { kitRules } from '../test/kit-rules.ts'
import { checkDungeon, checkZone } from '../test/layout-rules.ts'

const BATCH = 50
if (isMainThread) {
  const words = process.argv.slice(2)
  const [many = 5000, from = 1] = words.filter((w) => /^\d+$/.test(w)).map(Number)
  const whole = words.includes('dressed')
  const region = REGION_IDS.find((r) => words.includes(r)) ?? 'crypt'
  const batches = Array.from({ length: Math.ceil(many / BATCH) }, (_, i) => ({ from: from + i * BATCH, to: Math.min(from + many, from + (i + 1) * BATCH), region, dress: whole || i * BATCH < many / 10 }))
  const all = []
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, () => new Promise((ok, no) => {
    const worker = new Worker(new URL(import.meta.url))
    const next = () => { const b = batches.shift(); if (b) worker.postMessage(b); else worker.terminate().then(ok) }
    worker.on('message', (rows) => { all.push(...rows); next() }).once('error', no)
    next()
  })))
  const rank = (key, share) => all.map((r) => r[key]).sort((a, b) => a - b)[Math.floor((all.length - 1) * share)]
  const spread = (key) => [0.5, 0.9, 0.99, 1].map((s) => Math.round(rank(key, s))).join(' / ')
  console.log(`${all.length} seeds. Half of them, nine in ten, 99 in 100 and all within: ${spread('tries')} tries, ${spread('ms')} ms`)
  const charts = Map.groupBy(all, (r) => r.name)
  for (const [name, rows] of [...charts].sort()) console.log(`  ${name.padEnd(16)} ${String(Math.round((rows.length / all.length) * 100)).padStart(3)}%`)
  const report = (what, of, bad) => {
    console.log(`${what}: ${bad.length} of ${of} seeds break a rule`)
    for (const [rule, rows] of Map.groupBy(bad.flatMap((r) => r.wrong.map((w) => ({ seed: r.seed, w }))), ({ w }) => w)) console.log(`  ${rows.length} times: ${rule}\n    seeds ${rows.slice(0, 12).map((r) => r.seed).join(', ')}`)
  }
  const broken = all.filter((r) => r.broken.length)
  report('Layout', all.length, broken.map((r) => ({ seed: r.seed, wrong: r.broken })))
  const dressed = all.filter((r) => r.undressed)
  report('Dressing', dressed.length, dressed.filter((r) => r.undressed.length).map((r) => ({ seed: r.seed, wrong: r.undressed })))
  process.exitCode = broken.length ? 1 : 0
} else parentPort.on('message', ({ from, to, dress, region }) => {
  parentPort.postMessage(Array.from({ length: to - from }, (_, i) => {
    const seed = from + i
    const start = performance.now()
    const drawn = zoneFrom(seed, region)
    const { zone, tries } = drawn
    const row = { seed, tries, ms: performance.now() - start, name: zone.name, broken: [], undressed: dress && [] }
    for (const check of [checkZone, checkDungeon]) try { check(seed, region, drawn) } catch (e) { row.broken.push(e.message.split('\n')[0]) }
    if (dress) for (const area of [zone, ...GRADES.flatMap((g) => deepFrom(seed, g, region))]) kitRules(area, (rule, check) => { try { check() } catch { row.undressed.push(`${area === zone ? 'zone' : 'dungeon'}: ${rule}`) } })
    return row
  }))
})
