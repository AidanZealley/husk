import type { Bed } from '../combat/style'
import belly from './belly.mp3'
import camp from './camp.mp3'
import deep from './deep.mp3'
import forest from './forest.mp3'
import open from './open.mp3'

const FILES: Record<Bed, string> = { open, deep, camp, forest, belly }
/** Must match tools/tape.mjs, which makes the files so that any stretch this long inside them goes round without a seam. */
const LOOP = { from: 0.15, seconds: 24 }
/** Seconds for one place to give way to the next. */
const CROSS = 1.2

/** The quiet bed under everything. Each kind of place has a voice that is always playing once it is loaded, and coming somewhere only turns them up and down. */
export class Ambience {
  private out: GainNode
  /** Turned down while everything there holds its breath. */
  private breath: GainNode
  private still = false
  private voices = new Map<Bed, GainNode>()
  constructor(private ctx: BaseAudioContext, to: AudioNode, level: number) {
    this.out = ctx.createGain()
    this.out.gain.value = level
    this.breath = ctx.createGain()
    this.out.connect(this.breath).connect(to)
  }

  setLevel(v: number) {
    this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }

  /** Whether something is up that a forest falls silent for. Birds stop at once, and are slow to come back. */
  hush(still: boolean) {
    if (still === this.still) return
    this.still = still
    this.breath.gain.setTargetAtTime(still ? 0.12 : 1, this.ctx.currentTime, still ? 0.25 : 1.6)
  }

  /** Resolves once the place can be heard. */
  async enter(bed: Bed) {
    const fresh = !this.voices.has(bed)
    if (fresh) {
      const g = this.ctx.createGain()
      g.gain.value = 0
      g.connect(this.out)
      this.voices.set(bed, g)
    }
    for (const [id, g] of this.voices) g.gain.setTargetAtTime(id === bed ? 1 : 0, this.ctx.currentTime, CROSS / 3)
    if (fresh) await this.load(bed)
  }

  private async load(bed: Bed) {
    try {
      const got = await fetch(FILES[bed])
      if (!got.ok) throw new Error(String(got.status))
      const buffer = await this.ctx.decodeAudioData(await got.arrayBuffer())
      // The same loop in each ear, half a turn apart, is as wide as two recordings.
      for (const side of [-1, 1]) {
        const s = this.ctx.createBufferSource()
        s.buffer = buffer
        s.loop = true
        s.loopStart = LOOP.from
        s.loopEnd = LOOP.from + LOOP.seconds
        const pan = this.ctx.createStereoPanner()
        pan.pan.value = side * 0.8
        s.connect(pan).connect(this.voices.get(bed)!)
        s.start(0, LOOP.from + (side > 0 ? LOOP.seconds / 2 : 0))
      }
    } catch (e) {
      // Quiet is fine. Coming back here tries again.
      this.voices.delete(bed)
      console.warn('The sound of this place could not be loaded', e)
    }
  }
}
