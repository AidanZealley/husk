// Plays the built game in a real browser with real input. Usage: node tools/smoke.mjs [screenshot folder]
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
const home = (process.env.HUSK_HOME = await mkdtemp(join(tmpdir(), 'husk-'))) // keep test notes away from real ones
const { chromium } = await import('playwright-core')
const { serve } = await import('./server.mjs')
const out = process.argv[2]

const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const url = `http://localhost:${server.address().port}/`
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.setDefaultTimeout(8000) // nothing here takes this long, so a broken step fails quickly
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 400)))
page.on('pageerror', (e) => errors.push(e.message))
let failed = false
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); failed ||= !pass }
const get = (f) => page.evaluate(f)
const shot = (name) => out && page.screenshot({ path: join(out, name + '.png') })

try {
  await page.goto(url)
  await page.waitForFunction('window.husk')
  ok('renderer', true, await get(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER) }))
  await page.waitForTimeout(900)
  await shot('title')
  await page.click('#begin')
  ok('begins a run', (await get(() => husk.mode())) === 'playing')
  const hero = () => get(() => { const { x, z } = husk.run().hero; return { x, z } })
  const a = await hero()
  await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d')
  const b = await hero()
  ok('D moves right on screen', b.x - a.x - (b.z - a.z) > 1)
  await page.waitForFunction(() => husk.run().wave === 1, null, { timeout: 6000 })
  await page.mouse.move(700, 300)
  await page.mouse.down({ button: 'right' }); await page.waitForTimeout(400); await page.mouse.up({ button: 'right' })
  ok('right click fires', (await get(() => husk.run().hero.ammo)) < 8)
  await page.mouse.down(); await page.waitForTimeout(120)
  ok('left click swings', (await get(() => husk.run().hero.action.kind)) !== 'free')
  await page.mouse.up()

  await page.keyboard.press('Escape')
  const t = await get(() => husk.run().time)
  await page.waitForTimeout(200)
  ok('escape pauses', (await get(() => husk.mode())) === 'paused' && (await get(() => husk.run().time)) === t)
  await page.fill('#note', 'smoke test')
  await page.click('#notes button')
  await page.waitForFunction(() => document.querySelector('#sent').textContent.startsWith('Saved'), null, { timeout: 3000 })
  ok('note is saved with the seed', /"text":"smoke test".*"seed":\d+/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))
  await shot('options')

  await page.click('#options .armoury')
  const seen = await get(() => husk.run().time)
  await page.click('[aria-label="Wear all of Pilgrim"]')
  await page.selectOption('#mix-helm', 'courier')
  await page.selectOption('#mix-weapon', 'hammer/cinder')
  await page.click('#temper button:nth-child(6)')
  await page.waitForTimeout(900)
  ok('the armoury changes looks and weapons', (await get(() => { const { look, loadout } = husk.settings; return [look.helm, look.cloak, loadout.weapon, look.arms.hammer, look.temper].join() })) === 'courier,pilgrim,hammer,cinder,5')
  await shot('armoury')
  await page.click('#leave')
  ok('and returns to the paused run', (await get(() => husk.mode())) === 'paused' && (await get(() => husk.run().time)) === seen)

  for (const [i, id] of ['crypt', 'reliquary', 'wilds'].entries()) {
    if (await get(() => husk.mode()) !== 'paused') await page.keyboard.press('Escape')
    await page.click(`#arenas button:nth-child(${i + 1})`)
    await page.click('#resume')
    // Jump to a busy wave, then watch it live.
    await get(() => { husk.autoplay(1); husk.run().wave = 6; husk.run().hero.hp = 1e6; husk.advance(120 * 4) })
    await page.waitForTimeout(1300)
    await shot(id)
    ok(`${id} runs a busy wave`, (await get(() => husk.run().kills + husk.run().foes.length)) > 0, `${(await get(() => husk.frames())).gap} ms per frame, ${await get(() => husk.run().foes.length)} enemies`)
  }
  if (out) {
    // Freeze three enemies mid wind-up, to look at the warnings the player has to read.
    await page.keyboard.press('Escape')
    await page.click('#arenas button:nth-child(1)')
    await get(() => {
      const r = husk.run(), { x, z } = r.hero
      const foe = (id, kind, dx, dz, t) => ({ id, kind, x: x + dx, z: z + dz, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: 9, flash: 0, wait: 0, phase: 0, action: { kind: 'windup', t } })
      r.foes = [foe(901, 'husk', 1.4, 1, 0.35), foe(902, 'brute', -2.6, 1.4, 0.6), foe(903, 'acolyte', 4.6, -3.4, 0.6)]
      document.querySelector('#options').style.display = 'none'
    })
    await page.waitForTimeout(300)
    await shot('warnings')
    await get(() => { document.querySelector('#options').style.display = ''; husk.run().foes = [] })
    await page.click('#resume')
  }
  await get(() => {
    // Standing free with no one near, because a swing would cut the shot out of the air.
    const r = husk.run()
    Object.assign(r.hero, { hp: 1, safe: 0, action: { kind: 'free' }, buffer: null })
    r.foes = []
    r.shots = [{ id: -1, x: r.hero.x, z: r.hero.z, vx: 0.01, vz: 0, life: 9, from: 'foe' }]
    husk.advance(2)
  })
  await page.waitForFunction(() => husk.mode() === 'dead', null, { timeout: 8000 })
  await page.waitForTimeout(200)
  await shot('dead')
  await page.keyboard.press('Enter')
  ok('death leads to a fresh run', (await get(() => husk.mode() + husk.run().wave)) === 'playing0')
  // A look saved before the ladder had one theme for all weapons, one for all guns, and a rank for each.
  await get(() => localStorage.setItem('husk.settings', JSON.stringify({ look: { helm: 'null', chest: 'gone', cloak: 'vesper', weapon: 'cinder', gun: 'fathom', weaponRank: 2, gunRank: 0 }, loadout: { weapon: 'polearm', gun: 'rifle' } })))
  await page.reload()
  await page.waitForFunction('window.husk')
  ok('an old saved look still loads', (await get(() => { const { look, loadout } = husk.settings; return [look.helm, look.chest, look.cloak, look.arms.polearm, look.arms.rifle, look.temper, loadout.weapon, loadout.offhand].join() })) === 'null,warden,vesper,cinder,fathom,7,polearm,rifle')
  ok('no browser errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (e) {
  ok('completed', false, `${e.message.split('\n').slice(0, 4).join(' ')} ${errors.slice(0, 3).join(' | ')}`)
} finally {
  await browser.close()
  server.close()
  await rm(home, { recursive: true })
}
process.exit(failed ? 1 : 0)
