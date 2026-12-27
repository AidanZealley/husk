import { Ambience } from './ambience'
import { Combat, roof, sideOf, type StyleId, STYLES } from './combat'
import { voiceOf } from './combat/cues'
import { isHeard } from './combat/gather'
import type { Place, Said, Scene } from './combat/style'

/** How combat sounds: as it did, or one of the directions to choose between. */
export type CombatSound = 'now' | StyleId

/** Everything here is made by code. Only layered combat and the ambience have files to load. */
export class Sound {
  private ctx?: AudioContext
  private out!: GainNode
  /** The drone goes through this, so that heavy blows can push it down. */
  private bed!: GainNode
  private ambience?: Ambience
  /** Where the new combat comes out. It does not share the squash below with the drone. */
  private front!: GainNode
  /** The styles asked for so far. Until the chosen one is ready, combat sounds as it did. */
  private styles = new Map<StyleId, { ready?: Combat }>()
  /** Where the hero is, which decides the echo and the footsteps. */
  private place: Place = { hall: 'deep', floor: 'stone', bed: 'deep' }
  /** Where the sounds below go: `out`, or a place to the left or right on the way there. */
  private to!: AudioNode
  private noise!: AudioBuffer
  private last = new Map<string, number>()
  constructor(private volume: number, private combat: CombatSound = 'now', private air = 0) {}

  /** Browsers only allow audio after a click or key press. */
  start() {
    if (this.ctx) return void this.ctx.resume()
    void this.open(new AudioContext())
  }

  /** Builds everything in a context, which for tools/sounds.mjs is one that is not heard. */
  open(c: AudioContext) {
    this.ctx = c
    this.to = this.out = c.createGain()
    this.front = c.createGain()
    // Combat stops short of the top, which leaves the drone and the warnings some room above it. Everything together can never clip.
    const [combat, all] = [roof(c, 0.5), roof(c, 0.75)]
    this.front.connect(combat.into)
    combat.bend.connect(all.into)
    all.bend.connect(c.destination)
    this.out.gain.value = this.front.gain.value = this.volume
    this.bed = c.createGain()
    this.bed.connect(this.out)
    const squash = c.createDynamicsCompressor()
    squash.threshold.value = -16
    squash.ratio.value = 6
    this.out.connect(squash).connect(all.into)
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    this.drone()
    this.ambience = new Ambience(c, this.bed, this.air)
    return Promise.all([this.setCombat(this.combat), this.ambience.enter(this.place.bed)])
  }

  /** Makes a style ready the first time it is chosen, which takes about a second, away from the page's own thread. */
  async setCombat(id: CombatSound) {
    this.combat = id
    if (!this.ctx || id === 'now' || this.styles.has(id)) return
    const style: { ready?: Combat } = {}
    this.styles.set(id, style)
    try {
      style.ready = new Combat(this.ctx, await STYLES[id](this.ctx), this.place, this.front, this.bed.gain)
    } catch (e) {
      // Combat goes on sounding as it did, and choosing this again tries again.
      this.styles.delete(id)
      console.warn('That combat sound could not be loaded', e)
    }
  }

  /** The hero has come somewhere else. */
  enter(place: Place) {
    this.place = place
    for (const { ready } of this.styles.values()) ready?.enter(place)
    void this.ambience?.enter(place.bed)
  }

  /** The fight has stopped for a while. Whatever was held would go on for as long as that lasts. */
  rest() {
    for (const { ready } of this.styles.values()) ready?.hush()
  }

  /** Carries on once the browser allows it, if it did not at the start. An iPhone also interrupts sound for a call or another app, which is a state of its own. */
  wake() {
    // Refused while a call goes on. The next press asks again.
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }

  setVolume(v: number) {
    this.volume = v
    if (this.ctx) for (const g of [this.out, this.front]) g.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03)
  }

  /** Whether the place holds its breath. Asked of the run at every frame, so it can never be left that way. */
  hush(still: boolean) {
    this.ambience?.hush(still)
  }

  /** The bed of the place alone. The drone stays as it is. */
  setAmbience(v: number) {
    this.air = v
    this.ambience?.setLevel(v)
  }

  private drone() {
    const c = this.ctx!
    const low = c.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 190
    const g = c.createGain()
    g.gain.value = 0.075
    for (const f of [41.2, 41.5, 61.9, 82.1]) {
      const o = c.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = f
      o.connect(low)
      o.start()
    }
    const sway = c.createOscillator()
    const depth = c.createGain()
    sway.frequency.value = 0.07
    depth.gain.value = 90
    sway.connect(depth).connect(low.frequency)
    sway.start()
    low.connect(g).connect(this.bed)
    const fire = c.createBufferSource()
    fire.buffer = this.noise
    fire.loop = true
    fire.playbackRate.value = 0.35
    const band = c.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 420
    const fg = c.createGain()
    fg.gain.value = 0.028
    fire.connect(band).connect(fg).connect(this.bed)
    fire.start()
  }

  private envelope(level: number, length: number, delay = 0) {
    const c = this.ctx!
    const g = c.createGain()
    const t = c.currentTime + delay
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(level, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    g.connect(this.to)
    return { g, t }
  }
  private hiss(level: number, length: number, from: number, to: number, type: BiquadFilterType = 'bandpass', q = 1, delay = 0) {
    const c = this.ctx!
    const { g, t } = this.envelope(level, length, delay)
    const s = c.createBufferSource()
    s.buffer = this.noise
    const f = c.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + length)
    s.connect(f).connect(g)
    s.start(t, Math.random())
    s.stop(t + length)
  }
  private tone(level: number, length: number, from: number, to: number, type: OscillatorType = 'sine', delay = 0) {
    const c = this.ctx!
    const { g, t } = this.envelope(level, length, delay)
    const o = c.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(to, t + length)
    o.connect(g)
    o.start(t)
    o.stop(t + length)
  }

  /** Moments come from the enemies' bodies, so a footstep or a blast is heard when it is seen. */
  play(events: Said[], scene: Scene) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const style = this.combat === 'now' ? undefined : this.styles.get(this.combat)?.ready
    const heard = events.filter((e) => isHeard(e, scene.ears))
    for (const e of style ? style.play(heard, scene) : heard) {
      // Back on their feet is as good as healed, and a fall sounds the same however it ends.
      const name = e.type === 'made' || e.type === 'light' ? 'prize-drop' : e.type === 'up' ? 'heal' : e.type === 'down' ? 'dead' : e.type === 'windup' || e.type === 'strike' || e.type === 'kill' ? `${e.type}-${e.foe}` : e.type === 'hit' ? `hit-${e.blow}` : e.type === 'swing' || e.type === 'sweep' ? `${e.type}-${e.weapon}` : e.type === 'shot' ? `shot-${e.gun}` : (e.type === 'drop' || e.type === 'find') && e.prize ? `prize-${e.type}` : e.type
      // A crowd hit all at once should sound like one big hit, not a stack of clipped ones.
      if (this.ctx.currentTime - (this.last.get(name) ?? -1) < 0.028) continue
      this.last.set(name, this.ctx.currentTime)
      this.to = this.out
      // Which side a warning comes from is worth knowing.
      if (style && e.type === 'windup') {
        // Blows are thicker than they were, so warnings step forward too, and come out beside them.
        const lift = this.ctx.createGain()
        lift.gain.value = style.warnings
        const side = this.ctx.createStereoPanner()
        // In stereo already, or the middle would come out quieter than it went in.
        side.channelCountMode = 'explicit'
        side.pan.value = sideOf(e, scene.heroes[scene.ears]) * 0.75
        lift.connect(side).connect(this.front)
        this.to = lift
      }
      const v = 0.92 + Math.random() * 0.16
      switch (name) {
        case 'swing-sword': {
          const heavy = e.type === 'swing' && e.n === 2
          this.hiss(heavy ? 0.4 : 0.42, heavy ? 0.42 : 0.24, (heavy ? 260 : 420) * v, heavy ? 1500 : 2700, 'bandpass', 1.1)
          break
        }
        // Heavy weapons strain as they are lifted, and only cut the air once they are moving.
        case 'swing-heavy':
          this.tone(0.16, 0.34, 52 * v, 96, 'sawtooth')
          this.hiss(0.1, 0.3, 200, 520, 'bandpass', 0.8)
          break
        case 'sweep-heavy':
          this.hiss(0.62, 0.36, 170 * v, 950, 'bandpass', 0.8)
          this.tone(0.4, 0.3, 105 * v, 42)
          break
        case 'sweep-staff': {
          // Thrusts are a quick hiss, the sweep a long one, and the whirl goes round twice.
          const n = e.type === 'sweep' ? e.n : 0
          if (n < 2) this.hiss(0.42, 0.13, (n ? 1700 : 1350) * v, 4200, 'bandpass', 1.4)
          else if (n === 2) this.hiss(0.45, 0.3, 480 * v, 2300, 'bandpass', 1.1)
          else for (const delay of [0, 0.13]) this.hiss(0.42, 0.24, 360 * v, 1900, 'bandpass', 1, delay)
          break
        }
        case 'hit-cut':
        case 'hit-back': {
          // The return cut bites a little higher, so the two do not sound like one sample twice.
          const pitch = name === 'hit-back' ? v * 1.18 : v
          this.hiss(0.65, 0.05, 6500 * pitch, 2200, 'highpass')
          this.hiss(0.6, 0.15, 1500 * pitch, 160, 'lowpass')
          this.tone(0.85, 0.17, 185 * pitch, 38)
          this.tone(0.1, 0.35, 1900 * pitch, 1500, 'triangle')
          break
        }
        case 'hit-slam':
        case 'hit-signature':
          this.hiss(0.7, 0.32, 1100 * v, 90, 'lowpass')
          this.tone(1.1, 0.34, 140 * v, 32)
          break
        case 'hit-thrust':
          this.hiss(0.6, 0.05, 7200 * v, 2600, 'highpass')
          this.hiss(0.5, 0.12, 2100 * v, 260, 'lowpass')
          this.tone(0.7, 0.13, 240 * v, 52)
          this.tone(0.09, 0.4, 2500 * v, 2350, 'triangle')
          break
        case 'hit-heave':
          this.hiss(0.8, 0.22, 950 * v, 80, 'lowpass')
          this.tone(1.15, 0.28, 125 * v, 30)
          this.tone(0.13, 0.5, 330 * v, 300, 'triangle')
          break
        case 'hit-bolt':
          this.hiss(0.4, 0.04, 7500 * v, 3200, 'highpass')
          this.tone(0.32, 0.07, 620 * v, 170, 'triangle')
          break
        case 'slam': {
          // A bigger impact is lower and rings for longer.
          const size = e.type === 'slam' ? e.size : 1
          this.tone(1.25, 0.6 * size, 125 / size, 24)
          this.hiss(1, 0.45 * size, 2600 / size, 70, 'lowpass')
          this.tone(0.14, 0.9 * size, 760 / size, 690 / size, 'triangle')
          break
        }
        case 'hit-burst': this.hiss(0.6, 0.2, 1200 * v, 120, 'lowpass'); break
        // Metal on metal, so a blocked blow never sounds like one that landed.
        case 'block':
          this.hiss(0.4, 0.05, 8000 * v, 4200, 'highpass')
          this.tone(0.4, 0.3, 1240 * v, 1180, 'triangle')
          this.tone(0.22, 0.4, 1810 * v, 1760, 'triangle')
          break
        case 'break':
          this.tone(0.5, 0.9, 620, 560, 'triangle')
          this.tone(0.35, 1.1, 931, 905, 'triangle')
          this.hiss(0.9, 0.35, 3800, 200, 'lowpass')
          break
        // A chord drawn in, thrown out, and cut off sour.
        case 'windup-choir': [220, 277, 330].forEach((f, i) => this.tone(0.12, 0.8, f, f * 1.5, 'triangle', i * 0.05)); break
        case 'strike-choir':
          [330, 415, 494, 660].forEach((f) => this.tone(0.24, 0.7, f, f * 0.98, 'triangle'))
          this.hiss(0.4, 0.4, 1800, 300, 'bandpass', 0.8)
          break
        case 'kill-choir':
          [494, 466, 330].forEach((f, i) => this.tone(0.24, 1, f, f * 0.38, 'sawtooth', i * 0.03))
          this.hiss(0.6, 0.3, 2600 * v, 200, 'lowpass')
          break
        case 'snap': this.tone(0.2, 0.22, 1400 * v, 260, 'triangle'); break
        // Two low notes: something larger is coming.
        case 'omen': [65, 97].forEach((f, i) => this.tone(0.5, 1.5, f, f * 0.98, 'sawtooth', i * 0.35)); break
        case 'kill-bloat':
          this.hiss(1, 0.9, 2600, 60, 'lowpass')
          this.tone(1.2, 0.8, 140, 26)
          this.hiss(0.35, 0.5, 900, 3200, 'bandpass', 1.5)
          break
        case 'kill-bulwark':
          this.hiss(0.7, 0.35, 2000 * v, 140, 'lowpass')
          this.tone(0.9, 0.3, 160 * v, 34)
          this.tone(0.3, 0.9, 540 * v, 500, 'triangle')
          break
        case 'kill-mite':
          this.hiss(0.4, 0.09, 3800 * v, 700, 'bandpass', 1.4)
          this.tone(0.3, 0.1, 420 * v, 90, 'triangle')
          break
        case 'kill-ram':
          this.hiss(0.8, 0.5, 1500 * v, 90, 'lowpass')
          this.tone(1, 0.45, 130 * v, 30)
          this.tone(0.16, 0.6, 340 * v, 250, 'triangle')
          break
        case 'kill-husk':
        case 'kill-acolyte':
          this.hiss(0.65, 0.24, 2400 * v, 240, 'lowpass')
          this.tone(0.8, 0.22, 190 * v, 38, 'triangle')
          this.tone(0.12, 0.3, 1250 * v, 620, 'square')
          break
        case 'kill-brute':
          // It cracks and strains here. The blast waits for 'erupt'.
          this.hiss(0.6, 0.2, 1700, 200, 'lowpass')
          this.tone(0.8, 0.25, 150, 40)
          this.tone(0.16, 0.45, 70, 330, 'sawtooth')
          break
        case 'erupt':
          this.hiss(1, 1, 2200, 55, 'lowpass')
          this.tone(1.25, 0.9, 120, 24)
          this.tone(0.2, 0.7, 620, 90, 'sawtooth')
          break
        case 'step':
          this.tone(0.4, 0.16, 82 * v, 30)
          this.hiss(0.12, 0.09, 700 * v, 140, 'lowpass')
          break
        case 'land': this.hiss(0.4, 0.09, 1600 * v, 600, 'bandpass', 2); break
        case 'dash': this.hiss(0.42, 0.2, 380 * v, 1700, 'bandpass', 0.7); break
        case 'shot-pistol':
          this.tone(0.3, 0.11, 1500 * v, 210, 'square')
          this.hiss(0.25, 0.06, 5200, 1400, 'highpass')
          break
        case 'shot-piercer':
          this.tone(0.34, 0.1, 980 * v, 120, 'square')
          this.tone(0.5, 0.12, 190 * v, 48)
          this.hiss(0.5, 0.11, 4600 * v, 620, 'highpass')
          break
        case 'shot-mortar':
          this.tone(1, 0.26, 210 * v, 40)
          this.hiss(0.5, 0.2, 800 * v, 130, 'lowpass')
          this.hiss(0.16, 0.45, 700, 2600, 'bandpass', 2)
          break
        case 'blast':
          this.tone(1.3, 0.75, 118 * v, 22)
          this.hiss(1, 0.7, 2600, 60, 'lowpass')
          this.hiss(0.2, 0.5, 5200, 1500, 'highpass', 1, 0.08)
          break
        case 'empty': this.tone(0.14, 0.05, 320, 240, 'square'); break
        case 'cast': this.tone(0.22, 0.3, 260 * v, 760, 'sawtooth'); break
        case 'spark': this.hiss(0.22, 0.08, 6000, 2400, 'highpass'); break
        case 'hurt':
          this.tone(0.95, 0.3, 150, 40, 'sawtooth')
          this.hiss(0.55, 0.16, 1300, 260, 'lowpass')
          break
        case 'dead':
          this.tone(1, 1.6, 220, 28, 'sawtooth')
          this.hiss(0.7, 1.2, 900, 60, 'lowpass')
          break
        // A toss and a bright knock where it lands, then three rising notes as it is taken.
        case 'drop':
          this.hiss(0.22, 0.3, 500 * v, 2600, 'bandpass', 1.2)
          this.tone(0.24, 0.5, 1180, 1175, 'triangle', 0.5)
          break
        case 'find': [659, 880, 1319].forEach((f, i) => this.tone(0.2, 0.34, f, f, 'triangle', i * 0.075)); break
        // A held breath, a deep bell and a slow chord for what a dungeon was fought for. Taking it answers with the same chord, higher.
        case 'prize-drop':
          this.hiss(0.3, 0.5, 300, 3000, 'bandpass', 0.8)
          ;[98, 196, 294, 494].forEach((f, i) => this.tone(0.34 - i * 0.05, 2.6, f, f, 'triangle', 0.3 + i * 0.09))
          break
        case 'prize-find': [392, 494, 587, 784, 1175].forEach((f, i) => this.tone(0.22, 1.1, f, f, 'triangle', i * 0.09)); break
        case 'descend':
          this.tone(0.6, 1.3, 190, 36, 'sawtooth')
          this.hiss(0.6, 1.1, 900, 80, 'lowpass')
          break
        case 'heal': [523, 784].forEach((f, i) => this.tone(0.2, 0.28, f, f * 1.01, 'triangle', i * 0.07)); break
        case 'windup-brute': this.tone(0.42, 0.85, 62, 190, 'sawtooth'); break
        case 'windup-husk': this.tone(0.09, 0.22, 480 * v, 760, 'square'); break
        case 'windup-acolyte': this.tone(0.1, 0.6, 520, 1050, 'sine'); break
        // Dry clicks for vermin, a rising growl for the charge.
        case 'windup-mite': [0, 0.05, 0.1].forEach((d) => this.tone(0.07, 0.03, 1700 * v, 900, 'square', d)); break
        case 'windup-ram':
          this.tone(0.3, 0.8, 48, 120, 'sawtooth')
          this.hiss(0.22, 0.2, 500 * v, 1300, 'bandpass', 2)
          break
        case 'windup-bulwark':
          this.tone(0.18, 0.5, 210 * v, 330, 'sawtooth')
          this.hiss(0.14, 0.3, 2600, 3600, 'bandpass', 4)
          break
        case 'strike-bulwark': this.hiss(0.5, 0.18, 900 * v, 3400, 'bandpass', 1.4); break
        // A kettle coming to the boil.
        case 'windup-bloat':
          this.tone(0.22, 1.05, 240 * v, 980, 'sawtooth')
          this.hiss(0.3, 1.05, 700, 4200, 'bandpass', 2.5)
          break
        case 'strike-mite': this.hiss(0.12, 0.08, 3200 * v, 1500); break
        case 'strike-ram':
          this.tone(0.7, 0.4, 150, 55, 'sawtooth')
          this.hiss(0.5, 0.6, 300, 1100, 'bandpass', 0.8)
          break
        case 'smash':
        case 'fall':
        case 'crash':
          this.tone(1.2, 0.5, 140, 30)
          this.hiss(0.9, 0.4, 2400, 120, 'lowpass')
          this.tone(0.25, 1.1, 410, 396, 'triangle')
          break
        case 'strike-brute':
          this.tone(1.2, 0.5, 105, 28)
          this.hiss(0.8, 0.35, 1500, 90, 'lowpass')
          break
        case 'strike-husk': this.hiss(0.2, 0.12, 1800 * v, 700); break
        case 'wave': [98, 147, 196].forEach((f, i) => this.tone(0.3 - i * 0.06, 2, f, f * 0.995, 'triangle', i * 0.03)); break
        default:
          // Any blow or death without a sound of its own still lands.
          if (e.type === 'hit' || e.type === 'kill') {
            this.hiss(0.65, 0.2, 1900 * v, 200, 'lowpass')
            this.tone(0.85, 0.2, 185 * v, 38)
          }
      }
    }
  }
}
