// Pictures and film of the open zone, to judge its scenery. Draws from the source, so nothing needs building first.
// Usage: pnpm tour <folder> [column,row ...] [set=id] [grade=low|middle|high] [spent]   the hero standing in each cell, counted from 0 at the drawing's top left
//        pnpm tour <folder> sheet                       moments of play, grey beside finished, and the corner from above, on one sheet
//        pnpm tour <folder> above                       the corner from above
//        pnpm tour <folder> film [ffmpeg]               a walk along the way on, as frames, or as an mp4 if given an ffmpeg that has x264
import { spawn } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const [out, ...words] = process.argv.slice(2)
await mkdir(out, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await createServer({ configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })

async function open({ whole = false, width = 960, height = 540 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.setDefaultTimeout(60_000)
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 600)))
  // Play only draws what is near and moves a few lamps about. A view of the whole corner needs all of it at once.
  const change = (file, ...pairs) => page.route(`**/kit/${file}`, async (route) => {
    const response = await route.fetch()
    let body = await response.text()
    for (const [a, b] of pairs) { if (!body.includes(a)) throw new Error(`${file} no longer has ${a}`); body = body.replace(a, b) }
    await route.fulfill({ response, body })
  })
  if (whole) {
    await change('patches.ts', ['[14, 17]', '[200, 200]'], ['WIDEST = 19', 'WIDEST = 200'], ['wall: 1100', 'wall: 9000'], ['stone: 420', 'stone: 3000'], ['slab: 1500', 'slab: 12000'], ['glow: 240', 'glow: 2000'])
    await change('lamps.ts', ['FAR = 15', 'FAR = 200'], ['[GREAT, SMALL] = [1, 3]', '[GREAT, SMALL] = [12, 34]'], ['lamp(22, true)', 'lamp(22)'])
    await change('crypt.ts', ['REACH = 22', 'REACH = 66'], ['set(2048, 2048)', 'set(4096, 4096)'], ['Math.min(WIDEST', 'Math.max(WIDEST'], ['multiplyScalar(30)', 'multiplyScalar(60)'], ['far: 100', 'far: 160'])
  }
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tools/tour.html`)
  await page.waitForFunction('window.tour')
  return page
}
async function above(area) {
  const page = await open({ whole: true, width: 1940, height: 1090 })
  await page.evaluate((area) => { tour.begin({ area, set: 'leather', clear: 'all' }); tour.above(74) }, area)
  return take(page).finally(() => page.close())
}
const take = async (page) => Buffer.from((await page.evaluate(() => tour.frame())).split(',')[1], 'base64')

if (words[0] === 'film') {
  const page = await open()
  let left = [[49, 47], [46, 38], [44, 33], [37, 31], [30, 31], [26, 26], [31, 26]]
  await page.evaluate(() => tour.begin({ at: [53, 51], set: 'hound', clear: 'all' }))
  const ff = words[1] && spawn(words[1], ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-vf', 'scale=1920:1080:flags=neighbor', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '26', '-maxrate', '8M', '-bufsize', '12M', '-preset', 'medium', '-movflags', '+faststart', join(out, 'crypt-path.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] })
  for (let f = 0; f < 12 * 30; f++) {
    left = await page.evaluate((cells) => tour.walk(cells, 30), left)
    const jpg = await take(page)
    if (!ff) await writeFile(join(out, `${String(f).padStart(4, '0')}.jpg`), jpg)
    else if (!ff.stdin.write(jpg)) await new Promise((go) => ff.stdin.once('drain', go))
  }
  if (ff) { ff.stdin.end(); await new Promise((done) => ff.once('close', done)) }
} else if (words[0] === 'above') await writeFile(join(out, `above${words[1] ?? ''}.jpg`), await above(words[1]))
else if (words[0] === 'sheet') {
  const jpg = async (page) => `data:image/jpeg;base64,${(await take(page)).toString('base64')}`
  /** Each moment: its words, how it begins, and what happens then. Moments on one line share a run. */
  const moments = [
    [['The way in. Worn stones, the lit walls and the next fire lead on', { at: [51, 51], set: 'leather', clear: [0] }, () => tour.play(1.1, [49, 46])]],
    [['Hound at the second camp, under the dead god', { at: [48, 36], set: 'hound', clear: [0] }, () => tour.thick(9)]],
    [['The dead end. Candles lead to moonlight, a stone knight and a find', { at: [52, 24], set: 'leather', clear: 'all' }, () => tour.play(0.4, [52, 21])]],
    [['Drake in the first big crowd', { at: [34, 33], set: 'drake', clear: [0, 1, 2], seed: 3 }, () => tour.thick(8)]],
    [['One moment, finished', { at: [44, 32], set: 'leather', clear: [0, 2], seed: 9 }, () => tour.thick(7)], ['The same moment in grey', null, () => tour.again('grey')]],
    ...[['low', 'Dungeon, first grade'], ['middle', 'Second grade'], ['high', 'Third grade'], ['low', 'Spent', true]].map(([grade, text, spent]) => [[text, { at: [34, 27], set: 'leather', clear: 'all', grade, spent }, () => 0]]),
  ]
  const film = async (moments) => {
    const page = await open()
    const shots = []
    for (const [text, begin, then] of moments) {
      if (begin) await page.evaluate((o) => tour.begin(o), begin)
      const close = await page.evaluate(then)
      if (close) console.log(`${text}: ${close} foes close${close < 0 ? ', and never the moment asked for' : ''}`)
      shots.push({ text, src: await jpg(page) })
    }
    await page.close()
    return shots
  }
  // A few pages at once: quicker, without filling the machine.
  const jobs = [async () => `data:image/jpeg;base64,${(await above()).toString('base64')}`, ...moments.map((m) => () => film(m))]
  const done = []
  let next = 0
  await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) { const n = next++; done[n] = await jobs[n]() } }))
  const [whole, ...rest] = done
  const shots = rest.flat()
  const sheet = await browser.newPage({ viewport: { width: 1980, height: 1000 } })
  await sheet.setContent(`<style>body{margin:0;padding:20px;background:#0c0a16;color:#f7ecd2;font:22px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:18px 20px}
    figure{margin:0;grid-column:span 2} figure.small{grid-column:span 1} figure.wide{grid-column:span 4} img{width:100%;display:block;image-rendering:pixelated} figure.small img,figure.wide img{image-rendering:auto} figcaption{padding:0 0 7px}</style>
    ${shots.slice(0, 6).map((s) => `<figure><figcaption>${s.text}</figcaption><img src="${s.src}"></figure>`).join('')}
    ${shots.slice(6).map((s) => `<figure class="small"><figcaption>${s.text}</figcaption><img src="${s.src}"></figure>`).join('')}
    <figure class="wide"><figcaption>The finished corner from above, with every fire lit at once. You start at the bottom. The hall at the upper left is the first big crowd. The flat blue parts are not finished</figcaption><img src="${whole}"></figure>`)
  await sheet.waitForTimeout(300)
  await sheet.screenshot({ path: join(out, 'crypt-zone.png'), fullPage: true })
} else {
  const word = (name) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1)
  const how = { set: word('set') ?? 'leather', grade: word('grade'), spent: words.includes('spent'), area: word('area'), clear: 'all' }
  const cells = words.filter((w) => /^\d+,\d+$/.test(w))
  await Promise.all([0, 1, 2].slice(0, cells.length).map(async () => {
    const page = await open()
    for (let w; (w = cells.shift());) {
      await page.evaluate((o) => tour.begin(o), { ...how, at: w.split(',').map(Number) })
      await writeFile(join(out, `${how.area ?? ''}${w.replace(',', '-')}.jpg`), await take(page))
    }
  }))
}
await browser.close()
await server.close()
