// Pictures of a region's creatures, standing in it beside the hero, to judge their models. Draws from the source, so nothing needs building first.
// Usage: pnpm creatures <folder> [names ...] [sheet] [lost] [moves] [clip=ffmpeg] [region=works] [seed=5] [set=hound]
// `lost` crowds them round a hero in what is worn there, on moss and in the bog, to see whether either gets lost in the other.
// `moves` films everything the named ones do, eight moments in a row for each (do=walk,attack for only some). `clip=<ffmpeg>` films six seconds of them against a bot (tough=4 times the health they have).
// One picture for each name, and `all` at the size they have in play. `sheet` joins every picture into one for a phone.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const [out, ...words] = process.argv.slice(2)
await mkdir(out, { recursive: true })
const word = (name, or) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1) ?? or
/** What each is called, how much of the world its picture shows from top to bottom, and how high off the floor its middle is. */
const NAMES = {
  hound: ['Hounds', 3.7], briarling: ['Briarling', 3.2], wasp: ['Rustwasps', 3.3], owl: ['Lantern owl', 3.6], bear: ['Root bear', 4.6], boar: ['Stack boar', 3.4], tortoise: ['Boiler tortoise', 3.6], toad: ['Spore toad', 3.4], doe: ['Moss doe', 4.2],
}
const asked = words.filter((w) => w in NAMES || w === 'all')
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await createServer({ configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
page.setDefaultTimeout(30_000)
page.on('pageerror', (e) => console.log('ERROR', e.message))
page.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 900)))
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tools/creatures.html`)
await page.waitForFunction('window.creatures', null, { timeout: 15_000 })
await page.evaluate((o) => creatures.open(o), { region: word('region', 'works'), seed: Number(word('seed', 5)), set: word('set', 'hound'), rows: 450, all: Object.keys(NAMES) })
const save = async (name, shot) => writeFile(join(out, `works-${name}.png`), Buffer.from((await page.evaluate((o) => creatures.show(o), shot)).split(',')[1], 'base64'))
const PACKS = { wasp: [['wasp', 0.4, 0.7, 0.5], ['wasp', 1.4, 0.1, -0.6], ['wasp', 0.3, -0.7, 0.8]], hound: [['hound', 0, -0.5, 0.6], ['hound', 1.6, 0.3, -0.4], ['hound', 0.5, 1.9, 0.3]], briarling: [['briarling', 0.1, -0.2, 0.6], ['briarling', 1.4, 0.3, -0.7]] }
if (words.includes('moves')) {
  const does = word('do', 'rise,walk,attack,daze,cut,slam,kill-cut,kill-slam').split(',')
  for (const kind of asked) await writeFile(join(out, `moves-${kind}.png`), Buffer.from((await page.evaluate((o) => creatures.moves(o), { kind, does, from: word('from') })).split(',')[1], 'base64'))
}
if (word('clip')) {
  await page.setViewportSize({ width: 960, height: 540 })
  const many = { briarling: 7, wasp: 10, hound: 4 }
  const cast = asked.flatMap((kind) => Array.from({ length: many[kind] ?? 2 }, (_, i) => [kind, Math.sin((i / (many[kind] ?? 2)) * 6.28 + 0.6) * (4 + (i % 3)), Math.cos((i / (many[kind] ?? 2)) * 6.28 + 0.6) * (3.4 + (i % 2)), 0.4 + i * 0.3]))
  await page.evaluate((o) => creatures.fight(o), { cast, skill: Number(word('skill', 0.9)), tough: Number(word('tough', 4)) })
  const ff = spawn(word('clip'), ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-b:v', '3600k', '-maxrate', '4200k', '-bufsize', '4M', '-preset', 'slow', '-movflags', '+faststart', join(out, `works-${asked.join('-')}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let i = 0; i < 180; i++) {
    const jpg = Buffer.from((await page.evaluate(() => creatures.frame())).split(',')[1], 'base64')
    if (i % 22 === 11) await writeFile(join(out, `clip-${Math.floor(i / 22)}.jpg`), jpg)
    if (!ff.stdin.write(jpg)) await once(ff.stdin, 'drain')
  }
  ff.stdin.end()
  await once(ff, 'close')
}
for (const name of words.includes('moves') || word('clip') ? [] : asked.length || words.includes('lost') || words.includes('sheet') ? asked : [...Object.keys(NAMES), 'all']) {
  if (name === 'all') {
    // Everyone at once, at the size they are in play.
    await save(name, { hero: [0, 0, 0.3], cast: [
      ['bear', -4.2, 1.6, 0.6], ['boar', 4.4, 1.8, -0.6], ['tortoise', -4.6, -2.6, 0.8], ['toad', 3.9, -2.4, -0.7], ['doe', 0.9, 4.2, -0.4], ['owl', -2.2, 4.6, 0.3], ['hound', -6.6, 4.6, 0.6], ['hound', -5.4, 5.8, 0.4], ['hound', 6.4, 5, -0.6],
      ['briarling', -1.6, -3.4, 0.5], ['briarling', 0.4, -4.2, 0.1], ['briarling', 1.8, -3, -0.6], ['briarling', 6.8, 0, -0.8], ['wasp', 3.2, 5, -0.4], ['wasp', 4.2, 5.8, -0.6], ['wasp', 2.9, 6.4, -0.3],
    ] })
  } else {
    const height = NAMES[name][1]
    const wide = height * 1.33
    // From the front beside the hero, and once more from the side.
    await save(name, { height, up: height * 0.24, hero: [-wide * 0.35, 0.3, 0.35], cast: PACKS[name] ?? [[name, wide * 0.13, 0.1, 0.45]] })
  }
}
if (words.includes('lost')) {
  // As near as a fight brings them, and in front of the hero as much as behind.
  const cast = [['bear', -1.9, 1.5, 0.7], ['boar', 2.2, 1.1, -0.6], ['hound', -1.5, -0.6, 0.8], ['hound', 1.3, -0.9, -0.8], ['hound', 0.2, 1.7, 0], ['briarling', -0.6, -1.5, 1.6], ['briarling', 0.9, 0.8, -0.3], ['briarling', 2.9, -0.6, -1], ['briarling', -3, -0.7, 1],
    ['wasp', -0.8, 0.9, 0.5], ['wasp', 0.6, -2, 2], ['tortoise', 3.6, 2.8, -0.6], ['toad', -3.9, 0.9, 0.9], ['doe', 1.3, 3.6, -0.3], ['owl', -2, 3.6, 0.3]]
  for (const [set, level] of [['hound', 1], ['hound', 4], ['leather', 1]]) for (const bog of [false, true]) {
    await page.evaluate((o) => creatures.dress(o), { set, level, bog })
    await save(`lost-${set}${level}-${bog ? 'bog' : 'moss'}`, { hero: [0, 0, 0.2], cast })
  }
}
if (words.includes('sheet')) {
  const picture = async (name) => `<img src="data:image/png;base64,${(await readFile(join(out, `works-${name}.png`))).toString('base64')}">`
  const tiles = await Promise.all(Object.entries(NAMES).map(async ([name, [title]]) => `<div>${await picture(name)}<p>${title}</p></div>`))
  const sheet = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  await sheet.setContent(`<style>body{margin:0;background:#0b0d10;color:#fff;font:700 46px sans-serif;display:grid;grid-template-columns:1fr 1fr;grid-auto-rows:max-content;gap:12px}div:first-child,div:last-child{grid-column:1/3}
    img{display:block;width:100%}p{margin:0;padding:8px 16px 14px}div:first-child p,div:last-child p{font-size:56px}</style>${tiles.join('')}<div>${await picture('all')}<p>All of them, as big as in play</p></div>`)
  await sheet.screenshot({ path: join(out, 'works-creatures.png'), fullPage: true })
}
await browser.close()
await server.close()
