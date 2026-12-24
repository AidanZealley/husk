// Renders the game's sounds to files and measures them, because nobody can listen on this machine. Needs no build.
// Usage: pnpm sounds table [now,a,b,c]        every blow alone: peak, punch, where its energy is, how it starts and rings
//        pnpm sounds crowd                    twenty busy seconds: clipping, whether warnings can be heard, and what it costs
//        pnpm sounds fight <folder> [ffmpeg]  one fight as combat-now.wav and so on, equally loud, and as films if given an ffmpeg with x264
import { spawn } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [what = 'table', ...words] = process.argv.slice(2)
const ALL = ['now', 'a', 'b', 'c']
const cache = join(homedir(), '.cache/ms-playwright')
const shell = (await readdir(cache)).filter((d) => d.startsWith('chromium_headless_shell')).sort().at(-1)
const dir = join(cache, shell, 'chrome-headless-shell-linux64')
const executablePath = join(dir, (await readdir(dir)).find((f) => /^(chrome-)?headless[-_]shell$/.test(f)))
const [{ output }] = await build({ configFile: false, logLevel: 'error', build: { write: false, minify: false, lib: { entry: 'tools/sounds.js', name: 'sounds', formats: ['iife'] } } })
const args = ['--ignore-gpu-blocklist', '--use-angle=gl-egl']
if (words.includes('jitless')) args.push('--js-flags=--jitless')
const browser = await chromium.launch({ executablePath, args })
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(120_000)
  page.on('pageerror', (e) => console.error('ERROR', e.message))
  page.on('console', (m) => { if (['error', 'log'].includes(m.type())) console.log(m.text().slice(0, 600)) })
  await page.route('http://localhost/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas></canvas>' }))
  await page.goto('http://localhost/')
  await page.addScriptTag({ content: output[0].code })
  return page
}
const n = (v, d = 0, w = 6) => (Number.isFinite(v) ? v.toFixed(d) : '-').padStart(w)

if (what === 'table') {
  const at = { x: 0, z: 0, dx: 1, dz: 0, id: 1, facing: 0 }
  const hit = (blow, type = 'hit') => ({ ...at, type, foe: 'husk', blow })
  const SOUNDS = {
    'swing 1': [{ ...at, type: 'swing', weapon: 'sword', n: 0 }], 'heavy swing': [{ ...at, type: 'swing', weapon: 'heavy', n: 0 }], 'heavy sweep': [{ ...at, type: 'sweep', weapon: 'heavy', n: 0 }],
    cut: [hit('cut')], 'cut x3': Array(3).fill(hit('cut')), 'cut x8': Array(8).fill(hit('cut')), 'cut kills': [hit('cut', 'kill')], slam: [{ ...at, type: 'slam', size: 1 }], 'slam kills 5': [{ ...at, type: 'slam', size: 1 }, ...Array(5).fill(hit('slam', 'kill'))],
    heave: [hit('heave')], 'heave x8': Array(8).fill(hit('heave')), quake: [{ ...at, type: 'slam', size: 1.45 }], bolt: [hit('bolt')], pistol: [{ ...at, type: 'shot', gun: 'pistol' }], mortar: [{ ...at, type: 'shot', gun: 'mortar' }], blast: [{ ...at, type: 'blast', size: 2.4 }],
    block: [hit('cut', 'block')], break: [hit('slam', 'break')], 'brute hits': [{ ...at, type: 'strike', foe: 'brute' }], erupt: [{ ...at, type: 'erupt' }], step: [{ ...at, type: 'step' }], hurt: [{ ...at, type: 'hurt' }],
    'warn brute': [{ ...at, type: 'windup', foe: 'brute' }], 'warn husk': [{ ...at, type: 'windup', foe: 'husk' }],
  }
  // A page each, so that they are measured at the same time.
  const ids = (words[0] ?? ALL.join()).split(',')
  const tables = await Promise.all(ids.map(async (id) => (await open()).evaluate(([id, all]) => sounds.singles(id, all), [id, Object.values(SOUNDS)])))
  for (const [i, id] of ids.entries()) {
    console.log(`\n${id.toUpperCase()}`.padEnd(15), ' peak  punch  <90% 90-300% >2k%  rise  thick   ring  laptop  lost')
    for (const [j, name] of Object.keys(SOUNDS).entries()) {
      const m = tables[i][j]
      console.log(name.padEnd(13), n(m.peak, 1), n(m.punch, 1), n(m.low * 100), n(m.body * 100), n(m.top * 100, 0, 7), n(m.rise), n(m.thick), n(m.ring, 0, 7), n(m.laptop, 1, 7), n(m.lost, 1))
    }
  }
}

if (what === 'crowd') {
  const page = await open()
  for (const id of ['a', 'b', 'c']) { const b = await page.evaluate((id) => sounds.bake(id), id); console.log(`${id}: made ${b.seconds.toFixed(0)} s of sound in ${b.all.toFixed(0)} ms, ${b.page.toFixed(0)} ms of it on the page's own thread`) }
  const r = await page.evaluate(async (ids) => {
    const { script, seconds } = sounds.crowd()
    const most = Math.max(...script.map((s) => s.events.length))
    const warns = script.flatMap((s) => (s.events.some((e) => e.type === 'windup') ? [s.t] : []))
    const out = []
    for (const id of ids) {
      const full = await sounds.render(id, script, seconds, { timed: true })
      // The same fight with only its warnings, and with everything but, to see how far each warning stands out.
      const only = await sounds.render(id, script.map((s) => ({ ...s, events: s.events.filter((e) => e.type === 'windup') })), seconds, { drone: false })
      const rest = await sounds.render(id, script.map((s) => ({ ...s, events: s.events.filter((e) => e.type !== 'windup') })), seconds)
      const clipped = [full.left, full.right].reduce((k, d) => k + d.reduce((n, v) => n + (Math.abs(v) >= 0.999 ? 1 : 0), 0), 0)
      const clear = warns.map((t) => sounds.clear([only.left, only.right], [rest.left, rest.right], t))
      const ms = full.ms.sort((a, b) => a - b)
      const m = sounds.measure([full.left, full.right])
      out.push({ id, loud: sounds.loudness([full.left, full.right]), peak: m.peak, low: m.low, body: m.body, clipped, clear: clear.sort((a, b) => a - b), mean: ms.reduce((a, b) => a + b, 0) / ms.length, top: ms.at(-1), p95: ms[Math.floor(ms.length * 0.95)], load: full.took / seconds / 10, buried: clear.filter((d) => d < 0).length })
    }
    return { out, most, warns: warns.length }
  }, ALL)
  console.log(`most events in one frame ${r.most}, ${r.warns} moments with a warning`)
  for (const o of r.out) console.log(`${o.id}: ${n(o.loud, 1)} LUFS, peak ${n(o.peak, 1)} dB, ${o.clipped} samples clipped, ${n(o.low * 100)}% below 90 Hz, ${n(o.body * 100)}% in 90 to 300 | warnings stand out by ${n(o.clear[Math.floor(o.clear.length / 2)], 1)} dB in the middle case, ${o.buried} buried | page ${o.mean.toFixed(2)} ms a call, p95 ${o.p95.toFixed(2)}, worst ${o.top.toFixed(2)} | audio thread ${o.load.toFixed(1)}%`)
}

if (what === 'fight') {
  const page = await open()
  const [folder = '.', ffmpeg] = words
  await mkdir(folder, { recursive: true })
  const silent = join(folder, 'combat-silent.mp4')
  const run = (extra) => { const p = spawn(ffmpeg, ['-v', 'error', '-y', ...extra], { stdio: ['pipe', 'inherit', 'inherit'] }); return { p, done: new Promise((ok) => p.once('close', ok)) } }
  const film = ffmpeg && run(['-f', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'fast', silent])
  await page.exposeFunction('take', async (jpg) => { if (!film.p.stdin.write(Buffer.from(jpg.split(',')[1], 'base64'))) await new Promise((go) => film.p.stdin.once('drain', go)) })
  const { script, seconds } = await page.evaluate((films) => sounds.fight(document.querySelector('canvas'), films && ((c) => take(c.toDataURL('image/jpeg', 0.92)))), !!film)
  if (film) { film.p.stdin.end(); await film.done }
  const tally = {}
  for (const s of script) for (const e of s.events) { const k = e.blow ? `${e.type}-${e.blow}` : e.type; tally[k] = (tally[k] ?? 0) + 1 }
  console.log(JSON.stringify(tally))
  const mixes = await page.evaluate(async ([ids, script, seconds]) => {
    const all = []
    for (const id of ids) { const { left, right } = await sounds.render(id, script, seconds); all.push({ id, ch: [left, right], loud: sounds.loudness([left, right]), peak: sounds.peakOf([left, right]), small: sounds.loudness([sounds.laptop(left), sounds.laptop(right)]) }) }
    // As loud as all four can be at once without any of them clipping.
    const target = Math.min(...all.map((m) => m.loud - 20 * Math.log10(m.peak) - 0.8))
    return all.map((m) => { const gain = 10 ** ((target - m.loud) / 20); return { id: m.id, loud: m.loud, peak: m.peak, small: m.small, target, gain, data: sounds.pack(m.ch, gain) } })
  }, [ALL, script, seconds])
  for (const m of mixes) {
    const data = Buffer.from(m.data, 'base64')
    const head = Buffer.alloc(44)
    head.write('RIFF'); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22)
    head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40)
    const wav = join(folder, `combat-${m.id}.wav`)
    await writeFile(wav, Buffer.concat([head, data]))
    console.log(`${m.id}: in the game ${m.loud.toFixed(1)} LUFS, peak ${(20 * Math.log10(m.peak)).toFixed(1)} dB, on a small speaker ${m.small.toFixed(1)} LUFS. Saved at ${m.target.toFixed(1)} LUFS, peak ${(20 * Math.log10(m.peak * m.gain)).toFixed(1)} dB`)
    if (ffmpeg) await run(['-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', join(folder, `combat-${m.id}.mp4`)]).done
  }
}
await browser.close()
