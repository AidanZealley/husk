import type { Moment } from '../../render/crowd'
import type { Vec } from '../../sim/math'
import type { RunEvent } from '../../sim/run'
import { crunch } from './crunch'
import { CUES, cuesOf } from './cues'
import { huge } from './huge'
import { type Kit, record, type Tapes } from './layers'
import { thick } from './thick'

export const KITS = { a: thick, b: crunch, c: huge }
export type KitId = keyof typeof KITS

type Playing = { rank: number; until: number; source: AudioBufferSourceNode; gain: GainNode }
/** The most that may play at once. */
const CROWD = 16
/** Metres to the side of the hero at which a sound is as far over as it goes. */
const WIDE = 9

/** How far to the right of the hero something is, in -1 to 1. */
export const sideOf = (at: Vec, hero: Vec) => Math.max(-1, Math.min(1, (at.x - hero.x - at.z + hero.z) / Math.SQRT2 / WIDE))
/** Full in the middle of the fight, and quieter from there. */
const nearness = (at: Vec, hero: Vec) => 1 / (1 + (Math.max(0, Math.hypot(at.x - hero.x, at.z - hero.z) - 4) / 8) ** 2)

/** Rounds off whatever is too loud, so that combat never clips and leaves the drone and the warnings some room above it. */
export function roof(ctx: BaseAudioContext) {
  // The shape only covers -1 to 1, so the sound is made four times quieter on its way in.
  const into = ctx.createGain()
  into.gain.value = 1 / 4
  const bend = ctx.createWaveShaper()
  bend.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 4; return Math.abs(x) < 0.5 ? x : Math.sign(x) * (0.5 + 0.25 * Math.tanh((Math.abs(x) - 0.5) / 0.25)) })
  into.connect(bend)
  return { into, bend }
}

/** Plays combat from a kit's tapes. Each sound is three nodes, whatever went into making it. */
export class Combat {
  /** Swings, which a landing blow pushes aside, and everything else, which the room answers. */
  private air: GainNode
  private hard: GainNode
  private last = new Map<string, number>()
  private playing: Playing[] = []

  /** How much louder than it was a warning has to be, to stand out from this kit. */
  get warnings() {
    return this.kit.warnings
  }

  static async load(ctx: BaseAudioContext, kit: Kit, out: AudioNode, bed: AudioParam) {
    return new Combat(ctx, kit, await record(kit, CUES), out, bed)
  }

  /** `bed` is the loudness of the drone, which dips under heavy blows. */
  private constructor(private ctx: BaseAudioContext, private kit: Kit, private tapes: Tapes, out: AudioNode, private bed: AudioParam) {
    this.air = ctx.createGain()
    this.hard = ctx.createGain()
    // Only a pile-up reaches this. It lets the first instant through, because that is where the weight is.
    const squash = ctx.createDynamicsCompressor()
    squash.threshold.value = -1
    squash.knee.value = 6
    squash.ratio.value = 4
    squash.attack.value = 0.008
    squash.release.value = 0.12
    const level = ctx.createGain()
    level.gain.value = kit.level
    this.air.connect(squash)
    this.hard.connect(squash)
    this.room(squash)
    squash.connect(level).connect(out)
  }

  /** Lets the place answer whatever is hard. */
  private room(out: AudioNode) {
    const { ctx, kit: { room } } = this
    const n = Math.ceil(room.seconds * ctx.sampleRate)
    const walls = ctx.createBuffer(2, n, ctx.sampleRate)
    // A different echo in each ear is what makes it a place.
    for (const side of [0, 1]) {
      const d = walls.getChannelData(side)
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * room.shape(i / n)
    }
    const send = ctx.createGain()
    send.gain.value = room.send
    const dark = ctx.createBiquadFilter()
    dark.frequency.value = room.dark
    // Low notes left ringing in a hall are only mud.
    const lean = ctx.createBiquadFilter()
    lean.type = 'highpass'
    lean.frequency.value = 110
    const echo = ctx.createConvolver()
    echo.buffer = walls
    this.hard.connect(dark).connect(lean).connect(echo).connect(send).connect(out)
  }

  /** Plays what is combat's, and hands back the rest. */
  play(events: (RunEvent | Moment)[], hero: Vec) {
    const rest: typeof events = []
    const heard = new Map<string, Vec[]>()
    for (const e of events) {
      const cues = cuesOf(e)
      if (!cues) rest.push(e)
      for (const id of cues ?? []) if (id in CUES) heard.set(id, [...(heard.get(id) ?? []), e])
    }
    for (const [id, at] of heard) this.cue(id, at, hero)
    return rest
  }

  /** One cue for everyone it happened to in this instant. */
  private cue(id: string, at: Vec[], hero: Vec) {
    const { gain, dip, many, air } = CUES[id]
    const t = this.ctx.currentTime
    const gap = t - (this.last.get(id) ?? -1)
    if (gap < 0.028) return
    this.last.set(id, t)
    // The rest of a sweep, a moment after its first, belongs to the same blow.
    const loud = gain * (1 - 0.5 * Math.exp(-gap / 0.08))
    // The more it catches the lower it goes, and each of the next few is heard on its own, so a crowd sounds big and not just loud.
    const more = many ? Math.min(at.length - 1, 8) : 0
    const [first] = at
    this.start(id, loud * nearness(first, hero), 2 ** (-more / 24), first, hero)
    for (let i = 1; i <= Math.min(more, 3); i++) this.start(id, loud * 0.55 * nearness(at[i], hero), 0.86 ** i, at[i], hero, i * 0.017 + Math.random() * 0.008)
    if (more >= 3 && id.startsWith('hit')) this.start('heap', loud * Math.min(1, more / 5), 1, first, hero, 0.02)
    if (dip) {
      this.dip(this.bed, 1 - dip * this.kit.dip, 0.1 + dip * 0.14)
      this.dip(this.air.gain, 0.25, 0.08)
    } else if (air) this.dip(this.air.gain, 1, 0)
  }

  /** Down at once and gently back. */
  private dip(p: AudioParam, to: number, hold: number) {
    const t = this.ctx.currentTime
    p.cancelScheduledValues(t)
    p.setTargetAtTime(to, t, 0.008)
    if (to < 1) p.setTargetAtTime(1, t + hold, 0.12)
  }

  private start(id: string, loud: number, pitch: number, at: Vec, hero: Vec, wait = 0) {
    const c = this.ctx
    const { rank, air } = CUES[id]
    const now = c.currentTime
    this.playing = this.playing.filter((p) => p.until > now)
    if (this.playing.length >= CROWD) {
      // What matters least goes first, and of those the one nearest its end.
      const out = this.playing.reduce((a, b) => (b.rank < a.rank || (b.rank === a.rank && b.until < a.until) ? b : a))
      if (out.rank > rank) return
      out.gain.gain.setTargetAtTime(0, now, 0.006)
      out.source.stop(now + 0.04)
      this.playing.splice(this.playing.indexOf(out), 1)
    }
    const takes = this.tapes.get(id)!
    const take = takes[Math.floor(Math.random() * takes.length)]
    const speed = pitch * (0.97 + Math.random() * 0.06)
    const source = c.createBufferSource()
    source.buffer = take.sound
    source.playbackRate.value = speed
    const gain = c.createGain()
    gain.gain.value = loud
    const side = c.createStereoPanner()
    side.pan.value = sideOf(at, hero) * 0.75
    source.connect(gain).connect(side).connect(air ? this.air : this.hard)
    source.start(now + wait, take.at, take.length)
    this.playing.push({ rank, until: now + wait + take.length / speed, source, gain })
  }
}
