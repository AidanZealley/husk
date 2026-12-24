// Draws the three looks for the Doorkeeper, and films its attacks. Usage: pnpm doorkeeper <folder> <sheet|rough|knock|charge|wedge> [looks]. Needs no build.
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [out, what = 'sheet', which = 'ABC'] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/doorkeeper.js', name: 'doorkeeper', formats: ['iife'] } } })
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.on('pageerror', (e) => console.error('ERROR', e.message))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') console.log(m.text().slice(0, 600)) })
await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
await page.goto('http://localhost/')
await page.addScriptTag({ content: output[0].code })
const save = (name, data) => writeFile(join(out, name), Buffer.from(data.split(',')[1], 'base64'))
const ids = [...which]
if (what === 'rough') {
  await save('rough-close.png', await page.evaluate((ids) => close(ids, 640, 640, [{ angle: 0.5, tall: 6 }, { angle: -1.2, tall: 6 }, { angle: 2.6, tall: 6 }, { angle: 0.9, at: ['wedge', 1.7], tall: 6 }]), ids))
  await page.evaluate(() => open_())
  for (const id of ids) await save(`rough-play-${id}.png`, await page.evaluate((id) => inPlay(id, 640, 560, [{ facing: Math.PI / 4 }, { facing: Math.PI * 0.85, does: 'walk', t: 0.1 }, { facing: 0.2, does: 'knock', t: 1.02 }]), id))
}
if (what === 'sheet') {
  const [W, CLOSE, PLAY] = [664, 640, 470]
  const views = [{ angle: 0.5, tall: 6.75 }, { angle: 2.5, tall: 6.75 }]
  const shots = [{ facing: Math.PI / 4 }, { facing: Math.PI * 0.82, does: 'walk', t: 0.1 }, { facing: 0.35, does: 'knock', t: 1.02, at: [0, -2] }]
  const big = await page.evaluate(([ids, W, H, views]) => close(ids, W, H, views), [ids, W, CLOSE, views])
  await page.evaluate(() => open_())
  const play = []
  for (const id of ids) play.push(await page.evaluate(([id, W, H, shots]) => inPlay(id, W, H, shots), [id, W, PLAY, shots]))
  await save('doorkeeper.png', await page.evaluate(([big, play, W, CLOSE, PLAY]) => page_(big, play, W, CLOSE, PLAY), [big, play, W, CLOSE, PLAY]))
}
if (what.startsWith('strip')) {
  const id = what.split('-')[1]
  await page.evaluate(() => open_())
  const [from, gap] = { knock: [0.3, 0.17], charge: [0.7, 0.17], wedge: [0.5, 0.22] }[id]
  await save(`strip-${id}.png`, await page.evaluate(([id, times]) => strip(id, times, 5, 700, 560), [id, Array.from({ length: 20 }, (_, i) => from + i * gap)]))
}
if (['knock', 'charge', 'wedge'].includes(what)) {
  await page.evaluate(() => open_())
  await save(`doorkeeper-${what}.mp4`, await page.evaluate((id) => clip(id), what))
}
await browser.close()
