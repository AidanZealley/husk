import { ARENAS, type ArenaId } from '../sim/arenas'
import { RANKS, type Rank, SETS, type SetId, type Slot, SLOTS } from '../render/gear'
import type { Run } from '../sim/run'
import { defaultTune, TUNING, type Tune, type TuneKey } from '../sim/tune'
import { GUNS, type GunId, WEAPONS, type WeaponId } from '../sim/weapons'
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
export type Mode = 'title' | 'playing' | 'paused' | 'dead' | 'testing' | 'armoury'
type Hooks = { change(): void; armoury(): void; leave(): void; begin(): void; resume(): void; speedTest(): void; note(text: string): Promise<boolean> }

export class UI {
  /** Each marks which buttons are pressed, from the settings. Run after every choice, because one choice can move several. */
  private painters: (() => void)[] = []
  /** Whether the armoury shows the hero up close, or as small as in play. */
  close = true

  constructor(private settings: Settings, private hooks: Hooks) {
    $('#news').replaceChildren(...NEWS.map((n) => el('li', { textContent: n })))
    $('#version').textContent = `Build ${__VERSION__}`
    const arenas = (Object.keys(ARENAS) as ArenaId[]).map((id) => [id, ARENA_NAMES[id]] as const)
    for (const where of ['#arenas', '#halls']) this.choice(where, arenas, () => settings.arena, (v) => { settings.arena = v })
    this.choice<Settings['scheme']>('#schemes', [['keys', 'WASD'], ['mouse', 'Click to move']], () => settings.scheme, (v) => { settings.scheme = v })
    this.choice('#pixels', [[216, 'Chunky'], [360, 'Medium'], [540, 'Fine']], () => settings.rows, (v) => { settings.rows = v })
    const named = <K extends string>(all: Record<K, { name: string }>) => (Object.keys(all) as K[]).map((id) => [id, all[id].name] as const)
    this.choice('#weapons', named<WeaponId>(WEAPONS), () => settings.loadout.weapon, (weapon) => { settings.loadout = { ...settings.loadout, weapon } })
    this.choice('#guns', named<GunId>(GUNS), () => settings.loadout.gun, (gun) => { settings.loadout = { ...settings.loadout, gun } })
    const ranks = ([0, 1, 2] as Rank[]).map((r) => [r, RANKS[r].name] as const)
    this.choice('#weapon-ranks', ranks, () => settings.look.weaponRank, (weaponRank) => { settings.look = { ...settings.look, weaponRank } })
    this.choice('#gun-ranks', ranks, () => settings.look.gunRank, (gunRank) => { settings.look = { ...settings.look, gunRank } })
    this.choice('#view', [[true, 'Close up'], [false, 'As in play']], () => this.close, (v) => { this.close = v })
    this.wardrobe()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.armoury')) b.onclick = () => hooks.armoury()
    $('#leave').onclick = () => hooks.leave()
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

  private paint() {
    for (const f of this.painters) f()
    this.hooks.change()
  }

  private choice<T>(where: string, options: readonly (readonly [T, string])[], now: () => T, pick: (v: T) => void) {
    const buttons = options.map(([value, label]) => el('button', { type: 'button', textContent: label, onclick: () => { pick(value); this.paint() } }))
    $(where).append(...buttons)
    const mark = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === now())))
    this.painters.push(mark)
    mark()
  }

  /** One row per theme and one column per slot. A theme's name wears all of it. */
  private wardrobe() {
    const { settings } = this
    const wear = (id: SetId, slots: readonly Slot[]) => {
      settings.look = { ...settings.look, ...Object.fromEntries(slots.map((s) => [s, id])) }
      this.paint()
    }
    const rows = (Object.keys(SETS) as SetId[]).map((id) => {
      const { name, colors } = SETS[id]
      const button = (label: string, slots: readonly Slot[], ...kids: Node[]) => {
        const b = el('button', { type: 'button', onclick: () => wear(id, slots) }, ...kids)
        b.setAttribute('aria-label', label)
        const mark = () => b.setAttribute('aria-pressed', String(slots.every((s) => settings.look[s] === id)))
        this.painters.push(mark)
        mark()
        return b
      }
      return el('tr', {}, el('th', {}, button(`Wear all of ${name}`, SLOTS, new Text(name))), ...SLOTS.map((s) => {
        const swatch = el('i')
        swatch.style.background = `linear-gradient(135deg, ${colors.body} 0 34%, ${colors.trim} 0 52%, ${s === 'cloak' ? colors.cloth : colors.glow} 0)`
        return el('td', {}, button(`${name} ${s}`, [s], swatch))
      }))
    })
    $('#looks').append(el('tr', {}, el('td'), ...SLOTS.map((s) => el('th', { textContent: sentence(s) }))), ...rows)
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
    if (mode === 'armoury') $('#leave').focus()
    if (mode === 'dead') $('#again').focus()
    if (mode === 'playing') (document.activeElement as HTMLElement | null)?.blur()
    $('#sent').textContent = ''
  }

  /** How much of the window's width the armoury covers. */
  panel() {
    return $('#armoury').offsetWidth
  }

  private shown = ''
  hud(run: Run, tune: Tune) {
    const hp = Math.max(0, run.hero.hp / tune.health)
    const now = `${hp.toFixed(3)}|${run.hero.ammo}|${run.hero.loadout.gun}|${tune.ammo}|${run.wave}|${run.foes.length}`
    if (now === this.shown) return
    this.shown = now
    $('#hp i').style.width = $('#hp b').style.width = `${hp * 100}%`
    $('#hp').setAttribute('aria-valuenow', String(Math.ceil(run.hero.hp)))
    document.body.classList.toggle('low', hp > 0 && hp < 0.3)
    // Only what the gun in hand can spend is lit, so an empty launcher looks empty.
    const { cost } = GUNS[run.hero.loadout.gun]
    const shots = Math.floor(run.hero.ammo / cost) * cost
    $('#ammo').replaceChildren(...Array.from({ length: tune.ammo }, (_, i) => el('i', { className: i < shots ? 'full' : '' })))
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
