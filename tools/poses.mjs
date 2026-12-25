// Films moves frame by frame, close up, into one sheet per arena.
// Usage: pnpm poses <folder> [arena|all] [names] [gear set] [how many heads tall, 6 to 7.5]. Build first.
// Hero: idle, run, stop, dash, combo, fight (the combo against a small crowd), shoot (one shot), strafe, volley (held fire into a line of enemies), and swing1, swing2 and so on. Put a class or a particular weapon or gun in front to film it, as in heavy/swing1 or hookfang+mortar/shoot.
// A whole class at once: sword, heavy, staff, pistol, piercer, mortar. Swings are filmed at each beat, whatever their timing.
// It also reports any swing where the left hand comes off a weapon it should be holding.
// Enemies: <kind>-<rise|walk|attack|daze|cut|back|slam|bolt>, plus -kill-<cut|back|slam|bolt>. A kind alone, such as `ram`, films everything it does.
// Put `elite-` in front of a move for the crowned version, as in elite-husk-walk. A choir walks with two husks to sing to.
// A shield is up for blows and down for kills.
// Add @away, @left or @near to see an enemy from another side.
import { readdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { serve } from './server.mjs'
const { FOES: SPECS } = await import('../src/sim/foes.ts')
const FOES = Object.keys(SPECS)
const { WEAPONS, GUNS } = await import('../src/sim/weapons.ts')
const all = (prefix, names) => names.map((n) => `${prefix}/${n}`).join()
const SETS = {
  hero: 'idle,run,stop,swing1,swing2,swing3,combo,dash',
  ...Object.fromEntries(Object.entries(WEAPONS).map(([id, w]) => [id, all(id, ['idle', 'run', 'stop', ...w.swings.map((_, i) => `swing${i + 1}`), 'combo', 'fight', 'dash'])])),
  ...Object.fromEntries(Object.keys(GUNS).map((id) => [id, all(id, ['idle', 'run', 'shoot', 'strafe', 'volley', 'swing1'])])),
  moves: FOES.flatMap((f) => ['rise', 'walk', 'attack'].map((m) => `${f}-${m}`)).join(),
  hits: FOES.flatMap((f) => ['cut', 'back', 'slam', 'bolt'].map((m) => `${f}-${m}`)).join(),
  kills: FOES.flatMap((f) => ['cut', 'back', 'slam', 'bolt'].map((m) => `${f}-kill-${m}`)).join(),
}
const [out, where = 'crypt', which = 'hero', set = 'warden', heads = 6.24] = process.argv.slice(2)
const DOES = ['rise', 'walk', 'attack', 'daze', 'cut', 'back', 'slam', 'bolt', 'kill-cut', 'kill-back', 'kill-slam', 'kill-bolt']
const names = (SETS[which] ?? which).split(',').flatMap((n) => (FOES.includes(n) ? DOES.map((d) => `${n}-${d}`) : [n]))
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await serve('dist', 0)
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
await Promise.all((where === 'all' ? ['crypt', 'reliquary', 'wilds'] : [where]).map(async (arena) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.on('pageerror', (e) => console.log('ERROR', e.message))
  await page.addInitScript(([arena, build]) => localStorage.setItem('husk.settings', JSON.stringify({ arena, rows: 540, build })), [arena, Number(heads)])
  await page.goto(`http://localhost:${server.address().port}/?film`)
  await page.waitForFunction('window.husk')
  for (const line of await page.evaluate(film, { set, names, WEAPONS, GUNS, specs: SPECS })) console.log(line)
  await page.setViewportSize({ width: 3840, height: 340 * names.length })
  await page.locator('#sheet').screenshot({ path: join(out, `poses-${arena}-${SETS[which] ? which : 'some'}.png`) })
  await page.close()
}))
await browser.close()
server.close()

/** Runs in the page. */
function film({ set, names, WEAPONS, GUNS, specs }) {
  const report = []
  const sheet = document.createElement('canvas')
  const [cols, w, h] = [8, 480, 340]
  sheet.width = cols * w
  sheet.height = names.length * h
  const g = sheet.getContext('2d')
  g.font = '13px monospace'
  g.fillStyle = '#fff'
  const game = document.querySelector('canvas')
  const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
  const K = Math.SQRT1_2
  const FACING = { right: [K, -K], away: [-K, -K], left: [-K, K], near: [K, K] }
  const BLOWS = ['cut', 'back', 'slam']
  /** Films to each time in turn, keeping `look` in the middle of the picture. */
  const shoot = (row, times, input, look) => {
    let slip = [0]
    let t = 0
    times.forEach((at, i) => {
      husk.film(typeof input === 'function' ? input(t) : input, at - t)
      t = at
      if (husk.slip() > slip[0]) slip = [husk.slip(), Math.round(at * 1000)]
      const [x, y] = look()
      g.drawImage(game, Math.round(x - w / 2), Math.round(y - h * 0.72), w, h, i * w, row * h, w, h)
      g.fillText(`${i ? '' : names[row] + '  '}${Math.round(at * 1000)} ms`, i * w + 6, row * h + 14)
    })
    if (slip[0] > 0.05) report.push(`${names[row]}: left hand off by ${slip[0].toFixed(2)} at ${slip[1]} ms`)
  }
  const even = (gap) => Array.from({ length: cols }, (_, i) => (i + 1) * gap)

  for (const [row, title] of names.entries()) {
    const [what_, side = 'right'] = title.split('@')
    const name = what_.split('/').at(-1)
    const gear = what_.split('/')[0].split('+')
    husk.wear({ look: husk.outfit(set).look })
    // By its own name, or the first of its class.
    const find = (all, otherwise) => gear.flatMap((g) => (g in all ? [g] : Object.keys(all).filter((id) => all[id].class === g)))[0] ?? otherwise
    const arms = { weapon: find(husk.ARSENAL.weapon, 'worn'), gun: find(husk.ARSENAL.gun, 'old') }
    husk.wear({ arms })
    const classes = { weapon: husk.ARSENAL.weapon[arms.weapon].class, gun: husk.ARSENAL.gun[arms.gun].class }
    const { swings } = WEAPONS[classes.weapon]
    husk.film(idle, 1 / 120, true)
    const r = husk.run()
    const hero = r.heroes[0]
    // Open floor in all three arenas, with room for an enemy on either side.
    const [x, z] = side === 'right' && name.includes('-') ? [1.1, 5.1] : [2.7, 3.5]
    hero.x = x
    hero.z = z
    r.groups[0].t = 1e9 // nobody comes
    hero.hp = 1e6
    const [dx, dz] = FACING[side]
    const go = { ...idle, aim: { x: hero.x + 90 * dx, z: hero.z + 90 * dz } }
    const run = { ...go, move: { x: dx, z: dz } }
    const attack = (n, input = go) => {
      hero.combo = { next: n, t: 1 }
      husk.film({ ...input, attack: true }, 1 / 120)
      hero.buffer = null
    }
    const crowned = name.startsWith('elite-')
    const [kind, ...move] = name.replace('elite-', '').split('-')
    if (!move.length) {
      const ahead = /^(swing|fight|shoot|volley)/.test(name) ? 1.3 : 0
      const me = () => husk.spot(hero.x + dx * ahead, hero.z + dz * ahead)
      husk.film(go, 0.3)
      if (name === 'idle') shoot(row, even(0.3), go, me)
      if (name === 'run') { husk.film(run, 0.3); shoot(row, even(0.055), run, me) }
      if (name === 'stop') { husk.film(run, 0.4); shoot(row, [0, 0.03, 0.06, 0.1, 0.15, 0.2, 0.3, 0.45], (t) => (t ? go : run), me) }
      if (name === 'dash') { husk.film({ ...run, dash: true }, 1 / 120); shoot(row, even(0.03), run, me) }
      // Four moments of the wind-up, then the contact, the end of the strike, and the follow-through.
      const beats = ({ time, active: [from, to] }) => [from * 0.3, from * 0.6, from * 0.9, from + 0.01 / time, (from + to) / 2, to, (to * 2 + 1) / 3, 1].map((t) => t * time)
      if (name.startsWith('swing')) { const n = Number(name.slice(5)) - 1; attack(n); shoot(row, beats(swings[n]), go, me) }
      // The attack button held down through the whole chain, which is how it is really played.
      const gun = GUNS[classes.gun]
      const total = gun.gap * husk.settings.tune.shotGap
      const fire = { ...go, shoot: true }
      if (name === 'shoot') { husk.film(fire, 1 / 120); shoot(row, [gun.fires * 0.6, gun.fires + 0.04, 0.3, 0.42, 0.55, 0.7, 0.9, 1.3].map((t) => t * total), go, me) }
      if (name === 'strafe') { husk.film({ ...fire, move: { x: -dz, z: dx } }, 0.3); shoot(row, even(0.06), { ...fire, move: { x: -dz, z: dx } }, me) }
      if (name === 'volley') {
        r.foes = [3.2, 4.2, 4.9].map((ahead, i) => ({ id: 900 + i, kind: 'husk', x: hero.x + dx * ahead - dz * (i - 1) * 0.5, z: hero.z + dz * ahead + dx * (i - 1) * 0.5, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: 3, full: 3, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i, action: { kind: 'daze', t: 0, time: 9 } }))
        shoot(row, even(gun.blast ? 0.12 : total * 0.6), { ...fire, aim: { x: hero.x + dx * 4.2, z: hero.z + dz * 4.2 } }, () => husk.spot(hero.x + dx * 2.2, hero.z + dz * 2.2))
      }
      if (name === 'fight') {
        // Tough enemies, so every blow of the chain has something to land on and its hit-stop shows.
        const foe = (i, ahead, side) => ({
          id: 900 + i, kind: 'husk', x: hero.x + dx * ahead - dz * side, z: hero.z + dz * ahead + dx * side, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: 5, full: 5, flash: 0, held: 0, quarry: 0, wait: 1e9, phase: i, action: { kind: 'move', t: 0 },
        })
        r.foes = [foe(0, 2.3, 0), foe(1, 1.9, 1.4), foe(2, 1.9, -1.4)]
        attack(0)
        shoot(row, swings.flatMap((s, i) => { const at = swings.slice(0, i).reduce((t, w) => t + w.time * w.chain, 0); const hit = at + s.time * s.active[0]; return [hit - 0.02, hit + 0.03, hit + 0.15] }).slice(0, cols), { ...go, attack: true }, me)
      }
      if (name === 'combo') { attack(0); shoot(row, even(swings.reduce((s, w) => s + w.time * w.chain, 0) / cols), { ...go, attack: true }, me) }
      continue
    }

    const what = move.at(-1)
    const kill = move[0] === 'kill'
    const spec = specs[kind]
    const away = what === 'walk' ? 6 : what === 'attack' ? Math.min(4.5, spec.range * 0.92) : what === 'rise' || what === 'daze' ? 6 : 1.9
    husk.film(go, 0.3)
    const foe = {
      id: 900, kind, elite: crowned || undefined, x: hero.x + dx * away, z: hero.z + dz * away, vx: 0, vz: 0, facing: Math.atan2(-dx, -dz), hp: kill ? 0.1 : 1e6, full: kill ? 0.1 : 1e6, flash: 0, held: 0, quarry: 0,
      wait: what === 'attack' ? 0 : 1e9, phase: 1, action: { kind: what === 'rise' || what === 'daze' ? what : kill && spec.guard ? 'daze' : 'move', t: 0, time: 9 },
    }
    r.foes = [foe]
    if (kind === 'choir' && what === 'walk') r.foes.push(...[-1, 1].map((s) => ({ ...foe, id: 950 + s, kind: 'husk', x: foe.x - dx * 1.2 - dz * s * 2.4, z: foe.z - dz * 1.2 + dx * s * 2.4, wait: 1e9, action: { kind: 'move', t: 0 } })))
    husk.film(go, 1 / 120)
    const it = () => husk.spot(foe.x, foe.z)
    if (what === 'rise') { shoot(row, even(0.13), go, it); continue }
    if (what === 'walk') { husk.film(go, 0.4); shoot(row, even(Math.min(0.2, 0.22 / spec.speed * (spec.size > 0.6 ? 1.5 : 1))), go, it); continue }
    if (what === 'attack') {
      for (let i = 0; i < 90 && foe.action.kind !== 'windup'; i++) husk.film(go, 1 / 120)
      const total = spec.windup * husk.settings.tune.warning
      shoot(row, [total * 0.3, total * 0.6, total * 0.88, total + 0.015, total + 0.13, total + Math.max(0.24, spec.strike), total + spec.strike + 0.33, total + spec.strike + spec.recover * 0.65], go, it)
      continue
    }
    if (what === 'daze') { shoot(row, even(0.12), go, it); continue }
    // A blow: film from the instant it lands.
    const n = BLOWS.indexOf(what)
    if (n >= 0) attack(n)
    // Aimed at the enemy itself, because that is where a shell comes down.
    const at = { ...go, aim: { x: foe.x, z: foe.z } }
    if (n < 0) husk.film({ ...at, shoot: true }, 1 / 120)
    for (let i = 0; i < 120 && !r.events.some((e) => ['hit', 'kill', 'block'].includes(e.type)); i++) husk.film(at, 1 / 120)
    shoot(row, kill ? [0.01, 0.12, 0.2, 0.3, 0.42, 0.56, 0.75, 1.05] : [0.01, 0.08, 0.12, 0.16, 0.21, 0.27, 0.35, 0.5], go, it)
  }
  sheet.id = 'sheet'
  sheet.style = 'position:fixed;inset:0;z-index:9;width:3840px;height:auto;cursor:auto'
  document.body.append(sheet)
  return report
}
