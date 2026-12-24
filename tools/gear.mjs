// Shows gear on the hero, close up and at play size, on one sheet per arena.
// Usage: pnpm gear <folder> [arena|all] [sets,temper,moving,lineup,arms,mixed,cloaks,fights] [set ids]. Build first.
// knight: Wyrm, the arming suit and both play resolutions. Use "pnpm gear <folder> crypt knight fast" for just the studio views.
// block: a new set, at the build named after its id if any (6 to 7.5 heads), from four sides, its weapon and off-hand alone, in play at 540 rows, and between its neighbours on the ladder.
// sets: every set worn whole, from three sides up close, then small, running, swinging and shooting.
// temper: every set at each temper from 1 to 5, close up from both sides, then at play size standing and running.
// moving: ten moments of each set at rest, running and swinging, to judge what only shows in motion.
// lineup: the sets side by side at one scale, to judge how bulk grows. Up to eight.
// arms: the weapons and off-hands each set brings, up close and then small.
// mixed: outfits with pieces from different sets.
// cloaks: every cloak setting off, running, stopping, thrusting, sweeping, aiming on the move and dashing.
// fights: four crowded moments from wave 7 on, each drawn again in every set.
// In sets, moving, lineup and fights an id can carry a temper from 1 to 5, as in paradox+5.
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
const ids = themes ? themes.split(',') : await first.evaluate(() => husk.sets)
await first.close()
const jobs = (where === 'all' ? ['crypt', 'reliquary', 'wilds'] : [where]).flatMap((arena) => which.split(',').map((kind) => [arena, kind]))
// A few pages at once: quicker, without filling the machine.
if (which === 'knight') await (await import('./knight.mjs')).knight(open, out, themes)
else if (which === 'block') await (await import('./block.mjs')).block(open, out, ids, Number(process.argv[6] ?? 6.24))
else await Promise.all([0, 1, 2, 3].map(async () => { for (let job; (job = jobs.shift()); ) await film(...job) }))
await browser.close()
server.close()

async function open(arena, rows = 360) {
  const page = await browser.newPage({ viewport: { width: rows * 16 / 9, height: rows } }) // one screen pixel per game pixel
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => { console.error('ERROR', e.message); process.exit(1) }) // or it would wait for a page that never starts
  await page.addInitScript(([arena, rows]) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows })), [arena, rows])
  await page.goto(`http://localhost:${server.address().port}/?film`)
  await page.waitForFunction('window.husk')
  return page
}

async function film(arena, kind) {
  const page = await open(arena)
  const height = await page.evaluate(sheet, { which: kind, ids })
  await page.setViewportSize({ width: 1920, height })
  await page.locator('#sheet').screenshot({ path: join(out, `gear-${kind}-${arena}.png`) })
  await page.close()
}

/** Runs in the page. Returns the sheet's height. */
function sheet({ which, ids }) {
  const game = document.querySelector('canvas')
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  const H = 320 // tall enough for a crest and what floats above it
  /** Copies the middle of the game, where the hero is, scaled up by a whole number. */
  const copy = (row, x, w, scale, [cx, cy] = [game.width / 2, game.height / 2]) => {
    const [sw, sh] = [w / scale, H / scale]
    g.imageSmoothingEnabled = false
    g.drawImage(game, Math.round(cx - sw / 2), Math.round(cy - sh * (scale > 1 ? 0.62 : 0.6)), sw, sh, x, row * H, w, H)
  }
  const label = (row, text, x = 0) => {
    g.font = "20px 'Jersey 10'"
    g.fillStyle = '#000'
    g.fillText(text, x + 9, row * H + 21)
    g.fillStyle = '#fff'
    g.fillText(text, x + 8, row * H + 20)
  }
  /** An id can carry a temper, as in `paradox+5`. */
  const worn = (name) => { const [id, temper] = name.split('+'); return husk.outfit(id, Number(temper ?? 1)) }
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
  const outfit = (row, name, gear) => {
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
    ids.forEach((id, row) => outfit(row, id, worn(id)))
  } else if (which === 'moving') {
    // Ten moments in a row: at rest, setting off, stopping and swinging.
    size(ids.length)
    ids.forEach((id, row) => {
      Object.assign(husk.settings, worn(id))
      const run = { move: { x: K, z: -K } }
      const swing = { attack: true }
      const moves = [[[{}, 1.2]], [[{}, 1.35]], [[{}, 1.5]], [[{}, 1.65]], [[{}, 1], [run, 0.2]], [[{}, 1], [run, 0.5]], [[{}, 1], [run, 0.6], [{}, 0.25]], [[{}, 1], [swing, 0.15]], [[{}, 1], [swing, 0.3]], [[{}, 1], [swing, 0.6]]]
      moves.forEach((m, i) => act(row, i * 192, 192, [K, -K], ...m))
      label(row, id)
    })
  } else if (which === 'lineup') {
    size(2)
    const w = Math.floor(1920 / ids.length / 2) * 2
    ids.forEach((id, i) => {
      husk.exhibit(worn(id), near + 0.35, false)
      copy(0, i * w, w, 2)
      husk.exhibit(worn(id), away - 0.35, false)
      copy(1, i * w, w, 2)
      label(0, id, i * w)
    })
  } else if (which === 'cloaks') {
    size(ids.length)
    const run = { move: { x: K, z: -K } }
    ids.forEach((id, row) => {
      husk.exhibit(husk.outfit(id), 0, false)
      const moves = [[[run, 0.08]], [[run, 0.45]], [[run, 0.4], [{}, 0.05]], [[run, 0.4], [{}, 0.2]], [[{ attack: true }, 0.12]], [[{ attack: true }, 0.75]], [[{ shoot: true, move: { x: K, z: K } }, 0.3]], [[{ ...run, dash: true }, 0.12]]]
      moves.forEach((m, i) => act(row, i * 240, 240, [K, -K], ...m))
      label(row, id)
    })
  } else if (which === 'fights') {
    size(ids.length)
    const gear = [['blade', 'sidearm'], ['hammer', 'rifle'], ['polearm', 'sidearm'], ['blade', 'launcher']]
    gear.forEach(([weapon, gun], col) => {
      Object.assign(husk.settings, { look: worn(ids[0]).look, loadout: { weapon, offhand: gun } })
      husk.autoplay(0.6)
      const r = husk.run()
      r.wave = 7 + col
      const close = () => r.foes.filter((f) => Math.hypot(f.x - r.hero.x, f.z - r.hero.z) < 4).length
      // Waits for the hero to be in the thick of it, and out of the blinking that follows a hit.
      for (let i = 0; i < 400 && (i < 40 || close() < 4 || r.hero.safe > 0 || r.hero.action.kind === 'dash'); i++) { r.hero.hp = 1e6; husk.film(null, 0.1) }
      ids.forEach((id, row) => {
        // Only the look, because the moment was fought with the first set's weapon.
        husk.settings.look = worn(id).look
        husk.film(null, 0)
        const [px, py] = husk.spot(r.hero.x, r.hero.z)
        copy(row, col * 480, 480, 2, [Math.min(game.width - 122, Math.max(122, px)), py - 14])
        if (!col) label(row, id)
      })
    })
  } else if (which === 'mixed') {
    // Every other piece from another set, so each seam between two pieces is seen with several pairs.
    const knights = ids.filter((id) => husk.outfit(id).look.gloves === id)
    size(6)
    for (let row = 0; row < 6; row++) {
      const [helm, chest, cloak, arms] = [0, 1, 2, 4].map((i) => ids[(row + i * (1 + (row % 3))) % ids.length])
      const gear = husk.outfit(arms, (row % 5) + 1)
      const [gloves, legs, boots] = [1, 2, 3].map((i) => knights[(row + i * (1 + (row % 3))) % knights.length])
      const limbs = knights.length ? { gloves, legs, boots } : {}
      outfit(row, [helm, chest, ...Object.values(limbs), cloak, arms].join(' '), { ...gear, look: { ...gear.look, helm, chest, ...limbs, cloak } })
    }
  } else if (which === 'temper') {
    // Each set at five tempers, up close from the front and back, then at play size standing and running.
    const steps = [1, 2, 3, 4, 5]
    size(ids.length * 3)
    ids.forEach((id, i) => steps.forEach((temper, col) => {
      const gear = husk.outfit(id, temper)
      husk.exhibit(gear, near + 0.35, true)
      copy(i * 3, col * 384, 384, 1)
      husk.exhibit(gear, away - 0.35, true)
      copy(i * 3 + 1, col * 384, 384, 1)
      husk.exhibit(gear, near + 0.35, false)
      copy(i * 3 + 2, col * 384, 192, 2)
      act(i * 3 + 2, col * 384 + 192, 192, [K, -K], [{ move: { x: K, z: -K } }, 0.35])
      label(i * 3, `${col ? '' : id + ' '}${temper}`, col * 384)
    }))
  } else {
    // Every weapon and off-hand each set has, up close and then small.
    const rows = ids.flatMap((id) => {
      const { arms } = husk.outfit(id).look
      const own = Object.keys(arms).filter((arm) => arms[arm] === id)
      const [weapons, offhands] = [['blade', 'hammer', 'polearm'], ['sidearm', 'rifle', 'launcher', 'catalyst']].map((all) => all.filter((a) => own.includes(a)))
      return [{ id, weapons, offhands }]
    })
    size(ids.length * 2)
    // The melee weapons are held out as a blow ends, turned so they lie across the picture.
    const out = { blade: [0.4, 0.85, 70], hammer: [0.4, 0.85, 70], polearm: [right, 0.48, 140] }
    rows.forEach(({ id, weapons, offhands }, i) => {
      const { look, loadout } = husk.outfit(id)
      const show = (col, over, facing, aside, doing) => {
        const gear = { look, loadout: { ...loadout, ...over } }
        const [w, h] = [game.width / 2, game.height / 2]
        husk.exhibit(gear, facing, true, doing)
        copy(i * 2, col * 320, 320, 1, [w + aside, h])
        husk.exhibit(gear, facing, false, doing)
        copy(i * 2 + 1, col * 320, 320, 2, [w + aside / 3, h])
      }
      weapons.forEach((weapon, k) => { const [facing, t, aside] = out[weapon]; show(k, { weapon }, facing, aside, { action: { kind: 'swing', n: 0, t, hit: [] } }) })
      offhands.forEach((offhand, k) => show(k + 3, { offhand }, right, 70, { action: { kind: 'shoot', t: 0.1, live: true } }))
      label(i * 2, id)
    })
  }
  canvas.id = 'sheet'
  canvas.style = `position:fixed;inset:0;z-index:9;width:1920px;height:${canvas.height}px;cursor:auto`
  document.body.append(canvas)
  return canvas.height
}
