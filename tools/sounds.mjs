// Renders the game's sounds to files and measures them, because nobody can listen on this machine. Needs no build.
// Usage: pnpm sounds table [now,layered,a,b,c]        every blow alone: peak, punch, where its energy is, how it starts and rings
//        pnpm sounds crowd [now,layered,...]  forty busy seconds: clipping, whether warnings can be heard, and what it costs
//        pnpm sounds layers [folder ffmpeg [only]]   every weapon on every material: level, where its energy is, and whether its layers line up.
//                                             With a folder, also three blows of each as an mp3 in both kinds of place, all at one volume
//        pnpm sounds boss                     the same for the Doorkeeper's second stage, shockwaves among its warnings
//        pnpm sounds stag [seeds]             the same for each half of the Iron Stag's fight, with and without the rest of what it does
//        pnpm sounds finds                    how loud each find is as it lands and as it is taken, and twenty and sixty of them at once
//        pnpm sounds works                    the same for a crowd of everyone from the Overgrown Works
//        pnpm sounds spells [ids [seeds]]     the same crowd with each spell, with and without what the spell sounds like
//        pnpm sounds warnings                how loud each enemy's warning is, and which other one is most like it
//        pnpm sounds places [folder ffmpeg]  how loud each place is while nothing happens, with and without its ambience
//        pnpm sounds fight <folder> [ffmpeg]  one fight as combat-now.wav and so on, equally loud, and as films if given an ffmpeg with x264
import { execFileSync, spawn } from 'node:child_process'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build } from 'vite'

const [what = 'table', ...words] = process.argv.slice(2)
// Everyone's browser tools wait for this one, so it never keeps them for longer than this. The longest thing it does takes under two minutes.
setTimeout(() => { console.error('Gave up after five minutes'); process.exit(1) }, 300_000).unref()
const ALL = ['now', 'layered', 'a', 'b', 'c']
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

const clear = (o) => `${n(o.loud, 1)} LUFS, peak ${n(o.peak, 1)} dB, ${o.clipped} samples clipped, ${n(o.low * 100)}% below 90 Hz, ${n(o.body * 100)}% in 90 to 300 | ${o.warns} warnings, standing out by ${n(o.middle, 1)} dB in the middle case, ${o.buried} buried`
if (what === 'boss') console.log(clear(await (await open()).evaluate(() => sounds.bossClarity())))
// A page for each, because silencing is for good.
if (what === 'stag') await Promise.all([1, 2].flatMap((half) => (words[0]?.split(',').map(Number) ?? [4, 5]).map(async (seed) => {
  const { all, without } = await (await open()).evaluate(([half, seed]) => sounds.stagClarity(half, seed), [half, seed])
  console.log(`half ${half}, fight ${seed}: ${clear(all)}\n   only its warnings: ${clear(without)}`)
})))
if (what === 'finds') for (const { what: of, clipped, lands, comes, over } of await (await open()).evaluate(() => sounds.foundLevels()))
  console.log(of.padEnd(13), `landing ${n(lands.punch, 1)} LUFS, peak ${n(lands.peak, 1)} dB`, comes ? `| coming in over ${n(over, 2)} s: ${n(comes.punch, 1)} LUFS, peak ${n(comes.peak, 1)} dB` : '', clipped ? `(${clipped} samples clipped)` : '')
if (what === 'works') console.log(clear(await (await open()).evaluate(() => sounds.worksClarity())))

// A page for each fight, because silencing a spell is for good.
if (what === 'spells') for (const seed of words[1]?.split(',').map(Number) ?? [6, 7]) await Promise.all((words[0]?.split(',') ?? ['lash', 'gyre', 'cinder']).map(async (id) => {
  const page = await open()
  const { count, all, without } = await page.evaluate(([id, seed]) => sounds.spellClarity(id, seed), [id, seed])
  await page.close()
  console.log(`${id}, cast ${count} times: ${clear(all)}\n   without it: ${clear(without)}`)
}))

if (what === 'crowd') {
  const alone = await open()
  const ids = words[0]?.split(',') ?? ALL
  for (const id of ids.filter((id) => id !== 'now')) { const b = await alone.evaluate((id) => sounds.bake(id), id); console.log(`${id}: made ${b.seconds.toFixed(0)} s of sound in ${b.all.toFixed(0)} ms, holding the page up for ${b.worst.toFixed(0)} ms at most`) }
  // What it costs is timed one kit at a time, and the rest is measured on a page each.
  const costs = []
  for (const id of ids) costs.push(await alone.evaluate((id) => sounds.cost(id), id))
  await Promise.all(ids.map(async (id, i) => {
    const o = await (await open()).evaluate((id) => sounds.clarity(id), id)
    const c = costs[i]
    console.log(`${id}: ${clear(o)} | page ${c.mean.toFixed(2)} ms a call, p95 ${c.p95.toFixed(2)}, worst ${c.top.toFixed(2)} | audio thread ${c.load.toFixed(1)}%`)
  }))
}

if (what === 'warnings') {
  const all = await (await open()).evaluate(() => sounds.warnings())
  console.log('warning'.padEnd(20), ' punch  small | most like')
  for (const { by, punch, small, like, much } of all) console.log(by.padEnd(20), n(punch, 1), n(small, 1), '|', like.padEnd(18), n(much, 2))
}

/** The two ears as a wav file. */
function wavOf(data) {
  const head = Buffer.alloc(44)
  head.write('RIFF'); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22)
  head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40)
  return Buffer.concat([head, data])
}

if (what === 'layers') {
  const page = await open()
  const [folder, ffmpeg, only] = words
  if (folder) {
    await mkdir(folder, { recursive: true })
    for (const place of ['open', 'deep']) {
      const clips = await page.evaluate(([place, only]) => sounds.layerClips(place, 1.3, only), [place, only])
      for (const { by, what, data } of clips) execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', join(folder, `${place}-${by}-${what}.mp3`)], { input: wavOf(Buffer.from(data, 'base64')) })
      console.log(`${place}: ${clips.length} clips, loudest peak ${Math.max(...clips.map((c) => 20 * Math.log10(c.peak))).toFixed(1)} dB`)
    }
  } else {
    const tables = await Promise.all(['open', 'deep'].map(async (place) => ({ place, ...(await (await open()).evaluate((place) => sounds.layerTable(place), place)) })))
    for (const { place, clipped, rows } of tables) {
      console.log(`\n${place.toUpperCase()}`.padEnd(26), ' peak  punch |  <80  -250  -600 -1200 -4000 4000+ % | rise thick  ring after | small  lost', clipped ? `(${clipped} samples clipped)` : '')
      for (const m of rows) console.log(`${m.by} ${m.what}`.padEnd(25), n(m.peak, 1), n(m.punch, 1), '|', m.parts.map((p) => n(p * 100, 0, 5)).join(' '), '  |', n(m.rise, 0, 4), n(m.thick, 0, 5), n(m.ring, 0, 5), n(m.after, 0, 5), '|', n(m.laptop, 1, 5), n(m.lost, 1, 5))
    }
    console.log('\nMilliseconds from the start of each take to its blow')
    for (const { id, ms } of await page.evaluate(() => sounds.onsets())) console.log(id.padEnd(14), ms.map((v) => n(v, 1)).join(' '))
  }
}

if (what === 'places') {
  const [folder, ffmpeg] = words
  if (folder) await mkdir(folder, { recursive: true })
  await Promise.all(['open', 'deep', 'camp', 'forest', 'belly'].map(async (place) => {
    // Turned up in the files, by as much for every one of them.
    for (const { name, loud, small, data } of await (await open()).evaluate(([place, gain]) => sounds.quiet(place, gain), [place, folder ? 2 : 0])) {
      console.log(`${place} ${name}`.padEnd(12), n(loud, 1), 'LUFS, on a small speaker', n(small, 1))
      if (folder) execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '128k', join(folder, `${place}-quiet-${name}.mp3`)], { input: wavOf(Buffer.from(data, 'base64')) })
    }
  }))
}

if (what === 'fight') {
  const page = await open()
  const [folder = '.', ffmpeg] = words
  await mkdir(folder, { recursive: true })
  const silent = join(folder, 'combat-silent.mp4')
  const run = (extra) => { const p = spawn(ffmpeg, ['-v', 'error', '-y', ...extra], { stdio: ['pipe', 'inherit', 'inherit'] }); return { p, done: new Promise((ok) => p.once('close', ok)) } }
  const film = ffmpeg && run(['-f', 'mjpeg', '-r', '60', '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-preset', 'fast', silent])
  await page.exposeFunction('take', async (jpg) => { if (!film.p.stdin.write(Buffer.from(jpg.split(',')[1], 'base64'))) await new Promise((go) => film.p.stdin.once('drain', go)) })
  const { script, seconds } = await page.evaluate((films) => sounds.fight(document.querySelector('canvas'), films ? (c) => take(c.toDataURL('image/jpeg', 0.92)) : undefined), !!film)
  if (film) { film.p.stdin.end(); await film.done }
  const said = (e) => [e.type, e.weapon ?? e.gun ?? e.blow ?? e.foe].filter(Boolean).join('-')
  for (const s of script) { const names = s.events.map(said).filter((k) => !/^(land|sweep)/.test(k)); if (names.length) console.log(s.t.toFixed(2), [...new Set(names)].map((k) => { const n = names.filter((o) => o === k).length; return n > 1 ? `${k} x${n}` : k }).join(', ')) }
  const mixes = await page.evaluate(async ([ids, script, seconds]) => {
    const all = []
    for (const id of ids) { const { left, right } = await sounds.render(id, script, seconds); all.push({ id, ch: [left, right], loud: sounds.loudness([left, right]), peak: sounds.peakOf([left, right]), small: sounds.loudness([sounds.laptop(left), sounds.laptop(right)]) }) }
    // As loud as all can be at once without any of them clipping.
    const target = Math.min(...all.map((m) => m.loud - 20 * Math.log10(m.peak) - 0.8))
    return all.map((m) => { const gain = 10 ** ((target - m.loud) / 20); return { id: m.id, loud: m.loud, peak: m.peak, small: m.small, target, gain, data: sounds.pack(m.ch, gain) } })
  }, [ALL, script, seconds])
  for (const m of mixes) {
    const wav = join(folder, `combat-${m.id}.wav`)
    await writeFile(wav, wavOf(Buffer.from(m.data, 'base64')))
    console.log(`${m.id}: in the game ${m.loud.toFixed(1)} LUFS, peak ${(20 * Math.log10(m.peak)).toFixed(1)} dB, on a small speaker ${m.small.toFixed(1)} LUFS. Saved at ${m.target.toFixed(1)} LUFS, peak ${(20 * Math.log10(m.peak * m.gain)).toFixed(1)} dB`)
    if (ffmpeg) await run(['-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', join(folder, `combat-${m.id}.mp4`)]).done
  }
}
await browser.close()
