// Finds the longest the page stands still around a dive, with the JavaScript optimiser off as on Aidan's MacBook. Usage: pnpm stall [folder with a build] [seeds] [second]
// `second` dives into the second region, as someone would who has beaten the first.
// It opens the title, reads it for a few seconds and dives, then does the same again and dives at once, before the place can be ready. A frame that is only slow is not a stall.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'

const words = process.argv.slice(2)
const seeds = Number(words.find((w) => /^\d+$/.test(w)) ?? 8)
const server = await serve(words.find((w) => !/^\d+$/.test(w) && w !== 'second') ?? 'dist', 0)
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl', '--js-flags=--no-opt --no-sparkplug --no-maglev'] })

async function visit(seed, reading) {
  const context = await browser.newContext({ viewport: { width: 1512, height: 945 } })
  if (words.includes('second')) {
    const first = await context.newPage()
    await first.goto(`http://localhost:${server.address().port}/?seed=1`)
    await first.waitForFunction('window.husk?.save()', null, { timeout: 60_000 })
    await first.evaluate(async () => { await husk.dive('delve'); const s = husk.save(); s.apply({ type: 'beaten' }); s.apply({ type: 'end' }) })
    await first.close()
  }
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.tasks = []
    // The page is set up once this is there, and what comes after is the title.
    Object.defineProperty(window, 'husk', { configurable: true, set(v) { window.opened = performance.now(); Object.defineProperty(window, 'husk', { value: v }) } })
    new PerformanceObserver((l) => window.tasks.push(...l.getEntries().map((e) => ({ at: e.startTime, ms: e.duration })))).observe({ type: 'longtask', buffered: true })
  })
  await page.goto(`http://localhost:${server.address().port}/?seed=${seed}`)
  await page.waitForFunction('window.husk?.save()', null, { timeout: 60_000 })
  await page.waitForTimeout(reading)
  // In a task of its own, or whatever was going on before would count as part of diving.
  const pressed = await page.evaluate(() => new Promise((done) => setTimeout(() => { const t = performance.now(); document.querySelector('[data-dive=delve]').click(); done(t) }, 50)))
  await page.waitForFunction(() => husk.mode() === 'playing' && husk.progress(), null, { timeout: 60_000 })
  const began = await page.evaluate(() => performance.now())
  await page.waitForTimeout(1500)
  const tasks = await page.evaluate(() => window.tasks)
  const opened = await page.evaluate(() => window.opened)
  await context.close()
  const most = (from, to) => Math.max(0, ...tasks.filter((t) => t.at + 1 >= from && t.at + 1 < to).map((t) => t.ms))
  return { title: most(opened, pressed), dive: most(pressed, Infinity), wait: began - pressed }
}
const spread = (all) => { const l = all.toSorted((a, b) => a - b); return `${Math.round(l[l.length >> 1])} / ${Math.round(l.at(-1))}`.padStart(13) }
console.log(`${seeds} seeds, in ms, half of them within and the worst\n                     longest stall on the title   longest stall diving   from the press to playing`)
await visit(1, 0) // warms the shader cache
for (const [name, reading] of [['after 5 s of reading', 5000], ['at once', 0]]) {
  const all = []
  for (let seed = 1; seed <= seeds; seed++) all.push(await visit(seed, reading))
  console.log(name.padEnd(20), spread(all.map((r) => r.title)).padStart(26), spread(all.map((r) => r.dive)).padStart(22), spread(all.map((r) => r.wait)).padStart(27))
}
await browser.close()
server.close()
