import { ARENAS, type ArenaId } from '../sim/arenas'
import { armsOf, BUILT, built, type BuiltId, entry, glowOf, outfit, PATHS, type Path, SET_IDS, type SetId, SLOTS, TIERS, wield } from '../render/gear'
import { LEVELS, TEMPER } from '../render/temper'
import { isEndless, isOpen } from '../sim/area'
import { asleep } from '../sim/horde'
import type { DiveId } from '../sim/places'
import type { Run } from '../sim/run'
import { defaultTune, TUNING, type Tune, type TuneKey } from '../sim/tune'
import { type ArmId, gunOf, isWeapon, OFFHANDS, WEAPONS } from '../sim/weapons'
import { NEWS } from './news'
import { $, ARENA_NAMES, el } from './page'
import type { Settings } from './settings'

const sentence = (k: string) => k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase())

export type Mode = 'title' | 'playing' | 'paused' | 'dead' | 'done' | 'testing' | 'armoury'
type Hooks = { change(): void; armoury(): void; leave(): void; begin(): void; descend(id: DiveId): void; again(): void; stand(): void; title(): void; resume(): void; speedTest(): void; note(text: string): Promise<boolean> }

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
    this.choice('#view', [[true, 'Close up'], [false, 'As in play']], () => this.close, (v) => { this.close = v })
    this.ladder()
    this.temper()
    this.mix()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.armoury')) b.onclick = () => hooks.armoury()
    $('#leave').onclick = () => hooks.leave()
    const volume = $<HTMLInputElement>('#volume')
    volume.value = String(settings.volume)
    volume.oninput = () => { settings.volume = Number(volume.value); hooks.change() }
    this.sliders()
    $('#begin').onclick = () => hooks.begin()
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-dive]')) b.onclick = () => hooks.descend(b.dataset.dive as DiveId)
    for (const b of document.querySelectorAll<HTMLButtonElement>('.again')) b.onclick = () => hooks.again()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.home')) b.onclick = () => hooks.title()
    $('#stand').onclick = () => hooks.stand()
    $('#speed').onclick = () => hooks.speedTest()
    $('#resume').onclick = () => hooks.resume()
    $('#reset').onclick = () => { Object.assign(settings.tune, defaultTune()); this.sliders(); hooks.change() }
    for (const form of document.querySelectorAll<HTMLFormElement>('form')) form.onsubmit = async (e) => {
      e.preventDefault()
      const box = form.querySelector('textarea')!
      if (!box.value.trim()) return
      const sent = await hooks.note(box.value.trim())
      form.querySelector('[role=status]')!.textContent = sent ? 'Saved. Claude will read it next session.' : 'Could not save the note. It is still in the box.'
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

  /** Every set in its place on the climb, highest first. One that is not built yet still shows what is to come. */
  private ladder() {
    const { settings } = this
    const now = () => JSON.stringify([settings.look, settings.loadout])
    const button = (id: SetId) => {
      const { name, idea, draft } = entry(id)
      const pick = () => {
        $('#idea').textContent = built(id) ? (draft ? `${idea} Still a draft.` : idea) : `${idea} Not made yet.`
        if (!built(id)) return
        Object.assign(settings, outfit(id, settings.look.level))
        this.paint()
      }
      const b = el('button', { type: 'button', textContent: name, className: built(id) ? '' : 'empty', onclick: pick })
      if (!built(id)) { b.setAttribute('aria-disabled', 'true'); return b }
      b.setAttribute('aria-label', `Wear all of ${name}`)
      b.style.setProperty('--glow', glowOf(id))
      const mark = () => {
        const { look, loadout } = outfit(id, settings.look.level)
        b.setAttribute('aria-pressed', String(now() === JSON.stringify([look, loadout])))
      }
      this.painters.push(mark)
      mark()
      return b
    }
    const paths = Object.keys(PATHS) as Path[]
    const at = (path: Path, tier: number) => SET_IDS.find((id) => entry(id).rung?.path === path && entry(id).rung?.tier === tier)!
    $('#ladder').append(
      el('tr', {}, el('td'), ...paths.map((p) => el('th', { textContent: PATHS[p].name }))),
      ...[...TIERS].reverse().map((tier) => el('tr', {}, el('th', { textContent: String(tier) }), ...paths.map((p) => el('td', {}, button(at(p, tier)))))),
    )
    $('#earlier').append(...SET_IDS.filter((id) => !entry(id).rung).map(button))
  }

  private temper() {
    const { settings } = this
    this.choice('#temper', LEVELS.map((level) => [level, String(level)] as const), () => settings.look.level, (level) => { settings.look = { ...settings.look, level } })
    const say = () => { const { name, look } = TEMPER[settings.look.level]; $('#temper-step').textContent = `${name}. ${look}.` }
    this.painters.push(say)
    say()
  }

  /** One list for each piece, so any of them can come from another set. */
  private mix() {
    const { settings } = this
    const list = (label: string, options: HTMLElement[], now: () => string, pick: (v: string) => void) => {
      const s = el('select', {}, ...options)
      s.id = `mix-${label}`
      s.onchange = () => { pick(s.value); this.paint() }
      const mark = () => { s.value = now() }
      this.painters.push(mark)
      mark()
      return el('label', {}, el('span', { textContent: sentence(label) }), s)
    }
    const option = (value: string, text: string) => Object.assign(el('option', { textContent: text }), { value })
    const arms = (holds: (id: ArmId) => boolean, all: Record<string, { name: string }>) => Object.keys(all).filter((k) => holds(k as ArmId)).map((arm) => {
      const group = el('optgroup', {}, ...BUILT.filter((id) => armsOf(id).includes(arm as ArmId)).map((id) => option(`${arm}/${id}`, `${entry(id).name} ${all[arm].name.toLowerCase()}`)))
      group.label = all[arm].name
      return group
    })
    const take = (v: string) => { const [arm, id] = v.split('/') as [ArmId, BuiltId]; Object.assign(settings, wield(settings, arm, id)) }
    const held = (arm: ArmId) => `${arm}/${settings.look.arms[arm]}`
    $('#mix').append(
      ...SLOTS.map((slot) => list(slot, BUILT.map((id) => option(id, entry(id).name)), () => settings.look[slot], (id) => { settings.look = { ...settings.look, [slot]: id } })),
      list('weapon', arms(isWeapon, WEAPONS), () => held(settings.loadout.weapon), take),
      list('off-hand', arms((id) => !isWeapon(id), OFFHANDS), () => held(settings.loadout.offhand), take),
    )
    const warn = () => { $('#uncast').hidden = settings.loadout.offhand !== 'catalyst' }
    this.painters.push(warn)
    warn()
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

  mode(mode: Mode, run: Run, sum: { time: number; kills: number; falls: number }) {
    document.body.dataset.mode = mode
    document.body.classList.toggle('diving', !isEndless(run.area))
    const arena = isEndless(run.area)
    const [first] = run.groups
    const broken = `${sum.kills} ${sum.kills === 1 ? 'husk' : 'husks'} broken`
    const clock = `${Math.floor(sum.time / 60)}:${String(sum.time % 60).padStart(2, '0')}`
    $('#stand').hidden = arena
    if (mode === 'dead') $('#result').textContent = arena ? `Wave ${'wave' in first ? first.wave : 0}, ${broken}` : `${run.area.name}, ${clock}, ${broken}`
    if (mode === 'done') $('#sum').textContent = `${clock}, ${broken}, ${sum.falls ? `fell ${sum.falls === 1 ? 'once' : `${sum.falls} times`}` : 'never fell'}`
    if (mode === 'title') $('[data-dive]').focus()
    if (mode === 'done') $('#done button').focus()
    if (mode === 'armoury') $('#leave').focus()
    if (mode === 'dead') $(arena ? '#dead .again' : '#stand').focus()
    if (mode === 'playing') (document.activeElement as HTMLElement | null)?.blur()
    for (const s of document.querySelectorAll('form [role=status]')) s.textContent = ''
  }

  /** How much of the window's width the armoury covers. */
  panel() {
    return $('#armoury').offsetWidth
  }

  private shown = ''
  hud(run: Run, tune: Tune) {
    const hp = Math.max(0, run.hero.hp / tune.health)
    const [first] = run.groups
    const place = isEndless(run.area) ? ('wave' in first && first.wave ? `Wave ${first.wave}` : '') : run.area.name
    const awake = run.foes.reduce((n, f) => n + (asleep(run, f) ? 0 : 1), 0)
    const left = awake ? `${awake} left` : run.area.exits.some((e) => isOpen(run, e)) ? 'The way is open' : ''
    const now = `${hp.toFixed(3)}|${run.hero.ammo}|${run.hero.loadout.offhand}|${tune.ammo}|${place}|${left}`
    if (now === this.shown) return
    this.shown = now
    $('#hp i').style.width = $('#hp b').style.width = `${hp * 100}%`
    $('#hp').setAttribute('aria-valuenow', String(Math.ceil(run.hero.hp)))
    document.body.classList.toggle('low', hp > 0 && hp < 0.3)
    const gun = gunOf(run.hero.loadout)
    // Only what the gun in hand can spend is lit, so an empty launcher looks empty.
    const shots = gun ? Math.floor(run.hero.ammo / gun.cost) * gun.cost : 0
    $('#ammo').replaceChildren(...(gun ? Array.from({ length: tune.ammo }, (_, i) => el('i', { className: i < shots ? 'full' : '' })) : ['No spells yet']))
    $('#wave').textContent = place
    $('#left').textContent = left
  }

  banner(text: string) {
    const b = $('#banner')
    b.textContent = text
    b.getAnimations().forEach((a) => a.cancel())
    b.animate([{ opacity: 0, letterSpacing: '.5em' }, { opacity: 1, letterSpacing: '.12em', offset: 0.2 }, { opacity: 1, letterSpacing: '.1em', offset: 0.7 }, { opacity: 0, letterSpacing: '.08em' }], { duration: 1700, easing: 'ease-out' })
  }
  /** Covers the change from one room to the next. */
  fade() {
    $('#fade').animate([{ opacity: 1 }, { opacity: 1, offset: 0.25 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' })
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
