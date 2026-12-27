import type { Vec } from '../../sim/math'
import { crunch } from './crunch'
import { gather, type Heard } from './gather'
import { huge } from './huge'
import { layered } from './layered'
import type { Mix, Note, Place, Said, Scene, Style } from './style'
import { synth } from './synth'
import { thick } from './thick'

/** Every way combat can sound, each made ready the first time it is chosen. */
export const STYLES = {
  layered,
  a: (ctx) => synth(ctx, thick),
  b: (ctx) => synth(ctx, crunch),
  c: (ctx) => synth(ctx, huge),
} satisfies Record<string, (ctx: BaseAudioContext) => Promise<Style>>
export type StyleId = keyof typeof STYLES

type Playing = { rank: number; until: number; source: AudioBufferSourceNode; gain: GainNode }
/** The most that may play at once. */
const CROWD = 16
/** Seconds in which a held sound falls away once something takes over from it. */
const LET_GO = 0.18
/** Metres to the side of the hero at which a sound is as far over as it goes. */
const WIDE = 9
/** How loud what a partner does is beside the player doing the same. */
const THEIRS = 0.45
/** What a partner does sits under what the player does: quieter, the first to give way, and with no say over the drone or the player's swing. */
const under = (m: Mix): Mix => ({ ...m, gain: m.gain * THEIRS, rank: Math.max(0, m.rank - 1) as Mix['rank'], dip: undefined })

/** How far to the right of the hero something is, in -1 to 1. */
export const sideOf = (at: Vec, hero: Vec) => Math.max(-1, Math.min(1, (at.x - hero.x - at.z + hero.z) / Math.SQRT2 / WIDE))
/** Full in the middle of the fight, and quieter from there. */
const nearness = (at: Vec, hero: Vec, terrain: Scene['terrain']) => {
  const dy = terrain ? terrain.height(at) - terrain.height(hero) : 0
  return 1 / (1 + (Math.max(0, Math.hypot(at.x - hero.x, at.z - hero.z, dy) - 4) / 8) ** 2)
}

/** Leaves anything quieter than `from` alone and rounds off the rest, so that nothing gets louder than a quarter above it. */
export function roof(ctx: BaseAudioContext, from: number) {
  // The shape only covers -1 to 1, so the sound is made four times quieter on its way in.
  const into = ctx.createGain()
  into.gain.value = 1 / 4
  const bend = ctx.createWaveShaper()
  bend.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 4; return Math.abs(x) < from ? x : Math.sign(x) * (from + 0.25 * Math.tanh((Math.abs(x) - from) / 0.25)) })
  into.connect(bend)
  return { into, bend }
}

/** Plays combat in one style. Each sound is three nodes, whatever went into making it. */
export class Combat {
  /** Swings, which a landing blow pushes aside, everything that makes up the fight, which the place answers, and warnings, which stay clear of both. */
  private air: GainNode
  private hard: GainNode
  private warning: GainNode
  private echo: { walls: ConvolverNode; send: GainNode; dark: BiquadFilterNode }
  /** When each sound was last started, by the player and by anyone else apart. */
  private last = new Map<string, number>()
  /** Which take of each was heard last. */
  private taken = new Map<string, number>()
  private playing: Playing[] = []
  /** What each voice is holding. A voice holds one sound at a time, so taking over from it is all that ever has to be done to stop one. */
  private held = new Map<string, Playing>()
  /** Whose blade is heard. */
  private ears = 0

  /** How much louder than it was a warning has to be, to stand out from this style. */
  get warnings() {
    return this.style.warnings
  }

  /** `bed` is the loudness of the drone, which dips under heavy blows. */
  constructor(private ctx: BaseAudioContext, private style: Style, private place: Place, out: AudioNode, private bed: AudioParam) {
    this.air = ctx.createGain()
    this.hard = ctx.createGain()
    this.warning = ctx.createGain()
    this.warning.gain.value = style.level
    this.warning.connect(out)
    // Only a pile-up reaches this. It lets the first instant through, because that is where the weight is.
    const squash = ctx.createDynamicsCompressor()
    squash.threshold.value = -1
    squash.knee.value = 6
    squash.ratio.value = 4
    squash.attack.value = 0.008
    squash.release.value = 0.12
    const level = ctx.createGain()
    level.gain.value = style.level
    this.air.connect(squash)
    this.hard.connect(squash)
    squash.connect(level).connect(out)

    // The place answers whatever is hard.
    this.echo = { walls: ctx.createConvolver(), send: ctx.createGain(), dark: ctx.createBiquadFilter() }
    // Low notes left ringing in a hall are only mud.
    const lean = ctx.createBiquadFilter()
    lean.type = 'highpass'
    lean.frequency.value = 110
    this.hard.connect(this.echo.dark).connect(lean).connect(this.echo.walls).connect(this.echo.send).connect(squash)
    this.enter(place)
  }

  /** The one place an echo is chosen. Every sound shares it. */
  enter(place: Place) {
    this.hush()
    this.place = place
    const { walls, send, dark } = this.style.echo(place.hall)
    this.echo.walls.buffer = walls
    this.echo.send.gain.value = send
    this.echo.dark.frequency.value = dark
  }

  /** Plays what is this style's, and hands back the rest. */
  play(events: Said[], scene: Scene) {
    // Nothing more is heard from the one listened to before, so not that their hum ends either.
    if (scene.ears !== this.ears) this.hush()
    this.ears = scene.ears
    const { rest, heard } = gather(events, scene, this.style, this.place.floor)
    for (const one of heard) this.cue(one, scene.heroes[scene.ears], scene.terrain)
    return rest
  }

  /** Lets go of everything that is held. */
  hush() {
    for (const voice of this.held.keys()) this.release(voice)
  }

  /** Ends what a voice is holding, quickly but not at once, so that it falls into whatever comes next. */
  private release(voice: string) {
    const was = this.held.get(voice)
    if (!was) return
    this.held.delete(voice)
    const now = this.ctx.currentTime
    was.gain.gain.cancelScheduledValues(now)
    was.gain.gain.setTargetAtTime(0, now, LET_GO / 4)
    was.source.stop(now + LET_GO)
    was.until = Math.min(was.until, now + LET_GO)
  }

  private cue({ note, theirs, at, voices }: Heard, ears: Vec, terrain: Scene['terrain']) {
    const { id, loud: by = 1, pitch = 1 } = note
    const mix = theirs && !this.style.mixes[id].shared ? under(this.style.mixes[id]) : this.style.mixes[id]
    const { gain, dip = 0, many, lane, held, rests = 0.08 } = mix
    const who = `${id} ${theirs} ${held ? note.voice : ''}`
    const gap = this.ctx.currentTime - (this.last.get(who) ?? -1)
    const again = gap < 0.028
    // The same thing twice in one instant is once, and must not cut itself off.
    if (!again || !held) for (const voice of voices) this.release(voice)
    if (again) return
    // The rest of a sweep, a moment after its first, belongs to the same blow.
    const loud = by * gain * (1 - 0.5 * Math.exp(-gap / rests))
    // The more it catches the lower it goes, and each of the next few is heard on its own, so a crowd sounds big and not just loud.
    const more = many ? Math.min(at.length - 1, 8) : 0
    const [first] = at
    this.last.set(who, this.ctx.currentTime)
    const one = this.start(id, mix, loud * (mix.shared ? 1 : nearness(first, ears, terrain)), pitch * 2 ** (-more / 24), sideOf(first, ears), 0, note)
    if (held && one && note.voice) this.held.set(note.voice, one)
    for (let i = 1; i <= Math.min(more, 3); i++) this.start(id, mix, loud * 0.55 * nearness(at[i], ears, terrain), pitch * 0.86 ** i, sideOf(at[i], ears), i * 0.017 + Math.random() * 0.008)
    if (more >= 3 && id.startsWith('hit')) this.start('heap', mix, loud * this.style.mixes.heap.gain * Math.min(1, more / 5), 1, sideOf(first, ears), 0.02)
    if (lane === 'warning') { if (dip) this.dip(this.hard.gain, 1 - dip * (this.style.yields ?? 0), 0.25) }
    else if (dip) {
      this.dip(this.bed, 1 - dip * this.style.dip, 0.1 + dip * 0.14)
      this.dip(this.air.gain, this.style.hush.to, this.style.hush.hold)
    } else if (lane === 'air' && !theirs) this.dip(this.air.gain, 1, 0)
  }

  /** Down at once and gently back. */
  private dip(p: AudioParam, to: number, hold: number) {
    const t = this.ctx.currentTime
    p.cancelScheduledValues(t)
    p.setTargetAtTime(to, t, 0.008)
    if (to < 1) p.setTargetAtTime(1, t + hold, 0.12)
  }

  private start(id: string, { rank, lane, loop, tuned }: Mix, loud: number, pitch: number, side: number, wait = 0, { crest, from: into = 0 }: Partial<Note> = {}) {
    const c = this.ctx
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
    const takes = this.style.tapes.get(id)!
    // Any but the one before, so the same recording is never heard twice running.
    const n = ((this.taken.get(id) ?? 0) + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length
    this.taken.set(id, n)
    const take = takes[n]
    const speed = pitch * (tuned ? 1 : 0.97 + Math.random() * 0.06)
    const source = c.createBufferSource()
    source.buffer = take.sound
    source.playbackRate.value = speed
    const gain = c.createGain()
    // What starts in the middle of a wave has to come in gently.
    if (loop || into) gain.gain.setValueAtTime(0, now).setTargetAtTime(loud, now, 0.03)
    else gain.gain.value = loud
    const pan = c.createStereoPanner()
    pan.pan.value = side * 0.75
    source.connect(gain).connect(pan).connect(lane ? this[lane] : this.hard)
    // Something that builds up starts early enough to be loudest on time, or part of the way in if there is no time for all of it.
    const lead = crest === undefined ? wait : crest - (take.crest ?? 0) / speed
    const skip = Math.max(0, -lead) * speed + into * take.length
    const from = now + Math.max(0, lead)
    if (loop) Object.assign(source, { loop, loopStart: take.at, loopEnd: take.at + take.length }).start(from, take.at + skip)
    else source.start(from, take.at + skip, take.length - skip)
    const playing = { rank, until: loop ? Infinity : from + (take.length - skip) / speed, source, gain }
    this.playing.push(playing)
    return playing
  }
}
