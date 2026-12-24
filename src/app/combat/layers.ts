import type { Cue } from './cues'

/** One plain source with one simple shape. A sound is a few of these at once, written as numbers so that making it can wait. */
export type Layer = {
  /** `grit` is noise in coarse steps, like an old console's. For it, `from` and `to` are steps a second. */
  make: OscillatorType | 'noise' | 'grit'
  from: number
  to?: number
  /** Seconds to get from one to the other. As long as the layer lasts, if left out. */
  glide?: number
  /** For noise: which part of it is heard, around `from`. For a tone: a lowpass at this many times its pitch. */
  band?: BiquadFilterType
  q?: number
  dull?: number
  level: number
  after?: number
  attack?: number
  hold?: number
  /** Seconds to fall to about a third. */
  fall: number
  /** Kept out of the distortion the rest goes through. */
  clean?: boolean
}
/** `heat` is how hard the layers are pushed into distortion together. */
export type Voice = { heat: number; layers: Layer[] }

/** Something solid struck. `note` is the pitch of its body, `edge` how sharp it starts, `rubble` how much falls off afterwards. */
export type Blow = { weight: number; note: number; edge: number; rubble: number }
/** Something big enough to shake the floor. `size` stretches it. */
export type Boom = { note: number; size: number; edge: number }
/** Something moving fast. It is loudest `crest` seconds in, which is where whatever it leads to happens. */
export type Air = { from: number; to: number; crest: number; tail: number }
export type Shot = { note: number; weight: number }
export type Metal = { notes: number[]; weight: number; ring: number }
/** A machine's voice. */
export type Cry = { from: number; to: number; length: number; rough: number }

/** One way for combat to sound: how it makes each kind of noise, and the place it is heard in. */
export type Kit = {
  /** Samples a second its sounds are made at. Fewer is coarser. */
  rate: number
  /** Steps of loudness, for a crushed sound. */
  steps?: number
  /** What answers each blow. `shape` is how loud it still is, from its start at 0 to its end at 1. */
  room: { seconds: number; shape: (t: number) => number; dark: number; send: number }
  /** Matches the three in loudness, by `pnpm sounds`. */
  level: number
  /** How far the drone falls under the heaviest blow, from 0 to 1. */
  dip: number
  blow(o: Blow): Voice
  boom(o: Boom): Voice
  air(o: Air): Voice
  shot(o: Shot): Voice
  metal(o: Metal): Voice
  cry(o: Cry): Voice
}

/** Where one sound lies on the tape. */
export type Take = { at: number; length: number }
export type Tape = { sound: AudioBuffer; takes: Map<string, Take[]> }

const lengthOf = ({ after = 0, attack = 0.001, hold = 0, fall }: Layer) => after + attack + hold + fall * 6.5

const curve = (f: (x: number) => number) => Float32Array.from({ length: 2049 }, (_, i) => f(i / 1024 - 1))
/** Bends more one way than the other, which adds the overtones that let a small speaker suggest a low note. */
const bend = (heat: number) => curve((x) => (Math.tanh(heat * x * 1.6 + 0.35) - Math.tanh(0.35)) * 0.72)

/**
 * Plays every sound once, end to end, onto one tape. The browser does it away from the page's own thread, and faster than it
 * could be heard. In a fight a sound is then a stretch of the tape, however many layers went into it.
 */
export async function record(kit: Kit, cues: Record<string, Cue>): Promise<Tape> {
  const takes = new Map<string, Take[]>()
  const jobs: { at: number; vary: number; after: number; voice: Voice }[] = []
  let end = 0
  for (const [id, cue] of Object.entries(cues)) takes.set(id, Array.from({ length: cue.takes ?? 2 }, () => {
    const parts = cue.parts(kit)
    const length = Math.max(...parts.flatMap(([voice, after = 0]) => voice.layers.map((l) => after + lengthOf(l))))
    const at = end
    const vary = 0.96 + Math.random() * 0.08
    for (const [voice, after = 0] of parts) jobs.push({ at, vary, after, voice })
    end += length + 0.03
    return { at, length }
  }))

  const c = new OfflineAudioContext(1, Math.ceil(end * kit.rate), kit.rate)
  const loop = (value: () => number) => {
    const b = c.createBuffer(1, kit.rate, kit.rate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = value()
    return b
  }
  const white = loop(() => Math.random() * 2 - 1)
  const coarse = loop(() => (Math.random() < 0.5 ? -1 : 1))
  const out = c.createWaveShaper()
  if (kit.steps) out.curve = curve((x) => Math.round(x * kit.steps!) / kit.steps!)
  // Uneven distortion leaves a constant push behind, which would click.
  const level = c.createBiquadFilter()
  level.type = 'highpass'
  level.frequency.value = 28
  out.connect(level).connect(c.destination)
  const curves = new Map<number, Float32Array<ArrayBuffer>>()

  for (const { at, vary, after, voice } of jobs) {
    const hot = c.createWaveShaper()
    if (!curves.has(voice.heat)) curves.set(voice.heat, bend(voice.heat))
    hot.curve = curves.get(voice.heat)!
    hot.connect(out)
    for (const l of voice.layers) {
      const t = at + after + (l.after ?? 0)
      const { attack = 0.001, hold = 0, from, to = from } = l
      const stop = t + attack + hold + l.fall * 6.5
      const glide = l.glide ?? stop - t
      const move = (p: AudioParam, k: number) => {
        p.setValueAtTime(from * k, t)
        if (to !== from) p.exponentialRampToValueAtTime(to * k, t + glide)
      }
      const g = c.createGain()
      g.gain.setValueAtTime(0, t)
      // Slow starts swell, so that most of the sound sits at the crest.
      if (attack > 0.02) { g.gain.setValueAtTime(l.level * 0.03, t); g.gain.exponentialRampToValueAtTime(l.level, t + attack) }
      else g.gain.linearRampToValueAtTime(l.level, t + attack)
      g.gain.setTargetAtTime(0, t + attack + hold, l.fall)
      g.connect(l.clean ? out : hot)
      let s: AudioScheduledSourceNode
      if (l.make === 'noise' || l.make === 'grit') {
        const n = c.createBufferSource()
        n.buffer = l.make === 'grit' ? coarse : white
        n.loop = true
        if (l.make === 'grit') { move(n.playbackRate, vary / kit.rate); n.connect(g) }
        else {
          const f = c.createBiquadFilter()
          f.type = l.band ?? 'bandpass'
          f.Q.value = l.q ?? 0.8
          move(f.frequency, vary)
          n.connect(f).connect(g)
        }
        n.start(t, Math.random())
        s = n
      } else {
        const o = c.createOscillator()
        o.type = l.make
        move(o.frequency, vary)
        if (l.dull) {
          const f = c.createBiquadFilter()
          f.frequency.value = Math.max(from, to) * l.dull
          o.connect(f).connect(g)
        } else o.connect(g)
        o.start(t)
        s = o
      }
      s.stop(stop)
    }
  }
  return { sound: await c.startRendering(), takes }
}
