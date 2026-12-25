// Builds the tape of recordings that layered combat plays from: src/app/combat/layered/tape.mp3, and tape.json that says what lies where.
// Also the quiet beds under everything, one for each kind of place: src/app/ambience/open.mp3, deep.mp3 and camp.mp3.
// Usage: pnpm tape <ffmpeg> [folder for a wav of each take]
// The recordings are not in the repo. They are looked for in ~/.local/share/husk, and src/app/combat/layered/SOURCES.md says where each came from.
// A take is a list of layers that all start at one instant. A layer is [file, options]:
//   rate   speed, so 0.8 is deeper and slower. A pair glides from one to the other
//                                                   db     loudness beside the other layers
//   from   seconds in to look for the blow          len    seconds to keep, and fade is how long it takes to die at the end of them
//   hp, lp nothing below, nothing above, in hertz   cut    [hertz, dB, width] turns one region up or down
//   drive  how hard it is pushed, which thickens    ms     later than the instant by this much
//   voice  keeps the whole of a sound that swells, from where it can first be heard
//   (a whole sound with loop: seconds goes round, and that long of its end is laid under its start)
//   grow   how loud it is at its start beside its end, for what builds up to something. bend above 1 keeps most of that for the end
// The file 'tone' is a plain note like the ones finds have always had: hz is its pitch, and a pair glides.
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { BEDS, RECIPES } from './tape-recipes.mjs'
import { HOME } from './server.mjs'

const [ffmpeg, folder] = process.argv.slice(2)
if (!ffmpeg) throw new Error('Say where ffmpeg is')
const R = 44100
const OUT = 'src/app/combat/layered'
/** The same randomness every time, so that the same recipes give the same tape. */
let seed = 7
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

/** A plain note, struck and left to die, exactly as sound.ts makes the ones it plays by itself. */
function tone({ hz, len = 0.3, wave = 'triangle' }) {
  const [a, b] = [hz].flat().length > 1 ? hz : [hz, hz]
  const n = Math.round(len * R)
  let turn = 0
  return Float32Array.from({ length: n }, (_, i) => {
    turn = (turn + (a * (b / a) ** (i / n)) / R) % 1
    const v = wave === 'sine' ? Math.sin(2 * Math.PI * turn) : wave === 'sawtooth' ? turn * 2 - 1 : 4 * Math.abs(turn - 0.5) - 1
    return v * (i < 0.004 * R ? i / (0.004 * R) : 1e-4 ** (i / n))
  })
}
const files = new Map()
function load(f) {
  if (!files.has(f)) {
    const b = execFileSync(ffmpeg, ['-v', 'error', '-i', join(HOME, f), '-ac', '1', '-ar', String(R), '-f', 'f32le', '-'], { maxBuffer: 1e9 })
    files.set(f, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))))
  }
  return files.get(f)
}
/** One of the standard second-order filters. */
export function filter(x, type, f, db = 0, q = Math.SQRT1_2) {
  const w = (2 * Math.PI * f) / R, k = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40)
  const [b, a] = { hp: [[(1 + k) / 2, -(1 + k), (1 + k) / 2], [1 + al, -2 * k, 1 - al]], lp: [[(1 - k) / 2, 1 - k, (1 - k) / 2], [1 + al, -2 * k, 1 - al]], bell: [[1 + al * A, -2 * k, 1 - al * A], [1 + al / A, -2 * k, 1 - al / A]] }[type]
  let [x1, x2, y1, y2] = [0, 0, 0, 0]
  return x.map((v) => { const y = (b[0] * v + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0]; x2 = x1; x1 = v; y2 = y1; y1 = y; return y })
}
const top = (x) => { let p = 0, at = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > p) { p = Math.abs(x[i]); at = i } return [p, at] }
/** The loudest 50 ms, weighted roughly as an ear would, in dB. */
function punch(x) {
  const w = filter(filter(x, 'hp', 90), 'bell', 3000, 4, 0.7)
  const n = R / 20
  let sum = 0, best = 0
  for (let i = 0; i < w.length; i++) { sum += w[i] ** 2 - (i >= n ? w[i - n] ** 2 : 0); best = Math.max(best, sum) }
  return 10 * Math.log10(best / n)
}

/** Where something is loudest over 10 ms, so that one stray wave does not count. */
function swell(x) {
  let best = 0, at = 0
  for (let k = 0; k + 441 < x.length; k += 110) { let e = 0; for (let j = 0; j < 441; j++) e += x[k + j] ** 2; if (e > best) { best = e; at = k + 220 } }
  return at
}
/** A layer, cut so that it starts where its blow does. */
function layer([f, o = {}], crest) {
  const { rate = 1, from = 0, len = 9, fade = 0.08, hp, lp, cut, drive, db = 0, ms = 0, soft, voice, grow = 1, bend = 1 } = o
  const [slow, fast] = [rate].flat().length > 1 ? rate : [rate, rate]
  if (f === 'tone') { const x = tone(o); return { at: Math.round((ms / 1000) * R), x: x.map((v) => v * 10 ** (db / 20)) } }
  const s = load(f)
  // The blow is the loudest thing in reach. It starts where the sound around it first gets to a tenth of that.
  let a = Math.round(from * R)
  if (voice) {
    const [p] = top(s.subarray(a, a + Math.round(len * R)))
    while (Math.abs(s[a]) < p * 0.06) a++
  } else if (!soft) {
    const [p, at] = top(s.subarray(a, a + Math.round(0.6 * R)))
    let on = Math.max(0, at - Math.round(0.03 * R))
    while (on < at && Math.abs(s[a + on]) < p * 0.12) on++
    a = Math.max(0, a + on - 30)
  }
  const mean = (slow + fast) / 2
  const n = Math.floor(Math.min(s.length - a - 2, len * mean * R) / mean)
  let x = Float32Array.from({ length: n }, (_, i) => { const p = a + i * (slow + ((fast - slow) * i) / n / 2), k = p | 0; return s[k] + (s[k + 1] - s[k]) * (p - k) })
  if (hp) x = filter(x, 'hp', hp)
  if (lp) x = filter(filter(x, 'lp', lp), 'lp', lp)
  for (const [f, db, q] of cut ? (Array.isArray(cut[0]) ? cut : [cut]) : []) x = filter(x, 'bell', f, db, q)
  const [p] = top(x)
  x = x.map((v) => v / p)
  if (drive) x = x.map((v) => Math.tanh(v * drive) / Math.tanh(drive))
  const g = 10 ** (db / 20), end = fade * R
  const peak = soft ? swell(x) : 0
  const lead = soft ? Math.round(crest * R) - peak : 0
  // Wind has no edge, so what is heard of it rises all the way to its loudest moment.
  const rise = soft ? Math.max(400, Math.min(peak, crest * R) * 0.8) : voice ? 400 : 30
  const begin = Math.max(0, -lead)
  return { at: lead + Math.round((ms / 1000) * R), x: x.map((v, i) => v * g * (grow + (1 - grow) * (i / n) ** bend) * Math.min(1, Math.max(0, i + 1 - begin) / rise, (n - i) / end)) }
}
/** Layers together, pushed into each other a little and made as loud as every other take. */
function take(layers, { len = 9, drive = 1.4, crest, loop }) {
  const parts = layers.map((l) => layer(l, crest))
  const n = Math.min(Math.round(len * R), Math.max(...parts.map(({ at, x }) => at + x.length)))
  let y = new Float32Array(n)
  for (const { at, x } of parts) for (let i = Math.max(0, -at); i < x.length && at + i < n; i++) y[at + i] += x[i]
  y = filter(y, 'hp', 40)
  const [p] = top(y)
  y = y.map((v, i) => (Math.tanh((v / p) * drive) / Math.tanh(drive)) * (loop ? 1 : Math.min(1, (n - i) / (0.05 * R))))
  if (loop) {
    // Notes that ring together beat, and something held should not seem to come and go. What is left of it is a breath.
    const w = Math.round(0.06 * R), sums = new Float64Array(n + 1)
    for (let i = 0; i < n; i++) sums[i + 1] = sums[i] + y[i] ** 2
    y = y.map((v, i) => { const [a, b] = [Math.max(0, i - w), Math.min(n, i + w)]; return v * ((sums[b] - sums[a]) / (b - a) + 1e-9) ** -0.42 })
    // Its end fades out under its start, so going round is never heard. It is as long as makes the two move together, or a note would sag there.
    const over = Math.round(loop * R)
    let body = 0, best = -Infinity
    for (let b = n - over - 400; b <= n - over; b++) { let c = 0; for (let i = 0; i < over; i += 7) c += y[i] * y[b + i]; if (c > best) { best = c; body = b } }
    y = Float32Array.from({ length: body }, (_, i) => (i < over ? (y[i] * i + y[body + i] * (over - i)) / over : y[i]))
  }
  const gain = 10 ** ((-16 - punch(y)) / 20)
  const [q] = top(y)
  return y.map((v) => v * Math.min(gain, 0.95 / q))
}
/** An echo: what comes back from a place, for one ear. Returns off things some way away, then a wash that darkens as it dies. */
function echo({ seconds, returns, wash, bright, dull, after }) {
  const n = Math.round(seconds * R)
  const y = new Float32Array(n)
  let low = 0
  for (let i = Math.round(after * R); i < n; i++) {
    const t = i / R - after
    const f = dull + (bright - dull) * Math.exp(-t / (wash * 0.35))
    low += (1 - Math.exp((-2 * Math.PI * f) / R)) * (random() * 2 - 1 - low)
    // Swells for an instant, because nothing big answers all at once.
    y[i] = low * Math.sqrt(R / 4 / f) * Math.exp(-t / wash) * Math.min(1, t / 0.02)
  }
  for (const [at, loud, spread] of returns) {
    const from = Math.round(at * (0.94 + random() * 0.12) * R)
    let l = 0
    for (let i = 0; i < spread * 6 * R && from + i < n; i++) { l += 0.35 * (random() * 2 - 1 - l); y[from + i] += l * loud * 3 * Math.min(1, i / (spread * R)) * Math.exp(-i / (spread * R)) }
  }
  const [p] = top(y)
  return y.map((v, i) => (v / p) * 0.6 * Math.min(1, (n - i) / (0.1 * R)))
}

/** A bed: a stretch with no start and no end. Its layers are as loud as their db says on average, because nothing in them is a blow. calm holds back what stands out, to that many times the average, and breathes is how many seconds one breath of it takes, which has to go into the loop a whole number of times. */
function bed({ layers, loud }) {
  const n = LOOP.seconds * R, over = 3 * R
  const y = new Float32Array(n)
  for (const [f, { from = 0, rate = 1, hp = 40, lp = 16000, cut = [], db = 0, calm, breathes }] of layers) {
    const s = load(f), a = Math.round(from * R)
    if (a + (n + over) * rate + 2 > s.length) throw new Error(`${f} is too short from ${from}`)
    let x = Float32Array.from({ length: n + over }, (_, i) => { const p = a + i * rate, k = p | 0; return s[k] + (s[k + 1] - s[k]) * (p - k) })
    x = filter(filter(filter(filter(x, 'hp', hp), 'hp', hp), 'lp', lp), 'lp', lp)
    for (const [f, db, q] of cut) x = filter(x, 'bell', f, db, q)
    if (breathes) x = x.map((v, i) => v * (0.12 + 0.88 * Math.sin((Math.PI * i) / R / breathes) ** 4))
    const mean = () => Math.sqrt(x.reduce((t, v) => t + v * v, 0) / x.length)
    if (calm) { const most = mean() * calm; x = x.map((v) => Math.tanh(v / most) * most) }
    const g = 10 ** (db / 20) / mean()
    // What comes after the end fades out under the start, so going round is never heard.
    for (let i = 0; i < n; i++) { const t = Math.min(1, i / over) * Math.PI / 2; y[i] += g * (i < over ? x[i] * Math.sin(t) + x[n + i] * Math.cos(t) : x[i]) }
  }
  const g = 10 ** (loud / 20) / Math.sqrt(y.reduce((t, v) => t + v * v, 0) / n)
  if (top(y)[0] * g > 0.95) throw new Error('A bed is too loud')
  return y.map((v) => v * g)
}
/** Must match src/app/ambience/index.ts. A little of the end comes before the start and the other way round, so a browser that starts an mp3 late still goes round exactly. */
const LOOP = { seconds: 24, spare: 0.3 }

const CLICK = 0.05
const parts = [new Float32Array(Math.round(0.25 * R))]
parts[0][Math.round(CLICK * R)] = 0.95
let end = parts[0].length
const takes = {}
for (const [id, { takes: list, echo: place, ...rest }] of Object.entries(RECIPES)) {
  takes[id] = []
  for (const [i, one] of (list ?? [0, 1]).entries()) {
    const x = place ? echo(place) : take(one, rest)
    if (x.some(Number.isNaN)) throw new Error(`${id} ${i + 1} came out broken`)
    takes[id].push([end / R, x.length / R, ...(rest.crest ? [swell(x) / R] : [])].map((v) => Math.round(v * 1e5) / 1e5))
    // Room between them, because an mp3 smears a little to either side.
    // What goes round has a little of its end before it and of its start after it, so that the smear is of itself.
    const gap = Math.round(0.05 * R)
    if (rest.loop) parts.at(-1).set(x.subarray(-gap))
    parts.push(x, new Float32Array(gap))
    if (rest.loop) parts.at(-1).set(x.subarray(0, gap))
    end += x.length + Math.round(0.05 * R)
    if (folder) { await mkdir(folder, { recursive: true }); execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', join(folder, `${id}-${i + 1}.wav`)], { input: Buffer.from(x.buffer) }) }
  }
}
const all = new Float32Array(end)
let at = 0
for (const p of parts) { all.set(p, at); at += p.length }
execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', join(OUT, 'tape.mp3')], { input: Buffer.from(all.buffer) })
await writeFile(join(OUT, 'tape.json'), `{\n  "click": ${CLICK},\n  "takes": {\n${Object.entries(takes).map(([id, t]) => `    "${id}": ${JSON.stringify(t)}`).join(',\n')}\n  }\n}\n`)
console.log(`${Object.keys(takes).length} layers, ${Object.values(takes).flat().length} takes, ${(end / R).toFixed(1)} s, from ${files.size} recordings`)
for (const [id, recipe] of Object.entries(BEDS)) {
  const x = bed(recipe), spare = LOOP.spare * R
  const y = Float32Array.from({ length: x.length + 2 * spare }, (_, i) => x[(i - spare + x.length) % x.length])
  execFileSync(ffmpeg, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(R), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', `src/app/ambience/${id}.mp3`], { input: Buffer.from(y.buffer) })
  console.log(`The bed for ${id} is ${LOOP.seconds} s`)
}
