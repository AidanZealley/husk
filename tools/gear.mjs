// Shows gear on the hero, close up and at play size, on one sheet per arena. Weapons get a sheet for each theme too.
// Usage: pnpm gear <folder> [arena|all] [sets,weapons,mixed,cloaks,fights] [themes]. Build first.
// sets: every theme worn whole, from three sides up close, then small, running, swinging and shooting.
// weapons: every theme's three melee weapons and three guns in each rarity, up close and then small.
// mixed: outfits with every slot from a different theme.
// cloaks: every theme's cloak setting off, running, stopping, thrusting, sweeping, aiming on the move and dashing.
// fights: four crowded moments from wave 7 on, each drawn again in every theme.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const [out, where = 'crypt', which = 'sets', themes = ''] = process.argv.slice(2)
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const first = await open('crypt')
const ids = themes ? themes.split(',') : await first.evaluate(() => husk.themes)
await first.close()
const jobs = (where === 'all' ? ['crypt', 'reliquary', 'wilds'] : [where]).flatMap((arena) => which.split(',').flatMap((kind) => (kind === 'weapons' ? ids : ['']).map((only) => [arena, kind, only])))
// A few pages at once: quicker, without filling the machine.
await Promise.all([0, 1, 2, 3].map(async () => { for (let job; (job = jobs.shift()); ) await film(...job) }))
await browser.close()
server.close()

async function open(arena) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }) // one screen pixel per game pixel
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => { console.error('ERROR', e.message); process.exit(1) }) // or it would wait for a page that never starts
  await page.addInitScript((arena) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows: 360 })), arena)
  await page.goto(`http://localhost:${server.address().port}/?film`)
  await page.waitForFunction('window.husk')
  return page
}

async function film(arena, kind, only) {
  const page = await open(arena)
  const height = await page.evaluate(sheet, { which: kind, ids: only ? [only] : ids })
  await page.setViewportSize({ width: 1920, height })
  await page.locator('#sheet').screenshot({ path: join(out, `gear-${kind}-${arena}${only && `-${only}`}.png`) })
  await page.close()
}

/** Runs in the page. Returns the sheet's height. */
function sheet({ which, ids }) {
  const game = document.querySelector('canvas')
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  const SLOTS = ['helm', 'chest', 'cloak', 'weapon', 'gun']
  const whole = (id, rank = 0) => ({ ...Object.fromEntries(SLOTS.map((s) => [s, id])), weaponRank: rank, gunRank: rank })
  const H = 240
  /** Copies the middle of the game, where the hero is, scaled up by a whole number. */
  const copy = (row, x, w, scale, [cx, cy] = [game.width / 2, game.height / 2]) => {
    const [sw, sh] = [w / scale, H / scale]
    g.imageSmoothingEnabled = false
    g.drawImage(game, Math.round(cx - sw / 2), Math.round(cy - sh * (scale > 1 ? 0.55 : 0.5)), sw, sh, x, row * H, w, H)
  }
  const label = (row, text) => {
    g.font = "20px 'Jersey 10'"
    g.fillStyle = '#000'
    g.fillText(text, 9, row * H + 21)
    g.fillStyle = '#fff'
    g.fillText(text, 8, row * H + 20)
  }
  const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
  /** Plays moves for real, one after another, and copies the last moment at play size. */
  const act = (row, x, w, [dx, dz], ...moves) => {
    husk.film(idle, 1 / 120, true)
    const r = husk.run()
    r.lull = 1e9
    Object.assign(r.hero, { x: 2.7, z: 3.5 })
    const go = { ...idle, aim: { x: 2.7 + dx * 90, z: 3.5 + dz * 90 } }
    husk.film(go, 0.3)
    for (const [input, seconds] of moves) husk.film({ ...go, ...input }, seconds)
    const [px, py] = husk.spot(r.hero.x, r.hero.z)
    copy(row, x, w, 2, [px, py - 28])
  }
  const [near, away, right] = [Math.PI / 4, Math.PI * 1.25, Math.PI * 0.75]
  const K = Math.SQRT1_2
  const outfit = (row, name, look, loadout) => {
    const gear = { look, loadout }
    ;[near + 0.35, right, away - 0.35].forEach((f, i) => { husk.exhibit(gear, f, true); copy(row, i * 240, 240, 1) })
    ;[near + 0.35, away - 0.35].forEach((f, i) => { husk.exhibit(gear, f, false); copy(row, 720 + i * 240, 240, 2) })
    act(row, 1200, 240, [K, -K], [{ move: { x: K, z: -K } }, 0.35])
    act(row, 1440, 240, [K, -K], [{ attack: true }, 0.13])
    act(row, 1680, 240, [K, K], [{ shoot: true }, 0.12])
    label(row, name)
  }
  const size = (rows) => { canvas.width = 1920; canvas.height = rows * H }
  if (which === 'sets') {
    size(ids.length)
    ids.forEach((id, row) => outfit(row, id, whole(id), { weapon: 'blade', gun: 'sidearm' }))
  } else if (which === 'cloaks') {
    size(ids.length)
    const run = { move: { x: K, z: -K } }
    ids.forEach((id, row) => {
      husk.exhibit({ look: whole(id), loadout: { weapon: 'polearm', gun: 'rifle' } }, 0, false)
      const moves = [[[run, 0.08]], [[run, 0.45]], [[run, 0.4], [{}, 0.05]], [[run, 0.4], [{}, 0.2]], [[{ attack: true }, 0.12]], [[{ attack: true }, 0.75]], [[{ shoot: true, move: { x: K, z: K } }, 0.3]], [[{ ...run, dash: true }, 0.12]]]
      moves.forEach((m, i) => act(row, i * 240, 240, [K, -K], ...m))
      label(row, id)
    })
  } else if (which === 'fights') {
    size(ids.length)
    const gear = [['blade', 'sidearm'], ['hammer', 'rifle'], ['polearm', 'sidearm'], ['blade', 'launcher']]
    gear.forEach(([weapon, gun], col) => {
      Object.assign(husk.settings, { look: whole(ids[0]), loadout: { weapon, gun } })
      husk.autoplay(0.6)
      const r = husk.run()
      r.wave = 7 + col
      const close = () => r.foes.filter((f) => Math.hypot(f.x - r.hero.x, f.z - r.hero.z) < 4).length
      // Waits for the hero to be in the thick of it, and out of the blinking that follows a hit.
      for (let i = 0; i < 400 && (i < 40 || close() < 4 || r.hero.safe > 0 || r.hero.action.kind === 'dash'); i++) { r.hero.hp = 1e6; husk.film(null, 0.1) }
      ids.forEach((id, row) => {
        husk.settings.look = whole(id)
        husk.film(null, 0)
        const [px, py] = husk.spot(r.hero.x, r.hero.z)
        copy(row, col * 480, 480, 2, [Math.min(game.width - 122, Math.max(122, px)), py - 14])
        if (!col) label(row, id)
      })
    })
  } else if (which === 'mixed') {
    size(6)
    for (let row = 0; row < 6; row++) {
      const look = { ...whole(ids[0], row % 3), ...Object.fromEntries(SLOTS.map((s, i) => [s, ids[(row + i * (1 + (row % 3)) + (i > 2 ? 1 : 0)) % ids.length]])) }
      outfit(row, SLOTS.map((s) => look[s]).join(' '), look, { weapon: ['blade', 'hammer', 'polearm'][row % 3], gun: ['launcher', 'sidearm', 'rifle'][row % 3] })
    }
  } else {
    // Six lines for each theme: common, rare and legendary up close, then the same at play size.
    size(ids.length * 6)
    // The melee weapons are held out as a blow ends, turned so they lie across the picture.
    const out = { blade: [0.4, 0.85, 70], hammer: [0.4, 0.85, 70], polearm: [right, 0.48, 140] }
    ids.forEach((id, i) => {
      for (const rank of [0, 1, 2]) {
        const show = (col, loadout, facing, aside, doing) => {
          const gear = { look: whole(id, rank), loadout }
          const [w, h] = [game.width / 2, game.height / 2]
          husk.exhibit(gear, facing, true, doing)
          copy(i * 6 + rank, col * 320, 320, 1, [w + aside, h])
          husk.exhibit(gear, facing, false, doing)
          copy(i * 6 + 3 + rank, col * 320, 320, 2, [w + aside / 3, h])
        }
        Object.entries(out).forEach(([weapon, [facing, t, aside]], k) => show(k, { weapon, gun: 'sidearm' }, facing, aside, { action: { kind: 'swing', n: 0, t, hit: [] } }))
        ;['sidearm', 'rifle', 'launcher'].forEach((gun, k) => show(k + 3, { weapon: 'blade', gun }, right, 70, { action: { kind: 'shoot', t: 0.1, live: true } }))
        label(i * 6 + rank, `${id} ${['common', 'rare', 'legendary'][rank]}`)
      }
    })
  }
  canvas.id = 'sheet'
  canvas.style = `position:fixed;inset:0;z-index:9;width:1920px;height:${canvas.height}px;cursor:auto`
  document.body.append(canvas)
  return canvas.height
}
