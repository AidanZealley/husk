// Has a bot fight a boss, the Doorkeeper or with `works` the Iron Stag, in the game's own picture. Draws from the source, so nothing needs building first.
// `works` can stand at the end of any of these but `compare` and `looks`.
// Usage: pnpm doorkeeper <folder> [seed=4] [skill=0.85] [pair]   boss.mp4, the whole fight, and boss.png, each attack from its warning to its opening. boss-shockwaves.png if it sent any
//        pnpm doorkeeper <folder> sheet [seed=4] ...             only the sheet
//        pnpm doorkeeper <folder> pick                           how long a few fights take, how often they hurt and which attacks never came, to choose a seed by
//        pnpm doorkeeper <folder> framing [pair] [was] [seed=1]       how well the view holds the boss and the hero through four fights. `was` is without framing
//        pnpm doorkeeper <folder> compare [seed=4]                boss-framing.png, the same moments without framing and with it
//        pnpm doorkeeper <folder> moves [stomp,quake]            every attack frame by frame, close up and without pixels, to judge a pose by in seconds
//        pnpm doorkeeper <folder> looks                          the three looks beside each other, close up
import { readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [out, ...words] = process.argv.slice(2)
const word = (name, or) => Number(words.find((w) => w.startsWith(`${name}=`))?.split('=')[1] ?? or)
const how = { seed: word('seed', 4), skill: word('skill', 0.85), pair: words.includes('pair'), was: words.includes('was'), region: words.includes('works') ? 'works' : 'crypt' }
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
if (words[0] === 'looks') {
  await save('doorkeeper-looks.png', await page.evaluate(() => looks(['A', 'B', 'C'], 664, 640, [{ angle: 0.5, tall: 6.75 }, { angle: 2.5, tall: 6.75 }])))
} else if (words[0] === 'moves') {
  const only = words[1] && words[1] !== 'works' ? words[1].split(',') : undefined
  await save('boss-moves.png', await page.evaluate(([region, only]) => moves(region, 220, 220, 9, only), [how.region, only]))
} else if (words[0] === 'framing') {
  for (const seed of words.some((w) => w.startsWith('seed=')) ? [how.seed] : [1, 2, 3, 4]) {
    const { reach, ...r } = await page.evaluate((how) => framing(how), { ...how, seed })
    console.log(seed, r)
    if (seed < 2) for (const k in reach) console.log(k.padEnd(18), Object.entries(reach[k]).map(([side, m]) => `${side} ${m.toFixed(2)}`).join('  '))
  }
} else if (words[0] === 'compare') {
  await save('boss-framing.png', await page.evaluate((seed) => compare(seed), how.seed))
} else if (words[0] === 'pick') {
  for (let seed = 1; seed <= 8; seed++) console.log(seed, await page.evaluate((how) => score(how), { ...how, seed }))
} else {
  const { sheet, waves, film, ...result } = await page.evaluate((how) => fight(how), { ...how, film: words[0] !== 'sheet' })
  console.log(result)
  await save('boss.png', sheet)
  if (waves) await save('boss-shockwaves.png', waves)
  if (film) await save('boss.mp4', film)
}
await browser.close()
