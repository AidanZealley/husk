// Films a move frame by frame, close up, into one sheet. Usage: pnpm poses <folder> [arena|all] [names]. Build first.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const [out, arena = 'crypt', names = 'run,swing1,swing2,slam,dash'] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const film = async (arena) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  await page.addInitScript((arena) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows: 360 })), arena)
  await page.goto(`http://localhost:${server.address().port}/?film`)
  await page.waitForFunction('window.husk')
  await page.evaluate(async (names) => {
    const sheet = document.createElement('canvas')
    const [cols, w, h] = [8, 240, 220]
    sheet.width = cols * w
    sheet.height = names.length * h
    const g = sheet.getContext('2d')
    const game = document.querySelector('canvas')
    const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
    const K = Math.SQRT1_2
    for (const [row, name] of names.entries()) {
      husk.film(idle, 1, true)
      const r = husk.run()
      r.lull = 1e9
      const right = { x: r.hero.x + 9 * K, z: r.hero.z - 9 * K }
      const go = { ...idle, aim: right }
      husk.film(go, 0.3)
      let input = go
      let gap = 0.05
      if (name === 'run') { input = { ...go, move: { x: K, z: -K } }; husk.film(input, 0.25); gap = 0.055 }
      if (name === 'dash') { input = { ...go, move: { x: K, z: -K } }; husk.film({ ...input, dash: true }, 1 / 120); gap = 0.03 }
      if (name.startsWith('swing') || name === 'slam') {
        const n = name === 'swing1' ? 0 : name === 'swing2' ? 1 : 2
        r.hero.combo = { next: n, t: 1 }
        husk.film({ ...go, attack: true }, 1 / 120)
        r.hero.buffer = null
        gap = n === 2 ? 0.08 : 0.043
      }
      for (let i = 0; i < cols; i++) {
        husk.film(input, gap)
        g.drawImage(game, 640 - 120 + (name === 'dash' || name === 'run' ? 0 : 20), 250, w, h, i * w, row * h, w, h)
      }
    }
    sheet.id = 'sheet'
    sheet.style = 'position:fixed;inset:0;z-index:9;width:1920px;height:auto;cursor:auto'
    document.body.append(sheet)
  }, names.split(','))
  await page.setViewportSize({ width: 1920, height: 220 * names.split(',').length })
  await page.locator('#sheet').screenshot({ path: join(out, `poses-${arena}.png`) })
}
await Promise.all((arena === 'all' ? ['crypt', 'reliquary', 'wilds'] : [arena]).map(film))
await browser.close()
server.close()
