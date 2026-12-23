// Finds what a frame costs. Usage: node tools/profile.mjs [arena] [rows]. Build first.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const [arena = 'crypt', rows = '360'] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl', '--disable-frame-rate-limit', '--disable-gpu-vsync'] })
const page = await browser.newPage({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 2 }) // a 14-inch MacBook Pro
await page.addInitScript(({ arena, rows }) => {
  localStorage.setItem('husk.settings', JSON.stringify({ arena, rows }))
  const c = (window.gl = { draws: 0, tris: 0, links: 0, frames: 0, ms: [] })
  const P = WebGL2RenderingContext.prototype
  const count = (mode, n, k = 1) => { c.draws++; if (mode === 4) c.tris += (n / 3) * k }
  for (const [name, f] of [['drawArrays', (a) => count(a[0], a[2])], ['drawElements', (a) => count(a[0], a[1])], ['drawArraysInstanced', (a) => count(a[0], a[2], a[3])], ['drawElementsInstanced', (a) => count(a[0], a[1], a[4])], ['linkProgram', () => c.links++]]) {
    const old = P[name]
    P[name] = function (...a) { f(a); return old.apply(this, a) }
  }
  let last = performance.now()
  const tick = (now) => { c.frames++; c.ms.push(now - last); last = now; requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}, { arena, rows: Number(rows) })
await page.goto(`http://localhost:${server.address().port}/`)
await page.waitForFunction('window.husk')
await page.evaluate(() => { husk.autoplay(1); husk.run().wave = 9; husk.run().hero.hp = 1e6 })
await page.waitForTimeout(1500)
await page.evaluate(() => Object.assign(window.gl, { draws: 0, tris: 0, links: 0, frames: 0, ms: [] }))
await page.waitForTimeout(4000)
const r = await page.evaluate(() => ({ ...window.gl, kills: husk.run().kills }))
r.ms.sort((a, b) => a - b)
const at = (q) => r.ms[Math.floor(r.ms.length * q)].toFixed(1)
console.log(`${arena} ${rows}: median ${at(0.5)} ms, p95 ${at(0.95)}, p99 ${at(0.99)}, worst ${at(0.9999)} | per frame: ${Math.round(r.draws / r.frames)} draws, ${Math.round(r.tris / r.frames / 1000)}k triangles | shader links during play: ${r.links} (${r.kills} kills)`)
await browser.close()
server.close()
