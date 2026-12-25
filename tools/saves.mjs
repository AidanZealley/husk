// Checks saving in the built game with real tabs: one writes, a second waits its turn. Usage: pnpm saves, after pnpm build
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'

const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
let failed = false
const ok = (name, pass, info = '') => { console.log(pass ? 'PASS' : 'FAIL', name, info); failed ||= !pass }

try {
  // Pages of one context share storage and locks, as the tabs of one browser do.
  const context = await browser.newContext({ viewport: { width: 320, height: 200 } })
  context.setDefaultTimeout(8000)
  const errors = []
  const tab = async () => {
    const page = await context.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`http://localhost:${server.address().port}/?film`) // not drawing, so that this is quick
    await page.waitForFunction('window.husk')
    return page
  }
  const holds = (page) => page.waitForFunction(() => husk.save())
  const pick = (page, id) => page.evaluate((id) => { if (!husk.save().profile.dive) husk.save().apply({ type: 'begin', dive: { id: 'rooms', region: 'crypt', seed: 1, grade: 'low', where: { kind: 'delve', path: ['way-in'], kept: null }, hp: 100, ammo: 8, time: 0, kills: 0 } }); husk.save().apply({ type: 'find', find: { id: `1:way-in:${id}`, item: 'helm/hound' } }) }, id)
  const owns = (page) => page.evaluate(() => husk.save().profile.bag.map((f) => f.id.split(':')[2]).join())
  const stored = (page, key = 'husk.profile') => page.evaluate((key) => localStorage.getItem(key), key)

  const settings = '{"rows":540,"volume":0}'
  const first = await tab()
  await holds(first)
  ok('opening the game writes nothing', (await first.evaluate(() => localStorage.length)) === 0)
  await first.evaluate((s) => localStorage.setItem('husk.settings', s), settings)
  await pick(first, 'a')
  ok('a find is stored at once', (await stored(first)).includes(':a"'))

  const second = await tab()
  await second.waitForTimeout(400)
  const queue = await second.evaluate(async () => { const { held, pending } = await navigator.locks.query(); return `${held.length} holds, ${pending.length} waits` })
  ok('a second tab has no save to write', (await second.evaluate(() => husk.save())) === null && queue === '1 holds, 1 waits', queue)
  await pick(first, 'b')
  await first.close()
  await holds(second)
  ok('when the first closes, it takes over with everything', (await owns(second)) === 'a,b')
  await pick(second, 'c')
  for (let i = 0; i < 5; i++) {
    await second.reload()
    await holds(second)
  }
  ok('a reload always gets the save back', (await owns(second)) === 'a,b,c')

  // Fills storage to its real limit, first in large pieces and then in small ones.
  await second.evaluate(() => {
    let text = ''
    for (let size = 1 << 20; size >= 1; size >>= 1) for (;;) try { localStorage.setItem('filler', text + 'x'.repeat(size)); text += 'x'.repeat(size) } catch { break }
  })
  const before = await stored(second)
  await pick(second, 'd')
  ok('full storage keeps the last save', (await second.evaluate(() => husk.save().keeping)) === 'behind' && (await stored(second)) === before)
  await second.evaluate(() => localStorage.removeItem('filler'))
  await pick(second, 'e')
  ok('and the next change catches up', (await second.evaluate(() => husk.save().keeping)) === 'saved' && (await stored(second)).includes(':d"'))

  await second.evaluate(() => localStorage.setItem('husk.profile', 'broken'))
  await second.reload()
  await holds(second)
  await pick(second, 'f')
  ok('a damaged save is set aside', (await stored(second, 'husk.profile.aside.1')) === 'broken' && (await owns(second)) === 'f')
  // As the live game stored it before there were materials.
  await second.evaluate(() => {
    const { ore, cores, hearts, stall, ...before } = husk.save().profile
    localStorage.setItem('husk.profile', JSON.stringify({ version: 2, profile: { ...before, owned: { ...before.owned, 'weapon/fang': 5, 'helm/hound': 4 } } }))
  })
  await second.reload()
  await holds(second)
  const old = await second.evaluate(() => { const { owned, bag, ore, cores } = husk.save().profile; return [owned['weapon/fang'], owned['helm/hound'], bag.length, ore, cores].join() })
  ok('a save from before there were materials keeps everything', old === '5,4,1,0,0', old)
  // And before there were hearts, by someone well on their way.
  await second.evaluate(() => {
    const { hearts, ...before } = husk.save().profile
    localStorage.setItem('husk.before', localStorage.getItem('husk.profile'))
    localStorage.setItem('husk.profile', JSON.stringify({ version: 4, profile: { ...before, ore: 1600, cores: 41 } }))
  })
  await second.reload()
  await holds(second)
  const rich = await second.evaluate(() => { const { owned, bag, ore, cores, hearts } = husk.save().profile; return [owned['weapon/fang'], owned['helm/hound'], bag.length, ore, cores, hearts].join() })
  ok('and so does one from before there were hearts', rich === '5,4,1,1600,41,0', rich)
  await second.evaluate(() => { localStorage.setItem('husk.profile', localStorage.getItem('husk.before')); localStorage.removeItem('husk.before') })
  await second.reload()
  await holds(second)
  await second.evaluate(() => { const s = husk.save(); for (let n = 0; n < 3; n++) s.apply({ type: 'find', find: { id: `1:way-in:ore-${n}`, item: 'ore', n: 4 } }); s.apply({ type: 'end' }); s.apply({ type: 'temper', item: 'weapon/worn' }) })
  await second.reload()
  await holds(second)
  const now = await second.evaluate(() => { const { owned, ore } = husk.save().profile; return [owned['weapon/worn'], ore].join() })
  ok('materials and what they paid for are kept', now === '2,2', now)
  ok('settings are left alone', (await stored(second, 'husk.settings')) === settings)
  ok('no browser errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (e) {
  ok('completed', false, e.message.split('\n').slice(0, 4).join(' '))
} finally {
  await browser.close()
  server.close()
}
process.exit(failed ? 1 : 0)
