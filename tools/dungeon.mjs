// Draws a dungeon from the way down to coming back up, on one sheet. Usage: pnpm dungeon <folder>, after pnpm build
import { mkdir, readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'

const out = process.argv[2]
await mkdir(out, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const [W, H] = [1280, 720]
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } })
  page.setDefaultTimeout(8000)
  await page.goto(`http://localhost:${server.address().port}/?everything=1`) // nothing is saved
  await page.waitForFunction('window.husk?.save()')
  const get = (f, a) => page.evaluate(f, a)
  const shots = []
  await page.addStyleTag({ content: '#keeping { display: none }' })
  /** With `crop`, only that share of the window, around the way down. */
  const shot = async (title, crop = 1) => {
    const [width, height] = [W * crop, H * crop]
    const [x, y] = crop === 1 ? [W / 2, H / 2] : await get(() => husk.spot(husk.run().area.pit.x, husk.run().area.pit.z))
    shots.push({ title, data: (await page.screenshot({ clip: { x: x - width / 2, y: Math.max(0, y - height * 0.62), width, height } })).toString('base64') })
  }
  /** In a fresh zone with the camps around beaten, this far from the way down as the screen sees it. */
  const above = async (grade, right, down) => {
    await get(async ([grade, right, down]) => {
      husk.settings.grade = grade
      await husk.dive('zone')
      const r = husk.run()
      r.groups = r.area.groups.map(({ at }) => ({ kind: Math.hypot(at.x - r.area.pit.x, at.z - r.area.pit.z) < 24 ? 'clear' : 'waiting' }))
      Object.assign(r.heroes[0], { x: r.area.pit.x + (right + down) * Math.SQRT1_2, z: r.area.pit.z + (down - right) * Math.SQRT1_2, facing: Math.PI * 1.25 })
    }, [grade, right, down])
    await page.waitForTimeout(2300) // the camera arrives, the floor brightens and the name of the place goes
  }
  await page.mouse.move(W / 2, H / 2)
  await above('middle', -6.5, 4.5)
  await shot('From a distance')
  await above('middle', 0.6, 1.6)
  await shot('Close, with its sign')
  for (const grade of ['low', 'middle', 'high']) {
    await above(grade, 0.2, 6.3)
    await shot(`${grade[0].toUpperCase()}${grade.slice(1)}`, 0.6)
  }
  await above('middle', 0.6, 1.6)
  await page.keyboard.down('f')
  await page.waitForFunction(() => husk.run().area.id === 'middle-1')
  await page.keyboard.up('f')
  const fight = await get(() => husk.run().area.id)
  // A bot takes over for the fighting.
  await get(async () => {
    await husk.dive('zone', 0.9, true)
    for (let i = 0; i < 400 && husk.run().area.id === 'zone'; i++) { husk.run().heroes[0].hp = 100; husk.advance(60) }
    for (let i = 0; i < 2400 && husk.run().area.id !== 'middle-3'; i++) { husk.run().heroes[0].hp = 90; husk.advance(30) }
    for (let i = 0; i < 1200 && husk.run().foes.filter((f) => f.action.kind !== 'rise').length < 22; i++) { husk.run().heroes[0].hp = 72; husk.advance(10) }
  })
  await get(() => { window.guard = setInterval(() => { husk.run().heroes[0].hp = 72 }, 30) })
  await page.waitForTimeout(1900)
  await get(() => clearInterval(guard))
  await shot(`A fight in the last room`)
  await get(() => { const r = husk.run(); r.foes = []; r.shots = []; r.groups[0] = { kind: 'clear' }; Object.assign(r.heroes[0], { x: r.area.finds[0].at.x + 6, z: r.area.finds[0].at.z + 5, hp: 64 }) })
  await page.waitForTimeout(1150)
  await shot('The prize rises')
  await page.waitForSelector('#won strong')
  await page.waitForTimeout(500)
  await shot('And is taken')
  await get(() => { Object.assign(husk.run().heroes[0], husk.run().area.exits[0].at) })
  await page.keyboard.press('f', { delay: 80 })
  await page.waitForFunction(() => husk.run().area.id === 'zone')
  await page.waitForTimeout(450)
  await shot('Back up, and spent')
  console.log(`went down by key into ${fight}`)

  const sheet = await browser.newPage({ viewport: { width: 2000, height: 1000 } })
  const row = (some) => `<div class="row">${some.map(({ title, data }) => `<figure><img src="data:image/png;base64,${data}"><figcaption>${title}</figcaption></figure>`).join('')}</div>`
  await sheet.setContent(`<style>body{margin:0;background:#17121f;color:#f7ecd2;font:28px Arial}.row{display:flex;gap:12px;padding:12px 12px 0}figure{flex:1;margin:0}img{width:100%;display:block}figcaption{padding:8px 4px 10px}</style>${row(shots.slice(0, 2))}${row(shots.slice(2, 5))}${row(shots.slice(5, 7))}${row(shots.slice(7, 9))}`)
  await sheet.waitForTimeout(200)
  await sheet.screenshot({ path: join(out, 'dungeon.png'), fullPage: true })
} finally {
  await browser.close()
  server.close()
}
