// Plays the built game in a real browser with real input. Usage: node tools/smoke.mjs [screenshot folder]
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
const home = (process.env.HUSK_HOME = await mkdtemp(join(tmpdir(), 'husk-'))) // keep test notes away from real ones
const { chromium } = await import('playwright-core')
const { serve } = await import('./server.mjs')
const out = process.argv[2]
/** Nothing here takes this long, even with other checks running beside it, so a broken step still fails. */
const PATIENCE = 20000

const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const url = `http://localhost:${server.address().port}/`
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.setDefaultTimeout(PATIENCE)
const errors = []
const watch = (p) => {
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 400)))
  p.on('pageerror', (e) => errors.push(e.message))
}
watch(page)
let failed = false
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); failed ||= !pass }
const get = (f) => page.evaluate(f)
const shot = (name) => out && page.screenshot({ path: join(out, name + '.png') })
/** Presses something that leads somewhere, and waits in the dark until it is there. */
const go = async (page, button) => { await page.click(button); await page.waitForFunction(() => husk.mode() === 'playing', null, { timeout: 20000 }) } // a zone is drawn first, which a busy machine takes its time over

try {
  // These share nothing with the page below, so they are checked at the same time as it.
  const [phone, gear, below, two, door, between] = [gallery(), finds(), dungeon(), partner(), boss(), camp()]
  for (const p of [phone, gear, below, two, door, between]) p.catch(() => {}) // reported below, where they are waited for
  await page.goto(url)
  await page.waitForFunction('window.husk')
  ok('renderer', true, await get(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER) }))
  await page.waitForTimeout(900)
  await shot('title')
  // Playwright's pages always say they have focus, so this one has to be told otherwise.
  await get(() => { document.hasFocus = () => false })
  await page.waitForTimeout(100)
  await get(() => husk.frames())
  const left = await get(() => husk.run().time)
  await page.setViewportSize({ width: 1200, height: 700 })
  await page.waitForTimeout(300)
  ok('stops drawing while another window has focus', (await get(() => husk.frames().frames)) === 0 && (await get(() => husk.run().time)) === left)
  const { length } = await page.screenshot({ clip: { x: 700, y: 0, width: 500, height: 700 } })
  // Blank is 9 kB. A hero by the edge of the arena, with mostly dark in view, can be as little as 25.
  ok('but a new size does not blank the picture', length > 15_000, `${length} bytes`)
  await get(() => { delete document.hasFocus })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(200)
  ok('and carries on when it returns', (await get(() => husk.frames().frames)) > 0 && (await get(() => husk.run().time)) > left)
  await page.click('#begin')
  ok('begins a run', (await get(() => husk.mode())) === 'playing')
  const hero = () => get(() => { const { x, z } = husk.run().heroes[0]; return { x, z } })
  const a = await hero()
  await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d')
  const b = await hero()
  ok('D moves right on screen', b.x - a.x - (b.z - a.z) > 1)
  await page.waitForFunction(() => husk.run().groups[0].wave === 1, null, { timeout: 6000 })
  await page.mouse.move(700, 300)
  await page.mouse.down({ button: 'right' }); await page.waitForTimeout(400); await page.mouse.up({ button: 'right' })
  ok('right click fires', (await get(() => husk.run().heroes[0].ammo)) < 8)
  await page.mouse.down(); await page.waitForTimeout(120)
  ok('left click swings', (await get(() => husk.run().heroes[0].action.kind)) !== 'free')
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
  await page.click('#off button:has-text("Gyre")')
  await page.click('#level button:has-text("3")')

  // A controller, as the browser would report it. The page looks once per frame.
  await get(() => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    window.pad = pad
  })
  const tilt = async (...axes) => { await page.evaluate((axes) => { pad.axes = axes }, axes); await page.waitForTimeout(60) }
  const push = async (i) => { for (const on of [true, false]) { await page.evaluate(([i, on]) => { pad.buttons[i].pressed = on }, [i, on]); await page.waitForTimeout(60) } }
  const focused = () => get(() => document.activeElement.textContent || document.activeElement.id)
  await push(13)
  const place = await focused()
  await push(12)
  ok('a controller moves through the options', place !== 'Resume' && (await focused()) !== place, place)
  await get(() => document.querySelector('#volume').focus())
  await push(14)
  ok('and moves a slider', (await get(() => husk.settings.volume)) === 0.65)
  await shot('controller')
  await push(1)
  ok('B goes back to the run', (await get(() => husk.mode())) === 'playing')
  // Open floor and nobody near, so neither a pillar nor a blow gets in the way.
  const clear = () => get(() => { const r = husk.run(); r.foes = []; r.shots = []; Object.assign(r.heroes[0], { hp: 1e6, x: 4.4, z: 4.4, vx: 0, vz: 0, action: { kind: 'free' }, buffer: null }) })
  await clear()
  await get(() => { husk.run().heroes[0].ammo = 8; pad.buttons[7].pressed = true })
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'aim')
  const held = await get(() => husk.run().heroes[0].ammo)
  await shot('spell')
  await get(() => { pad.buttons[7].pressed = false })
  await page.waitForFunction(() => husk.run().strikes.some((s) => s.kind === 'gyre' && s.level === 3))
  ok('a spell from the options is aimed while held and cast when let go', held === 8 && (await get(() => husk.run().heroes[0].ammo)) === 5)
  // A browser tells of a second button only as a move, so this is where one gets lost.
  await clear()
  await get(() => { husk.run().heroes[0].ammo = 8 })
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'aim')
  await page.mouse.down()
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'swing')
  await page.mouse.up({ button: 'right' }); await page.mouse.up()
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free')
  await page.waitForTimeout(300)
  ok('a left click cuts while the right button is held, and letting both go leaves nothing held', (await get(() => husk.run().heroes[0].action.kind)) === 'free' && (await get(() => husk.run().heroes[0].ammo)) === 8)
  await get(() => { document.querySelector('#off button').click(); husk.run().strikes = [] })
  await clear()
  const c = await hero()
  await tilt(1, 0, 0, 0); await page.waitForTimeout(300); await tilt(0, 0, 0, 0)
  const d = await hero()
  ok('the left stick moves right on screen', d.x - c.x - (d.z - c.z) > 1)
  await clear()
  const ammo = await get(() => (husk.run().heroes[0].ammo = 8))
  await tilt(0, 0, 0, -1)
  await push(7)
  const facing = await get(() => husk.run().heroes[0].facing)
  ok('the right stick aims and RT fires', (await get(() => husk.run().heroes[0].ammo)) < ammo && Math.abs(Math.sin(facing) + Math.SQRT1_2) < 0.3 && Math.cos(facing) < 0, facing.toFixed(2))
  await tilt(0, 0, 0, 0)
  await page.waitForTimeout(400)
  await clear()
  const e = await hero()
  await get(() => { pad.buttons[7].pressed = true })
  await tilt(1, 0, -1, 0)
  // In the game's own time, because a busy machine gets fewer frames into the same wait.
  const since = await get(() => husk.run().time)
  await page.waitForFunction((t) => husk.run().time > t + 0.3, since)
  const f = await hero()
  const turned = await get(() => husk.run().heroes[0].facing)
  await shot('aiming')
  ok('runs right while firing left', f.x - e.x - (f.z - e.z) > 0.8 && Math.cos(turned + Math.PI / 4) > 0.99, turned.toFixed(2))
  await get(() => { pad.buttons[7].pressed = false })
  await tilt(0, 0, 0, 0)
  await clear()
  await get(() => { pad.buttons[0].pressed = true })
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'dash', null, { timeout: 1000 })
  await page.waitForTimeout(900)
  ok('A dashes once, however long it is held', (await get(() => husk.run().heroes[0].action.kind)) === 'free')
  await get(() => { pad.buttons[0].pressed = false })
  await push(9)
  ok('the menu button pauses', (await get(() => husk.mode())) === 'paused' && (await focused()) === 'Resume')
  await get(() => { navigator.getGamepads = () => [] })
  await page.mouse.move(600, 300)

  for (const [i, id] of ['crypt', 'reliquary', 'wilds'].entries()) {
    if (await get(() => husk.mode()) !== 'paused') await page.keyboard.press('Escape')
    await page.click(`#arenas button:nth-child(${i + 1})`)
    await page.click('#resume')
    // Jump to a busy wave, then watch it live.
    await get(() => { husk.autoplay(1); husk.run().groups[0].wave = 6; husk.run().heroes[0].hp = 1e6; husk.advance(120 * 4) })
    await page.waitForTimeout(1300)
    await shot(id)
    if (i === 0) {
      const bars = () => get(() => [...document.querySelectorAll('#elites li')].map((b) => `${b.ariaLabel} ${b.ariaValueNow}`).join())
      await get(() => { const { foes } = husk.run(); for (const f of foes) delete f.elite; Object.assign(foes.find((f) => f.kind !== 'bloat' && f.kind !== 'mite'), { elite: true, hp: 1e6, full: 2e6 }) })
      await page.waitForTimeout(150)
      ok('an elite has a large health bar', /^Crowned \w+ 50$/.test(await bars()), await bars())
      await get(() => { const r = husk.run(); r.foes = r.foes.filter((f) => !f.elite) })
      await page.waitForTimeout(150)
      ok('which goes when it does', !(await bars()))
    }
    ok(`${id} runs a busy wave`, (await get(() => husk.run().kills + husk.run().foes.length)) > 0, `${(await get(() => husk.frames())).gap} ms per frame, ${await get(() => husk.run().foes.length)} enemies`)
  }
  if (out) {
    // Freeze three enemies mid wind-up, to look at the warnings the player has to read.
    await page.keyboard.press('Escape')
    await page.click('#arenas button:nth-child(1)')
    await get(() => {
      const r = husk.run(), { x, z } = r.heroes[0]
      const foe = (id, kind, dx, dz, t) => ({ id, group: 0, kind, x: x + dx, z: z + dz, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: 9, full: 9, flash: 0, held: 0, quarry: 0, wait: 0, phase: 0, action: { kind: 'windup', t } })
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
    Object.assign(r.heroes[0], { hp: 1, safe: 0, action: { kind: 'free' }, buffer: null })
    r.foes = []
    r.shots = [{ id: -1, x: r.heroes[0].x, z: r.heroes[0].z, vx: 0.01, vz: 0, life: 9, from: 'foe' }]
    husk.advance(2)
  })
  await page.waitForFunction(() => husk.mode() === 'dead', null, { timeout: 8000 })
  await page.waitForTimeout(200)
  await shot('dead')
  await page.keyboard.press('Enter')
  ok('death leads to a fresh run', (await get(() => husk.mode() + husk.run().groups[0].wave)) === 'playing0')
  await dives()
  await phone
  await gear
  await below
  await two
  await door
  await between
  // After the rest, because it loads the page four times over.
  await character()
  ok('no browser errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (e) {
  ok('completed', false, `${e.stack.split('\n').filter((l) => !l.includes('node_modules')).slice(0, 6).join(' ')} ${errors.slice(0, 3).join(' | ')}`)
} finally {
  await browser.close()
  server.close()
  await rm(home, { recursive: true })
}
process.exit(failed ? 1 : 0)

/** A find from the enemy to the floor, the hero, the bag and the hand, with the page closed in between. */
/** The dial over the sliders, and beginning again with somebody new. */
async function character() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const load = async () => { await page.goto(url); await page.waitForFunction('window.husk?.save()') }
  await load()
  const damage = await get(() => husk.settings.tune.enemyDamage)
  await page.click('#begin')
  await page.keyboard.press('Escape')
  await page.locator('#difficulty input').fill('9')
  const hard = await get(() => ({ ...husk.settings.tune, says: document.querySelector('#difficulty output').textContent }))
  ok('one dial makes everything harder', hard.enemyDamage > damage * 1.5 && hard.attackers > 5 && hard.says === 'Brutal', `${hard.enemyDamage} ${hard.attackers} ${hard.says}`)
  ok('and none of the sliders it moved is marked', (await page.locator('#tuning .changed').count()) === 0)
  await get(() => { const s = husk.save(); s.profile = { ...s.profile, ore: 77 }; s.apply({ type: 'begin', dive: { ...husk.progress(), seed: 5 } }); s.apply({ type: 'end' }) })
  await page.click('#over')
  ok('starting over asks first', await page.locator('#yes').isVisible() && (await get(() => husk.save().profile.ore)) === 77)
  await Promise.all([page.waitForEvent('load'), page.click('#yes')])
  await page.waitForFunction('window.husk?.save()')
  ok('then there is somebody new, and the dial stays', await get(() => husk.save().profile.ore === 0 && husk.settings.difficulty === 9))
  await page.click('#begin')
  await page.keyboard.press('Escape')
  await Promise.all([page.waitForEvent('load'), page.click('#back')])
  await page.waitForFunction('window.husk?.save()')
  ok('and the one before can come back', (await get(() => husk.save().profile.ore)) === 77)
  await page.context().close()
}

async function finds() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, name + '.png') })
  const owned = () => get(() => { const { bag, dive, owned } = husk.save().profile; return { bag: bag.map((f) => f.item), found: dive?.found.filter((f) => !f.n).length ?? -1, owned } })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  ok('a new player has a sword, a gun, nothing on and an empty bag', (await owned()).bag.length === 0 && Object.keys((await owned()).owned).sort().join() === 'gun/old,weapon/worn' && await get(() => husk.gear().look.chest) === 'bare')
  // A bot plays the first room, and stops as soon as something has dropped.
  await get(() => husk.dive('rooms', 1))
  // Paused by its own key, without the panel, so that the moment can be looked at.
  await get(() => {
    document.querySelector('#options').style.display = 'none'
    const escape = () => dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }))
    window.until = (happened) => {
      if (husk.mode() === 'paused') escape()
      for (let i = 0; i < 20000 && !happened(); i++) {
        const r = husk.run()
        r.heroes[0].hp = 100
        // Kept away from the door once something has dropped, because leaving takes it along.
        if (r.finds.some(({ now }) => now.kind === 'lying')) Object.assign(r.heroes[0], r.area.start)
        husk.advance(1)
      }
      escape()
    }
  })
  await get(() => until(() => husk.run().finds.some(({ now }) => now.kind === 'lying' && now.t > 0.75)))
  await get(() => { const { now } = husk.run().finds.find((f) => f.now.kind === 'lying' && !f.n); Object.assign(husk.run().heroes[0], { x: now.x + 3.5, z: now.z }) })
  await page.waitForTimeout(100)
  const signed = await get(() => ({ names: [...document.querySelectorAll('#signs .find')].filter((p) => !p.hidden).map((p) => p.textContent), bag: document.querySelector('.open-bag b').textContent }))
  await shot('find-lying')
  await get(() => until(() => husk.save().profile.bag.length && husk.save().profile.ore))
  await page.waitForTimeout(250)
  await shot('find-taken')
  const { bag, found } = await owned()
  ok('a find is picked up and saved', bag.length === 1 && found === 1 && bag[0].endsWith('/leather') && (await get(() => localStorage.getItem('husk.profile'))).includes(bag[0]), bag.join())
  ok('gear is named where it lies, and counted on the bag once it is taken', signed.names.length === 1 && /leather/i.test(signed.names[0]) && signed.bag === '' && (await page.locator('.open-bag b').first().textContent()) === '1', JSON.stringify(signed))
  await get(() => { document.querySelector('#options').style.display = '' })
  await page.click('#resume')
  await page.keyboard.press('Tab')
  const at = await get(() => husk.run().time)
  await page.waitForTimeout(250)
  ok('Tab opens the bag and stops the fight', (await get(() => husk.mode())) === 'bag' && (await get(() => husk.run().time)) === at)
  await shot('bag-new')

  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('after a reload the find is still in the bag, and the dive can go on', (await owned()).bag.join() === bag.join() && (await page.isVisible('#carry')))
  await shot('title-carry-on')
  await go(page, '#carry')
  ok('and it is not on the floor again', (await get(() => husk.mode() + husk.run().area.id)) === 'playingway-in' && (await get(() => husk.run().finds[0].now.kind)) === 'taken')

  // With a controller, whose buttons are held for whole frames as well as for a time, because on a busy machine one can take longer than a press: View opens, A keeps and then shows, B closes.
  await get(() => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
  })
  await get(() => tap(8))
  await get(() => tap(0))
  const kept = await owned()
  await get(() => tap(0))
  const place = bag[0].split('/')[0]
  ok('a controller keeps it and shows it', kept.bag.length === 0 && kept.owned[bag[0]] === 1 && (await page.evaluate((p) => husk.save().profile.shown[p], place)) === 'leather')
  await get(() => tap(14))
  const from = await get(() => document.activeElement.dataset.key)
  await get(() => tap(13)); await get(() => tap(13)); await get(() => tap(5))
  await page.waitForTimeout(300)
  ok('and moves about in it', !!from && !!(await get(() => document.activeElement.dataset.key)), `${from} to ${await get(() => document.activeElement.dataset.key)}`)
  await shot('bag-kept')
  await get(() => tap(1))
  ok('B goes back to the fight', (await get(() => husk.mode())) === 'playing' && (await page.evaluate((p) => husk.gear().look[p], place)) === 'leather')
  await get(() => { navigator.getGamepads = () => [] })
  await page.mouse.move(600, 300)
  await page.keyboard.press('Escape')
  await page.click('#options .open-bag')
  await page.click('#bag .leave')
  ok('from the pause screen it goes back there', (await get(() => husk.mode())) === 'paused')
  await page.click('#resume')

  // Ore from the first room, and what it can do once the dive is over.
  const { ore, dive } = await get(() => husk.save().profile)
  ok('ore is picked up too, and says so', ore > 0 && dive.found.some((f) => f.item === 'ore' && f.n === ore), String(ore))
  const temper = (item) => page.click(`[data-key="${item}"]`).then(() => page.click('[data-key="temper"]'))
  const levels = () => get(() => { const { owned, ore } = husk.save().profile; return [owned['weapon/worn'], owned['helm/leather'], ore, husk.gear().look.level].join() })
  await get(() => {
    const s = husk.save(), at = `${s.profile.dive.at.seed}:way-in`
    s.apply({ type: 'find', find: { id: `${at}:ore-9`, item: 'ore', n: 30 } })
    if (!s.profile.owned['helm/leather']) { s.apply({ type: 'find', find: { id: `${at}:9`, item: 'helm/leather' } }); s.apply({ type: 'keep', ids: [`${at}:9`] }) }
  })
  await page.keyboard.press('Tab')
  await page.click('[data-key="tab:arms"]')
  await page.click('[data-key="weapon/worn"]')
  await get(() => document.querySelector('[data-key="temper"]').click())
  ok('nothing is tempered on a dive', (await levels()) === `1,1,${ore + 30},1`, await levels())
  await get(() => husk.save().apply({ type: 'end' }))
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  await page.click('#title .open-bag')
  await page.click('[data-key="tab:arms"]')
  await page.click('[data-key="weapon/worn"]')
  await page.waitForTimeout(400)
  await shot('temper-before')
  await temper('weapon/worn')
  await page.waitForTimeout(500)
  await shot('temper-after')
  ok('at home ore tempers a sword, and the hero shows it', (await levels()) === `2,1,${ore + 20},2` && /temper 2/.test(await page.textContent('#hole')), await levels())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('[data-key="tab:leather"]')
  await page.click('[data-key="helm/leather"]')
  await page.waitForTimeout(400)
  await shot('temper-phone')
  ok('the button is on the screen of a phone', await page.locator('[data-key="temper"]').isVisible() && await get(() => { const b = document.querySelector('[data-key="temper"]').getBoundingClientRect(); return b.bottom < innerHeight && b.right <= innerWidth }))
  await temper('helm/leather')
  await page.waitForTimeout(500)
  await shot('temper-phone-after')
  ok('and works', (await levels()) === `2,2,${ore + 10},2`, await levels())
  await page.setViewportSize({ width: 1280, height: 720 })

  // The last temper: a heart made of cores, and the biggest moment in the bag, which nothing has to wait for.
  await page.goto(url + '?everything=4')
  await page.waitForFunction('window.husk?.save()')
  const have = async (hearts) => {
    await get((hearts) => { const s = husk.save(); s.profile = { ...s.profile, ore: 160, cores: 9, hearts } }, hearts)
    await page.click('#title .open-bag')
    await page.click('[data-key="tab:arms"]')
    await page.click('[data-key="weapon/worn"]')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await have(1)
  const inside = (where) => get((where) => { const b = document.querySelector(where).getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight }, where)
  ok('three materials and a long price fit on a phone', (await page.locator('#bag .purse span').count()) === 3 && (await inside('#bag .leave')) && (await inside('[data-key="temper"]')) && (await inside('[data-key="main"]')))
  await page.waitForTimeout(300)
  await shot('exalted-phone')
  await page.click('#bag .leave')
  await page.setViewportSize({ width: 1280, height: 720 })
  await have(0)
  const purse = () => get(() => { const { ore, cores, hearts, owned } = husk.save().profile; return [ore, cores, hearts, owned['weapon/worn'], husk.gear().look.level].join() })
  await page.click('[data-key="heart"]')
  ok('six cores make a heart, and the focus goes to what it is for', (await purse()) === '160,3,1,4,4' && (await get(() => document.activeElement.dataset.key)) === 'temper', await purse())
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1100)
  ok('which takes a sword to the last temper', (await purse()) === '10,0,0,5,5' && /Exalted/.test(await page.textContent('#hole')), await purse())
  await shot('exalted')
  await page.click('[data-key="tab:leather"]')
  ok('and the bag works all the while', (await page.locator('#hole .forged').count()) === 1 && (await page.getAttribute('[data-key="tab:leather"]', 'aria-pressed')) === 'true')
  await page.goto(url + '?everything=4')
  await page.waitForFunction('window.husk?.save()')
  await page.click('#title .open-bag')
  await page.click('[data-key="tab:wyrm"]')
  await page.click('[data-key="show all"]')
  await page.waitForTimeout(700)
  await shot('bag-everything')
  ok('everything can be owned without touching the save', (await get(() => husk.gear().look.helm + husk.gear().look.level)) === 'wyrm4' && !(await get(() => localStorage.getItem('husk.profile'))).includes('wyrm'))
}

/** Both ways down, from the title to the end, with a bot doing the fighting. */
async function dives() {
  // Always the same place, so that a failure here can be looked at again.
  await page.addInitScript(() => { window.drawn = 0; window.Worker = class extends Worker { constructor(...a) { super(...a); this.addEventListener('message', () => window.drawn++) } } })
  await page.goto(`${url}?seed=3`)
  await page.waitForFunction('window.husk')
  await page.waitForFunction(() => window.drawn === 2)
  ok('a worker draws the next dive and its dungeon while the title is up', (await get(() => husk.mode())) === 'title')
  await go(page, '[data-dive=rooms]')
  ok('Rooms begins a dive', (await get(() => husk.mode() + husk.run().area.id)) === 'playingway-in')
  const from = await get(() => husk.run().heroes[0].x)
  await page.keyboard.down('a'); await page.waitForTimeout(300); await page.keyboard.up('a')
  ok('and it can be walked', (await get(() => husk.run().heroes[0].x)) < from - 0.5)
  await page.waitForTimeout(500)
  await shot('rooms-start')

  await get(() => {
    const p = WebGL2RenderingContext.prototype
    const link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
  })
  for (const [id, region] of [['rooms', 'crypt'], ['delve', 'works'], ['delve', 'crypt']]) {
    // Drawn every second of play, so that every room and its door has been on the screen.
    const seen = await page.evaluate(async ([id, region]) => {
      const drawn = () => new Promise((done) => requestAnimationFrame(done))
      // Nobody gets past the Doorkeeper in nothing, and whether they do is not what is asked here.
      const { tune } = husk.settings
      husk.settings.tune = { ...tune, enemyDamage: 0.2 }
      // Its world loads behind the fade, which is not play. The zone and the dungeon under it share one.
      const before = window.links
      await husk.dive(id, 1, true, false, region)
      await drawn(); await drawn()
      window.links = before
      const seen = []
      for (let i = 0; i < 1200 && husk.mode() === 'playing'; i++) { // a bot takes about 900 seconds over the longest
        const run = husk.run()
        if (seen.at(-1) !== run.area.id) seen.push(run.area.id)
        run.heroes[0].hp = Math.max(region === 'works' ? 400 : 80, run.heroes[0].hp) // it goes there without a thing found
        const from = performance.now()
        husk.advance(120)
        await drawn()
        if (id === 'delve' && husk.run().area !== run.area) window.loads = [...(window.loads ?? []), Math.round(performance.now() - from)]
      }
      husk.settings.tune = tune
      return seen
    }, [id, region])
    await page.waitForTimeout(100)
    if (region === 'works') await shot('works-end')
    ok(`a bot plays the ${id} of ${region} to the end`, (await get(() => husk.mode())) === 'done' && seen.length === 5, `seed ${await get(() => husk.progress().seed)}, ${seen.join(' > ')}: ${await page.textContent('#done .result')}`)
  }
  await shot('done')
  ok('the end shows what was found', (await page.locator('#done .found li').count()) >= 5 && (await get(() => husk.save().profile.dive)) === null, `${await page.locator('#done .found li').count()} finds, ${await get(() => husk.save().profile.bag.length)} in the bag`)
  ok('no shader is made during a dive', (await get(() => window.links)) === 0, `${await get(() => window.links)} in play. Going down, through and back up took ${await get(() => window.loads?.join(', '))} ms`)
  await page.fill('#verdict', 'smoke verdict')
  await page.click('#done form button')
  await page.waitForFunction(() => document.querySelector('#done [role=status]').textContent.startsWith('Saved'))
  ok('a word at the end is sent with the dive', /"text":"smoke verdict","arena":"delve-\d+","dive":\{"id":"delve"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))
  ok('its result is sent', /"kind":"dive","dive":"delve"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))

  await go(page, '#done .again')
  await page.waitForTimeout(300)
  await shot('delve-start')
  await get(() => { Object.assign(husk.run().heroes[0], { hp: 0, action: { kind: 'dead', t: 0 } }) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  await page.click('#stand')
  await page.waitForTimeout(100)
  ok('the fallen can stand up and carry on', (await get(() => husk.mode() + husk.run().heroes[0].hp)) === 'playing100')
}

/** A dive for two: from its button, through a fall and getting up, a dungeon and the bag, to both being down. */
async function partner() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `partner-${name}.png`) })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  await go(page, '[data-partner]')
  await page.waitForTimeout(300)
  ok('its button starts the zone with two heroes', (await get(() => `${husk.mode()} ${husk.run().area.id} ${husk.run().heroes.length}`)).replace(/-\d+/, '') === 'playing delve 2')
  ok('the partner shows their health', await page.locator('#marks > div').nth(0).isHidden() && await page.locator('#marks > div').nth(1).isVisible())
  await shot('start')
  await get(() => {
    const p = WebGL2RenderingContext.prototype, link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
    Object.assign(husk.run().heroes[1], husk.run().area.groups.at(-1).at)
  })
  await page.waitForTimeout(100)
  ok('a partner out of sight has an arrow at the edge', /away/.test(await page.locator('#marks > div').nth(1).getAttribute('class')))
  // Down in a fight that goes on until this says otherwise.
  const fell = (who, at) => page.evaluate(([who, at]) => {
    const r = husk.run()
    r.groups[0] = { kind: 'lull', wave: 1, t: 1e9 }
    if (at) Object.assign(r.heroes[1], { x: r.heroes[0].x + at, z: r.heroes[0].z })
    Object.assign(r.heroes[who], { hp: 0, action: { kind: 'down', t: 4, done: 45, need: 100 } })
  }, [who, at])
  await fell(0, -2)
  await page.waitForTimeout(300)
  await shot('down')
  const words = () => Promise.all(['#hp', '#lives', '#marks > div >> nth=0', '#marks > div >> nth=1'].map((s) => page.textContent(s)))
  const [mine, lives, over] = await words()
  ok('a fall with someone left is not the end, and says how long there is', (await get(() => husk.mode())) === 'playing' && /Down 1\d/.test(mine) && /Hold on1\d/.test(over), `${mine}, ${over}`)
  ok('what is done to save them is a bar, apart from the time', await get(() => {
    // The friend may have done some more by now, and the page is drawn a moment after that.
    const { done, need } = husk.run().heroes[0].action
    return ['#hp i', '#marks i'].every((bar) => { const share = parseFloat(document.querySelector(bar).style.width) / 100; return share >= 0.449 && share < 0.999 && Math.abs(share - done / need) < 0.06 })
  }))
  ok('and there are three lives', await page.locator('#lives b.on').count() === 3, lives)
  await get(() => { husk.run().heroes[0].action.done = 100 })
  await page.waitForTimeout(200)
  ok('enough of it gets them up', (await get(() => husk.run().heroes[0].action.kind)) !== 'down' && (await page.textContent('#hp')) === '')
  await fell(1, -2)
  await page.waitForTimeout(200)
  await shot('partner-down')
  await get(() => Object.assign(husk.run().heroes[1], husk.run().area.groups.at(-1).at))
  await page.waitForTimeout(200)
  await shot('partner-down-far')
  ok('a partner down out of sight is an arrow with the time and the bar', /away down/.test(await page.locator('#marks > div').nth(1).getAttribute('class')) && /1\d$/.test((await words())[3]))
  await get(() => { husk.run().heroes[1].action.t = 19.9 })
  await page.waitForTimeout(500)
  await shot('partner-dead')
  ok('time running out costs a life, and says when they are back', await page.locator('#lives b.on').count() === 2 && /back in \d/.test(await page.textContent('#lives')) && await page.locator('#marks > div').nth(1).isHidden())
  await get(() => { husk.run().heroes[1].action.t = husk.settings.tune.secondsDead - 0.1 })
  // Measured in the first frame they are back, because they walk off to fight straight after.
  const beside = await page.waitForFunction(() => { const [a, b] = husk.run().heroes; return b.hp > 0 && { off: Math.hypot(a.x - b.x, a.z - b.z) } }, null, { timeout: 8000 }).then((h) => h.jsonValue(), () => null)
  ok('and then they are beside the player', beside?.off < 3, beside ? beside.off.toFixed(1) : 'never came back')
  await fell(0)
  await get(() => { const r = husk.run(); r.heroes[0].action.t = 19.9; Object.assign(r.heroes[1], { x: r.heroes[0].x + 12 }) })
  await page.waitForTimeout(1200)
  await shot('dead')
  ok('the dead see how long they are gone', /Back in \d/.test(await page.textContent('#hp')) && await page.locator('#lives b.on').count() === 1)
  await get(() => { const r = husk.run(); r.heroes[0].action.t = 29.9; r.groups[0] = { kind: 'clear' } })
  await page.waitForTimeout(300)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(200)
  await shot('bag')
  ok('the bag shows the player alone', (await get(() => husk.mode())) === 'bag' && await page.locator('#marks > div').nth(1).isHidden())
  await page.keyboard.press('Tab')
  const seen = await get(async () => {
    // Whether they live is not what is asked here.
    const { tune } = husk.settings
    husk.settings.tune = { ...tune, enemyDamage: 0 }
    await husk.dive('zone', 1, true, true)
    const seen = new Set()
    for (let i = 0; i < 800 && husk.mode() === 'playing'; i++) {
      const run = husk.run()
      seen.add(`${run.area.id === 'zone' ? 'zone' : 'dungeon'} ${run.heroes.length}`)
      husk.advance(120)
      await new Promise((done) => requestAnimationFrame(done))
    }
    husk.settings.tune = tune
    return [...seen]
  })
  ok('two go down into a dungeon and come home together', (await get(() => husk.mode())) === 'done' && seen.join() === 'zone 2,dungeon 2', seen.join())
  ok('no shader is made with a partner', (await get(() => window.links)) === 0, String(await get(() => window.links)))
  await go(page, '#done .again')
  await page.waitForTimeout(200)
  await get(() => { for (const h of husk.run().heroes) Object.assign(h, { hp: 0, action: { kind: 'dead', t: 0 } }) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  await shot('both-down')
  ok('both down is the end, and there is no standing up', (await page.textContent('#dead h1')) === 'You both fell' && await page.locator('#stand').isHidden())
  await go(page, '#dead .again')
  await page.waitForTimeout(200)
  await get(() => { const r = husk.run(); r.lives = 1; r.groups[0] = { kind: 'lull', wave: 1, t: 1e9 }; Object.assign(r.heroes[1], { hp: 0, action: { kind: 'down', t: 19.9, done: 0, need: 100 } }) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  ok('so is the last life, though the player still stands', (await page.textContent('#dead h1')) === 'No lives left')
  await go(page, '#dead .again')
  await page.waitForTimeout(200)
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('a dive with a partner is not offered to carry on alone', await page.locator('#carry').isHidden())
  await context.close()
}

/** Straight to the boss, from its address to the way out. */
async function boss() {
  await lord('?boss', { kind: 'doorkeeper', name: 'The Doorkeeper', breaks: 'shatter', stages: [['knock', 'charge', 'wedge', 'stomp', 'sweep'], ['stamp', 'cleave', 'backhand', 'quake', 'gore']] })
  await lord('?region=works&boss', { kind: 'stag', name: 'The Iron Stag', breaks: 'uproot', stages: [['rake', 'roots', 'sprouts', 'paw', 'call'], ['run', 'rear', 'toss', 'kick']] })
}
async function lord(address, { kind, name, breaks, stages }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (what) => out && page.screenshot({ path: join(out, `boss-${kind}-${what}.png`) })
  await page.goto(`${url}${address}`)
  await page.waitForFunction('window.husk?.save()')
  ok('the title says what this address is for', /before its boss.*nothing is saved/.test(await page.textContent('#keeping')))
  await go(page, '[data-dive=delve]')
  await page.waitForFunction((kind) => husk.run().foes.some((f) => f.kind === kind), kind)
  await get(() => {
    const p = WebGL2RenderingContext.prototype, link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
    const [h] = husk.run().heroes, f = husk.run().foes[0]
    Object.assign(h, { x: f.x + Math.sin(f.facing) * 5, z: f.z + Math.cos(f.facing) * 5, hp: 1e6 })
    // It wakes in the simulation, however few pictures there are.
    husk.advance(24)
  })
  ok('it wakes when a hero comes near', await get(() => husk.run().groups[husk.run().foes[0].group].kind === 'awake'))
  // Its bar comes with the next picture. Every page here is making its shaders at once, so on a busy machine that can take a while.
  await page.waitForSelector('#elites .boss', { timeout: 60_000 })
  await page.waitForTimeout(500)
  await shot('awake')
  ok('it has the large bar and its own name', (await page.getAttribute('#elites li', 'aria-label')) === name && (await page.textContent('#banner')) === name)
  const seen = await get(async (kind) => {
    const { tune } = husk.settings
    husk.settings.tune = { ...tune, enemyDamage: 0 }
    await husk.dive('delve', 1)
    const seen = new Set()
    for (let i = 0; i < 3000 && husk.mode() === 'playing'; i++) {
      const f = husk.run().foes.find((o) => o.kind === kind)
      if (f) seen.add(f.action.attack ?? f.action.kind)
      husk.advance(24)
      await new Promise((done) => requestAnimationFrame(done))
    }
    husk.settings.tune = tune
    return [...seen]
  }, kind)
  ok('a bot beats it, whatever it does, and walks out', (await get(() => husk.mode())) === 'done' && [breaks, 'dying'].every((s) => seen.includes(s)) && stages.every((stage) => stage.filter((s) => seen.includes(s)).length >= stage.length - 2), seen.join())
  ok('no shader is made in the fight', (await get(() => window.links)) === 0, String(await get(() => window.links)))
  await page.goto(`${url}${address}=2`)
  await page.waitForFunction('window.husk?.save()')
  await page.click('[data-dive=delve]')
  await page.waitForFunction((kind) => husk.run().foes.some((f) => f.kind === kind), kind)
  const first = await get(() => {
    const [h] = husk.run().heroes, f = husk.run().foes[0]
    Object.assign(h, { x: f.x + Math.sin(f.facing) * 5, z: f.z + Math.cos(f.facing) * 5, hp: 1e6 })
    const did = []
    for (let i = 0; i < 40 && f.stage === 1; i++) { husk.advance(24); if (f.action.attack && !did.includes(f.action.attack)) did.push(f.action.attack) }
    return `${did} ${f.stage} ${f.hp / f.full}`
  })
  ok('its second stage has an address of its own, where it breaks loose at once', first === `${breaks} 2 0.5`, first)
  await context.close()
}

/** Into a dungeon by key, mouse, controller and finger, closing the page above and below, and falling there. */
async function dungeon() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `dungeon-${name}.png`) })
  const load = async () => { await page.goto(url); await page.waitForFunction('window.husk?.save()') }
  const place = () => get(() => husk.run().area.id)
  /** At the way down of a new zone, with the camps around it beaten and something lying near the start. */
  const arrive = async () => {
    await get(async () => {
      await husk.dive('zone')
      const r = husk.run()
      r.groups = r.area.groups.map(({ at }, i) => ({ kind: !i || Math.hypot(at.x - r.area.pit.x, at.z - r.area.pit.z) < 24 ? 'clear' : 'waiting' }))
      r.finds[0].now = { kind: 'lying', x: r.area.start.x, z: r.area.start.z, vx: 0, vz: 0, t: 9 }
      Object.assign(r.heroes[0], { x: r.area.pit.x + 1, z: r.area.pit.z + 1, hp: 70 })
    })
    await page.waitForSelector('#pit button:enabled')
  }
  const went = () => page.waitForFunction(() => husk.run().area.id === 'low-1')
  /** The middle of the button, once the camera has stopped. */
  const button = async () => {
    await page.waitForTimeout(700)
    const { x, y, width, height } = await page.locator('#pit button').boundingBox()
    return [x + width / 2, y + height / 2]
  }
  await load()
  await get(async () => { await husk.dive('zone'); const r = husk.run(); Object.assign(r.heroes[0], { x: r.area.pit.x + 1, z: r.area.pit.z + 1 }) })
  await page.waitForFunction(() => husk.run().fight)
  await page.waitForTimeout(50)
  ok('a fight at the way down is not covered by its sign', await page.locator('#pit').isHidden())
  await arrive()

  await page.keyboard.press('f')
  await page.mouse.click(...await button())
  await page.waitForTimeout(200)
  ok('a tap does not drop into a dungeon', (await place()) === 'zone')
  await shot('sign')
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  await go(page, '#carry')
  ok('a reload in the zone keeps what was beaten, dropped and hurt', await get(() => { const r = husk.run(); return r.area.id === 'zone' && r.groups[0].kind === 'clear' && r.groups.some((g) => g.kind !== 'clear') && r.finds[0].now.kind === 'lying' && r.heroes[0].hp === 70 && Math.abs(r.heroes[0].x - r.area.pit.x - 1) < 0.1 }))

  await page.waitForSelector('#pit button:enabled')
  await page.mouse.move(...await button())
  await page.mouse.move(...await button())
  await page.mouse.down(); await went(); await page.mouse.up()
  ok('holding the sign with the mouse drops in', (await get(() => husk.run().heroes[0].hp)) === 70)
  await arrive()
  const touch = await context.newCDPSession(page)
  const [x, y] = await button()
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await went()
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  ok('so does a finger', true)
  await arrive()
  await get(() => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 1 })) }
    navigator.getGamepads = () => [pad]
  })
  await went()
  ok('and B on a controller', true)
  await get(() => { navigator.getGamepads = () => [] })
  await arrive()
  await page.keyboard.down('f'); await went(); await page.keyboard.up('f')
  ok('and F', true)

  await get(() => { husk.run().heroes[0].hp = 41 })
  await page.waitForFunction(() => husk.run().groups[0].kind === 'asleep')
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('a reload down there offers its room', /^Dungeon, room 1/.test(await page.textContent('#carry small')))
  await go(page, '#carry')
  ok('and starts it again with the health there was', (await get(() => husk.run().area.id + husk.run().heroes[0].hp)) === 'low-141')

  // One thing found above, and then the fall.
  await get(() => { const p = husk.save().profile; husk.save().apply({ type: 'find', find: { id: `${p.dive.at.seed}:zone:0`, item: 'helm/hound' } }) })
  await get(() => { const r = husk.run(); r.foes = []; Object.assign(r.heroes[0], { hp: 1, safe: 0, action: { kind: 'free' } }); r.shots = [{ id: -1, x: r.heroes[0].x, z: r.heroes[0].z, vx: 0.01, vz: 0, life: 9, from: 'foe' }]; husk.advance(3) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  await page.waitForTimeout(150)
  await shot('fell')
  ok('falling in a dungeon ends the dive', !(await page.isVisible('#stand')) && (await page.isVisible('#dead .over')) && (await get(() => husk.save().profile.dive)) === null)
  ok('and keeps what was found', (await page.locator('#dead .found li').count()) === 1 && (await get(() => husk.save().profile.bag.length)) === 1)
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('and no reload brings it back', !(await page.isVisible('#carry')) && (await get(() => husk.save().profile.bag.length)) === 1)

  await get(() => {
    const s = JSON.parse(localStorage.getItem('husk.profile'))
    s.profile.dive = { at: { id: 'delve', region: 'crypt', seed: 5, grade: 'low', where: { kind: 'delve', path: ['delve-1'], kept: null }, hp: 50, ammo: 8, time: 60, kills: 9 }, found: [] }
    localStorage.setItem('husk.profile', JSON.stringify(s))
  })
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  await shot('gone')
  ok('a dive from before the zones changed is over, says so, and costs nothing', !(await page.isVisible('#carry')) && /that dive is over/.test(await page.textContent('#busy')) && (await get(() => husk.save().profile.bag.length)) === 1)
}

/** Between dives: to the smith by keyboard, the trader by controller, and out by touch, with a fall and an old dive leading there. */
async function camp() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `camp-${name}.png`) })
  const state = () => get(() => { const { ore, cores, owned, bag, dive } = husk.save().profile; return { ore, cores, owned, loose: bag.length, dive: !!dive, mode: husk.mode(), area: husk.run().area.id } })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  // One dive's worth, a dive left half way, and a spare.
  await get(async () => {
    await husk.dive('zone')
    const s = husk.save(), { seed } = s.profile.dive.at
    const find = (id, item, n) => s.apply({ type: 'find', find: { id: `${seed}:zone:${id}`, item, ...(n && { n }) } })
    find('ore-1', 'ore', 200); find('cores-1', 'cores', 5)
    for (const i of [0, 1]) find(i, 'helm/leather')
    s.apply({ type: 'keep', ids: s.profile.bag.map((f) => f.id) })
    find(2, 'helm/leather')
  })
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('the title says that camp gives up a dive left half way', /Gives up/.test(await page.textContent('#title .to-camp')) && await page.isVisible('#carry'))
  await go(page, '#title .to-camp')
  await page.waitForTimeout(2200)
  await shot('home')
  ok('camp is home: no dive, and what was found is there', await state().then((s) => s.area === 'camp' && s.mode === 'playing' && !s.dive && s.ore === 200 && s.loose === 1) && await page.isVisible('#hud .purse') && await page.locator('#hp').isHidden())

  const near = () => page.waitForFunction(() => !document.querySelector('#talk').hidden)
  await page.keyboard.down('w'); await near(); await page.keyboard.up('w')
  await page.waitForTimeout(400)
  await shot('smith')
  await page.keyboard.press('f')
  ok('WASD and F reach the smith', (await state()).mode === 'bag' && (await page.textContent('#bag h1')) === 'The smith')
  await page.keyboard.press('Enter')
  ok('who tempers at one press', await state().then((s) => s.owned['weapon/worn'] === 2 && s.ore === 190))
  await page.waitForTimeout(400)
  await shot('tempered')
  await page.keyboard.press('Escape')
  ok('and lets go', (await state()).mode === 'playing')

  await get(() => {
    window.pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
    pad.axes = [0.64, 0.7, 0, 0]
  })
  await page.waitForFunction(() => /wares/.test(document.querySelector('#talk').textContent) && !document.querySelector('#talk').hidden)
  await get(() => { pad.axes = [0, 0, 0, 0] })
  await page.waitForTimeout(400)
  await shot('trader')
  await get(() => tap(1))
  const before = await state()
  ok('a stick and B reach the trader', before.mode === 'trade' && (await page.locator('#trade .offer').count()) === 4, String(await page.locator('#trade .offer').count()))
  await page.waitForTimeout(500)
  await shot('wares')
  await get(() => tap(0))
  const after = await state()
  ok('A buys the first offer, once', after.ore === before.ore - 60 && after.cores === before.cores - 1 && Object.keys(after.owned).length === Object.keys(before.owned).length + 1)
  await page.waitForTimeout(500)
  await shot('bought')
  await get(() => tap(0))
  ok('the first of its kind is worn at once', await get(() => { const { owned, shown } = husk.save().profile; return ['helm', 'chest', 'gloves', 'legs', 'boots'].filter((place) => shown[place] === 'leather' && owned[`${place}/leather`] && husk.gear().look[place] === 'leather').length === 2 }))
  await page.locator('#trade .offer button', { hasText: 'Trade' }).click()
  await page.waitForTimeout(200)
  await shot('asks')
  await page.keyboard.press('Enter')
  ok('a spare is asked for, and a press too many keeps it', (await state()).loose === 1)
  await page.locator('#trade .offer button', { hasText: 'Trade' }).click()
  await page.click('[data-key=yes]')
  ok('a yes gives it for ore, and what is owned stays', await state().then((s) => s.loose === 0 && s.ore === after.ore + 10 && s.owned['helm/leather'] === 2))
  await get(() => tap(1))
  await get(() => { navigator.getGamepads = () => [] })
  await get(() => {
    const p = WebGL2RenderingContext.prototype, link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
  })

  // By finger, on the floor in front of the gate and then through it.
  await page.waitForTimeout(300)
  const touch = await context.newCDPSession(page)
  const press = async () => {
    const [x, y] = await get(() => { const { x, z } = husk.run().area.exits[0].at; return husk.spot(x, z) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.max(4, Math.min(1276, x)), y: Math.max(4, Math.min(716, y)) }] })
    await page.waitForTimeout(80)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  for (let i = 0; i < 6 && (await state()).area === 'camp'; i++) { await press(); await page.waitForTimeout(600) }
  await page.waitForFunction(() => husk.mode() === 'playing')
  ok('a finger walks out by the gate, into a new dive', await state().then((s) => /^delve-\d+$/.test(s.area) && s.dive))
  await page.waitForTimeout(300)
  ok('and no shader is made on the way', (await get(() => window.links)) === 0, String(await get(() => window.links)))
  await page.keyboard.press('Escape')
  await page.click('#resume')
  // Beaten, a region opens the next, and home is one press away.
  await get(() => husk.save().apply({ type: 'beaten' }))
  await page.keyboard.press('Escape')
  await go(page, '#options .to-camp')
  await page.waitForTimeout(1800)
  await shot('two-gates')
  ok('going home early ends the dive, and the camp has a gate for the region that opened', await state().then((s) => s.area === 'camp' && !s.dive) && (await get(() => husk.run().area.exits.length)) === 2 && /not ready for the doorkeeper/i.test(await page.textContent('#signs')))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  await get(() => Object.assign(husk.run().heroes[0], { x: 0.5, z: -7 }))
  await near()
  await page.waitForTimeout(900)
  await shot('phone')
  await page.tap('#talk')
  await page.waitForTimeout(500)
  await shot('phone-wares')
  ok('a tap on the button deals too', (await state()).mode === 'trade')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.click('#options .home')
  ok('from the pause screen it goes back to the title', (await state()).mode === 'title')
  await context.close()
}

/** The gear gallery on an upright phone, used only by touch. */
async function gallery() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `gallery-${name}.png`) })
  const shown = () => get(() => gallery.shown())
  /** A finger drawn across the page, at a finger's pace: a phone ignores the next tap after an impossibly fast flick. */
  const touch = await context.newCDPSession(page)
  const swipe = async ([x, y], dx) => {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 12; i++) {
      await page.waitForTimeout(14)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y }] })
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await page.goto(url + 'gear.html#cinder')
  await page.waitForFunction(() => window.gallery?.ready())
  await page.waitForTimeout(600)
  await shot('stand')

  const paths = await page.locator('#paths button').count()
  let listed = 0
  for (let i = 1; i <= paths; i++) {
    await page.tap(`#paths button:nth-child(${i})`)
    listed += await page.locator('#tiers button').count()
  }
  const { all, made } = await get(() => ({ all: gallery.all, made: gallery.made }))
  ok('the gallery lists every set', listed === all.length, `${made.length} of ${listed} made`)
  const missing = all.find((id) => !made.includes(id))
  if (missing) {
    await get((id) => { location.hash = id }, missing)
    await page.waitForFunction((id) => gallery.shown().id === id, missing)
    ok('a set not made yet has a named place', (await page.isVisible('#empty')) && !!(await page.textContent('h1')))
    await shot('unmade')
  }
  const drawn = new Set()
  for (const id of made) {
    await get((id) => { location.hash = id }, id)
    await page.waitForFunction((id) => gallery.shown().id === id, id)
    await page.waitForTimeout(150)
    drawn.add((await page.screenshot({ clip: { x: 60, y: 60, width: 270, height: 320 } })).toString('base64'))
  }
  ok('every made set is drawn', drawn.size === made.length)

  await get((id) => { location.hash = id }, made[0])
  await page.waitForFunction((id) => gallery.shown().id === id, made[0])
  const facing = await get(() => gallery.facing())
  await swipe([120, 200], 130)
  ok('a drag turns the hero', Math.abs((await get(() => gallery.facing())) - facing) > 1 && (await shown()).id === made[0])
  await swipe([300, 640], -160)
  ok('a swipe on the words moves on', (await shown()).id === made[1])
  await page.waitForTimeout(300) // nobody taps sooner, and a phone would ignore it
  await page.tap('#prev')
  ok('and the arrow goes back', (await shown()).id === made[0])
  await page.tap('#temper button:last-child')
  ok('temper steps up', (await shown()).level === 2)
  await page.locator('#build input').fill('-6.5')
  ok('the body slider is saved', (await get(() => JSON.parse(localStorage.getItem('husk.settings')).build)) === 6.5)
  await page.tap('#closer button:first-child')
  await page.waitForTimeout(700)
  await shot('helm')
  for (const [i, name] of [[2, 'run'], [3, 'attack']]) {
    await page.tap(`#doing button:nth-child(${i})`)
    await page.waitForTimeout(name === 'run' ? 1200 : 300)
    await shot(name)
  }
  await page.tap('#size button:nth-child(2)')
  await page.waitForTimeout(300)
  await shot('in-play')
  await page.tap('#verdict .love')
  await page.waitForFunction(() => document.querySelector('#verdict p').textContent === 'Saved')
  await page.tap('#verdict button:nth-child(4)')
  await page.fill('#words', 'smoke test')
  await shot('comment')
  await page.tap('#send')
  await page.waitForFunction(() => document.querySelector('#verdict p').textContent.startsWith('Sent'))
  const notes = await readFile(join(home, 'notes.jsonl'), 'utf8')
  ok('a reaction and a comment are saved', notes.includes(`"kind":"gear","set":"${made[0]}","reaction":"love","text":"",`) && /"reaction":"love","text":"smoke test".*"build":"\w+"/.test(notes))

  // Everything a finger has to hit, in a phone's browser with its bars showing.
  await page.setViewportSize({ width: 390, height: 664 })
  await page.waitForTimeout(300)
  await shot('short')
  const small = await get(() => [...document.querySelectorAll('button, a')].filter((b) => b.offsetParent && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => b.id || b.textContent))
  ok('nothing is too small to tap', !small.length, small.join(', '))
  ok('no sideways scrolling', await get(() => document.scrollingElement.scrollWidth <= innerWidth))
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(300)
  await shot('side')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.waitForTimeout(300)
  await shot('laptop')
  await get(() => dispatchEvent(new Event('blur')))
  await page.waitForTimeout(150)
  ok('stops drawing when left', !(await get(() => gallery.ticking())))
  await page.tap('canvas')
  ok('and starts again at a touch', await get(() => gallery.ticking()))
}
