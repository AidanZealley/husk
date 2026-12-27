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
  const pick = (page, id) => page.evaluate((id) => { if (husk.save().profile.now.kind !== 'dive') husk.save().apply({ type: 'begin', dive: { id: 'rooms', region: 'crypt', seed: 1, floor: 0, grade: 'low', where: { kind: 'delve', path: ['way-in'], kept: null }, hp: 100, ammo: 8, time: 0, kills: 0 } }); husk.save().apply({ type: 'find', find: { id: `1:way-in:${id}`, item: 'helm/hound' } }) }, id)
  const owns = (page) => page.evaluate(() => husk.save().profile.now.found.map((f) => f.id.split(':')[2]).join())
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
  // As the live game stored it before there were materials: a temper for each kind, and a bag.
  const old = { owned: { 'weapon/worn': 1, 'gun/old': 1, 'weapon/fang': 5, 'helm/hound': 4 }, bag: [{ id: '1:way-in:f', item: 'helm/hound' }], shown: { helm: 'hound', chest: 'bare', gloves: 'bare', legs: 'bare', boots: 'bare', cloak: 'bare', weapon: 'worn', gun: 'old' }, gift: null, dive: null }
  const load = async (version, profile) => {
    await second.evaluate((text) => localStorage.setItem('husk.profile', text), JSON.stringify({ version, profile }))
    await second.reload()
    await holds(second)
    return second.evaluate(() => { const { worn, carried, ore, cores } = husk.save().profile; return [`${worn.helm.kind} ${worn.helm.temper}`, worn.weapon.kind, ...carried.map((t) => `${t.kind} ${t.temper}`), ore, cores].join() })
  }
  const two = await load(2, old)
  ok('a save from before there were materials keeps every single thing', two.includes('helm/hound 4') && two.includes('helm/hound 1') && two.includes('weapon/fang') && two.endsWith(',0,0'), two)
  const four = await load(4, { ...old, ore: 1600, cores: 41, stall: { seed: 1, taken: [] } })
  ok('and so does one from before there were hearts', four === two.replace(/0,0$/, '1600,41'), four)
  // As the version before this one stored it, in the middle of a dive on which a heart was found.
  const eight = await second.evaluate(() => {
    const { profile } = husk.save(), now = { kind: 'dive', at: { id: 'rooms', region: 'crypt', seed: 1, grade: 'low', where: { kind: 'delve', path: ['way-in'], kept: null }, hp: 100, ammo: 8, time: 0, kills: 0 }, found: [{ id: '1:last-hall:hearts-3', item: 'hearts', n: 1 }] }
    localStorage.setItem('husk.profile', JSON.stringify({ version: 8, profile: { ...profile, hearts: 2, now } }))
    return JSON.stringify([profile.cores + 12, profile.carried, [{ id: '1:last-hall:prize-3', item: 'cores', n: 6 }]])
  })
  await second.reload()
  await holds(second)
  ok('hearts become six core fragments each, also on the dive they were found on', (await second.evaluate(() => { const { cores, carried, now } = husk.save().profile; return JSON.stringify([cores, carried, now.found]) })) === eight, eight)
  await second.evaluate(() => { const s = husk.save(); s.apply({ type: 'camp' }); s.apply({ type: 'temper', id: s.profile.worn.weapon.id, to: s.profile.worn.weapon.temper + 1 }); s.apply({ type: 'equip', id: s.profile.carried[0].id }) })
  const [spent] = [await second.evaluate(() => JSON.stringify({ ...husk.save().profile, now: { kind: 'away' } }))]
  await second.reload()
  await holds(second)
  ok('what was paid for and put on is kept, and nobody is at the camp', (await second.evaluate(() => JSON.stringify(husk.save().profile))) === spent && JSON.parse(spent).ore < 1600, String(JSON.parse(spent).ore))
  ok('settings are left alone', (await stored(second, 'husk.settings')) === settings)
  ok('no browser errors', !errors.length, errors.slice(0, 3).join(' | '))
} catch (e) {
  ok('completed', false, e.message.split('\n').slice(0, 4).join(' '))
} finally {
  await browser.close()
  server.close()
}
process.exit(failed ? 1 : 0)
