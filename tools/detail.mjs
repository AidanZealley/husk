// Armour side by side, large from the front and three-quarters, then in play. Usage: node tools/detail.mjs <file.png> '[["drake","DRAKE"]]' [arena]. Build first.
import { build } from 'vite'
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const LINE = JSON.parse(process.argv[3]) // [set, label]
const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/detail.js', name: 'detail', formats: ['iife'] } } })
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
page.on('pageerror', (e) => console.error('ERROR', e.message))
await page.addInitScript((arena) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows: 540 })), process.argv[4] ?? 'crypt')
await page.goto(`http://localhost:${server.address().port}/?film`)
await page.waitForFunction('window.husk')
await page.addScriptTag({ content: output[0].code })
const data = await page.evaluate((LINE) => {
  husk.settings.build = 6.24
  detail(LINE, 6.24)
  const g = sheet.getContext('2d')
  g.imageSmoothingEnabled = false
  const game = document.querySelector('canvas')
  const idle = { move: { x: 0, z: 0 }, goto: null, attack: false, shoot: false, dash: false }
  const idle0 = { ...idle, aim: { x: 0, z: 0 } }
  LINE.forEach(([id], i) => {
    // Gear is only built when it changes, so put on something else first.
    Object.assign(husk.settings, husk.outfit('warden'))
    husk.film(idle0, 1 / 120, true)
    const plain = husk.outfit('leather')
    Object.assign(husk.settings, { look: { ...husk.outfit(id).look, arms: plain.look.arms }, loadout: plain.loadout })
    ;[[1, 1, {}, 0.6], [-1, -1, {}, 0.6], [1, -1, { move: { x: Math.SQRT1_2, z: -Math.SQRT1_2 } }, 0.33], [1, 1, { attack: true }, 0.3]].forEach(([dx, dz, input, seconds], n) => {
      const aim = { x: 4.2 + dx * 90, z: 5.2 + dz * 90 }
      husk.film({ ...idle, aim }, 1 / 120, true)
      const r = husk.run()
      r.lull = 1e9
      Object.assign(r.hero, { x: 4.2, z: 5.2, facing: Math.atan2(dx, dz) })
      husk.film({ ...idle, aim }, 0.4)
      husk.film({ ...idle, aim, ...input }, seconds)
      const [x, y] = husk.spot(r.hero.x, r.hero.z)
      g.drawImage(game, Math.round(x - 62), Math.round(y - 108), 124, 130, i * 500 + 2 + (n % 2) * 249, 1504 + (n >> 1) * 264, 247, 260)
    })
  })
  return sheet.toDataURL()
}, LINE)
await writeFile(process.argv[2], Buffer.from(data.split(',')[1], 'base64'))
await browser.close()
server.close()
