// Usage: pnpm gear <folder> crypt proportions leather,wyrm
import { build } from 'vite'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'

export async function proportions(open, folder, sets) {
  const [bundle] = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/proportions.js', name: 'proportions', formats: ['iife'] } } })
  const page = await open('crypt', 540)
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()) })
  await page.addScriptTag({ content: bundle.output[0].code })
  console.log('Triangles', await page.evaluate((sets) => proportions(sets), sets))
  const data = await page.evaluate(play, sets)
  await writeFile(join(folder, 'proportions.png'), Buffer.from(data.split(',')[1], 'base64'))
  await page.close()
}

/** Runs in the page. One row of play for each set, with the three frames together for each action. */
function play(sets) {
  const g = sheet.getContext('2d'), game = document.querySelector('canvas'), K = Math.SQRT1_2
  g.imageSmoothingEnabled = false
  const top = sheet.height - 2 * 340
  const idle = { move: { x: 0, z: 0 }, goto: null, attack: false, shoot: false, dash: false }
  const slips = {}
  sets.forEach((id, row) => {
    const acts = [['STANDING', 1, 1, {}, 0.6], ['RUNNING', 1, -1, { move: { x: K, z: -K } }, 0.42], ['SWINGING', 1, 1, { attack: true }, 0.2]]
    acts.forEach(([name, dx, dz, input, seconds], a) => {
      g.fillStyle = '#e4c588'
      g.font = '20px monospace'
      g.fillText(`${name}   540 ROWS, 2×`, a * 940 + 14, top + row * 340 + 24)
      ;['tall', 'middle', 'short'].forEach((frame, col) => {
        husk.frame.frame = frame
        Object.assign(husk.settings, husk.outfit(id))
        const aim = { x: 4.2 + dx * 90, z: 5.2 + dz * 90 }
        husk.film({ ...idle, aim }, 1 / 120, true)
        const r = husk.run()
        r.lull = 1e9
        Object.assign(r.hero, { x: 4.2, z: 5.2, facing: Math.atan2(dx, dz) })
        husk.film({ ...idle, aim }, 0.5)
        // Shorter legs step faster, so each is caught at the same point of its stride.
        husk.film({ ...idle, aim, ...input }, input.move ? seconds * [1, 0.93, 0.85][col] : seconds)
        const [x, y] = husk.spot(r.hero.x, r.hero.z)
        g.drawImage(game, Math.round(x - 77), Math.round(y - 112), 155, 150, a * 940 + col * 313 + 1, top + row * 340 + 34, 310, 300)
      })
    })
  })
  return sheet.toDataURL()
}
