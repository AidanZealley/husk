// Stands the hero in places around the open zone and takes a picture of each, to judge scenery.
// Usage: pnpm tour <folder> [column,row ...] [foes] [grey] [set=id]. Build first. Cells are counted from 0 at the drawing's top left.
import { mkdir, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const [out, ...words] = process.argv.slice(2)
const cells = words.filter((w) => /^\d+,\d+$/.test(w)).map((w) => w.split(',').map(Number))
const set = words.find((w) => w.startsWith('set='))?.slice(4) ?? 'leather'
await mkdir(out, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 960, height: 540 } })
page.on('pageerror', (e) => console.log('ERROR', e.message))
page.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 600)))
await page.addInitScript(() => localStorage.setItem('husk.settings', JSON.stringify({ arena: 'crypt', rows: 540 })))
await page.goto(`http://localhost:${server.address().port}/?film`)
await page.waitForFunction('window.husk?.save()')
await page.addStyleTag({ content: 'body > *:not(canvas) { display: none !important }' })
await page.evaluate(async ({ set, grey }) => {
  await husk.dive('zone', 1)
  if (grey) { husk.run().area.world = 'grey'; await husk.dive('zone', 1) }
  husk.wear(husk.outfit(set))
}, { set, grey: words.includes('grey') })
for (const [i, j] of cells) {
  await page.evaluate(({ i, j, foes }) => {
    const r = husk.run()
    const { cols, rows } = r.area.shape
    Object.assign(r.hero, { x: (i + 0.5 - cols / 2) * 1.5, z: (j + 0.5 - rows / 2) * 1.5, vx: 0, vz: 0, hp: 1e6, facing: Math.PI / 4 })
    const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
    if (!foes) { r.foes = []; r.groups = r.groups.map(() => ({ kind: 'clear' })) }
    husk.film(idle, 1.6)
  }, { i, j, foes: words.includes('foes') })
  await page.screenshot({ path: join(out, `${words.includes('grey') ? 'grey-' : ''}${i}-${j}.png`) })
}
await browser.close()
server.close()
