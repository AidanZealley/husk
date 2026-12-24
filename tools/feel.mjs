// Compares the ways the sword can feel: now, A and B. Goes when the trial does. Needs no build.
// Usage: pnpm feel <folder> <what>, where what is swing, ready, sheet, or `strip` and `measure` with their rows as JSON.
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [out, what, ...more] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/feel.js', name: 'feel', formats: ['iife'] } } })
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 640, height: 360 } })
page.on('pageerror', (e) => console.error('ERROR', e.message))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'log') console.log(m.text().slice(0, 600)) })
await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}canvas{display:block}</style>' }))
await page.goto('http://localhost/')
await page.addScriptTag({ content: output[0].code })
const save = (name, data) => writeFile(join(out, name), Buffer.from(data.split(',')[1], 'base64'))

if (what === 'strip') await save(more[2] ?? 'strip.png', await page.evaluate(([rows, how]) => strip(rows, how), [JSON.parse(more[0]), JSON.parse(more[1] ?? '{}')]))
if (what === 'swing') await save('swing-feel.mp4', await page.evaluate(() => swingFilm()))
if (what === 'ready') await save('ready-stance.mp4', await page.evaluate((cases) => readyFilm(cases), JSON.parse(more[0] ?? '[["worn","leather"],["houndstooth","leather"]]')))
if (what === 'sheet') await save('sword-feel.png', await page.evaluate(() => sheet()))
if (what === 'measure') {
  const say = (n) => n.toFixed(2).padStart(6)
  // Every weapon, build and state, standing: how close the blade comes to the floor and the legs, over whole sways.
  if (more[0] === 'stand') {
    const cases = ['worn', 'houndstooth'].flatMap((weapon) => [6, 6.24, 7.5].flatMap((heads) => [[0, 0], [1, 0], [1, 1.2], [1, -1.2]].map(([near, side]) => ({ weapon, heads, near, side }))))
    for (const feel of ['a', 'b']) (await page.evaluate(([f, c]) => standing(f, c), [feel, cases])).forEach((r, i) => {
      const { weapon, heads, near, side } = cases[i]
      console.log(feel, weapon.padEnd(12), String(heads).padEnd(5), (near ? `tense, enemy at ${side}` : 'calm').padEnd(22), 'floor', say(r.floor), ' leg', say(r.leg), ' head', say(r.head), ' left hand off', say(r.slip), ' tip moves', say(r.moves))
    })
  } else for (const feel of ['now', 'a', 'b']) {
    const r = await page.evaluate((a) => measure(...a), [feel, { weapon: more[0] ?? 'worn', heads: Number(more[1] ?? 6.24), foes: [[2, 0], [2, 1.3], [2, -1.3]], hp: 9 }, { attack: Number(more[2] ?? 2) }, 44])
    console.log(`\n${feel}   ms    tip x y z            tip speed  hips  chest  hipY  leg  slip`)
    r.forEach((f, i) => {
      const was = r[i - 1] ?? f
      const speed = Math.hypot(...f.tip.map((v, k) => v - was.tip[k])) * 60
      console.log(`${f.kind[0]}${f.n !== undefined ? f.n + 1 : ' '} ${String(f.ms).padStart(4)}${f.held ? ' HELD' : '     '} ${f.tip.map(say).join('')} ${speed.toFixed(0).padStart(6)}   ${[f.hips, f.chest, f.hipY, f.leg, f.slip].map(say).join('')}`)
    })
  }
}
await browser.close()
