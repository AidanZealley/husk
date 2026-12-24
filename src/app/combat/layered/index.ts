import type { Hall, Style, Take, Tapes } from '../style'
import { MIXES, notesOf } from './table'
import tape from './tape.json'
import file from './tape.mp3'

/** How much of each echo is heard. The echoes themselves are on the tape, one stretch for each ear. */
const ECHOES: Record<Hall, { send: number; dark: number }> = {
  open: { send: 0.22, dark: 5000 },
  deep: { send: 0.3, dark: 2600 },
}

/** Layers of real recordings, all on one tape that `pnpm tape` makes. */
export async function layered(ctx: BaseAudioContext): Promise<Style> {
  const got = await fetch(file)
  if (!got.ok) throw new Error(`No sounds: ${got.status}`)
  const sound = await ctx.decodeAudioData(await got.arrayBuffer())
  // Browsers differ in how much silence they leave at the start of an mp3. The tape opens with a click to measure it by.
  const off = click(sound) - tape.click
  const tapes: Tapes = new Map(Object.entries(tape.takes).map(([id, takes]) => [id, takes.map(([at, length, crest]): Take => ({ sound, at: at + off, length, crest }))]))
  const walls = (hall: Hall) => {
    const [left, right] = tapes.get(hall)!
    const b = ctx.createBuffer(2, Math.floor(left.length * sound.sampleRate), sound.sampleRate)
    for (const [ear, { at }] of [left, right].entries()) b.copyToChannel(sound.getChannelData(0).subarray(Math.round(at * sound.sampleRate)).subarray(0, b.length), ear)
    return b
  }
  const echoes = { open: walls('open'), deep: walls('deep') }
  return {
    mixes: MIXES, tapes, notes: notesOf, level: 2.2, warnings: 1, yields: 0.45, dip: 0.7,
    // Nothing of the swing is left once it has landed.
    hush: { to: 0, hold: 0.3 },
    echo: (hall) => ({ walls: echoes[hall], ...ECHOES[hall] }),
  }
}

/** Seconds to the loudest instant of the tape's first fifth of a second. */
function click(sound: AudioBuffer) {
  const d = sound.getChannelData(0).subarray(0, sound.sampleRate / 5)
  let at = 0
  for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > Math.abs(d[at])) at = i
  return at / sound.sampleRate
}
