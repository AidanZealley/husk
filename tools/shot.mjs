// node tools/shot.mjs OUTDIR A,B,C [rows] : poses each world and saves a screenshot
import { chromium } from 'playwright-core'
import { readdirSync } from 'node:fs'
const [out, worlds = 'A,B,C', rows = '360', act = 'fight', hero = ''] = process.argv.slice(2)
const root = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/'
const bin = readdirSync(root).find((f) => /^(chrome-)?headless[-_]shell$/.test(f))
const b = await chromium.launch({ executablePath: root + bin, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 900)))
p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
for (const w of worlds.split(',')) {
  const t0 = Date.now()
  await p.goto(`http://localhost:${process.env.PORT || 5199}/?manual&world=${w}&rows=${rows}`)
  await p.waitForFunction('window.stage')
  await p.evaluate((hero) => {
    const s = window.stage()
    if (hero) [s.game.hero.x, s.game.hero.z] = hero.split(',').map(Number)
    for (let i = 0; i < 20; i++) window.frame(0.04, false)
    window.frame(0.001)
  }, hero)
  await p.screenshot({ path: `${out}/${w}-${rows}-idle.png` })
  if (act === 'fight') {
    await p.evaluate(() => {
      const s = window.stage()
      const h = s.game.hero
      s.game.foes.slice(0, 3).forEach((f, i) => { f.x = h.x + 1.9 - i * 1.7; f.z = h.z - 1.6 - (i % 2); f.hp = i ? 4 : 1 })
      s.game.drops.push({ x: h.x - 2.6, z: h.z + 1.4, t: 1, weapon: 'hammer', color: '#ffb03a' })
      dispatchEvent(new PointerEvent('pointermove', { clientX: 700, clientY: 200 }))
      document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown', { clientX: 700, clientY: 200, button: 0 }))
      for (let i = 0; i < 9; i++) window.frame(0.02, false)
      window.frame(0.001)
    })
    await p.screenshot({ path: `${out}/${w}-${rows}-fight.png` })
  }
  console.log(w, Date.now() - t0, 'ms')
}
await b.close()
