// Films moves frame by frame, close up, into one sheet per arena.
// Usage: pnpm poses <folder> [arena|all] [names]. Build first.
// Hero: idle, run, stop, swing1, swing2, slam, combo, dash.
// Enemies: <husk|acolyte|brute>-<rise|walk|attack|cut|back|slam|bolt>, plus -kill-<cut|back|slam|bolt>.
// Add @away, @left or @near to see an enemy from another side.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const FOES = 'husk,acolyte,brute'.split(',')
const SETS = {
  hero: 'idle,run,stop,swing1,swing2,slam,combo,dash',
  moves: FOES.flatMap((f) => ['rise', 'walk', 'attack'].map((m) => `${f}-${m}`)).join(),
  hits: FOES.flatMap((f) => ['cut', 'back', 'slam', 'bolt'].map((m) => `${f}-${m}`)).join(),
  kills: FOES.flatMap((f) => ['cut', 'back', 'slam', 'bolt'].map((m) => `${f}-kill-${m}`)).join(),
}
const [out, where = 'crypt', which = 'hero'] = process.argv.slice(2)
const names = (SETS[which] ?? which).split(',')
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
await Promise.all((where === 'all' ? ['crypt', 'reliquary', 'wilds'] : [where]).map(async (arena) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  await page.addInitScript((arena) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows: 360 })), arena)
  await page.goto(`http://localhost:${server.address().port}/?film`)
  await page.waitForFunction('window.husk')
  await page.evaluate(film, names)
  await page.setViewportSize({ width: 1920, height: 220 * names.length })
  await page.locator('#sheet').screenshot({ path: join(out, `poses-${arena}-${SETS[which] ? which : 'some'}.png`) })
  await page.close()
}))
await browser.close()
server.close()

/** Runs in the page. */
function film(names) {
  const sheet = document.createElement('canvas')
  const [cols, w, h] = [8, 240, 220]
  sheet.width = cols * w
  sheet.height = names.length * h
  const g = sheet.getContext('2d')
  const game = document.querySelector('canvas')
  const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
  const K = Math.SQRT1_2
  const FACING = { right: [K, -K], away: [-K, -K], left: [-K, K], near: [K, K] }
  const BLOWS = ['cut', 'back', 'slam']
  /** Films to each time in turn, keeping `look` in the middle of the picture. */
  const shoot = (row, times, input, look) => {
    let t = 0
    times.forEach((at, i) => {
      husk.film(typeof input === 'function' ? input(t) : input, at - t)
      t = at
      const [x, y] = look()
      g.drawImage(game, Math.round(x - w / 2), Math.round(y - h * 0.68), w, h, i * w, row * h, w, h)
    })
  }
  const even = (gap) => Array.from({ length: cols }, (_, i) => (i + 1) * gap)

  for (const [row, title] of names.entries()) {
    const [name, side = 'right'] = title.split('@')
    husk.film(idle, 1 / 120, true)
    const r = husk.run()
    const hero = r.hero
    // Open floor in all three arenas, with room for an enemy on either side.
    const [x, z] = side === 'right' && name.includes('-') ? [1.1, 5.1] : [2.7, 3.5]
    hero.x = x
    hero.z = z
    r.lull = 1e9
    hero.hp = 1e6
    const [dx, dz] = FACING[side]
    const go = { ...idle, aim: { x: hero.x + 90 * dx, z: hero.z + 90 * dz } }
    const run = { ...go, move: { x: dx, z: dz } }
    const attack = (n, input = go) => {
      hero.combo = { next: n, t: 1 }
      husk.film({ ...input, attack: true }, 1 / 120)
      hero.buffer = null
    }
    const [kind, ...move] = name.split('-')
    if (!move.length) {
      const me = () => husk.spot(hero.x, hero.z)
      husk.film(go, 0.3)
      if (name === 'idle') shoot(row, even(0.3), go, me)
      if (name === 'run') { husk.film(run, 0.3); shoot(row, even(0.055), run, me) }
      if (name === 'stop') { husk.film(run, 0.4); shoot(row, [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.45], (t) => (t ? go : run), me) }
      if (name === 'dash') { husk.film({ ...run, dash: true }, 1 / 120); shoot(row, even(0.03), run, me) }
      if (name === 'slam') { attack(2); shoot(row, even(0.08), go, me) }
      if (name.startsWith('swing')) { attack(name === 'swing1' ? 0 : 1); shoot(row, even(0.043), go, me) }
      // The attack button held down through the whole chain, which is how it is really played.
      if (name === 'combo') { attack(0); shoot(row, [0.05, 0.12, 0.2, 0.27, 0.34, 0.42, 0.52, 0.62], { ...go, attack: true }, me) }
      continue
    }

    const what = move.at(-1)
    const kill = move[0] === 'kill'
    const away = what === 'walk' ? 6 : what === 'attack' ? (kind === 'acolyte' ? 4.5 : kind === 'brute' ? 2.2 : 1.7) : what === 'rise' ? 6 : 1.9
    husk.film(go, 0.3)
    const foe = {
      id: 900, kind, x: hero.x + dx * away, z: hero.z + dz * away, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: kill ? 0.1 : 1e6, flash: 0,
      wait: what === 'attack' ? 0 : 1e9, phase: 1, action: { kind: what === 'rise' ? 'rise' : 'move', t: 0 },
    }
    r.foes = [foe]
    husk.film(go, 1 / 120)
    const it = () => husk.spot(foe.x, foe.z)
    if (what === 'rise') { shoot(row, even(0.13), go, it); continue }
    if (what === 'walk') { husk.film(go, 0.4); shoot(row, even(kind === 'husk' ? 0.065 : kind === 'brute' ? 0.15 : 0.2), go, it); continue }
    if (what === 'attack') {
      for (let i = 0; i < 90 && foe.action.kind !== 'windup'; i++) husk.film(go, 1 / 120)
      const total = { husk: 0.5, acolyte: 0.8, brute: 0.95 }[kind] * husk.settings.tune.warning
      shoot(row, [total * 0.3, total * 0.6, total * 0.88, total + 0.015, total + 0.13, total + 0.24, total + 0.45, total + 0.8], go, it)
      continue
    }
    // A blow: film from the instant it lands.
    const n = BLOWS.indexOf(what)
    if (n >= 0) attack(n)
    else husk.film({ ...go, shoot: true }, 1 / 120)
    for (let i = 0; i < 120 && !r.events.some((e) => e.type === 'hit' || e.type === 'kill'); i++) husk.film(go, 1 / 120)
    shoot(row, kill ? [0.01, 0.12, 0.2, 0.3, 0.42, 0.56, 0.75, 1.05] : [0.01, 0.08, 0.12, 0.16, 0.21, 0.27, 0.35, 0.5], go, it)
  }
  sheet.id = 'sheet'
  sheet.style = 'position:fixed;inset:0;z-index:9;width:1920px;height:auto;cursor:auto'
  document.body.append(sheet)
}
