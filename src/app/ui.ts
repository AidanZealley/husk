import { ARENAS, type ArenaId } from '../sim/arenas'
import type { Run } from '../sim/run'
import { defaultTune, TUNING, type Tune, type TuneKey } from '../sim/tune'
import { NEWS } from './news'
import type { Settings } from './settings'

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
type Props = { textContent?: string; className?: string; type?: string; min?: string; max?: string; step?: string; onclick?: () => void }
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag)
  Object.assign(e, props)
  e.append(...kids)
  return e
}
const sentence = (k: string) => k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase())

const ARENA_NAMES: Record<ArenaId, string> = { crypt: 'Ember Crypt', reliquary: 'Neon Reliquary', wilds: 'Titan Wilds' }
export type Mode = 'title' | 'playing' | 'paused' | 'dead' | 'testing'
type Hooks = { change(): void; begin(): void; resume(): void; speedTest(): void; note(text: string): Promise<boolean> }

export class UI {
  constructor(private settings: Settings, private hooks: Hooks) {
    $('#news').replaceChildren(...NEWS.map((n) => el('li', { textContent: n })))
    $('#version').textContent = `Build ${__VERSION__}`
    this.choice('#arenas', (Object.keys(ARENAS) as ArenaId[]).map((id) => [id, ARENA_NAMES[id]]), 'arena')
    this.choice('#schemes', [['keys', 'WASD'], ['mouse', 'Click to move']], 'scheme')
    this.choice('#pixels', [[216, 'Chunky'], [360, 'Medium'], [540, 'Fine']], 'rows')
    const volume = $<HTMLInputElement>('#volume')
    volume.value = String(settings.volume)
    volume.oninput = () => { settings.volume = Number(volume.value); hooks.change() }
    this.sliders()
    $('#begin').onclick = $('#again').onclick = () => hooks.begin()
    $('#speed').onclick = () => hooks.speedTest()
    $('#resume').onclick = () => hooks.resume()
    $('#reset').onclick = () => { Object.assign(settings.tune, defaultTune()); this.sliders(); hooks.change() }
    $<HTMLFormElement>('#notes').onsubmit = async (e) => {
      e.preventDefault()
      const box = $<HTMLTextAreaElement>('#note')
      if (!box.value.trim()) return
      const sent = await hooks.note(box.value.trim())
      $('#sent').textContent = sent ? 'Saved. Claude will read it next session.' : 'Could not save the note. It is still in the box.'
      if (sent) box.value = ''
    }
  }

  private choice<K extends 'arena' | 'scheme' | 'rows'>(where: string, options: [Settings[K], string][], key: K) {
    const box = $(where)
    const paint = () => box.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === this.settings[key])))
    box.append(...options.map(([value, label]) => el('button', { type: 'button', textContent: label, onclick: () => { Object.assign(this.settings, { [key]: value }); paint(); this.hooks.change() } })))
    paint()
  }

  private sliders() {
    const { tune } = this.settings
    $('#tuning').replaceChildren(...Object.entries(TUNING).map(([group, items]) =>
      el('fieldset', {}, el('legend', { textContent: group }), ...Object.entries(items).map(([k, [base, min, max]]) => {
        const key = k as TuneKey
        const out = el('output')
        const paint = () => { out.textContent = String(tune[key]); out.className = tune[key] === base ? '' : 'changed' }
        const step = max > 20 ? 1 : max > 5 ? 0.5 : max > 1 ? 0.05 : 0.005
        const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step) })
        input.value = String(tune[key])
        input.oninput = () => { tune[key] = Number(input.value); paint(); this.hooks.change() }
        paint()
        return el('label', {}, el('span', { textContent: sentence(key) }), input, out)
      }))))
  }

  mode(mode: Mode, run: Run) {
    document.body.dataset.mode = mode
    if (mode === 'dead') $('#result').textContent = `Wave ${run.wave}, ${run.kills} ${run.kills === 1 ? 'husk' : 'husks'} broken`
    if (mode === 'title') $('#begin').focus()
    if (mode === 'dead') $('#again').focus()
    if (mode === 'playing') (document.activeElement as HTMLElement | null)?.blur()
    $('#sent').textContent = ''
  }

  private shown = ''
  hud(run: Run, tune: Tune) {
    const hp = Math.max(0, run.hero.hp / tune.health)
    const now = `${hp.toFixed(3)}|${run.hero.ammo}|${tune.ammo}|${run.wave}|${run.foes.length}`
    if (now === this.shown) return
    this.shown = now
    $('#hp i').style.width = $('#hp b').style.width = `${hp * 100}%`
    $('#hp').setAttribute('aria-valuenow', String(Math.ceil(run.hero.hp)))
    document.body.classList.toggle('low', hp > 0 && hp < 0.3)
    $('#ammo').replaceChildren(...Array.from({ length: tune.ammo }, (_, i) => el('i', { className: i < Math.floor(run.hero.ammo) ? 'full' : '' })))
    $('#wave').textContent = run.wave ? `Wave ${run.wave}` : ''
    $('#left').textContent = run.foes.length ? `${run.foes.length} left` : ''
  }

  banner(text: string) {
    const b = $('#banner')
    b.textContent = text
    b.getAnimations().forEach((a) => a.cancel())
    b.animate([{ opacity: 0, letterSpacing: '.5em' }, { opacity: 1, letterSpacing: '.12em', offset: 0.2 }, { opacity: 1, letterSpacing: '.1em', offset: 0.7 }, { opacity: 0, letterSpacing: '.08em' }], { duration: 1700, easing: 'ease-out' })
  }
  busy(text: string) {
    $('#busy').textContent = text
  }
  hurt() {
    $('#hurt').animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' })
  }
  update() {
    $('#update').hidden = false
  }
}
