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
const watch = (p) => {
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 400)))
  p.on('pageerror', (e) => errors.push(e.message))
}
watch(page)
let failed = false
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); failed ||= !pass }
const get = (f) => page.evaluate(f)
const shot = (name) => out && page.screenshot({ path: join(out, name + '.png') })

try {
  // The game and the gallery share nothing, so they are checked side by side.
  const phone = gallery()
  phone.catch(() => {}) // reported below, where it is waited for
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
  ok('but a new size does not blank the picture', length > 30_000, `${length} bytes`)
  await get(() => { delete document.hasFocus })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForTimeout(200)
  ok('and carries on when it returns', (await get(() => husk.frames().frames)) > 0 && (await get(() => husk.run().time)) > left)
  await page.click('#begin')
  ok('begins a run', (await get(() => husk.mode())) === 'playing')
  const hero = () => get(() => { const { x, z } = husk.run().hero; return { x, z } })
  const a = await hero()
  await page.keyboard.down('d'); await page.waitForTimeout(350); await page.keyboard.up('d')
  const b = await hero()
  ok('D moves right on screen', b.x - a.x - (b.z - a.z) > 1)
  await page.waitForFunction(() => husk.run().groups[0].wave === 1, null, { timeout: 6000 })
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
  const whole = await get(() => document.querySelector('#mix-gloves').disabled && !document.querySelector('#whole').hidden)
  await page.click('[aria-label="Wear all of Leather"]')
  await page.selectOption('#mix-gloves', 'drake')
  await page.selectOption('#mix-boots', 'wyrm')
  ok('each of the five pieces can come from its own set', whole && (await get(() => { const { chest, gloves, legs, boots } = husk.settings.look; return [chest, gloves, legs, boots, document.querySelector('#mix-gloves').disabled].join() })) === 'leather,drake,leather,wyrm,false')
  await shot('pieces')
  await page.click('[aria-label="Wear all of Pilgrim"]')
  await page.selectOption('#mix-helm', 'courier')
  await page.selectOption('#mix-weapon', 'houndstooth')
  await page.click('#temper button:nth-child(3)')
  await page.locator('#build input').fill('-7')
  await page.waitForTimeout(900)
  ok('the armoury changes looks and weapons', (await get(() => { const { look, arms } = husk.settings; return [look.helm, look.cloak, arms.weapon, arms.gun, look.level].join() })) === 'courier,pilgrim,houndstooth,pilgrim,3')
  await shot('armoury')
  ok('the body slider is one setting', (await get(() => [husk.settings.build, document.querySelector('#body input').value, JSON.parse(localStorage.getItem('husk.settings')).build].join())) === '7,-7,7')
  await page.click('#leave')
  ok('and returns to the paused run', (await get(() => husk.mode())) === 'paused' && (await get(() => husk.run().time)) === seen)

  for (const [i, id] of ['crypt', 'reliquary', 'wilds'].entries()) {
    if (await get(() => husk.mode()) !== 'paused') await page.keyboard.press('Escape')
    await page.click(`#arenas button:nth-child(${i + 1})`)
    await page.click('#resume')
    // Jump to a busy wave, then watch it live.
    await get(() => { husk.autoplay(1); husk.run().groups[0].wave = 6; husk.run().hero.hp = 1e6; husk.advance(120 * 4) })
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
      const foe = (id, kind, dx, dz, t) => ({ id, group: 0, kind, x: x + dx, z: z + dz, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: 9, flash: 0, wait: 0, phase: 0, action: { kind: 'windup', t } })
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
  ok('death leads to a fresh run', (await get(() => husk.mode() + husk.run().groups[0].wave)) === 'playing0')
  await dives()
  // A staff cannot be carried until there are spells, and a weapon can be gone. Either way the set's own takes its place.
  await get(() => localStorage.setItem('husk.settings', JSON.stringify({ look: { helm: 'wyrm', chest: 'wyrm', cloak: 'wyrm', level: 2 }, arms: { weapon: 'rod', gun: 'firedrake' } })))
  await page.reload()
  await page.waitForFunction('window.husk')
  ok('a saved weapon that cannot be carried is replaced', (await get(() => [husk.settings.look.helm, husk.settings.arms.weapon, husk.settings.arms.gun].join())) === 'wyrm,oathbreaker,firedrake')
  // Temper ran from 0 to 9 before it had five levels. One already on the new scale must be left alone.
  const levels = []
  for (const look of [...Array.from({ length: 10 }, (_, temper) => ({ temper })), { level: 3 }, { level: 9 }]) {
    await page.evaluate((look) => localStorage.setItem('husk.settings', JSON.stringify({ look })), look)
    await page.reload()
    await page.waitForFunction('window.husk')
    levels.push(await get(() => husk.settings.look.level))
  }
  ok('old tempers become levels, once', levels.join('') === '111223344531', levels.join(''))
  // Saves from when weapons hung from armour sets, by the class names of the time.
  for (const [look, loadout, want] of [
    [{ helm: 'null', chest: 'gone', cloak: 'vesper', weapon: 'cinder', gun: 'fathom', weaponRank: 2, gunRank: 0 }, { weapon: 'polearm', gun: 'rifle' }, 'null,warden,vesper,4,warden,warden'],
    [{ helm: 'hound', chest: 'hound', cloak: 'hound', arms: { hammer: 'hound', rifle: 'hound' }, level: 3 }, { weapon: 'hammer', offhand: 'catalyst' }, 'hound,hound,hound,3,houndstooth,scent'],
  ]) {
    await page.evaluate((s) => localStorage.setItem('husk.settings', JSON.stringify(s)), { look, loadout })
    await page.reload()
    await page.waitForFunction('window.husk')
    const now = await get(() => { const { look, arms } = husk.settings; return [look.helm, look.chest, look.cloak, look.level, arms.weapon, arms.gun].join() })
    ok('an old saved look still loads', now === want, now)
  }
  await get(() => localStorage.setItem('husk.settings', JSON.stringify({ look: { helm: 'leather', chest: 'drake', cloak: 'drake', arms: {}, level: 2 } })))
  await page.reload()
  await page.waitForFunction('window.husk')
  ok('a knight saved before the five pieces keeps the whole suit', (await get(() => { const { helm, chest, gloves, legs, boots } = husk.settings.look; return [helm, chest, gloves, legs, boots].join() })) === 'leather,drake,drake,drake,drake')
  await phone
  ok('no browser errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (e) {
  ok('completed', false, `${e.message.split('\n').slice(0, 4).join(' ')} ${errors.slice(0, 3).join(' | ')}`)
} finally {
  await browser.close()
  server.close()
  await rm(home, { recursive: true })
}
process.exit(failed ? 1 : 0)

/** Both ways down, from the title to the end, with a bot doing the fighting. */
async function dives() {
  await page.reload()
  await page.waitForFunction('window.husk')
  await page.click('[data-dive=rooms]')
  ok('Rooms begins a dive', (await get(() => husk.mode() + husk.run().area.id)) === 'playingway-in')
  const from = await get(() => husk.run().hero.x)
  await page.keyboard.down('a'); await page.waitForTimeout(300); await page.keyboard.up('a')
  ok('and it can be walked', (await get(() => husk.run().hero.x)) < from - 0.5)
  await page.waitForTimeout(500)
  await shot('rooms-start')

  await get(() => {
    const p = WebGL2RenderingContext.prototype
    const link = p.linkProgram
    window.links = 0
    p.linkProgram = function (x) { window.links++; link.call(this, x) }
  })
  for (const id of ['rooms', 'zone']) {
    // Drawn every second of play, so that every room and its door has been on the screen.
    const seen = await page.evaluate(async (id) => {
      husk.dive(id, 1)
      const seen = []
      for (let i = 0; i < 900 && husk.mode() === 'playing'; i++) {
        const run = husk.run()
        if (seen.at(-1) !== run.area.id) seen.push(run.area.id)
        run.hero.hp = Math.max(60, run.hero.hp)
        husk.advance(120)
        await new Promise((done) => requestAnimationFrame(done))
      }
      return seen
    }, id)
    await page.waitForTimeout(100)
    ok(`a bot plays the ${id} to the end`, (await get(() => husk.mode())) === 'done' && seen.length === (id === 'rooms' ? 5 : 1), `${seen.join(' > ')}: ${await page.textContent('#sum')}`)
  }
  await shot('done')
  ok('no shader is made during a dive', (await get(() => window.links)) === 0, String(await get(() => window.links)))
  await page.fill('#verdict', 'smoke verdict')
  await page.click('#done form button')
  await page.waitForFunction(() => document.querySelector('#done [role=status]').textContent.startsWith('Saved'))
  ok('a word at the end is sent with the dive', /"text":"smoke verdict","arena":"zone","dive":\{"id":"zone"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))
  ok('its result is sent', /"kind":"dive","dive":"zone"/.test(await readFile(join(home, 'notes.jsonl'), 'utf8')))

  await page.click('#done .again')
  await page.waitForTimeout(300)
  await shot('zone-start')
  await page.keyboard.press('Escape')
  await page.click('#options .armoury')
  await page.waitForTimeout(500)
  await shot('zone-armoury')
  await page.click('#leave')
  await page.click('#resume')
  await get(() => { Object.assign(husk.run().hero, { hp: 0, action: { kind: 'dead', t: 0 } }) })
  await page.waitForFunction(() => husk.mode() === 'dead')
  await page.click('#stand')
  await page.waitForTimeout(100)
  ok('the fallen can stand up and carry on', (await get(() => husk.mode() + husk.run().hero.hp)) === 'playing100')
}

/** The gear gallery on an upright phone, used only by touch. */
async function gallery() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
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
