// Plays the built game in a real browser with real input. Usage: node tools/smoke.mjs [screenshot folder]
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
const home = (process.env.HUSK_HOME = await mkdtemp(join(tmpdir(), 'husk-'))) // keep test notes away from real ones
const { chromium } = await import('playwright-core')
const { serve } = await import('./server.mjs')
const { ECONOMY } = await import('../src/profile/economy.ts')
/** What one thing gives when it is dismantled as it was made. */
const EACH = ECONOMY.dismantled.made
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
/** The page of the title that a button is on. */
const ON = { '.save[aria-current]': 'single', '#with-bot': 'multi', '[data-dive=rooms]': 'workshop', '#workshop [data-dive=delve]': 'workshop' }
const turn = (page, to) => page.evaluate((to) => husk.page(to), to)
/** Whether the title has a dive to go on with, and where. */
const waiting = (page) => turn(page, 'single').then(() => page.locator('#games .save[aria-current] strong').textContent()).then((at) => at !== 'The Nexus')
const go = async (page, button) => { if (ON[button]) await turn(page, ON[button]); await page.click(button); await page.waitForFunction(() => husk.mode() === 'playing', null, { timeout: 60_000 }) } // a zone is drawn first, which a busy machine takes its time over

try {
  // These share nothing with the page below, so they are checked at the same time as it.
  const [phone, gear, below, two, door, between, anvil, school] = [gallery(), finds(), dungeon(), partner(), boss(), camp(), smith(), teacher()]
  for (const p of [phone, gear, below, two, door, between, anvil, school]) p.catch(() => {}) // reported below, where they are waited for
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
  // As long as it takes, because a busy machine draws few frames.
  await page.keyboard.down('d')
  await page.waitForFunction(({ x, z }) => { const [h] = husk.run().heroes; return h.x - x - (h.z - z) > 1 }, a, { timeout: 4000 }).catch(() => {})
  await page.keyboard.up('d')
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
  await shot('paused')
  await turn(page, 'workshop')
  await page.fill('#note', 'smoke test')
  await page.click('#notes button')
  await page.waitForFunction(() => document.querySelector('#sent').textContent.startsWith('Saved'), null, { timeout: 3000 })
  ok('note is saved with the seed', /"text":"smoke test".*"seed":\d+/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))
  await shot('workshop')
  await turn(page, 'top')
  await get(() => husk.wear({ equip: { spell: { id: 'gyre', level: 3 } } }))

  // A controller, as the browser would report it. The page looks once per frame.
  await get(() => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
    navigator.getGamepads = () => [pad]
    window.pad = pad
  })
  const tilt = async (...axes) => { await page.evaluate((axes) => { pad.axes = axes }, axes); await page.waitForTimeout(60) }
  const push = async (i) => { for (const on of [true, false]) { await page.evaluate(([i, on]) => { pad.buttons[i].pressed = on }, [i, on]); await page.waitForTimeout(60); await page.evaluate(() => new Promise((seen) => requestAnimationFrame(() => requestAnimationFrame(seen)))) } } // a busy machine can take longer than that for a frame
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
  await push(13)
  const explains = await get(() => husk.mode() === 'guide' && document.querySelector('#guide [data-tab=pad]').checkVisibility())
  await push(5)
  const other = await get(() => document.querySelector('#guide [data-tab=keys]').checkVisibility())
  await push(1)
  ok('down on the D-pad explains the controller, RB the keyboard, and B goes back', explains && other && (await get(() => husk.mode())) === 'playing')
  // Open floor and nobody near, so neither a pillar nor a blow gets in the way.
  const clear = () => get(() => { const r = husk.run(); r.foes = []; r.shots = []; Object.assign(r.heroes[0], { hp: 1e6, x: 4.4, z: 4.4, vx: 0, vz: 0, action: { kind: 'free' }, buffer: null }) })
  await clear()
  const dust = (share) => page.evaluate((share) => { husk.run().strikes = []; husk.run().heroes[0].dust = share }, share)
  const share = () => get(() => Math.round((husk.run().heroes[0].dust) * 100))
  const hold = (i, on) => page.evaluate(([i, on]) => { pad.buttons[i].pressed = on }, [i, on])
  const [Y, LB, RT] = [3, 4, 7]
  await get(() => { husk.run().heroes[0].ammo = 8 })
  await dust(0.2)
  await push(Y)
  const early = await share()
  await dust(0.6)
  await page.waitForTimeout(500)
  await shot('dust')
  await push(Y)
  ok('Y is a heavy attack for a quarter of the dust, and nothing without it', early === 20 && (await share()) === 35, `${early} ${await share()}`)
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free')
  await clear()
  await dust(1)
  const readied = (is) => page.waitForFunction((is) => !!husk.run().heroes[0].readies === is, is, { timeout: PATIENCE }).then(() => true, () => false)
  await hold(Y, true); await tilt(1, 0, 0, 0)
  const aims = (await readied(true)) && (await page.waitForFunction(() => Math.cos(husk.run().heroes[0].facing - Math.PI * 0.75) > 0.99, null, { timeout: PATIENCE }).then(() => true, () => false))
  await shot('drawn')
  await push(0); await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free')
  await hold(Y, false); await page.waitForTimeout(100)
  ok('holding Y aims with the left stick, and a dash calls it off for nothing', aims && (await share()) === 100)
  await hold(Y, true); await readied(true)
  await hold(Y, false)
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'signature', null, { timeout: 3000 })
  const went = await get(() => husk.run().heroes[0].facing)
  ok('and letting go sends it there', Math.cos(went - Math.PI * 0.75) > 0.98, went.toFixed(2))
  await tilt(0, 0, 0, 0)
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free')
  await clear()
  await dust(1)
  await hold(LB, true)
  await tilt(0, 0, 0.7, -0.5)
  await page.waitForTimeout(300)
  const lit = await get(() => document.querySelector('#cast').classList.contains('ready'))
  await shot('aimed')
  await hold(LB, false); await page.waitForTimeout(60)
  ok('letting go of LB costs nothing', lit && (await share()) === 100)
  await hold(LB, true); await page.waitForTimeout(60)
  await hold(RT, true)
  await page.waitForFunction(() => husk.run().strikes.some((s) => s.kind === 'gyre' && s.level === 3))
  await shot('spell')
  await hold(LB, false); await page.waitForTimeout(400)
  const after = [await share(), await get(() => husk.run().heroes[0].ammo)]
  await hold(RT, false)
  await tilt(0, 0, 0, 0)
  ok('LB and RT cast the spell for all of it, and RT does not go on to shoot', `${after}` === '0,8', `${after}`)
  const whirls = () => page.waitForFunction(() => husk.run().strikes.some((s) => s.kind === 'gyre'), null, { timeout: 3000 }).then(() => true, () => false)
  const strikes = () => page.waitForFunction(() => husk.run().heroes[0].action.kind === 'signature', null, { timeout: 3000 }).then(() => true, () => false)
  for (const [what, does] of [['R, at the cursor', () => page.keyboard.press('KeyR')], ['its button', () => page.locator('#cast').dispatchEvent('pointerdown')]]) {
    await clear(); await dust(1); await page.mouse.move(700, 200); await does()
    ok(`a spell by ${what}`, await whirls())
  }
  for (const [what, does] of [['E, at the cursor', () => page.keyboard.press('KeyE')], ['its button', () => page.locator('#heavy').dispatchEvent('pointerdown')]]) {
    await clear(); await dust(1); await page.mouse.move(700, 200); await does()
    ok(`a heavy attack by ${what}`, await strikes())
  }
  await clear()
  // A browser tells of a second button only as a move, so this is where one gets lost.
  await clear()
  await get(() => { husk.run().heroes[0].ammo = 8 })
  await page.mouse.down({ button: 'right' })
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'shoot')
  await page.mouse.down()
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'swing')
  await page.mouse.up({ button: 'right' }); await page.mouse.up()
  await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free')
  await page.waitForTimeout(300)
  const pips = await get(() => husk.run().heroes[0].ammo)
  await page.waitForTimeout(300)
  ok('a left click cuts while the right button is held, and letting both go leaves nothing held', (await get(() => husk.run().heroes[0].action.kind)) === 'free' && (await get(() => husk.run().heroes[0].ammo)) === pips)
  await get(() => { husk.wear({ equip: { spell: null } }); husk.run().strikes = [] })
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
    await turn(page, 'workshop')
    await page.click(`#arenas button:nth-child(${i + 1})`)
    await turn(page, 'top')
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
    await turn(page, 'workshop')
    await page.click('#arenas button:nth-child(1)')
    await turn(page, 'top')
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
  await anvil
  await school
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

/** A find from the enemy to the floor, the hero and the inventory, with the page closed in between. */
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
  const groups = await get(() => {
    const [one, two] = [...document.querySelectorAll('#tuning fieldset')], move = (set) => { const i = set.querySelector('input'); i.value = i.max; i.dispatchEvent(new Event('input', { bubbles: true })) }
    const marked = () => [one, two].map((set) => set.querySelectorAll('.changed').length)
    move(one); move(two); const before = marked(); one.querySelector('legend button').click(); const after = marked(); two.querySelector('legend button').click()
    return { before, after, end: marked(), silent: [...document.querySelectorAll('#tuning label')].filter((l) => !l.dataset.tip).length }
  })
  ok('a group of sliders resets by itself, and every slider says what it does', JSON.stringify(groups) === '{"before":[1,1],"after":[0,1],"end":[0,0],"silent":0}', JSON.stringify(groups))
  await get(() => { const s = husk.save(); s.profile = { ...s.profile, ore: 77 }; s.apply({ type: 'begin', dive: { ...husk.progress(), seed: 5 } }); s.apply({ type: 'end' }) })
  await page.click('#options .home')
  await page.click('#single')
  await Promise.all([page.waitForEvent('load'), page.click('.new-game')])
  await page.waitForFunction(() => window.husk?.mode() === 'playing')
  ok('a new game goes straight to the Nexus with somebody new, and the dial stays', await get(() => husk.run().area.id === 'camp' && husk.save().profile.ore === 0 && husk.settings.difficulty === 9))
  await page.keyboard.press('Escape')
  await page.click('#options .home')
  await page.hover('#multi')
  ok('what the mouse is on is lit up whole', await get(() => getComputedStyle(document.querySelector('#multi')).backgroundColor === 'rgb(243, 131, 53)'))
  // Who comes to a friend is chosen from the same games, and the page comes back to where it was asked.
  await page.click('#multi')
  await page.click('#who')
  ok('both games are there, the new one first', (await page.locator('#games .save').count()) === 2 && (await page.locator('#games .save').first().getAttribute('aria-current')) === 'true')
  await Promise.all([page.waitForEvent('load'), page.click('#games .row:nth-child(2) .save')])
  await page.waitForFunction('window.husk?.save()')
  ok('the first one is chosen for a friend', (await get(() => husk.save().profile.ore)) === 77 && await page.locator('#make-link').isVisible() && await page.locator('#who').isVisible())
  await turn(page, 'single')
  await page.click('#games .row:nth-child(2) .drop')
  ok('deleting asks first', await page.locator('#yes').isVisible() && !(await page.locator('#games').isVisible()))
  await page.click('#yes')
  ok('and then it is gone, and the other is not', (await page.locator('#games .save').count()) === 1 && (await get(() => husk.save().profile.ore)) === 77)
  await page.context().close()
}

async function finds() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, name + '.png') })
  /** What is worn and what is carried, as "helm/leather 1", and how many finds the dive has given. */
  const owned = () => get(() => { const { worn, carried, now } = husk.save().profile, say = (t) => t && `${t.kind} ${t.temper}`; return { worn: Object.values(worn).filter(Boolean).map(say), carried: carried.map(say), found: now.found?.filter((f) => !f.n).length ?? -1 } })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  ok('a new player has a sword, a gun, nothing on and nothing else', await owned().then((o) => o.carried.length === 0 && o.worn.join() === 'weapon/worn 1,gun/old 1') && await get(() => husk.gear().look.chest) === 'bare')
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
  const signed = await get(() => ({ names: [...document.querySelectorAll('#signs .find')].filter((p) => !p.hidden).map((p) => p.textContent), bag: document.querySelector('.open-inventory b').textContent }))
  await shot('find-lying')
  await get(() => until(() => { const { now, ore, scrap } = husk.save().profile; return ore && scrap && now.found.some((f) => !f.n) }))
  await page.waitForTimeout(250)
  await shot('find-taken')
  const first = await owned()
  const [piece] = first.worn, place = piece.split('/')[0]
  ok('a find is picked up, saved, and puts itself on where nothing was', first.worn.length === 3 && first.found === 1 && /\/leather 1$/.test(piece) && (await get(() => localStorage.getItem('husk.profile'))).includes(piece.split(' ')[0]), piece)
  ok('gear is named where it lies, and counted on the button once it is taken', signed.names.length === 1 && /leather/i.test(signed.names[0]) && signed.bag === '' && (await page.locator('.open-inventory b').first().textContent()) === '1 new', JSON.stringify(signed))
  const { ore, scrap } = await get(() => husk.save().profile)
  ok('and so are ore and scrap', ore > 0 && scrap > 0, `${ore} ${scrap}`)
  await get(() => { document.querySelector('#options').style.display = '' })
  await page.click('#resume')
  await page.keyboard.press('Tab')
  const at = await get(() => husk.run().time)
  await page.waitForTimeout(250)
  ok('Tab opens the inventory and stops the fight', (await get(() => husk.mode())) === 'inventory' && (await get(() => husk.run().time)) === at)
  await shot('inventory-new')

  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('after a reload the find is still there, and the dive can go on', (await owned()).worn.join() === first.worn.join() && await waiting(page))
  await turn(page, 'single')
  await shot('title-carry-on')
  await go(page, '.save[aria-current]')
  ok('and it is not on the floor again', (await get(() => husk.mode() + husk.run().area.id)) === 'playingway-in' && (await get(() => husk.run().finds[0].now.kind)) === 'taken')

  // With a controller, whose buttons are held for whole frames as well as for a time, because on a busy machine one can take longer than a press.
  await get(() => {
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
  })
  const [A, B, X, Y, LB, RB, VIEW, UP, DOWN, LEFT, RIGHT] = [0, 1, 2, 3, 4, 5, 8, 12, 13, 14, 15]
  const taps = async (...all) => { for (const n of all) await get((n) => tap(n), n) }
  const on = () => get(() => document.activeElement.ariaLabel ?? document.activeElement.textContent)
  /** Whether the whole of every one of these is on the screen. */
  const inside = (...where) => get((where) => where.every((w) => { const b = document.querySelector(w).getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight }), where)
  await taps(VIEW)
  ok('a controller opens it, and it says what to press', (await get(() => husk.mode())) === 'inventory' && (await page.locator('#equip .pad').isVisible()) && await page.locator('#equip .keys').isHidden())
  const view = () => get(() => document.querySelector('#inventory').dataset.view)
  await taps(A)
  ok('A goes close to what is worn', (await view()) === 'open' && (await owned()).worn.length === 3)
  await taps(A)
  ok('and there takes it off', (await owned()).worn.length === 2 && await page.evaluate((p) => husk.gear().look[p], place) === 'bare')
  await taps(A)
  ok('and puts it on again', (await owned()).worn.join() === first.worn.join() && await page.evaluate((p) => husk.gear().look[p], place) === 'leather')
  await taps(B)
  ok('B goes back to the whole hero', (await view()) === 'whole')
  await taps(B)
  ok('and B again to the fight', (await get(() => husk.mode())) === 'playing')

  // Many more things than fit on the screen, some better and some worse, found on this dive. None of it is new to look at but the last.
  await get(() => {
    const s = husk.save(), { seed } = s.profile.now.at, places = ['helm', 'chest', 'gloves', 'legs', 'boots']
    const find = (n, item, temper) => s.apply({ type: 'find', find: { id: `${seed}:way-in:${100 + n}`, item, ...(temper && { temper }) } })
    for (const [i, place] of places.entries()) { find(i, `${place}/leather`, 2); s.apply({ type: 'equip', id: s.profile.made - 1 }) }
    for (let i = 5; i < 65; i++) find(i, i % 12 === 11 ? 'gun/old' : `${places[i % 5]}/leather`, i === 40 ? 3 : 0)
    for (const t of s.profile.carried) s.apply({ type: 'seen', id: t.id })
    find(65, 'weapon/houndstooth')
  })
  const tried = await get(() => JSON.stringify(husk.gear().strength))
  await taps(VIEW)
  await page.waitForTimeout(200)
  ok('it opens on what is new, and what is only tried on does not count', /Houndstooth/.test(await on()) && (await get(() => JSON.stringify(husk.gear().strength))) === tried, await on())
  const seen = () => get(() => { const b = document.activeElement.getBoundingClientRect(), g = (document.activeElement.closest('.bag') ?? document.body).getBoundingClientRect(); return !document.activeElement.closest('.bag') || (b.top >= g.top && b.bottom <= g.bottom) })
  const tiles = page.locator('#inventory .bag .tile')
  ok('copies are one thing in the bag, with how many there are', (await tiles.count()) === 8 && (await tiles.locator('u').allTextContents()).reduce((n, t) => n + Number(t.slice(1)) - 1, 8) === (await owned()).carried.length, `${await tiles.count()} of ${(await owned()).carried.length}`)
  const worn = () => page.locator('#inventory .worn .tile:focus').count()
  for (let i = 0; i < 6 && !(await worn()); i++) await taps(LEFT)
  const row = await on()
  await taps(LEFT)
  const column = await on()
  await taps(RIGHT, RIGHT)
  ok('left of the bag is what they hold, and left of the hero what they wear', /^(Back|Sword|Gun):/.test(row) && /^(Helm|Chest|Gloves):/.test(column) && !(await worn()), `${row}, ${column}, ${await on()}`)
  await taps(LEFT)
  await taps(LEFT, UP, UP, UP, UP, A)
  ok('A goes close to a place, to the best there is for it, and shows nothing else', (await view()) === 'open' && (await page.textContent('#inventory h1')) === 'Helms' && /^Leather helm/.test(await on()) && (await get(() => [...document.querySelectorAll('#inventory .bag .tile')].every((b) => /helm/.test(b.ariaLabel)))), await on())
  await taps(RB)
  ok('RB goes on to the next', (await page.textContent('#inventory h1')) === 'Chests' && /^Leather chest/.test(await on()), await on())
  for (const [w, h, name] of [[1512, 860, 'mac'], [844, 390, 'phone'], [390, 844, 'upright'], [1280, 800, 'desk']]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(250)
    ok(`everything can be reached at ${w} by ${h}`, await inside('#equip', '#dismantle', '#inventory .leave', '#inventory .step', '#inventory .about') && await seen())
    await shot(`inventory-${name}`)
  }
  await taps(B)
  for (const [w, h, name] of [[844, 390, 'phone'], [390, 844, 'upright'], [1512, 860, 'mac']]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(250)
    ok(`and so can the whole at ${w} by ${h}`, await inside('#equip', '#many', '#inventory .leave', '#inventory .bag', '#inventory .about', ...[1, 2, 3, 4, 5].map((n) => `#inventory .worn .tile:nth-child(${n})`)) && await seen())
    await shot(`inventory-whole-${name}`)
  }
  await taps(A)
  const count = async () => (await owned()).carried.length
  const [had, before] = [await count(), await get(() => husk.save().profile.ore)]
  for (let i = 0; i < 6 && !(await on()).includes('×'); i++) await taps(RIGHT)
  const many = Number((await on()).match(/×(\d+)/)[1])
  await taps(X)
  ok('X takes one of many apart at once, and the look stays there', (await count()) === had - 1 && (await on()).includes(`×${many - 1}`) && (await get(() => husk.save().profile.ore)) === before + EACH, `${await count()} of ${had}`)
  // The one at temper 3 is worth more than what is worn, so that has to be meant.
  for (let i = 0; i < 10 && !(await page.locator('#inventory .bag .stronger:focus').count()); i++) await taps(RB)
  await taps(X)
  ok('but asks about something better', /Stronger than the one you wear/.test(await page.textContent('#inventory .heed')) && (await count()) === had - 1)
  await shot('inventory-asks')
  await taps(B)
  ok('and B keeps it', (await count()) === had - 1 && (await get(() => husk.mode())) === 'inventory')
  await taps(B)
  const says = () => page.textContent('#many span')
  const [said] = (await says()).match(/\d+/).map(Number)
  // Worn is Leather at 2, and the one at 3 is better. The heavy sword fights as nothing else does. One pistol is held already.
  const spare = await get(() => husk.save().profile.carried.filter((t) => t.temper < 3 && t.kind !== 'weapon/houndstooth').length)
  ok('the button for clearing out says how much is spare, and what it gives', said === spare && spare > 40 && /\+\d+/.test(await says()), await says())
  await taps(Y)
  await page.waitForTimeout(200)
  const kept = page.locator('#inventory .bag.kept .tile')
  ok('it opens with what is spare marked, and what is worth keeping apart from it', (await view()) === 'clearing' && (await count()) === had - 1 && (await kept.count()) === 2 && !(await kept.locator('.mark-marked').count()) && (await page.locator('#inventory .bag:not(.kept) .tile:not(.marked)').count()) === 0)
  for (const [w, h, name] of [[844, 390, 'phone'], [390, 844, 'upright'], [1280, 800, 'desk'], [1512, 860, 'mac']]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(250)
    ok(`both can be seen at ${w} by ${h}`, await inside('#equip', '#many', '#inventory .leave', '#inventory .bag:not(.kept)', '#inventory .bag.kept', '#inventory .about', '#inventory .bag.kept .tile'))
    await shot(`inventory-clearing-${name}`)
  }
  const about = () => page.textContent('#inventory .about')
  ok('and says what is looked at, and why it can go', /^Leather .*armour\. The one you wear is at temper 2\.$/.test(await about()), await about())
  await taps(A)
  const fewer = Number((await says()).match(/\d+/)[0])
  await taps(A)
  ok('A changes one mind and changes it back', fewer < spare && Number((await says()).match(/\d+/)[0]) === spare, `${fewer} of ${spare}`)
  for (let i = 0; i < 6 && !(await page.locator('#inventory .kept .tile:focus').count()); i++) await taps(DOWN)
  await taps(A)
  ok('marking something worth keeping warns of it', /Stronger than|Your best/.test(await page.textContent('#inventory .about .heed')))
  await taps(B)
  ok('B leaves with nothing done', (await view()) === 'whole' && (await count()) === had - 1)
  const rich = await get(() => { const { ore, scrap } = husk.save().profile; return ore + scrap })
  await taps(Y, Y)
  ok('and Y twice clears out all that is spare, and is paid for it', (await view()) === 'whole' && (await count()) === 2 && (await get(() => { const { ore, scrap } = husk.save().profile; return ore + scrap })) === rich + spare * EACH && /^Nothing is spare/.test(await says()), `${await count()}, ${await says()}`)
  await taps(B)
  await get(() => { navigator.getGamepads = () => [] })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.mouse.move(600, 300)
  await page.keyboard.press('Escape')
  await page.click('#options .open-inventory')
  await page.click('#inventory .leave')
  ok('from the pause screen it goes back there', (await get(() => husk.mode())) === 'paused')

  await page.goto(url + '?everything=4')
  await page.waitForFunction('window.husk?.save()')
  await page.click('#begin')
  await page.keyboard.press('Escape')
  await page.click('#options .open-inventory')
  // Close to the first with a click, on with the button beside it, and on with a second click on what is looked at.
  await page.click('#inventory .worn .tile')
  for (let i = 0; i < 6; i++) {
    const wyrm = page.locator('#inventory .bag [aria-label*=Wyrm]')
    await wyrm.click()
    if (await wyrm.count()) await wyrm.click()
    await page.click('#inventory .after')
  }
  await page.waitForTimeout(700)
  await shot('inventory-everything')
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
  // Areas it comes through: a zone and its dungeon and the zone again, and three floors of those in the Crypt, whose last dungeon has a room more.
  for (const [id, region, areas] of [['rooms', 'crypt', 5], ['delve', 'works', 5], ['delve', 'crypt', 16]]) {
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
      for (let i = 0; i < 2400 && husk.mode() !== 'done'; i++) { // a bot takes about 1500 seconds over the longest
        // The next floor opens behind a fade.
        if (husk.mode() !== 'playing') { await drawn(); continue }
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
    ok(`a bot plays the ${id} of ${region} to the end`, (await get(() => husk.mode())) === 'done' && seen.length === areas, `seed ${await get(() => husk.progress().seed)}, ${seen.join(' > ')}: ${await page.textContent('#done .result')}`)
  }
  await shot('done')
  ok('the end shows what was found', (await page.locator('#done .found li').count()) >= 5 && (await get(() => husk.save().profile.now.kind)) !== 'dive', `${await page.locator('#done .found li').count()} finds`)
  ok('no shader is made during a dive', (await get(() => window.links)) === 0, `${await get(() => window.links)} in play. Going down, through and back up took ${await get(() => window.loads?.join(', '))} ms`)
  await page.fill('#verdict', 'smoke verdict')
  await page.click('#done form button')
  await page.waitForFunction(() => document.querySelector('#done [role=status]').textContent.startsWith('Saved'))
  ok('a word at the end is sent with the dive', /"text":"smoke verdict","arena":"delve-\d+-3","dive":\{"id":"delve"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))
  ok('its result is sent', /"kind":"dive","dive":"delve"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))

  await go(page, '#done .again')
  await page.waitForTimeout(300)
  await shot('delve-start')
  await get(async () => { await husk.dive('delve'); window.links = 0; const r = husk.run(); r.foes = []; Object.assign(r.heroes[0], { hp: 1, safe: 0, action: { kind: 'free' } }); r.shots = [{ id: -1, x: r.heroes[0].x, z: r.heroes[0].z, vx: 0.01, vz: 0, life: 9, from: 'foe' }]; husk.advance(3) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  ok('all there is to do after a fall is to wake up, and the dive is over', await page.isVisible('#wake') && (await page.locator('#dead .choice button:visible').count()) === 1 && (await get(() => husk.save().profile.now.kind)) === 'away')
  await page.waitForTimeout(1600)
  await shot('unmade')
  await page.click('#wake')
  await page.waitForFunction(() => husk.mode() === 'playing' && husk.run().area.id === 'camp')
  await page.waitForTimeout(700)
  await shot('wakes')
  ok('they wake at camp', (await get(() => husk.save().profile.now.kind + husk.run().heroes[0].hp)) === 'camp100')
  ok('and no shader is made for any of it', (await get(() => window.links)) === 0, String(await get(() => window.links)))
}

/** A dive for two: from its button, through a fall and getting up, a dungeon and the inventory, to both being down. */
async function partner() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `partner-${name}.png`) })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  await go(page, '#with-bot')
  await page.waitForTimeout(300)
  ok('its button leads to the camp, with both of them there', (await get(() => `${husk.run().area.id} ${husk.run().heroes.length}`)) === 'camp 2')
  await shot('camp')
  await get(() => { const { heroes, area } = husk.run(), { at } = area.exits.find((e) => e.region === 'crypt'); heroes.forEach((h, i) => Object.assign(h, { x: at.x + i, z: at.z + 1 })) })
  await page.waitForTimeout(200)
  await page.keyboard.down('f')
  await page.waitForFunction(() => husk.mode() === 'playing' && husk.run().area.id !== 'camp', null, { timeout: 60_000 })
  await page.keyboard.up('f')
  await page.waitForTimeout(300)
  ok('the gate they pick starts the zone with two heroes', (await get(() => `${husk.mode()} ${husk.run().area.id} ${husk.run().heroes.length}`)).replace(/-\d+-1/, '') === 'playing delve 2')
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
  const words = () => Promise.all(['#hp', '#marks > div >> nth=0', '#marks > div >> nth=1'].map((s) => page.textContent(s)))
  const [mine, over] = await words()
  ok('a fall with someone left is not the end', (await get(() => husk.mode())) === 'playing' && mine === 'Down' && over === 'Hold on', `${mine}, ${over}`)
  ok('what is done to save them is a bar', await get(() => {
    // The friend may have done some more by now, and the page is drawn a moment after that.
    const { done, need } = husk.run().heroes[0].action
    return [document.querySelector('#hp').ariaValueNow, document.querySelector('#marks i').style.width].every((says) => { const share = parseFloat(says) / 100; return share >= 0.449 && share < 0.999 && Math.abs(share - done / need) < 0.06 })
  }))
  await get(() => { husk.run().heroes[0].action.done = 100 })
  await page.waitForTimeout(200)
  ok('enough of it gets them up', (await get(() => husk.run().heroes[0].action.kind)) !== 'down' && (await page.textContent('#hp')) === '')
  await fell(1, -2)
  await page.waitForTimeout(200)
  await shot('partner-down')
  await get(() => Object.assign(husk.run().heroes[1], husk.run().area.groups.at(-1).at))
  await page.waitForTimeout(200)
  await shot('partner-down-far')
  ok('a partner down out of sight is an arrow with the bar', /away down/.test(await page.locator('#marks > div').nth(1).getAttribute('class')))
  // A minute on they still wait.
  await get(() => { husk.run().heroes[1].action.t = 60 })
  await page.waitForTimeout(300)
  ok('there is no hurry but to stay alive', (await get(() => husk.mode())) === 'playing' && (await get(() => husk.run().heroes[1].action.kind)) === 'down')
  // The one they were moved to has woken too.
  await get(() => { const r = husk.run(), fights = r.groups.map((g) => g.kind === 'awake' || g.kind === 'lull'); r.foes = r.foes.filter((f) => !fights[f.group]); r.groups = r.groups.map((g, i) => (fights[i] ? { kind: 'clear' } : g)) })
  await page.waitForTimeout(300)
  ok('they get up when the fight is over', (await get(() => husk.run().heroes[1].hp)) > 0)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(200)
  await shot('inventory')
  ok('the inventory shows the player alone', (await get(() => husk.mode())) === 'inventory' && await page.locator('#marks > div').nth(1).isHidden())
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
  ok('both down is the end, and there is no standing up', (await page.textContent('#dead h1')) === 'You both fell' && await page.locator('#wake').isHidden())
  await go(page, '#dead .again')
  await page.waitForTimeout(200)
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('a dive with a partner is not offered to carry on alone', !(await waiting(page)))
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
  await go(page, '#workshop [data-dive=delve]')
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
  const seen = await get(async ([kind, stages]) => {
    const { tune } = husk.settings
    husk.settings.tune = { ...tune, enemyDamage: 0 }
    await husk.dive('delve', 1)
    const seen = new Set()
    const shown = (stage) => stage.filter((s) => seen.has(s)).length >= stage.length - 2
    for (let i = 0; i < 3000 && husk.mode() === 'playing'; i++) {
      const f = husk.run().foes.find((o) => o.kind === kind)
      if (f) seen.add(f.action.attack ?? f.action.kind)
      // A bot that spends its dust well can end a stage before it has shown what it does, and even the fight before the second begins, so its health is held up until then.
      if (f?.stage && !shown(stages[1])) f.hp = Math.max(f.hp, f.full * (shown(stages[0]) ? 0.4 : 0.9))
      husk.advance(24)
      await new Promise((done) => requestAnimationFrame(done))
    }
    husk.settings.tune = tune
    return [...seen]
  }, [kind, stages])
  ok('a bot beats it, whatever it does, and walks out', (await get(() => husk.mode())) === 'done' && [breaks, 'dying'].every((s) => seen.includes(s)) && stages.every((stage) => stage.filter((s) => seen.includes(s)).length >= stage.length - 2), seen.join())
  ok('no shader is made in the fight', (await get(() => window.links)) === 0, String(await get(() => window.links)))
  await page.goto(`${url}${address}=2`)
  await page.waitForFunction('window.husk?.save()')
  await go(page, '#workshop [data-dive=delve]')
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
  await go(page, '.save[aria-current]')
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
  ok('a reload down there can go on', await waiting(page))
  await go(page, '.save[aria-current]')
  ok('and starts it again with the health there was', (await get(() => husk.run().area.id + husk.run().heroes[0].hp)) === 'low-141')

  // One thing found above, and then the fall.
  await get(() => { const p = husk.save().profile; husk.save().apply({ type: 'find', find: { id: `${p.now.at.seed}:zone:0`, item: 'helm/hound' } }) })
  await get(() => { const r = husk.run(); r.foes = []; Object.assign(r.heroes[0], { hp: 1, safe: 0, action: { kind: 'free' } }); r.shots = [{ id: -1, x: r.heroes[0].x, z: r.heroes[0].z, vx: 0.01, vz: 0, life: 9, from: 'foe' }]; husk.advance(3) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  await page.waitForTimeout(150)
  await shot('fell')
  ok('falling in a dungeon ends the dive', (await page.isVisible('#wake')) && (await get(() => husk.save().profile.now.kind)) !== 'dive')
  ok('and keeps what was found', (await page.locator('#dead .found li').count()) === 1 && (await get(() => husk.save().profile.worn.helm?.kind)) === 'helm/hound')
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  ok('and no reload brings it back', !(await waiting(page)) && (await get(() => husk.save().profile.worn.helm?.kind)) === 'helm/hound')

  await get(() => {
    const s = JSON.parse(localStorage.getItem('husk.profile'))
    s.profile.now = { kind: 'dive', at: { id: 'delve', region: 'crypt', seed: 5, grade: 'low', where: { kind: 'delve', path: ['delve-1'], kept: null }, hp: 50, ammo: 8, time: 60, kills: 9 }, found: [] }
    localStorage.setItem('husk.profile', JSON.stringify(s))
  })
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  await shot('gone')
  ok('a dive from before the zones changed is over, says so, and costs nothing', !(await waiting(page)) && /that dive is over/.test(await page.textContent('#busy')) && (await get(() => husk.save().profile.worn.helm?.kind)) === 'helm/hound')
}

/** Between dives: to the smith by keyboard, the trader by controller, and out by touch, with a fall and an old dive leading there. */
async function camp() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: true })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `camp-${name}.png`) })
  const state = () => get(() => { const { worn, carried, ore, scrap, cores, now } = husk.save().profile; return { ore, scrap, cores, sword: worn.weapon.temper, worn: Object.values(worn).filter(Boolean).length, carried: carried.length, now: now.kind, mode: husk.mode(), area: husk.run().area.id } })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  // One dive's worth, and a dive left half way.
  await get(async () => {
    await husk.dive('zone')
    const s = husk.save(), { seed } = s.profile.now.at
    const find = (id, item, n) => s.apply({ type: 'find', find: { id: `${seed}:zone:${id}`, item, ...(n && { n }) } })
    find('ore-1', 'ore', 200); find('cores-1', 'cores', 7)
    find(0, 'helm/leather'); find(1, 'helm/leather')
  })
  await page.reload()
  await page.waitForFunction('window.husk?.save()')
  await page.click('#single')
  ok('the title says where the game was left, and that playing with somebody ends the dive', /, floor 1/.test(await page.textContent('#games .save[aria-current]')) && await page.isVisible('#games .save[aria-current]') && !(await page.locator('.ends').getAttribute('hidden').then((h) => h !== null)))
  await go(page, '.save[aria-current]')
  await page.keyboard.press('Escape')
  await go(page, '#options .to-camp')
  await page.waitForTimeout(2200)
  await shot('home')
  ok('camp is home: no dive, and what was found is there', await state().then((s) => s.area === 'camp' && s.mode === 'playing' && s.now === 'camp' && s.ore === 200 && s.cores === 7 && s.worn === 3 && s.carried === 1) && await page.locator('#hp').isHidden())

  const near = () => page.waitForFunction(() => !document.querySelector('#talk').hidden)
  await page.keyboard.down('a')
  await page.keyboard.down('w')
  await page.waitForFunction(() => husk.run().heroes[0].x < -12)
  await page.keyboard.up('a')
  await near()
  await page.keyboard.up('w')
  await page.waitForTimeout(400)
  await shot('smith')
  await page.keyboard.press('f')
  await page.waitForTimeout(500)
  await shot('anvil')
  ok('F opens the smith on what can be made better', (await state()).mode === 'crafting' && await get(() => /Worn sword/.test(document.activeElement.ariaLabel)) && /Ready for temper 2/.test(await page.textContent('#crafting .about')))
  await page.keyboard.press('Enter')
  ok('Enter goes close to it and spends nothing, and says what it takes', await state().then((s) => s.ore === 200 && s.sword === 1) && await get(() => document.querySelector('#forge').ariaDisabled) === 'false' && await page.textContent('#crafting .bill') === '10')
  await page.keyboard.press('Enter')
  ok('one press pays and makes it, before anything is shown', await state().then((s) => s.ore === 190 && s.sword === 2) && await get(() => document.querySelector('#crafting').classList.contains('showing')))
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter')
  ok('any press gets the show over with, and makes nothing more', await state().then((s) => s.ore === 190 && s.sword === 2))
  await page.waitForFunction(() => !document.querySelector('#crafting').classList.contains('showing'), null, { timeout: 1500 })
  await page.keyboard.press('e'); await page.keyboard.press('Enter')
  ok('without enough the button is off, and what is missing is said', await get(() => document.querySelector('#forge').ariaDisabled) === 'true' && await page.textContent('#crafting .bill .short') === '10 more' && /camps/.test(await page.textContent('#crafting .source')) && (await state()).sword === 2)
  await shot('anvil-short')
  await page.keyboard.press('q'); await page.keyboard.press('Enter')
  await page.keyboard.press('Escape'); await page.waitForTimeout(500)
  ok('Escape only ends the show', await state().then((s) => s.mode === 'crafting' && s.sword === 3 && s.ore === 150))
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  ok('and then goes back and leaves', (await state()).mode === 'playing')
  await get(() => {
    window.pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
    pad.axes = [0.7, 0.7, 0, 0]
  })
  await page.waitForFunction(() => husk.run().heroes[0].x > 12)
  await get(() => { pad.axes = [0.7, -0.7, 0, 0] })
  await page.waitForFunction(() => /wares/.test(document.querySelector('#talk').textContent) && !document.querySelector('#talk').hidden)
  await get(() => { pad.axes = [0, 0, 0, 0] })
  await page.waitForTimeout(400)
  await shot('trader')
  await get(() => tap(1))
  const before = await state()
  ok('a stick and B reach the trader', before.mode === 'trade' && (await page.locator('#trade .offer').count()) === 3, String(await page.locator('#trade .offer').count()))
  await page.waitForTimeout(500)
  await shot('wares')
  await get(() => tap(0))
  const after = await state()
  ok('A buys the first offer, once', after.ore === before.ore - 60 && after.cores === before.cores - 1 && after.worn + after.carried === before.worn + before.carried + 1)
  await page.waitForTimeout(500)
  await shot('bought')
  await get(() => tap(0))
  ok('the first of its kind is worn at once', (await state()).worn === before.worn + 1)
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
    // At the gate its button is what takes them through.
    const way = page.locator('#talk:has-text("Enter")')
    if (await way.isVisible()) return way.tap()
    const [x, y] = await get(() => {
      const { area, heroes: [h] } = husk.run()
      // Tap along the two bridges, keeping the next point inside the view.
      if (h.x > 1) return husk.spot(Math.max(0, h.x - 6), 0)
      if (h.z > -15) return husk.spot(0, Math.max(-16, h.z - 6))
      return husk.spot(area.exits[0].at.x, area.exits[0].at.z)
    })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.max(4, Math.min(1276, x)), y: Math.max(4, Math.min(716, y)) }] })
    await page.waitForTimeout(80)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  for (let i = 0; i < 24 && (await state()).area === 'camp'; i++) { await press(); await page.waitForTimeout(600) }
  await page.waitForFunction(() => husk.mode() === 'playing')
  ok('a finger walks out by the gate, into a new dive', await state().then((s) => /^delve-\d+-1$/.test(s.area) && s.now === 'dive'))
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
  ok('going home early ends the dive, and the camp has a gate for the region that opened', await state().then((s) => s.area === 'camp' && s.now !== 'dive') && (await get(() => husk.run().area.exits.length)) === 2 && (await page.locator('#signs .door:visible').count()) === 0)
  // Whoever comes up to a gate is told its name and nothing else.
  await get(() => { const r = husk.run(), [{ at }] = r.area.exits; Object.assign(r.heroes[0], { x: at.x, z: at.z + 4 }) })
  await page.waitForTimeout(400)
  ok('a gate says only its name, to whoever comes up to it', (await page.locator('#signs .door:visible').allTextContents()).join() === 'The Crypt')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(500)
  await get(() => Object.assign(husk.run().heroes[0], { x: 13.5, z: -1.5 }))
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

/** The smith by controller, with far more things than fit on the screen, on every screen. Nothing of it is saved. */
async function smith() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  await page.goto(url + '?everything=4')
  await page.waitForFunction('window.husk?.save()')
  await get(async () => {
    await husk.camp()
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
    const p = WebGL2RenderingContext.prototype, link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
    for (let x = -14; x < 0 && husk.mode() === 'playing'; x++) for (let z = -12; z < 4 && husk.mode() === 'playing'; z++) { Object.assign(husk.run().heroes[0], { x, z }); husk.talk() }
  })
  const [A, B, LB, RB, UP, DOWN, RIGHT] = [0, 1, 4, 5, 12, 13, 15]
  const taps = async (...all) => { for (const n of all) await get((n) => tap(n), n) }
  const sees = () => get(() => { const b = document.activeElement.getBoundingClientRect(), g = document.querySelector('#crafting .bag').getBoundingClientRect(); return !!document.activeElement.closest('#crafting .bag') && b.top >= g.top - 1 && b.bottom <= g.bottom + 1 })
  /** Which of these are not wholly on the screen. */
  const cut = (...all) => get((all) => all.filter((w) => [...document.querySelectorAll(w)].some((e) => { const b = e.getBoundingClientRect(); return !(b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight) })), all)
  const all = await page.locator('#crafting .tile').count()
  ok('the smith opens with everything there is', all > 40 && await get(() => !!document.activeElement.closest('#crafting .worn')), String(all))
  for (const [w, h, name] of [[1512, 860, 'mac'], [844, 390, 'phone'], [390, 844, 'upright'], [1280, 800, 'desk']]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(200)
    if (name === 'mac') await taps(RIGHT, RIGHT)
    let lost = 0
    for (let i = 0; i < 9; i++) { await taps(name === 'mac' || name === 'upright' ? DOWN : UP); if (!(await sees())) lost++ }
    const out1 = await cut('#forge', '#crafting .leave', '#crafting .worn .tile', '#crafting .about > *', '#crafting .purse')
    if (out) await page.screenshot({ path: join(out, `smith-${name}.png`) })
    await taps(A)
    const out2 = await cut('#forge', '#crafting .leave', '#crafting .bill div', '#crafting .about > *', '#crafting .step')
    await page.waitForTimeout(700)
    if (out) await page.screenshot({ path: join(out, `smith-${name}-open.png`) })
    await taps(B)
    ok(`at the smith everything can be reached at ${w} by ${h}`, lost === 0 && !out1.length && !out2.length, `${lost} out of sight, cut off: ${out1}, and close up: ${out2}`)
  }
  await taps(A)
  const was = await get(() => document.activeElement.ariaLabel), title = () => page.textContent('#crafting h1'), first = await title()
  await taps(RB)
  ok('RB goes to the next place', await title() !== first)
  await taps(LB)
  ok('and LB back', await title() === first)
  await taps(B, A) // to the thing worn there, and close to it
  while (await get(() => document.activeElement.ariaLabel) !== was) { const at = await get(() => document.activeElement.ariaLabel); await taps(RIGHT); if (await get(() => document.activeElement.ariaLabel) === at) break }
  await taps(A)
  const made = await get(() => ({ five: Object.values(husk.save().profile.worn).concat(husk.save().profile.carried).filter((t) => t?.temper === 5).length, cores: husk.save().profile.cores, splinters: husk.save().profile.splinters }))
  ok('A brings one thing to temper 5, for six core fragments and two splinters', made.five === 1 && made.cores === 93 && made.splinters === 97, JSON.stringify(made))
  await page.waitForTimeout(4200)
  if (out) await page.screenshot({ path: join(out, 'smith-five.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => !document.querySelector('#crafting').classList.contains('showing'))
  const kept = await get(() => ({ line: document.activeElement.ariaLabel, about: document.querySelector('#crafting .about').textContent, forge: document.querySelector('#forge').checkVisibility() }))
  ok('what was made stays in sight after its last temper', kept.line.split(',')[0] === was.split(',')[0] && /As good as it gets/.test(kept.about) && !kept.forge, JSON.stringify(kept))
  ok('and no shader is made for any of it', (await get(() => links)) === 0, String(await get(() => links)))
  await taps(B, B)
  ok('B goes back and then leaves', (await get(() => husk.mode())) === 'playing')
  await page.context().close()
}

/** The teacher by controller: learning, trying on the dummies, and what the inventory does with it afterwards. */
async function teacher() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage()
  page.setDefaultTimeout(PATIENCE)
  watch(page)
  const get = (f, a) => page.evaluate(f, a)
  const shot = (name) => out && page.screenshot({ path: join(out, `teacher-${name}.png`) })
  await page.goto(url)
  await page.waitForFunction('window.husk?.save()')
  await get(async () => {
    await husk.dive('zone')
    const s = husk.save(), { seed } = s.profile.now.at
    s.apply({ type: 'find', find: { id: `${seed}:zone:trophies-1`, item: 'trophies', n: 9 } })
    await husk.camp()
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    navigator.getGamepads = () => [pad]
    window.tap = async (n) => { for (const pressed of [true, false]) { pad.buttons[n].pressed = pressed; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 20)))) } }
    const p = WebGL2RenderingContext.prototype, link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
    window.visit = () => { const { teacher } = husk.run().area.yard; Object.assign(husk.run().heroes[0], { x: teacher.x + 1.5, z: teacher.z }); husk.talk() }
    visit()
  })
  const [A, B, X, UP, DOWN, LEFT, RIGHT] = [0, 1, 2, 12, 13, 14, 15]
  const taps = async (...all) => { for (const n of all) await get((n) => tap(n), n) }
  const has = () => get(() => { const { known, chosen, trophies } = husk.save().profile; return { known, chosen, trophies, mode: husk.mode(), at: document.activeElement.ariaLabel } })
  const cut = (...all) => get((all) => all.filter((w) => [...document.querySelectorAll(w)].some((e) => { const b = e.getBoundingClientRect(); return e.checkVisibility() && !(b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight) })), all)
  ok('the teacher opens on a spell for someone who has none', await has().then((s) => s.mode === 'teaching' && /^Arc Lash/.test(s.at)), (await has()).at)
  await taps(A)
  ok('A learns it for two trophies, and it is in use at once', await has().then((s) => s.known.lash === 1 && s.chosen.spell === 'lash' && s.trophies === 7))
  for (const [w, h, name] of [[1512, 860, 'mac'], [844, 390, 'phone'], [390, 844, 'upright'], [1280, 800, 'desk']]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForTimeout(150)
    const lost = await cut('#teaching .card', '#teaching .about > *', '#teaching button', '#teaching .have')
    const over = await get(() => { const last = document.querySelector('#teaching .have').getBoundingClientRect(), foot = document.querySelector('#teaching footer').getBoundingClientRect(); return last.bottom > foot.top && last.right > foot.left && last.left < foot.right })
    await shot(name)
    ok(`at the teacher everything is on the screen at ${w} by ${h}`, !lost.length && !over, `cut off: ${lost}${over ? ', and words under the buttons' : ''}`)
  }
  await taps(LEFT, LEFT, DOWN, A)
  ok('and a heavy attack, which waits to be chosen', await has().then((s) => s.known.undertow === 1 && s.chosen.sword === 'line' && s.trophies === 5), JSON.stringify(await has()))
  await taps(RIGHT, RIGHT, UP, X)
  await page.waitForTimeout(100)
  ok('X lends the next level of one', await get(() => husk.mode() === 'playing' && husk.gear().equip.spell.level === 2 && husk.save().profile.known.lash === 1) && /Trying Arc Lash, level 2/.test(await page.textContent('#hud')))
  const skills = await get(() => husk.skills)
  await get(() => { const { dummies: [d] } = husk.run().area.yard; Object.assign(husk.run().heroes[0], { x: d.x + 2.4, z: d.z, facing: -Math.PI / 2 }) })
  await page.mouse.move(300, 420)
  const dud = []
  for (const { id, level, for: kind } of skills) {
    await page.evaluate(([id, level, kind]) => husk.wear({ equip: kind === 'spell' ? { spell: { id, level } } : { weapon: kind, signature: { id, level } } }), [id, level, kind])
    await page.waitForFunction(() => husk.run().heroes[0].action.kind === 'free' && husk.run().heroes[0].dust > 0.99)
    await page.keyboard.press(kind === 'spell' ? 'KeyR' : 'KeyE')
    if (!(await page.waitForFunction(() => husk.run().heroes[0].dust < 0.99, null, { timeout: 2000, polling: 10 }).then(() => true, () => false))) dud.push(`${id}${level}`)
  }
  ok('every skill can be tried on the dummies, one after another', skills.length > 7 && !dud.length && (await get(() => husk.run().foes.length)) === 3, `${skills.length}, and not: ${dud}`)
  await page.waitForTimeout(600)
  await shot('dummies')
  await get(() => { husk.wear({ equip: {} }); visit() })
  ok('the teacher opens again on what was tried, and has it back', await has().then((s) => /^Arc Lash/.test(s.at)) && (await get(() => husk.gear().equip.spell.level)) === 1)
  await taps(B)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(300)
  await page.click('#inventory .worn:nth-of-type(2) button:nth-of-type(4)')
  await page.waitForTimeout(700)
  const cards = await page.locator('#inventory .hand .card').count()
  await taps(RIGHT, A)
  await shot('hand')
  ok('the inventory shows the cards that are known, and A uses one', cards === 2 && await has().then((s) => s.chosen.sword === 'undertow') && (await get(() => husk.gear().equip.signature.id)) === 'undertow', String(cards))
  await taps(B)
  await page.waitForTimeout(600)
  await shot('inventory')
  await taps(B)
  ok('and no shader is made for any of that', (await get(() => links)) === 0 && (await has()).mode === 'playing', String(await get(() => links)))

  // The end of a floor: the teacher comes, sells what was just paid for, and swaps skills that the inventory no longer can.
  await get(async () => {
    await husk.dive('delve')
    const { profile } = husk.save()
    husk.save().apply({ type: 'find', find: { id: `${profile.now.at.seed}:x:trophies-1`, item: 'trophies', n: 9 } })
    const run = husk.run(), { rest } = run.area
    run.foes = []
    run.groups = run.groups.map(() => ({ kind: 'clear' }))
    Object.assign(run.heroes[0], { x: rest.x + 1.5, z: rest.z + 2, safe: 1e9 })
  })
  await page.waitForFunction(() => husk.mode() === 'playing' && !document.querySelector('#talk').hidden)
  const large = () => get(() => document.querySelector('#minimap').ariaExpanded)
  await get(() => tap(11))
  const kept = await large()
  await get(() => tap(12))
  ok('the top of the D-pad opens the map, and a click of the right stick does not', kept === 'false' && (await large()) === 'true', `${kept} ${await large()}`)
  await get(() => tap(12))
  await page.keyboard.press('KeyF')
  const typed = (await has()).mode
  await page.keyboard.press('Escape')
  await taps(B)
  ok('both F and B talk to the teacher at the end of a floor', typed === 'teaching' && (await has()).mode === 'teaching', `${typed} ${(await has()).mode}`)
  const before = (await has()).known.lash
  await get(() => document.querySelector('#teaching .hand.spell button').click())
  await taps(A)
  await shot('floor')
  ok('the teacher at the end of a floor raises a skill, with nothing to try it on', await has().then((s) => s.mode === 'teaching' && s.known.lash === before + 1) && await page.locator('#try').isHidden(), JSON.stringify(await has()))
  await get(() => { document.querySelector('#teaching .hand.sword button').click(); document.querySelector('#use').click() })
  ok('and swaps one', (await has()).chosen.sword === 'line')
  await taps(B)
  await page.keyboard.press('Tab')
  await page.waitForTimeout(300)
  await page.click('#inventory .worn:nth-of-type(2) button:nth-of-type(4)')
  await page.waitForTimeout(700)
  await taps(RIGHT, A)
  ok('which the inventory does not on a dive', (await has()).chosen.sword === 'line' && await page.locator('#equip').isHidden())
  await page.context().close()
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
