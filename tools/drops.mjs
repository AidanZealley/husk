// Pictures and film of what can be picked up, to judge how it looks. Draws from the source, so nothing needs building first.
// Usage: pnpm drops <folder> [works]              everything on the floor around the hero, at play size, and then each alone beside them, also twice as large
//        pnpm drops <folder> camp|prize <ffmpeg> [works] [many] [seed=1]   a small film of a camp's drops, or of a dungeon's prize, falling and being picked up. `many` has 24 fall at once
import { spawn } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const [out, ...words] = process.argv.slice(2)
await mkdir(out, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const dir = join(cache, (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1), 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await createServer({ configFile: false, logLevel: 'error', cacheDir: 'node_modules/.vite-drops', define: { __VERSION__: '""' }, server: { port: 0, host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ executablePath, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.setDefaultTimeout(60_000)
page.on('pageerror', (e) => { console.error('ERROR', e.message); process.exitCode = 1 })
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tools/tour.html`)
await page.waitForFunction('window.tour')
const works = words.includes('works')
const place = works ? { camp: 1, region: 'works', delve: 3 } : { at: [46, 31] }
const take = async () => Buffer.from((await page.evaluate(() => tour.frame())).split(',')[1], 'base64')
const kind = ['camp', 'prize'].find((k) => words.includes(k))

if (!kind) {
  await page.evaluate((o) => {
    tour.begin({ set: 'leather', clear: 'all', ...o })
    tour.drop([
      { item: 'helm/leather', at: [-3, 1.5] }, { item: 'weapon/houndstooth', at: [0, 3] }, { item: 'cores', n: 1, at: [3, 1.5] },
      { item: 'ore', n: 10, at: [-5.5, 0] }, { item: 'gun/scent', at: [5.5, 0] }, { item: 'cores', n: 6, prize: true, at: [3, -2.4] }, { item: 'chest/hound', at: [-3, -2.4] }, { item: 'scrap', n: 4, at: [0, -3.2] },
      { item: 'helm/hound', temper: 2, prize: true, at: [-7.5, 3.4] }, { item: 'boots/leather', at: [7.6, 2.4] },
      { item: 'cloak/hound', at: [6.5, -3.4] }, { item: 'legs/hound', at: [-7, -3.4] }, { item: 'gloves/leather', at: [6, 4.4] },
    ])
    tour.stand(1.5)
  }, place)
  await writeFile(join(out, `drops${works ? '-works' : ''}.jpg`), await take())
  // The question to ask of each: would someone who has not been told know what it is?
  const all = [...['helm', 'chest', 'gloves', 'legs', 'boots'].flatMap((slot) => [`${slot}/leather`, `${slot}/hound`]), 'cloak/hound', 'weapon/worn', 'gun/old', 'weapon/houndstooth', 'gun/scent', 'ore', 'scrap', 'cores', 'splinters', 'trophies']
  for (const times of [1, 2]) await writeFile(join(out, `each${works ? '-works' : ''}${times > 1 ? '-large' : ''}.png`), Buffer.from((await page.evaluate(([all, times]) => tour.sheet(all, times > 1 ? 5 : 6, times), [all, times])).split(',')[1], 'base64'))
}
else {
  // The page itself, so that the names and the card are in the picture. It draws nothing by itself with `film`.
  const film = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  film.on('pageerror', (e) => { console.error('ERROR', e.message); process.exitCode = 1 })
  await film.goto(`http://127.0.0.1:${server.httpServer.address().port}/?film&seed=${words.find((w) => w.startsWith('seed='))?.slice(5) ?? (kind === 'prize' ? 2 : 5)}`)
  await film.waitForFunction('window.husk')
  // Only what belongs to the drops: not the name of the place, nor the health of someone who is not allowed to fall.
  await film.addStyleTag({ content: '#banner, #hp, #ammo, #fade { display: none !important }' })
  await film.evaluate(async ([kind, region, many, least]) => {
    await husk.dive('delve', 1, kind === 'prize', false, region)
    husk.settings.rows = 360
    const run = () => husk.run()
    const hold = (n) => { for (const h of run().heroes) h.hp = 100; husk.advance(n) }
    if (kind === 'camp') {
      const left = (g) => run().finds.filter((f) => f.after === g && f.now.kind === 'guarded')
      // Until the last of a camp that leaves gear and more is about to fall.
      const last = () => run().groups.findIndex((g, i) => g.kind === 'awake' && left(i).length > least && left(i).some((f) => !f.n) && g.wave === run().area.groups[i].waves.length && run().area.groups[i].waves.flatMap(Object.keys).every((k) => k !== 'doorkeeper' && k !== 'stag') && run().foes.filter((e) => e.group === i).every((e, _, all) => all.length === 1 && e.hp < 0.3 * e.full))
      for (let i = 0; i < 90_000 && last() < 0; i++) hold(1)
      const g = last()
      if (g < 0) throw new Error('no such camp')
      if (many) {
        const like = left(g)
        for (let i = like.length; i < 24; i++) run().finds.push({ ...like[i % like.length], id: `more-${i}` })
      }
      window.over = () => run().finds.filter((f) => f.after === g).every((f) => f.now.kind === 'taken')
    } else {
      for (let i = 0; i < 900 && !run().area.deep; i++) hold(60)
      for (let i = 0; i < 3000 && !run().area.finds.some((f) => f.prize); i++) hold(30)
      hold(240)
      const { at } = run().area.finds[0]
      Object.assign(run(), { foes: [], shots: [] })
      run().groups[0] = { kind: 'clear' }
      Object.assign(run().heroes[0], { x: at.x + 3.5, z: at.z + 3.5 })
      const { area } = run()
      window.over = () => run().area !== area || run().finds[0].now.kind === 'taken'
    }
    for (let i = 0; i < 40; i++) husk.draw(0.05)
  }, [kind, works ? 'works' : 'crypt', words.includes('many'), 2])
  const ff = spawn(words.find((w) => w.includes('/')), ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', join(out, `drops-${kind}${words.includes('many') ? '-many' : ''}${works ? '-works' : ''}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] })
  // It ends a moment after the last of it was taken.
  for (let f = 0, end = 240; f < end; f++) {
    // What is typed over the picture moves by the page's clock, so it is held to the film's.
    const over = await film.evaluate((f) => { husk.run().heroes[0].hp = 100; husk.advance(4); husk.draw(1 / 30); for (const a of document.getAnimations()) { a.film ??= f; a.pause(); a.currentTime = ((f - a.film) * 1000) / 30 } return over() }, f)
    if (over && end === 240) end = f + (kind === 'prize' ? 75 : 40)
    if (!ff.stdin.write(await film.screenshot({ type: 'jpeg', quality: 93 }))) await new Promise((go) => ff.stdin.once('drain', go))
  }
  ff.stdin.end()
  await new Promise((done) => ff.once('close', done))
}
await browser.close()
await server.close()
