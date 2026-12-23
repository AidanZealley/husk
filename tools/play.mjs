// node tools/play.mjs OUTDIR : drives the real page with real input events and asserts behaviour
import { chromium } from 'playwright-core'
import { readdirSync } from 'node:fs'
const out = process.argv[2]
const root = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/'
const bin = readdirSync(root).find((f) => /^(chrome-)?headless[-_]shell$/.test(f))
const b = await chromium.launch({ executablePath: root + bin, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errors.push(m.text().slice(0, 300)))
p.on('pageerror', (e) => errors.push(e.message))
const base = `http://localhost:${process.env.PORT || 5199}/`
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); if (!pass) process.exitCode = 1 }
const sim = (s) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.frame(1 / 60, false); const h = window.stage().game.hero; return { x: h.x, z: h.z } }, Math.round(s * 60))
const place = (x, z) => p.evaluate(([x, z]) => { const g = window.stage().game; g.hero.x = x; g.hero.z = z; g.hero.vx = g.hero.vz = 0; g.foes.forEach((f) => { f.dead = 1e9 }) }, [x, z])
const right = (a, b) => ((b.x - a.x) - (b.z - a.z)) * Math.SQRT1_2
const up = (a, b) => (-(b.x - a.x) - (b.z - a.z)) * Math.SQRT1_2

await p.goto(base + '?manual&world=A')
await p.waitForFunction('window.stage')
for (const [key, axis, sign] of [['d', right, 1], ['a', right, -1], ['w', up, 1], ['s', up, -1]]) {
  await place(0, 0); await sim(0.2)
  const a = await sim(0)
  await p.keyboard.down(key); const c = await sim(0.4); await p.keyboard.up(key)
  ok(`WASD ${key}`, axis(a, c) * sign > 1.5 && Math.abs((axis === right ? up : right)(a, c)) < 0.2, axis(a, c).toFixed(2)); await sim(0.3)
}
await place(0, 0); await p.keyboard.down('d'); await sim(0.1); const d0 = await sim(0)
await p.keyboard.press('Space'); const d1 = await sim(0.17); await p.keyboard.up('d')
ok('dash covers ground', right(d0, d1) > 2.5, right(d0, d1).toFixed(2))

await p.click('[data-scheme=click]'); await place(0, 0); await sim(1)
const c0 = await sim(0); await p.mouse.move(900, 420); await p.mouse.down(); await sim(0.05); await p.mouse.up(); const c1 = await sim(1.2); const c2 = await sim(0.3)
ok('click to move walks and stops', right(c0, c1) > 1.5 && Math.hypot(c2.x - c1.x, c2.z - c1.z) < 0.2, right(c0, c1).toFixed(2))

await p.click('[data-scheme=wasd]'); await place(0, 0); await p.mouse.move(640, 200)
const kills = await p.evaluate(() => { // hold attack while foes keep walking in
  const s = window.stage(), g = s.game; let equips = 0, dead = 0
  g.foes.forEach((f) => { f.dead = 0.01 })
  dispatchEvent(new PointerEvent('pointerup', { button: 0 }))
  for (let i = 0; i < 2400; i++) {
    const h = g.hero, near = g.foes.filter((f) => !f.dead || f.dead <= 0).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]
    const drop = g.drops[0], n = g.drops.length
    const go = drop ?? (near && Math.hypot(near.x - h.x, near.z - h.z) > 2 ? near : null)
    g.step(1 / 60, { move: { x: 0, z: 0 }, goto: go, aim: near ?? { x: 1, z: 1 }, attack: !drop, shoot: false, dash: false })
    dead += g.events.filter((e) => e.type === 'hit' && e.kill).length; equips += g.events.filter((e) => e.type === 'equip').length
    window.frame(0.0001, false); void n
  }
  return { dead, equips, sane: Number.isFinite(g.hero.x) && Math.hypot(g.hero.x, g.hero.z) < 10 }
})
ok('bot kills foes and equips loot', kills.dead > 10 && kills.equips > 1 && kills.sane, JSON.stringify(kills))

for (const w of ['B', 'C', 'A', 'B']) await p.click(`[data-world=${w}]`)
await place(3.1, 3.1); await sim(0.6)
await p.evaluate(() => { const g = window.stage().game, h = g.hero; g.foes.slice(0, 3).forEach((f, i) => { Object.assign(f, { dead: 0, hp: 4, x: h.x - 0.4 + i * 1.3, z: h.z + 1.2 - i * 1.2 }) }) })
await p.mouse.move(900, 380); await p.mouse.down()
await p.evaluate(() => { for (let i = 0; i < 9; i++) window.frame(0.012, false); window.frame(0.001) }); await p.mouse.up()
await p.screenshot({ path: out + '/swing.png' })
await p.goto(base + '?world=B'); await p.waitForTimeout(2500)
await p.screenshot({ path: out + '/live.png' })
ok('live loop and world switching raise no errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await b.close()
