import { ARENAS, type ArenaId } from '../sim/arenas'
import { isEndless, isOpen } from '../sim/area'
import { type Grade, GRADES } from '../sim/dungeon'
import { isBoss } from '../sim/foes'
import { isCamp } from '../sim/camp'
import { asleep } from '../sim/horde'
import type { Dive } from '../sim/dive'
import type { DiveId } from '../sim/places'
import { type Foe, type FoeKind, type Hero, isOver, type Run, secondsLeft, stands } from '../sim/run'
import { HARDEST, NORMAL, tuneAt, turned, wordFor as wordForDial } from '../sim/difficulty'
import { TUNING, type Tune, type TuneKey } from '../sim/tune'
import type { ExaltedWay } from '../render/temper'
import { SPELL_LEVELS, type SpellId, type SpellLevel, SPELLS } from '../sim/spells'
import { canPay, WHOLE } from '../sim/dust'
import { GUNS } from '../sim/weapons'
import { HUES } from '../render/spells/looks'
import { type Material, wordFor } from '../profile/economy'
import type { Item } from '../profile/items'
import type { Find, Thing } from '../profile/profile'
import { type SignatureId, SIGNATURES } from '../sim/weapons'
import { NEWS } from './news'
import { $, ARENA_NAMES, buildSlider, el } from './page'
import type { Settings } from './settings'
import { plainly } from '../profile/items'
import { hangSheet, icon } from './things'

const FOE_NAMES: Record<FoeKind, string> = { husk: 'Husk', acolyte: 'Acolyte', brute: 'Brute', mite: 'Mite', ram: 'Ram', bulwark: 'Bulwark', bloat: 'Bloat', choir: 'Choir',
  briarling: 'Briarling', wasp: 'Rustwasp', owl: 'Lantern owl', bear: 'Root bear', boar: 'Stack boar', tortoise: 'Boiler tortoise', toad: 'Spore toad', doe: 'Moss doe', hound: 'Hound', doorkeeper: 'The Doorkeeper', stag: 'The Iron Stag' }
/** More than this at once would bury the fight. */
const MOST_BARS = 3

const sentence = (k: string) => k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (c) => c.toUpperCase())

export type Mode = 'title' | 'playing' | 'paused' | 'dead' | 'done' | 'loading' | 'testing' | 'inventory' | 'crafting' | 'trade'
/** How a dive went, as the screens after a fall and at the end tell it. */
export type Sum = { time: number; kills: number; falls: number; found: readonly Find[]; stuff: readonly Stuff[] }
/** So much of a material. */
export type Stuff = { item: Material; n: number }
const stuffOf = ({ item, n }: Stuff) => sentence(wordFor(item, n))
/** What there is to say about a find besides its name. */
const tempered = ({ temper }: Find) => (temper ? `Temper ${temper}` : '')
type Hooks = { change(): void; inventory(): void; leave(): void; begin(): void; carryOn(): void; descend(id: DiveId, partner: boolean): void; again(): void; startOver(): void; bringBack(): void; stand(): void; title(): void; camp(): void; talk(): void; resume(): void; speedTest(): void; note(text: string): Promise<boolean> }

export class UI {
  /** Each marks which buttons are pressed, from the settings. Run after every choice, because one choice can move several. */
  private painters: (() => void)[] = []

  constructor(private settings: Settings, private hooks: Hooks) {
    hangSheet()
    $('#news').replaceChildren(...NEWS.map((n) => el('li', { textContent: n })))
    $('#version').textContent = `Build ${__VERSION__}`
    const arenas = (Object.keys(ARENAS) as ArenaId[]).map((id) => [id, ARENA_NAMES[id]] as const)
    this.choice('#arenas', arenas, () => settings.arena, (v) => { settings.arena = v })
    this.choice<Settings['scheme']>('#schemes', [['keys', 'WASD'], ['mouse', 'Click to move']], () => settings.scheme, (v) => { settings.scheme = v })
    this.choice('#pixels', [[216, 'Chunky'], [360, 'Medium'], [540, 'Fine']], () => settings.rows, (v) => { settings.rows = v })
    this.choice<Settings['blows']>('#combat', [['layered', 'Layered'], ['now', 'Before'], ['a', 'A'], ['b', 'B'], ['c', 'C']], () => settings.blows, (v) => { settings.blows = v })
    this.choice<Grade>('#grades', GRADES.map((g) => [g, sentence(g)]), () => settings.grade, (v) => { settings.grade = v })
    this.choice<Settings['signature']>('#signature', [['own', "The weapon's own"], ...(Object.keys(SIGNATURES) as SignatureId[]).map((id) => [id, SIGNATURES[id].name] as const)], () => settings.signature, (v) => { settings.signature = v })
    this.choice<Settings['spell']>('#spells', [['none', 'None'], ...(Object.keys(SPELLS) as SpellId[]).map((id) => [id, SPELLS[id].name] as const)], () => settings.spell, (v) => { settings.spell = v })
    this.choice<SpellLevel>('#level', SPELL_LEVELS.map((n) => [n, String(n)]), () => settings.spellLevel, (v) => { settings.spellLevel = v })
    this.painters.push(() => this.spell())
    this.spell()
    this.choice<ExaltedWay>('#exalted', [['a', 'A'], ['b', 'B']], () => settings.exalted, (v) => { settings.exalted = v })
    this.painters.push(buildSlider('#body', () => settings.build, (v) => { settings.build = v; this.paint() }))
    for (const b of document.querySelectorAll<HTMLButtonElement>('.open-inventory')) b.onclick = () => hooks.inventory()
    $('#carry').onclick = () => hooks.carryOn()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.leave')) b.onclick = () => hooks.leave()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.to-camp')) b.onclick = () => hooks.camp()
    $('#talk').onclick = () => hooks.talk()
    for (const id of ['volume', 'ambience'] as const) {
      const slider = $<HTMLInputElement>(`#${id}`)
      slider.value = String(settings[id])
      slider.oninput = () => { settings[id] = Number(slider.value); hooks.change() }
    }
    this.sliders()
    $('#begin').onclick = () => hooks.begin()
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-dive]')) b.onclick = () => hooks.descend(b.dataset.dive as DiveId, 'partner' in b.dataset)
    for (const b of document.querySelectorAll<HTMLButtonElement>('.again')) b.onclick = () => hooks.again()
    for (const b of document.querySelectorAll<HTMLButtonElement>('.home')) b.onclick = () => hooks.title()
    $('#stand').onclick = () => hooks.stand()
    $('#speed').onclick = () => hooks.speedTest()
    $('#resume').onclick = () => hooks.resume()
    $('#reset').onclick = () => { settings.difficulty = NORMAL; settings.tune = tuneAt(NORMAL); this.sliders(); hooks.change() }
    this.startOver()
    for (const form of document.querySelectorAll<HTMLFormElement>('form')) form.onsubmit = async (e) => {
      e.preventDefault()
      const box = form.querySelector('textarea')!
      if (!box.value.trim()) return
      const sent = await hooks.note(box.value.trim())
      form.querySelector('[role=status]')!.textContent = sent ? 'Saved. Claude will read it next session.' : 'Could not save the note. It is still in the box.'
      if (sent) box.value = ''
    }
  }

  /** What the spell being tried does, and what each level up to the one it is at has added. */
  private spell() {
    const { spell, spellLevel } = this.settings
    $('#level').closest<HTMLElement>('.row')!.hidden = spell === 'none'
    if (spell === 'none') return $('#spell').replaceChildren('A spell is a heavy attack from further off. It takes all the dust you have, so you need a full bar. You keep your gun.')
    const { does, levels } = SPELLS[spell]
    $('#spell').replaceChildren(does, el('ol', {}, ...levels.map(({ adds }, i) => el('li', { textContent: adds, className: i < spellLevel ? 'has' : '' }))))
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

  /** The dial, which says where the sliders start. */
  private dial() {
    const { settings } = this
    const input = el('input', { type: 'range', min: '0', max: String(HARDEST), step: '1' })
    const out = el('output')
    input.setAttribute('aria-label', 'Difficulty')
    input.value = String(settings.difficulty)
    out.textContent = wordForDial(settings.difficulty)
    input.setAttribute('aria-valuetext', out.textContent)
    input.oninput = () => {
      settings.difficulty = Number(input.value)
      settings.tune = turned(settings.tune, settings.difficulty)
      this.sliders()
      this.hooks.change()
      // The dial was just drawn again, and is still in the player's hand.
      $<HTMLInputElement>('#difficulty input').focus()
    }
    $('#difficulty').replaceChildren(input, out)
  }

  /** Asked twice, because it is a whole character. The one before is kept, so that it can come back. */
  private startOver() {
    const ask = $('#over'), sure = $('#sure')
    ask.onclick = () => { ask.hidden = true; sure.hidden = false; $('#not').focus() }
    $('#not').onclick = () => { ask.hidden = false; sure.hidden = true; ask.focus() }
    $('#yes').onclick = () => this.hooks.startOver()
    $('#back').onclick = () => this.hooks.bringBack()
  }
  /** Whether there is a character to start over from, and one that was set aside before. */
  character(own: boolean, before: boolean) {
    $('#character').hidden = !own
    $('#back').hidden = !before
  }

  private sliders() {
    const { tune, difficulty } = this.settings
    const starts = tuneAt(difficulty)
    this.dial()
    $('#tuning').replaceChildren(...Object.entries(TUNING).map(([group, items]) =>
      el('fieldset', {}, el('legend', { textContent: group }), ...Object.entries(items).map(([k, [, min, max]]) => {
        const key = k as TuneKey
        const out = el('output')
        const paint = () => { out.textContent = String(tune[key]); out.className = tune[key] === starts[key] ? '' : 'changed' }
        const step = max > 20 || key === 'lives' ? 1 : max > 5 ? 0.5 : max > 1 ? 0.05 : 0.005
        const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step) })
        input.value = String(tune[key])
        input.oninput = () => { tune[key] = Number(input.value); paint(); this.hooks.change() }
        paint()
        return el('label', {}, el('span', { textContent: sentence(key) }), input, out)
      }))))
  }

  /** `stands` is whether a hero who fell may get up again, and `beside` whether there is a partner. */
  mode(mode: Mode, run: Run, canStand: boolean, beside: boolean) {
    document.body.dataset.mode = mode
    const arena = isEndless(run.area)
    document.body.classList.toggle('diving', !arena)
    document.body.classList.toggle('camping', isCamp(run.area))
    $('#stand').hidden = !canStand
    $('#dead .to-camp').hidden = arena
    $('#dead .over').hidden = arena || canStand
    $('#dead h1').textContent = !beside ? 'You fell' : run.lives > 0 ? 'You both fell' : 'No lives left'
    $('#dead .over').textContent = beside ? (run.lives > 0 ? 'Nobody was left standing. This dive is over.' : 'The last of your lives is gone. This dive is over.') : 'Nobody climbs back out of a dungeon. This dive is over.'
    if (mode === 'title') $('#title .ways button:not([hidden])').focus()
    if (mode === 'done') $('#done .to-camp').focus()
    if (mode === 'dead') $(canStand ? '#stand' : arena ? '#dead .again' : '#dead .to-camp').focus()
    if (mode === 'paused') $('#resume').focus()
    if (mode === 'playing') (document.activeElement as HTMLElement | null)?.blur()
    for (const s of document.querySelectorAll('form [role=status]')) s.textContent = ''
  }

  /** Which place this dive is in, and how to come back to it. */
  seed(dive: Dive | null) {
    for (const p of document.querySelectorAll<HTMLElement>('.seed')) {
      p.hidden = !dive
      if (dive?.id === 'delve') p.replaceChildren(`Laid out by seed ${dive.seed}. `, el('a', { href: `/?seed=${dive.seed}`, textContent: 'Always dive here' }), ' or ', el('a', { href: '/', textContent: 'somewhere new' }), '.')
      else if (dive) p.replaceChildren('Drawn by hand. ', el('a', { href: '/', textContent: 'Dive somewhere new' }), '.')
    }
  }

  /** Says how a dive or a run in the arena went, on the screen that is about to show it. */
  tell(where: '#dead' | '#done', run: Run, { time, kills, falls, found, stuff }: Sum) {
    const [first] = run.groups
    const broken = `${kills} ${kills === 1 ? 'husk' : 'husks'} broken`
    const clock = `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`
    const fell = falls ? `fell ${falls === 1 ? 'once' : `${falls} times`}` : 'never fell'
    $(`${where} .result`).textContent = isEndless(run.area) ? `Wave ${'wave' in first ? first.wave : 0}, ${broken}` : where === '#dead' ? `${run.area.name}, ${clock}, ${broken}` : `${clock}, ${broken}, ${fell}`
    const row = (item: Item | Material, name: string, news: string) => el('li', {}, icon(item), el('span', { textContent: name }), el('small', { textContent: news }))
    $(`${where} .found`).replaceChildren(...stuff.map((s) => row(s.item, stuffOf(s), `+${s.n}`)), ...found.map((f) => row(f.item, plainly(f.item), tempered(f))))
    $(`${where} .safe`).hidden = !found.length && !stuff.length
  }

  /**
   * What the title, the end of a dive and the inventory's buttons offer, which depends on the profile. Nothing can be played before there is one. `carry` is the
   * dive that was left, and while there is one the title offers nothing that would end it without a word. `smith` is something he could make better.
   */
  offer(ready: boolean, carry: string | null, fresh: number, keeping: string, stuff: Node[], smith: Thing | undefined) {
    $('#hud .purse').replaceChildren(...stuff)
    const can = smith && `The smith can temper your ${plainly(smith.kind)}`
    $('#title .to-camp span').textContent = carry === null ? 'Camp' : 'Go home'
    $('#title .to-camp small').textContent = carry === null ? (can ?? 'The smith, the trader, and the gate') : 'That dive ends. What you found is yours'
    for (const p of document.querySelectorAll<HTMLElement>('p.smith-can')) { p.hidden = !can; p.textContent = `${can}. He is at your camp.` }
    $('#title').classList.toggle('left', carry !== null)
    for (const b of document.querySelectorAll<HTMLButtonElement>('#title .needs-save')) b.disabled = !ready
    $('#carry').hidden = carry === null
    $('#carry small').textContent = carry
    for (const n of document.querySelectorAll('.open-inventory b')) n.textContent = fresh ? `${fresh} new` : ''
    $('#keeping').textContent = keeping
  }

  /** What a dungeon was fought for is held up in the world. This only says its name, large, and its temper, because it may be better than one that is owned. */
  won(name: string, temper = 1) {
    this.card(el('strong', { textContent: name }), ...(temper > 1 ? [el('span', { textContent: `Temper ${temper}` })] : []))
  }

  /** A new region, said as large as what a dungeon was fought for. */
  opened(beaten: string, next: string) {
    this.card(el('strong', { textContent: `${next} is open` }), el('span', { textContent: `${beaten} is beaten. The camp has a new gate` }))
  }
  private card(...kids: Node[]) {
    const card = $('#won')
    card.replaceChildren(...kids)
    card.getAnimations().forEach((a) => a.cancel())
    card.animate([{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'none', offset: 0.08 }, { opacity: 1, transform: 'none', offset: 0.85 }, { opacity: 0, transform: 'none' }], { duration: 4200, easing: 'ease-out' })
  }

  private bars = new Map<Foe['id'], HTMLElement>()
  /** The health of a boss, and of every elite that is after the hero, across the top. Its bar goes when it does. A boss is announced as it wakes. */
  private elites(run: Run) {
    const now = run.foes.filter((f) => (f.elite || isBoss(f)) && !asleep(run, f)).sort((a, b) => Number(isBoss(b)) - Number(isBoss(a))).slice(0, MOST_BARS)
    for (const [id, bar] of this.bars) if (!now.some((f) => f.id === id)) { bar.remove(); this.bars.delete(id) }
    for (const f of now) {
      let bar = this.bars.get(f.id)
      if (!bar) {
        const name = isBoss(f) ? FOE_NAMES[f.kind] : `Crowned ${FOE_NAMES[f.kind]}`
        if (isBoss(f)) this.banner(name)
        bar = el('li', { className: isBoss(f) ? 'boss' : '' }, el('span', { textContent: name }), el('div', {}, el('b'), el('i'), ...(isBoss(f) ? [el('u')] : [])))
        bar.role = 'progressbar'
        bar.ariaLabel = name
        $('#elites').append(bar)
        this.bars.set(f.id, bar)
      }
      const left = `${Math.ceil((f.hp / f.full) * 100)}`
      if (bar.ariaValueNow === left) continue
      bar.ariaValueNow = left
      bar.style.setProperty('--left', `${left}%`)
    }
  }

  private shown = ''
  hud(run: Run, hero: Hero, tune: Tune) {
    this.elites(run)
    const hp = Math.max(0, hero.hp / tune.health)
    const [first] = run.groups
    const place = isEndless(run.area) ? ('wave' in first && first.wave ? `Wave ${first.wave}` : '') : run.area.name
    const awake = run.foes.reduce((n, f) => n + (asleep(run, f) ? 0 : 1), 0)
    const left = awake ? `${awake} left` : run.area.exits.some((e) => isOpen(run, e)) && !isCamp(run.area) ? 'The way is open' : ''
    const { action } = hero
    // While down the bar is what has been done to save them. The seconds are always a number.
    const saved = action.kind === 'down' ? Math.min(1, action.done / action.need) : null
    const friend = run.heroes.find((h) => h !== hero)
    const count = (h: Hero) => Math.ceil(secondsLeft(h, tune))
    const mine = stands(hero) || isOver(run) ? '' : `${action.kind === 'down' ? 'Down' : 'Back in'} ${count(hero)}`
    const theirs = friend?.action.kind === 'dead' && !isOver(run) ? `Partner back in ${count(friend)}` : ''
    const now = `${saved?.toFixed(2)}|${mine}|${theirs}|${friend && run.lives}|${hp.toFixed(3)}|${hero.ammo}|${hero.loadout.gun}|${tune.ammo}|${hero.dust.toFixed(2)}|${hero.loadout.signature}|${JSON.stringify(hero.loadout.spell)}|${tune.dustToFill}|${place}|${left}`
    if (now === this.shown) return
    this.shown = now
    const full = `${(saved ?? hp) * 100}%`
    $('#hp i').style.width = $('#hp b').style.width = full
    $('#hp').classList.toggle('down', !stands(hero))
    $('#hp em').textContent = mine
    $('#hp').setAttribute('aria-valuenow', String(Math.ceil(hero.hp)))
    document.body.classList.toggle('low', hp > 0 && hp < 0.3)
    const { cost } = GUNS[hero.loadout.gun]
    // Only what the gun can spend is lit, so an empty mortar looks empty.
    const shots = Math.floor(hero.ammo / cost) * cost
    $('#ammo').replaceChildren(...Array.from({ length: tune.ammo }, (_, i) => el('i', { className: i < shots ? 'full' : '' })))
    const { spell, signature } = hero.loadout
    const { costs, name } = SIGNATURES[signature]
    const bar = $('#dust')
    const share = Math.min(1, hero.dust / tune.dustToFill)
    // What is spent goes at once.
    bar.classList.toggle('spent', share * 100 < Number(bar.getAttribute('aria-valuenow')))
    bar.style.setProperty('--full', `${share * 100}%`)
    bar.style.setProperty('--each', `${costs * 100}%`)
    bar.setAttribute('aria-valuenow', String(Math.floor(share * 100)))
    const says = (where: string, what: string, paid: boolean) => {
      $(where).classList.toggle('ready', paid)
      $(where).setAttribute('aria-label', `${what}, ${paid ? 'ready' : 'not enough dust'}`)
    }
    says('#heavy', name, canPay(hero, costs, tune))
    $('#cast').hidden = !spell
    if (spell) {
      $('#cast').style.setProperty('--hue', HUES[spell.id])
      says('#cast', SPELLS[spell.id].name, canPay(hero, WHOLE, tune))
    }
    $('#lives').hidden = !friend
    if (friend) {
      const most = Math.max(run.lives, Math.round(tune.lives))
      $('#lives').replaceChildren('Lives ', ...Array.from({ length: most }, (_, i) => el('b', { className: i < run.lives ? 'on' : '' })), ' ', el('span', { textContent: theirs }))
      $('#lives').setAttribute('aria-label', `${run.lives} of ${most} lives left`)
    }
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
  /** They asked for more than their dust pays for. */
  lacks() {
    $('#dust').animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], { duration: 160 })
  }
  update() {
    $('#update').hidden = false
  }
}
