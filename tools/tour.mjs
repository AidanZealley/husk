// Pictures and film of the open zone, to judge its scenery. Draws from the source, so nothing needs building first.
// Usage: pnpm tour <folder> [column,row ...] [seed=123] [set=id] [grade=low|middle|high] [spent] [crowd]   the hero standing in each cell, counted from 0 at the drawing's top left
//        ... area=low-1 | mirrored | turned | invented1   in a room under the zone, or in a plan nobody dressed by hand (tools/replan.ts)
//        pnpm tour <folder> sheet                       every part of the zone in play, two rooms under it, and whole plans from above, on one sheet
//        pnpm tour <folder> above [plan|seed=123]       a whole plan from above, with every fire lit
//        `crowd` leaves the enemies there and plays until the hero is in the thick of them.
//        `seed=123` is the zone of that seed. Without it, the one drawn by hand.
//        `second` goes to the second region, and needs a seed.
//        pnpm tour <folder> clip <ffmpeg> <column,row ...> [name=clip] [seconds=6]   a small film for a phone, walking through these cells. With `crowd`, fighting on the way
//        pnpm tour <folder> film [ffmpeg]               a few seconds in each part, as frames, or as an mp4 if given an ffmpeg that has x264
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
    await change('patches.ts', ['[14, 17]', '[200, 200]'], ['WIDEST = 19', 'WIDEST = 200'], ['wall: 1250', 'wall: 9000'], ['stone: 420', 'stone: 3000'], ['slab: 2100', 'slab: 12000'], ['glow: 240', 'glow: 2000'])
    await change('lamps.ts', ['FAR = 15', 'FAR = 200'], ['[GREAT, SMALL] = [1, 3]', '[GREAT, SMALL] = [12, 34]'], ['lamp(22, true)', 'lamp(22)'])
    await change('zone.ts', ['REACH = 22', 'REACH = 66'], ['set(2048, 2048)', 'set(4096, 4096)'], ['Math.min(WIDEST', 'Math.max(WIDEST'], ['copy(sun.from)', 'copy(sun.from).multiplyScalar(2)'], ['far: 100', 'far: 160'])
  }
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tools/tour.html`)
  await page.waitForFunction('window.tour')
  return page
}
const region = words.includes('second') ? 'second' : undefined
async function above(area, delve) {
  const page = await open({ whole: true, width: 1940, height: 1090 })
  await page.evaluate(([area, delve, region]) => { tour.begin({ area, delve, region, set: 'leather', clear: 'all' }); tour.above(region ? 118 : delve === undefined ? 74 : 96) }, [area, delve, region])
  return take(page).finally(() => page.close())
}
const take = async (page) => Buffer.from((await page.evaluate(() => tour.frame())).split(',')[1], 'base64')

if (words[0] === 'clip') {
  // The hero walks through these cells, and with `crowd` fights whoever comes near.
  const [page, cells] = [await open(), words.filter((w) => /^\d+,\d+$/.test(w)).map((w) => w.split(',').map(Number))]
  const word = (name, or) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1) ?? or
  await page.evaluate((o) => tour.begin(o), { at: cells[0], set: word('set', 'hound'), region, area: word('area'), clear: words.includes('crowd') ? [] : 'all', ...(word('seed') && { delve: Number(word('seed')) }) })
  const ff = spawn(words[1], ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-b:v', '3600k', '-maxrate', '4200k', '-bufsize', '4M', '-preset', 'slow', '-movflags', '+faststart', join(out, `${word('name', 'clip')}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] })
  let left = cells.slice(1)
  for (let f = 0; f < Number(word('seconds', 6)) * 30; f++) {
    left = await page.evaluate(([cells, crowd]) => (crowd && tour.near(6) ? (tour.play(1 / 30, undefined, 30), cells) : tour.walk(cells, 30)), [left, words.includes('crowd')])
    if (!ff.stdin.write(await take(page))) await new Promise((go) => ff.stdin.once('drain', go))
  }
  ff.stdin.end()
  await new Promise((done) => ff.once('close', done))
} else if (words[0] === 'film') {
  const page = await open()
  const ff = words[1] && spawn(words[1], ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-vf', 'scale=1920:1080:flags=neighbor', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '26', '-maxrate', '6M', '-bufsize', '12M', '-preset', 'medium', '-movflags', '+faststart', join(out, 'crypt-whole.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] })
  let n = 0
  /** Where each scene begins, the way it walks, and how long it lasts. */
  const scenes = [
    [{ at: [51, 50] }, [[48, 45], [48, 38]], 2.6], [{ at: [48, 35] }, [[46, 31], [40, 33]], 2.4], [{ at: [31, 41] }, [[31, 45], [30, 48]], 1.9], [{ at: [14, 35] }, [[7, 35]], 2],
    [{ at: [6, 42] }, [[6, 47], [10, 48]], 2], [{ at: [22, 16] }, [[26, 11], [32, 10]], 2.3], [{ at: [49, 12] }, [[50, 7]], 1.8], [{ at: [16, 11] }, [[8, 10], [7, 5]], 2.6], [{ area: 'low-2', at: [8, 9] }, [[7, 7], [6, 3]], 2.2],
  ]
  for (const [begin, way, seconds] of scenes) {
    await page.evaluate((o) => tour.begin({ set: 'hound', clear: 'all', ...o }), begin)
    let left = way
    for (let f = 0; f < seconds * 30; f++) {
      left = await page.evaluate((cells) => tour.walk(cells, 30), left)
      const jpg = await take(page)
      if (!ff) await writeFile(join(out, `${String(n++).padStart(4, '0')}.jpg`), jpg)
      else if (!ff.stdin.write(jpg)) await new Promise((go) => ff.stdin.once('drain', go))
    }
  }
  if (ff) { ff.stdin.end(); await new Promise((done) => ff.once('close', done)) }
} else if (words[0] === 'above') await writeFile(join(out, `above${(words[1] ?? '').replace('=', '-')}.jpg`), await (words[1]?.startsWith('seed=') ? above(undefined, Number(words[1].slice(5))) : above(words[1])))
else if (words[0] === 'sheet') {
  const jpg = async (page) => `data:image/jpeg;base64,${(await take(page)).toString('base64')}`
  /** Each moment: its words, how it begins, and what happens then. Moments on one line share a run. */
  const but = (n) => Array.from({ length: 21 }, (_, i) => i).filter((i) => i !== n)
  const moments = [
    ['The way in. The next fire is the way on', { at: [51, 51], set: 'leather', clear: 'all' }, () => tour.play(1.1, [49, 46])],
    ['The second camp, under the dead god', { at: [46, 31], set: 'leather', clear: 'all' }, () => 0],
    ['Ossuary, off to the side', { at: [30, 46], set: 'leather', clear: 'all' }, () => 0],
    ['The first big crowd, by the way down', { at: [34, 33], set: 'drake', clear: [0, 1, 2], seed: 3 }, () => tour.thick(8)],
    ['The broken engine, on the safer side', { at: [8, 34], set: 'leather', clear: 'all' }, () => 0],
    ['The flooded stair, beyond it', { at: [6, 46], set: 'leather', clear: 'all' }, () => 0],
    ['The chapel, where the ways part, with its crowd', { at: [27, 11], set: 'hound', clear: but(11), seed: 3 }, () => tour.thick(4)],
    ['The hard side, an ossuary too', { at: [50, 7], set: 'leather', clear: 'all' }, () => 0],
    ['The dead end. Candles and moonlight mean a find', { at: [52, 21], set: 'leather', clear: 'all' }, () => 0],
    ['The hall before the Doorkeeper. The ring is all open floor', { at: [7, 8], set: 'leather', clear: 'all' }, () => 0],
    ['Under the ground: the first room', { at: [7, 5], set: 'leather', area: 'low-1' }, () => 0],
    ['Under the ground: the second room, flooded', { at: [8, 9], set: 'hound', area: 'low-2' }, () => tour.thick(5)],
  ].map((m) => [m])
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
  const plans = [undefined, 'mirrored', 'invented2']
  const jobs = [...plans.map((p) => async () => `data:image/jpeg;base64,${(await above(p)).toString('base64')}`), ...moments.map((m) => () => film(m))]
  const done = []
  let next = 0
  await Promise.all([0, 1, 2].map(async () => { while (next < jobs.length) { const n = next++; done[n] = await jobs[n]() } }))
  const [whole, mirrored, invented, ...rest] = done
  const shots = rest.flat()
  const sheet = await browser.newPage({ viewport: { width: 1980, height: 1000 } })
  await sheet.setContent(`<style>body{margin:0;padding:20px;background:#0c0a16;color:#f7ecd2;font:22px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:18px 20px}
    figure{margin:0;grid-column:span 2} figure.wide{grid-column:span 4} img{width:100%;display:block;image-rendering:pixelated} figure.half img,figure.wide img{image-rendering:auto} figcaption{padding:0 0 7px}</style>
    ${shots.map((s) => `<figure><figcaption>${s.text}</figcaption><img src="${s.src}"></figure>`).join('')}
    <figure class="wide"><figcaption>The whole zone from above, with every fire lit at once. You start at the bottom, and the way out is at the top</figcaption><img src="${whole}"></figure>
    <figure class="half"><figcaption>The same rules on the zone mirrored, with nothing placed by hand</figcaption><img src="${mirrored}"></figure>
    <figure class="half"><figcaption>And on a map made up by dice</figcaption><img src="${invented}"></figure>`)
  await sheet.waitForTimeout(300)
  await sheet.screenshot({ path: join(out, 'crypt-whole.png'), fullPage: true })
} else {
  const word = (name) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1)
  const how = { region, set: word('set') ?? 'leather', grade: word('grade'), spent: words.includes('spent'), area: word('area'), clear: words.includes('crowd') ? [] : 'all', ...(word('seed') && { delve: Number(word('seed')) }) }
  const cells = words.filter((w) => /^\d+,\d+$/.test(w))
  await Promise.all([0, 1, 2].slice(0, cells.length).map(async () => {
    const page = await open()
    for (let w; (w = cells.shift());) {
      await page.evaluate((o) => { tour.begin(o); if (o.clear !== 'all') tour.thick(8) }, { ...how, at: w.split(',').map(Number) })
      await writeFile(join(out, `${how.delve ? `seed${how.delve}-` : ''}${how.area ?? ''}${w.replace(',', '-')}${how.clear === 'all' ? '' : '-crowd'}.jpg`), await take(page))
    }
  }))
}
await browser.close()
await server.close()
