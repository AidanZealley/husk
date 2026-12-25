// Compares the ways the hero can move: now, A and B, and how B rests and swings the heavy sword. Goes when the trial does. Needs no build.
// Usage: pnpm motion <folder> <film|sheet|rest|heavy> [first scene] [last], `held <line|undertow|wings|upheaval> ...` for the held attacks, `spell <lash|gyre|cinder> ...` for the spells (`spells` for frames of them), or `rows '<JSON>' [file.png]` for frames of anything, as `rows` in motion.js says.
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [out, what, ...more] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/motion.js', name: 'motion', formats: ['iife'] } } })
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
page.on('pageerror', (e) => console.error('ERROR', e.message))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') console.log(m.text().slice(0, 600)) })
await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}canvas{display:block}</style>' }))
await page.goto('http://localhost/')
await page.addScriptTag({ content: output[0].code })
const save = (name, data) => writeFile(join(out, name), Buffer.from(data.split(',')[1], 'base64'))

if (what === 'rows') await save(more[1] ?? 'rows.png', await page.evaluate((r) => rows(r), JSON.parse(more[0])))
if (what === 'film') await save('motion.mp4', await page.evaluate(([a, b]) => film(a, b), more.map(Number)))
if (what === 'held') for (const id of more) await save(`signature-${id}.mp4`, await page.evaluate((id) => held(id), id))
if (what === 'spell') for (const id of more) await save(`spell-${id}.mp4`, await page.evaluate((id) => spell(id), id))
if (what === 'spells') for (const id of more) await save(`spell-${id}.png`, await page.evaluate((id) => spell(id, 12), id))
if (what === 'rest' || what === 'heavy') await save(`${what}.mp4`, await page.evaluate(([w, s]) => window[w](...s), [what, more.map(Number)]))
if (what === 'sheet') await save('motion.png', await page.evaluate(() => sheet()))
await browser.close()
