// Draws the icon of everything that can be owned, from its model. Run it after changing one. Usage: pnpm icons [a larger copy to look at.png]
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [bundle] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/icons.js', name: 'icons', formats: ['iife'] } } })
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage()
page.on('pageerror', (e) => { console.error('ERROR', e.message); process.exitCode = 1 })
await page.addScriptTag({ content: bundle.output[0].code })
const { png, ...sheet } = await page.evaluate(() => window.icons(64))
await writeFile('src/render/icons.png', Buffer.from(png.split(',')[1], 'base64'))
await writeFile('src/render/icons.json', JSON.stringify(sheet, null, 1) + '\n')
if (process.argv[2]) {
  await page.setViewportSize({ width: 1536, height: 192 * sheet.rows })
  await page.setContent(`<body style="margin:0;background:#2a2140"><img src="${png}" style="width:1536px;image-rendering:pixelated">`)
  await page.screenshot({ path: process.argv[2] })
}
await browser.close()
