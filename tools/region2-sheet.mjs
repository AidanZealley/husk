// The three directions on one sheet, for a phone. Usage: node tools/region2-sheet.mjs <folder with a-hound.png ...> <out.png>
import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
const [from, out] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const rows = await Promise.all([['a', 'Overgrown Works'], ['b', 'Salt Cathedral'], ['c', 'Cold Foundry']].map(async ([id, name]) =>
  `<div><img src="data:image/png;base64,${(await readFile(join(from, `${id}-hound.png`))).toString('base64')}"><p><b>${id.toUpperCase()}</b>${name}</p></div>`))
const browser = await chromium.launch({ executablePath: exe })
const page = await browser.newPage({ viewport: { width: 1200, height: 2400 } })
await page.setContent(`<style>body{margin:0;background:#0b0d10;color:#fff;font:700 58px sans-serif}div{margin-bottom:14px}img{display:block;width:1200px;height:675px;object-fit:cover}
p{margin:0;padding:10px 24px 14px;display:flex;align-items:center;gap:28px}b{font-size:104px;line-height:1}</style>${rows.join('')}`)
await page.locator('body').screenshot({ path: out })
await browser.close()
