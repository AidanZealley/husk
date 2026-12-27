// Finds what a frame costs. Builds its own readable copy, so results are never stale.
// Usage: pnpm run profile [arena|terrace|gallery|rooms|delve|works|nexus|zone|all] [rows] [jitless] [empty] [top] [set=id] [spell=gyre3] [partner] [boss] [below] [drops] [seed=123]
// `terrace` breaks every barrier at once in a crowd of forty. Chromium disables WebAssembly with `jitless`, so that measures the fallback.
// `jitless` turns off the JavaScript optimiser, which matches Aidan's MacBook. `empty` leaves the enemies out.
// `delve` is a zone from a seed, and `zone` the one drawn by hand. `works` is a zone of the second region. `partner` plays either or the rooms with a partner and double the monsters.
// `boss` starts any of them in front of the Doorkeeper, and measures that fight.
// `below` has a bot go down into the dungeon of a dive, and measures the first big fight there.
// `top` lists where the script time goes.
import { execFileSync } from 'node:child_process'
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const DIVES = ['rooms', 'delve', 'works', 'zone']
const ALL = ['crypt', 'reliquary', 'wilds', ...DIVES]
const words = process.argv.slice(2)
const jitless = words.includes('jitless')
const empty = words.includes('empty')
const top = words.includes('top')
const partner = words.includes('partner')
const seed = words.find((w) => w.startsWith('seed='))?.slice(5) ?? 1
const boss = words.includes('boss')
const below = words.includes('below')
// `drops` throws 24 finds around the hero again and again, which fall, lie and are picked up in the middle of the fight.
const drops = words.includes('drops')
const set = words.find((w) => w.startsWith('set='))?.slice(4)
const rows = Number(words.find((w) => /^\d+$/.test(w)) ?? 360)
const [, spell = 'none', level = 1] = words.find((w) => w.startsWith('spell='))?.match(/^spell=([a-z]+)(\d)$/) ?? []
const pick = words.find((w) => [...ALL, 'terrace', 'gallery', 'nexus', 'all'].includes(w)) ?? 'crypt'
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const dist = 'node_modules/.husk-profile'
execFileSync('pnpm', ['exec', 'vite', 'build', '--minify', 'false', '--outDir', dist, '--logLevel', 'error'], { stdio: 'inherit' })
const server = await serve(dist, 0)
const args = ['--ignore-gpu-blocklist', '--use-angle=gl-egl', '--disable-frame-rate-limit', '--disable-gpu-vsync']
if (jitless) args.push('--js-flags=--jitless')
const browser = await chromium.launch({ executablePath: exe, args })

for (const arena of pick === 'all' ? ALL : [pick]) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 }) // a 14-inch MacBook Pro
  await page.addInitScript(({ arena, dives, rows, empty, spell, level, partner, boss, below, drops }) => {
    localStorage.setItem('husk.settings', JSON.stringify({ arena: dives || arena === 'nexus' ? 'crypt' : arena, rows }))
    // The same fight every time: seeded randomness, and a clock that moves 1/60 s per frame however long frames really take.
    const c = (window.bench = { seed: 7, links: 0, gaps: [], frames: 0 })
    Math.random = () => {
      c.seed = (c.seed + 0x6d2b79f5) | 0
      let t = Math.imul(c.seed ^ (c.seed >>> 15), 1 | c.seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const ask = window.requestAnimationFrame.bind(window)
    let clock = performance.now()
    let last = clock
    window.requestAnimationFrame = (f) => ask((now) => {
      c.gaps.push(now - last)
      last = now
      if (!c.frames++) c.links = 0 // loading is over, so every shader should be ready
      f((clock += 1000 / 60))
    })
    const link = WebGL2RenderingContext.prototype.linkProgram
    WebGL2RenderingContext.prototype.linkProgram = function (p) { c.links++; link.call(this, p) }
    // Replays the same crowded opening, so every measurement below sees the same frames.
    c.fight = async () => {
      c.seed = 7
      if (spell !== 'none') husk.wear({ equip: { spell: { id: spell, level: Number(level) } } })
      if (arena === 'nexus') await husk.camp()
      else if (dives) {
        await husk.dive(arena === 'works' ? 'delve' : arena, 1, below, partner, arena === 'works' ? 'works' : 'crypt')
        for (let i = 0; below && i < 900 && !husk.run().area.deep; i++) { for (const h of husk.run().heroes) h.hp = 1e6; husk.advance(60); if (i % 4 === 0) await c.play(1) }
        if (below && !husk.run().area.deep) throw new Error('the bot never went down')
        // On to the first real crowd that is awake.
        const awake = () => { const r = husk.run(); return r.foes.filter((f) => r.groups[f.group].kind === 'awake').length }
        for (let i = 0; i < 400 && awake() < (boss ? 1 : partner ? 48 : below ? 14 : 24); i++) { for (const h of husk.run().heroes) h.hp = 1e6; husk.advance(60); await c.play(1) }
      } else {
        husk.autoplay(1)
        husk.run().groups[0].wave = 9
        husk.run().heroes[0].hp = 1e6
        if (!husk.run().area.terrain) husk.advance(120 * 3) // past the lull and into the crowd
      }
      if (empty) { husk.run().foes = []; husk.run().groups = husk.run().groups.map(() => ({ kind: 'lull', wave: 1, t: 1e9 })) }
      if (husk.run().area.terrain && !empty) {
        await c.play(8) // let the background module arrive before the charges
        if (typeof WebAssembly !== 'undefined' && !c.stones) {
          // Check that the warmup actually loaded the engine. Only count bodies as they are created, outside the timed frames.
          const chunk = performance.getEntriesByType('resource').find(e => e.name.includes('/rubble-'))
          const { Rubble } = await import(chunk.name)
          const add = Rubble.prototype.add
          Rubble.prototype.add = function (stone, ...args) {
            c.stones.push(stone)
            return add.call(this, stone, ...args)
          }
        }
        c.stones = []
        // A charge through every run of masonry at once. Keep forty bodies in play through the fall.
        const run = husk.run()
        const gallery = arena === 'gallery'
        const lengths = gallery ? 12 : 18
        const charges = gallery ? [-6.75, -2.25, 2.25, 6.75].map(x => [x, -3, 0, 1]) : [[-2.25, -8.25, 1, 0], [-2.25, -5.25, 1, 0], [-9.75, -3.75, 0, 1], [-5.25, -3.75, 0, 1], [-2.25, -3.75, 0, 1],
          [9.75, -12.75, -1, 0], [9.75, -9.75, -1, 0], [11.25, -9.75, 0, 1], [9.75, -9.6, 0, 1], [-2.15, -3.75, 1, 0]]
        run.groups = [{ kind: 'awake', wave: 10 }]
        run.foes = Array.from({ length: 40 }, (_, i) => {
          const [x, z, dx, dz] = charges[i] ?? [-12 + (i % 8) * 1.4, 2 + Math.floor(i / 8) * 1.4, 0, 0]
          return { id: i + 1, group: 0, kind: charges[i] ? 'ram' : 'husk', x, z, vx: dx * 12.5, vz: dz * 12.5,
            facing: Math.atan2(dx, dz), hp: 100, full: 100, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0,
            action: { kind: charges[i] ? 'strike' : 'move', t: 0 } }
        })
        run.nextId = 41
        const clutter = run.area.shape.clutter ?? []
        // One passing shot per object, on the same tick as the charges.
        for (const { at } of clutter) run.shots.push({ ...at, id: run.nextId++, from: 'pistol', by: 0, vx: 0, vz: 24, life: 0.1 })
        const pieces = lengths * 7 + clutter.reduce((n, c) => n + ({ clay: 18, wood: 11, bone: 18 }[c.material]), 0)
        await c.play(2)
        if (typeof WebAssembly !== 'undefined' && c.stones.length !== pieces) throw new Error('Rapier bodies: ' + c.stones.length)
        if (run.broken.length !== lengths + clutter.length) throw new Error('Broken lengths: ' + run.broken)
      } else await c.play(20)
    }
    let thrown = 0
    c.throw = () => {
      if (!drops) return
      const { x, z } = husk.run().heroes[0]
      const kinds = ['ore', 'helm/leather', 'cores', 'chest/hound', 'weapon/worn', 'scrap']
      for (let i = 0; i < 24; i++) { const a = i * 2.4, item = kinds[i % 6]; husk.run().finds.push({ id: `thrown-${thrown++}`, item, ...(item.includes('/') ? { temper: 1 } : { n: 4 }), at: { x, z }, now: { kind: 'lying', x, z, vx: Math.sin(a) * 3, vz: Math.cos(a) * 3, t: 0 } }) }
    }
    c.play = (n) => new Promise((done) => {
      const end = c.frames + n
      const look = () => (c.frames >= end ? done() : setTimeout(look, 5))
      look()
    })
  }, { arena, dives: DIVES.includes(arena), rows, empty, spell, level, partner, boss, below, drops })
  await page.goto(`http://localhost:${server.address().port}/?seed=${seed}${boss ? '&boss' : ''}`)
  await page.waitForFunction('window.husk')
  if (set) await page.evaluate((id) => husk.wear(husk.outfit(id)), set)
  // The title plays in the crypt, so the grey world is loaded here, as when its button is pressed. That is not play.
  const loading = await page.evaluate(async ({ dive, partner }) => {
    if (!dive) return 0
    bench.links = 0
    if (dive === 'nexus') await husk.camp()
    else await husk.dive(dive === 'works' ? 'delve' : dive, 1, false, partner, dive === 'works' ? 'works' : 'crypt')
    await bench.play(2)
    const { links } = bench
    bench.links = 0
    return links
  }, { dive: DIVES.includes(arena) || arena === 'nexus' ? arena : '', partner })
  await page.evaluate(() => bench.fight()) // the first fight only warms up

  // Time first with nothing watching, then count, then sample, because watching slows the frame.
  const t = await page.evaluate(async () => {
    await bench.fight()
    husk.frames()
    bench.gaps = []
    let foes = 0
    const windowSize = husk.run().area.terrain ? 5 : 25
    for (let i = 0; i < 8; i++) { if (i % 4 === 0) bench.throw(); await bench.play(windowSize); foes += husk.run().foes.length / 8 }
    const g = bench.gaps.sort((a, b) => a - b)
    const at = (q) => g[Math.floor(g.length * q)].toFixed(1)
    return { ...husk.frames(), gap: at(0.5), gap95: at(0.95), foes: foes.toFixed(1), links: bench.links }
  })
  const r = await page.evaluate(async () => {
    await bench.fight()
    const c = { draws: 0, tris: 0, uniforms: 0, uploads: 0, into: {} }
    const P = WebGL2RenderingContext.prototype
    const undo = []
    const names = new Map([[null, 'screen']])
    let target = 'screen'
    const wrap = (name, f) => {
      const old = P[name]
      P[name] = function (...a) { f(a); return old.apply(this, a) }
      undo.push(() => { P[name] = old })
    }
    const draw = (mode, n, k = 1) => { c.draws++; c.into[target] = (c.into[target] ?? 0) + 1; if (mode === 4) c.tris += (n / 3) * k }
    wrap('bindFramebuffer', ([, f]) => { if (!names.has(f)) names.set(f, `target ${names.size}`); target = names.get(f) })
    wrap('drawArrays', (a) => draw(a[0], a[2]))
    wrap('drawElements', (a) => draw(a[0], a[1]))
    wrap('drawArraysInstanced', (a) => draw(a[0], a[2], a[3]))
    wrap('drawElementsInstanced', (a) => draw(a[0], a[1], a[4]))
    for (const n of ['bufferSubData', 'bufferData', 'texSubImage2D', 'texImage2D']) wrap(n, () => c.uploads++)
    for (const n of Object.getOwnPropertyNames(P)) if (/^uniform(\d|Matrix)/.test(n)) wrap(n, () => c.uniforms++)
    bench.throw()
    const from = bench.frames
    await bench.play(100)
    const n = bench.frames - from
    if (bench.stones?.some(s => !(s.at.y >= 0))) throw new Error('A stone fell through the Terrace floor')
    undo.forEach((f) => f())
    for (const k of ['draws', 'tris', 'uniforms', 'uploads']) c[k] = Math.round(c[k] / n)
    for (const k in c.into) c.into[k] = Math.round(c.into[k] / n)
    // Change every piece of gear mid-fight, which must not compile anything.
    const before = bench.links
    husk.sets.forEach((id, i) => setTimeout(() => { husk.wear(husk.outfit(id, (i % 5) + 1)); husk.settings.build = 7.5 - (i % 6) * 0.3 }, i * 60))
    await new Promise((done) => setTimeout(done, husk.sets.length * 60))
    await bench.play(10)
    c.links = bench.links - before
    return c
  })
  console.log(`${arena} ${rows}${jitless ? ' jitless' : ''}${empty ? ' empty' : ''}${partner ? ' partner' : ''}${boss ? ' boss' : ''}${drops ? ' drops' : ''}: script ${t.script} ms, p95 ${t.script95} | gap ${t.gap}, p95 ${t.gap95} | per frame: ${r.draws} draws, ${Math.round(r.tris / 1000)}k triangles, ${r.uniforms} uniforms, ${r.uploads} uploads | shader links during play: ${t.links}, on changing gear: ${r.links}${loading ? `, on loading: ${loading}` : ''} | ${t.foes} foes`)

  if (top) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval', { interval: 250 })
    await page.evaluate(() => bench.fight())
    await cdp.send('Profiler.start')
    const frames = await page.evaluate(async () => { const from = bench.frames; await bench.play(200); return bench.frames - from })
    const { profile } = await cdp.send('Profiler.stop')
    report(profile, frames, r.into)
  }
  await page.close()
}
await browser.close()
server.close()

/** Prints milliseconds per frame by function: its own time, and its time including everything it called. */
function report(profile, frames, into) {
  const byId = new Map(profile.nodes.map((n) => [n.id, { ...n, ms: 0 }]))
  profile.samples.forEach((id, i) => { byId.get(id).ms += profile.timeDeltas[i] / 1000 })
  const own = new Map()
  const all = new Map()
  const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v)
  const walk = (n, open) => {
    const { functionName, lineNumber } = n.callFrame
    const name = `${functionName || 'anonymous'}${lineNumber > 0 ? `:${lineNumber + 1}` : ''}`
    if (!/^\((root|program|idle)\)/.test(name)) add(own, name, n.ms)
    const first = !open.has(name)
    if (first) open.add(name)
    let total = n.ms
    for (const c of n.children ?? []) total += walk(byId.get(c), open)
    if (first) { add(all, name, total); open.delete(name) }
    return total
  }
  walk(byId.get(profile.nodes[0].id), new Set())
  const list = (m, n) => [...m].filter(([k]) => !k.startsWith('(root')).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / frames).toFixed(2).padStart(6)} ${k}`)
  const [a, b] = [list(own, 34), list(all, 34)]
  console.log('   draws by target:', JSON.stringify(into))
  console.log(`   own ms per frame${' '.repeat(26)}with callees`)
  a.forEach((l, i) => console.log(l.padEnd(42), b[i] ?? ''))
}
