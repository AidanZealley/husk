// The sheet for judging weapons and guns: each pair alone and in hand, then in play at rest, swinging and shooting. Run it through tools/gear.mjs.
import { build } from 'vite'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'

/** Each pair on the armour it suits. */
const PAIRS = [['worn', 'old', 'leather'], ['houndstooth', 'scent', 'hound'], ['hookfang', 'firedrake', 'drake'], ['oathbreaker', 'spur', 'wyrm']]

export async function arms(open, folder, names) {
  const pairs = names ? names.split(',').map((n) => n.split('/')).map(([w, g]) => [w, g, PAIRS.find((p) => p[0] === w)?.[2] ?? 'leather']) : PAIRS
  const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/arms.js', name: 'arms', formats: ['iife'] } } })
  const page = await open('crypt', 540)
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()) })
  await page.addScriptTag({ content: output[0].code })
  const data = await page.evaluate(play, pairs)
  await writeFile(join(folder, 'swords-guns.png'), Buffer.from(data.split(',')[1], 'base64'))
  await page.close()
}

/** Runs in the page. */
function play(pairs) {
  const W = 2000
  const [ALONE, PLAY] = [480, 340]
  const H = 34 + ALONE + PLAY * 2 + 14
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: pairs.length * H })
  const g = canvas.getContext('2d')
  g.fillStyle = '#141820'
  g.fillRect(0, 0, W, canvas.height)
  const label = (text, x, y) => { g.fillStyle = '#e4c588'; g.font = '20px monospace'; g.fillText(text.toUpperCase(), x, y) }
  const game = document.querySelector('canvas')
  const K = Math.SQRT1_2
  const idle = { move: { x: 0, z: 0 }, goto: null, attack: false, shoot: false, dash: false }
  pairs.forEach(([weapon, gun, set], row) => {
    const y = row * H
    ;[['weapon', weapon, 0, 960], ['gun', gun, 964, 540]].forEach(([hand, id, x, w]) => {
      const { name, class: kind } = husk.ARSENAL[hand][id]
      label(`${name}   /   ${kind}`, x + 14, y + 25)
      g.drawImage(studio(hand, id, w, ALONE), x, y + 34)
    })
    label('in hand', 1522, y + 25)
    g.drawImage(held(husk.outfit(set).look, { weapon, gun }, 492, ALONE), 1508, y + 34)
    husk.wear({ look: husk.outfit(set).look, arms: { weapon, gun } })
    const swing = (n) => { husk.run().heroes[0].combo = { next: n, t: 1 }; return { attack: true } }
    const { fires, gap } = { pistol: { fires: 0, gap: 1 }, piercer: { fires: 0.1, gap: 1.8 }, mortar: { fires: 0.22, gap: 6 } }[husk.ARSENAL.gun[gun].class]
    const shot = gap * husk.settings.tune.shotGap
    const heavy = husk.ARSENAL.weapon[weapon].class === 'heavy'
    /** Which way, what is pressed, for how long, and the blow it starts with. */
    const acts = [
      ['rest', 1, 1, {}, 0.5], ['', 1, -1, {}, 0.5], ['run', 1, -1, { move: { x: K, z: -K } }, 0.33], ['shoot', 1, -1, { shoot: true }, shot * fires + 0.035],
      ['swing', 1, -1, 0, heavy ? 0.33 : 0.1], ['', 1, 1, 1, heavy ? 0.3 : 0.12], ['', 1, -1, 2, heavy ? 0.72 : 0.44], ['', 1, 1, { shoot: true, move: { x: K, z: -K } }, shot * fires + 0.05],
    ]
    acts.forEach(([name, dx, dz, does, seconds], i) => {
      const at = { x: 4.2, z: 5.2 }
      const aim = { x: at.x + dx * 90, z: at.z + dz * 90 }
      husk.film({ ...idle, aim }, 1 / 120, true)
      const r = husk.run()
      r.lull = 1e9
      Object.assign(r.heroes[0], at, { facing: Math.atan2(dx, dz) })
      husk.film({ ...idle, aim }, 0.5)
      husk.film({ ...idle, aim, ...(typeof does === 'number' ? swing(does) : does) }, 1 / 120)
      husk.film({ ...idle, aim, ...(typeof does === 'number' ? {} : does) }, seconds)
      const [px, py] = husk.spot(r.heroes[0].x, r.heroes[0].z)
      const [x, top] = [(i % 4) * 501, y + 34 + ALONE + 4 + (i > 3 ? PLAY + 2 : 0)]
      g.imageSmoothingEnabled = false
      g.drawImage(game, Math.round(px - 124), Math.round(py - 118), 249, 170, x, top, 498, 340)
      if (name) label(name, x + 10, top + 22)
    })
  })
  return canvas.toDataURL()
}
