// Finds what a frame costs. Builds its own readable copy, so results are never stale.
// Usage: pnpm run profile [arena|all] [rows] [jitless] [top]
// `jitless` turns off the JavaScript optimiser, which matches Aidan's MacBook. `top` lists where the script time goes.
import { execFileSync } from 'node:child_process'
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const words = process.argv.slice(2)
const jitless = words.includes('jitless')
const top = words.includes('top')
const rows = Number(words.find((w) => /^\d+$/.test(w)) ?? 360)
const pick = words.find((w) => ['crypt', 'reliquary', 'wilds', 'all'].includes(w)) ?? 'crypt'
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

for (const arena of pick === 'all' ? ['crypt', 'reliquary', 'wilds'] : [pick]) {
  const page = await browser.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 }) // a 14-inch MacBook Pro
  await page.addInitScript(({ arena, rows }) => {
    localStorage.setItem('husk.settings', JSON.stringify({ arena, rows }))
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
      c.frames++
      f((clock += 1000 / 60))
    })
    const link = WebGL2RenderingContext.prototype.linkProgram
    WebGL2RenderingContext.prototype.linkProgram = function (p) { c.links++; link.call(this, p) }
    c.play = (n) => new Promise((done) => {
      const end = c.frames + n
      const look = () => (c.frames >= end ? done() : setTimeout(look, 5))
      look()
    })
  }, { arena, rows })
  await page.goto(`http://localhost:${server.address().port}/`)
  await page.waitForFunction('window.husk')
  await page.evaluate(async () => {
    bench.seed = 7
    husk.autoplay(1)
    husk.run().wave = 9
    husk.run().hero.hp = 1e6
    husk.advance(120 * 3) // past the lull and into the crowd
    await bench.play(40)
  })

  // Time first with nothing watching, then count, then sample, because watching slows the frame.
  const t = await page.evaluate(async () => {
    husk.frames()
    Object.assign(bench, { links: 0, gaps: [] })
    let foes = 0
    for (let i = 0; i < 10; i++) { await bench.play(30); foes += husk.run().foes.length / 10 }
    const g = bench.gaps.sort((a, b) => a - b)
    const at = (q) => g[Math.floor(g.length * q)].toFixed(1)
    return { ...husk.frames(), gap: at(0.5), gap95: at(0.95), foes: foes.toFixed(1), kills: husk.run().kills }
  })
  const r = await page.evaluate(async () => {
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
    const from = bench.frames
    await bench.play(60)
    const n = bench.frames - from
    undo.forEach((f) => f())
    for (const k of ['draws', 'tris', 'uniforms', 'uploads']) c[k] = Math.round(c[k] / n)
    for (const k in c.into) c.into[k] = Math.round(c.into[k] / n)
    return { ...c, links: bench.links }
  })
  console.log(`${arena} ${rows}${jitless ? ' jitless' : ''}: script ${t.script} ms, p95 ${t.script95} | gap ${t.gap}, p95 ${t.gap95} | per frame: ${r.draws} draws, ${Math.round(r.tris / 1000)}k triangles, ${r.uniforms} uniforms, ${r.uploads} uploads | shader links during play: ${r.links} | ${t.foes} foes, ${t.kills} kills`)

  if (top) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Profiler.enable')
    await cdp.send('Profiler.setSamplingInterval', { interval: 250 })
    await page.evaluate(() => void husk.frames())
    await cdp.send('Profiler.start')
    await page.evaluate(() => bench.play(200))
    const { profile } = await cdp.send('Profiler.stop')
    report(profile, await page.evaluate(() => husk.frames().frames), r.into)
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
