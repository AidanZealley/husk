// The sheet for judging a set that has only been blocked in. Run it through tools/gear.mjs.
import { build } from 'vite'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'

export async function block(open, folder, ids, frame = 'tall') {
  const [bundle] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/block.js', name: 'block', formats: ['iife'] } } })
  for (const id of ids) {
    const page = await open('crypt', 540)
    page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()) })
    await page.addScriptTag({ content: bundle.output[0].code })
    const data = await page.evaluate(play, { id, frame })
    await writeFile(join(folder, `${id}-rough.png`), Buffer.from(data.split(',')[1], 'base64'))
    await page.close()
  }
}

/** Runs in the page. */
function play({ id, frame }) {
  husk.frame.frame = frame
  const ladder = husk.ladder(id)
  block(id, ladder, frame)
  const g = sheet.getContext('2d')
  g.imageSmoothingEnabled = false
  g.fillStyle = '#e4c588'
  g.fillText('IN PLAY   /   540 ROWS   /   2×', 14, 1462)
  const game = document.querySelector('canvas')
  const idle = { move: { x: 0, z: 0 }, goto: null, attack: false, shoot: false, dash: false }
  const K = Math.SQRT1_2
  Object.assign(husk.settings, husk.outfit(id))
  const acts = [[1, 1, {}, 0.6], [-1, 1, {}, 0.6], [-1, -1, {}, 0.6], [1, -1, { move: { x: K, z: -K } }, 0.33], [1, -1, { attack: true }, 0.3], [1, -1, { shoot: true }, 0.4]]
  acts.forEach(([dx, dz, input, seconds], i) => {
    const aim = { x: 4.2 + dx * 90, z: 5.2 + dz * 90 }
    husk.film({ ...idle, aim }, 1 / 120, true)
    const r = husk.run()
    r.lull = 1e9
    Object.assign(r.hero, { x: 4.2, z: 5.2, facing: Math.atan2(dx, dz) })
    husk.film({ ...idle, aim }, 0.4)
    husk.film({ ...idle, aim, ...input }, seconds)
    const [x, y] = husk.spot(r.hero.x, r.hero.z)
    g.drawImage(game, Math.round(x - 99), Math.round(y - 112), 198, 150, i * 400 + 2, 1478, 396, 300)
  })
  return sheet.toDataURL()
}
