// Pictures of the Cold Foundry, the sketch chosen for the third region, in the game's own renderer. Usage: node tools/region2.mjs <folder> [c ...] [set=hound] [moment=0.5] [film=path/to/ffmpeg]
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const [out, ...words] = process.argv.slice(2)
await mkdir(out, { recursive: true })
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const exe = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const server = await createServer({ configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } })
await server.listen()
const browser = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--use-angle=gl-egl'] })
const word = (name, or) => words.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1) ?? or
const ids = words.filter((w) => /^(c|crypt|reliquary|wilds)$/.test(w))
await Promise.all((ids.length ? ids : ['c']).map(async (id) => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  page.setDefaultTimeout(60_000)
  page.on('pageerror', (e) => console.log(id, 'ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log(id, 'ERROR', m.text().slice(0, 900)))
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/tools/region2.html`)
  await page.waitForFunction('window.sketch')
  const set = word('set', 'hound')
  if (word('film')) {
    await page.setViewportSize({ width: 960, height: 540 })
    await page.evaluate((o) => sketch.begin(o), { id, set })
    const ff = spawn(word('film'), ['-v', 'error', '-y', '-f', 'mjpeg', '-r', '30', '-i', '-', '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-b:v', '3600k', '-maxrate', '4200k', '-bufsize', '4M', '-preset', 'slow', '-movflags', '+faststart', join(out, `region2-${id}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] })
    for (let i = 0; i < 168; i++) if (!ff.stdin.write(Buffer.from((await page.evaluate(() => sketch.frame())).split(',')[1], 'base64'))) await once(ff.stdin, 'drain')
    ff.stdin.end()
    await once(ff, 'close')
    return
  }
  const url = await page.evaluate((o) => sketch.show(o), { id, set, marks: words.includes('marks'), moment: Number(word('moment', 0.5)) })
  await writeFile(join(out, `${id}-${words.includes('marks') ? 'marks' : set}.png`), Buffer.from(url.split(',')[1], 'base64'))
}))
await browser.close()
await server.close()
