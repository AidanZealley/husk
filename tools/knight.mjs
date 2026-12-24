import { build } from 'vite'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'

export async function knight(open, folder, mode) {
  const fast = mode === 'fast'
  const bundle = await build({ configFile: false, logLevel: 'error', build: { write: false, lib: { entry: 'tools/knight.js', name: 'studio', formats: ['iife'] } } })
  const page = await open('crypt', 540)
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  if (mode === 'motion') {
    const data = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 3 * 624
      canvas.height = 3 * 490
      const g = canvas.getContext('2d')
      g.imageSmoothingEnabled = false
      g.fillStyle = '#141820'
      g.fillRect(0, 0, canvas.width, canvas.height)
      const game = document.querySelector('canvas')
      husk.wear(husk.outfit('wyrm'))
      const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
      for (const [i, [name, dx, dz]] of [['SIDE', 1,-1], ['FRONT',1,1], ['BACK',-1,-1]].entries()) {
        for (const [j, [act, duration, action]] of [['STAND', .55, {}], ['RUN', .31, {move:{x:.707*dx,z:.707*dz}}], ['SWING', .145, {attack:true}]].entries()) {
          husk.film(idle, 1/120, true)
          const r = husk.run()
          r.lull = 1e9
          Object.assign(r.heroes[0], {x:4.2,z:5.2,facing:Math.atan2(dx,dz)})
          const aim = {x:4.2 + dx*90,z:5.2 + dz*90}
          husk.film({...idle,aim},.32)
          husk.film({...idle,aim,...action},duration)
          const [x, y] = husk.spot(r.heroes[0].x,r.heroes[0].z)
          g.fillStyle = '#e4c588'
          g.font = '18px monospace'
          g.fillText(name + '   /   ' + act + '      540 ROWS   2×',j*624+15, i*490+28)
          g.drawImage(game,Math.round(x-154),Math.round(y-136),308,220, j*624+4,i*490+46,616,440)
        }
      }
      return canvas.toDataURL()
    })
    await writeFile(join(folder, 'knight-astra-motion.png'), Buffer.from(data.split(',')[1], 'base64'))
    await page.close()
    return
  }
  await page.addScriptTag({ content: bundle[0].output[0].code })
  if (mode === 'rough') {
    const data = await page.evaluate(() => {
      console.log(studio(true))
      const g = sheet.getContext('2d')
      g.fillStyle = '#e4c588'
      g.font = '20px monospace'
      const game = document.querySelector('canvas')
      const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
      for (const [i,id] of ['leather','drake','wyrm'].entries()) {
        g.fillText('CRYPT    /    540 ROWS    /    1×', 32+900*i, 2117)
        husk.wear(husk.outfit(id))
        for (const [j,facing] of [.785, 1.6, 3.926].entries()) {
          husk.film(idle,1/120,true)
          const r = husk.run()
          r.lull = 1e9
          Object.assign(r.heroes[0],{x:4.2,z:5.2,facing})
          husk.film(idle,.55)
          const [x,y] = husk.spot(r.heroes[0].x,r.heroes[0].z)
          g.drawImage(game,Math.round(x-148),Math.round(y-187),296,278,900*i+3+j*299,2138,296,278)
        }
      }
      return sheet.toDataURL()
    })
    await writeFile(join(folder, 'early-three-rough.png'), Buffer.from(data.split(',')[1], 'base64'))
    await page.close()
    return
  }
  console.log('Triangle counts and idle measurements (mm)', await page.evaluate(() => studio()))
  if (!fast) {
    await page.evaluate(() => {
      const game = document.createElement('canvas')
      game.width = 1600
      game.height = 9 * 252
      game.getContext('2d').fillStyle = '#141820'
      game.getContext('2d').fillRect(0, 0, game.width, game.height)
      window.combat = game
    })
    for (const [world, arena] of ['crypt', 'reliquary', 'wilds'].entries()) {
      for (const [i, rows] of [360, 540, 720].entries()) {
        const play = await open(arena, rows)
        const src = await play.evaluate(capture)
        await play.close()
        await page.evaluate(async ({ world, i, src, arena, rows }) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const g = combat.getContext('2d')
          const y = (world * 3 + i) * 252
          g.drawImage(img, 0, y + 31)
          g.font = '16px monospace'
          g.fillStyle = '#e4c588'
          g.fillText(arena.toUpperCase() + '   ' + rows, 12, y + 22)
          for (const [j, name] of ['STAND', 'RUN', 'SWING', 'CROWD'].entries()) g.fillText(name, 186 + j * 400, y + 22)
        }, { world, i, src, arena, rows })
      }
    }
    const play = await page.evaluate(() => combat.toDataURL())
    await writeFile(join(folder, 'knight-astra-play.png'), Buffer.from(play.split(',')[1], 'base64'))
    await page.evaluate(() => {
      const g = sheet.getContext('2d')
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) g.drawImage(combat, 0, (i * 3 + j) * 252, 1600, 252, 1600 * j, 2520 + i * 252, 1600, 252)
      }
    })
  }
  const data = await page.evaluate((fast) => {
    if (!fast) return sheet.toDataURL()
    const c = document.createElement('canvas')
    c.width = 1920
    c.height = 1512
    c.getContext('2d').drawImage(sheet, 0, 0, 1920, 3276 * .6)
    return c.toDataURL()
  }, fast)
  await writeFile(join(folder, 'knight-astra.png'), Buffer.from(data.split(',')[1], 'base64'))
  await page.close()
}

function capture() {
  const canvas = document.createElement('canvas')
  const game = document.querySelector('canvas')
  canvas.width = 1600
  canvas.height = 220
  const g = canvas.getContext('2d')
  const idle = { move: { x: 0, z: 0 }, goto: null, aim: { x: 0, z: 0 }, attack: false, shoot: false, dash: false }
  husk.wear(husk.outfit('wyrm'))
  const snap = (r, i) => {
    const [x, y] = husk.spot(r.heroes[0].x, r.heroes[0].z)
    g.drawImage(game, Math.round(Math.min(game.width - 394, Math.max(0, x - 197))), Math.round(Math.min(game.height - 220, Math.max(0, y - 140))), 394, 220, i * 400 + 3, 0, 394, 220)
  }
  for (const [i, action] of [{}, { move: { x: .707, z: -.707 } }, { attack: true }].entries()) {
    husk.film(idle, 1 / 120, true)
    const r = husk.run()
    r.lull = 1e9
    Object.assign(r.heroes[0], { x: 4.2, z: 5.2 })
    const aim = i ? { x: 90, z: -90 } : { x: 85, z: 40 }
    husk.film({ ...idle, aim }, .3)
    husk.film({ ...idle, aim, ...action }, i === 2 ? .145 : .33)
    snap(r, i)
  }
  husk.autoplay(.6)
  const r = husk.run()
  r.wave = 7
  for (let i = 0; i < 400; i++) {
    r.heroes[0].hp = 1e6
    husk.film(null, .1)
    if (i > 40 && r.heroes[0].safe <= 0 && r.heroes[0].action.kind !== 'dash' &&
      r.foes.filter(f => Math.hypot(f.x - r.heroes[0].x, f.z - r.heroes[0].z) < 4).length >= 4) break
  }
  snap(r, 3)
  return canvas.toDataURL()
}
