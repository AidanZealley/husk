import { canPay, costOf } from '../sim/dust'
import { asleep } from '../sim/horde'
import { type Hero, isOver, type Run, secondsLeft, stands } from '../sim/run'
import { isSpell, type SkillId, skillOf } from '../sim/skills'
import type { Tune } from '../sim/tune'
import { GUNS } from '../sim/weapons'
import { HUES } from '../render/spells/looks'
import { card } from './cards'
import { $, el } from './page'
import { clamp, Motes, shade, Sheet } from './pixels'

/**
 * Health, dust and shots, between the cards of the heavy attack and the spell. A card waits half under the edge of the screen and fills as dust comes, and rises
 * with a burst of light once there is enough of it. If nobody uses it, it hops now and then for as long as there is a fight. `watch` is the only writer of what is eased here, and
 * everything it eases follows the run, which knows nothing of it.
 */

/** Of its own pixels, which are `scale` of the page's. The stylesheet has the cards' places. */
const [WIDE, HIGH] = [208, 96]
const LEFT = 54
const CARDS = { heavy: { x: 6, y: 32 }, cast: { x: 162, y: 32 } } as const
const CARD = 40
/** How far under the edge a card waits. */
const SINKS = 32
/** With less of their health than this the number is red and beats, as the edges of the picture do. */
const LOW = 0.3
/** Seconds a card is ready before it hops, and between one hop and the next. */
const HOPS = 5

const RED = ['#2a0812', '#5c1020', '#98192a', '#d8303c', '#ff6a52', '#ffc79a']
/** The colour is `DUST` in render/dust.ts. */
const DUST = { none: '#2a2440', foot: '#5a4a78', fills: ['#a8977e', '#e2d3ab'], full: '#f6ecd0', flash: '#ffffff' }
const EMPTY = ['#1c1430', '#2d2540']
/** Asked for less movement: what says something stays, and what only moves goes. */
const CALM = matchMedia('(prefers-reduced-motion: reduce)')

type Slot = { ready: boolean; /** Seconds since that changed. */ since: number; /** From 1 to 0 after they asked for it in vain. */ lacks: number }
const fades = (v: number, dt: number, seconds: number) => Math.max(0, v - dt / seconds)

export class Vitals {
  private under = new Sheet($('#vitals canvas'), WIDE, HIGH)
  private over = new Sheet($('#vitals .over'), WIDE, HIGH)
  private motes = new Motes()
  private slots: Record<'heavy' | 'cast', Slot> = { heavy: { ready: false, since: 0, lacks: 0 }, cast: { ready: false, since: 0, lacks: 0 } }
  private shown = { heavy: '', cast: '' }
  private time = 0
  private hp = 1
  /** What was just lost, shown pale for a moment before it goes. */
  private ghost = 1
  private wait = 0
  private hurt = 0
  private healed = 0
  private dust = 0
  /** A flash for each quarter of the dust as it is filled. */
  private quarters = [0, 0, 0, 0]

  constructor() {
    addEventListener('resize', () => this.place())
    this.place()
  }

  /** Halves only where the screen has them, so its pixels stay square. */
  private place() {
    const k = Math.min(innerHeight / 340, innerWidth / 250)
    // The whole page may ask how large it is, to stay clear of it.
    document.documentElement.style.setProperty('--k', `${Math.max(1, devicePixelRatio >= 2 ? Math.round(k * 2) / 2 : Math.round(k))}px`)
  }

  /** Whether it is in the middle of the bottom edge or at its left end. */
  stand(where: 'middle' | 'left') { document.body.classList.toggle('aside', where === 'left') }

  /** They asked for more than their dust pays for. */
  lacks() { for (const slot of Object.values(this.slots)) if (!slot.ready) slot.lacks = 1 }

  draw(run: Run, hero: Hero, tune: Tune, dt: number) {
    this.time += dt
    this.watch(hero, tune, dt)
    const fight = run.foes.some((f) => !asleep(run, f))
    for (const name of ['heavy', 'cast'] as const) this.card(name, hero, tune, dt, fight)
    this.paint(run, hero, tune)
    this.over.clear()
    this.motes.draw(this.over, dt)
    this.over.show()
  }

  private watch(hero: Hero, tune: Tune, dt: number) {
    const hp = clamp(hero.hp / tune.health)
    if (hp < this.hp - 0.004) {
      ;[this.hurt, this.wait] = [1, 0.35]
      const [from, to] = [LEFT + hp * 100, LEFT + this.hp * 100]
      this.motes.add(Math.min(26, 4 + Math.round((to - from) * 0.8)), (from + to) / 2 + 4, 56, ['#ffffff', RED[4], RED[2]], { speed: 55, g: 150, life: 0.7, size: 2, wide: to - from })
    }
    if (hp > this.hp + 0.02) this.healed = 1
    this.hp = hp
    this.wait = Math.max(0, this.wait - dt)
    this.ghost = this.ghost < hp ? hp : this.wait ? this.ghost : Math.max(hp, this.ghost - dt * 0.75)
    this.hurt = fades(this.hurt, dt, 0.32)
    this.healed = fades(this.healed, dt, 0.5)
    // What is spent goes at once, and what is gathered runs up to where it is.
    const [was, dust] = [this.dust, clamp(hero.dust)]
    this.dust = dust < was ? dust : Math.min(dust, was + dt * Math.max(0.5, (dust - was) * 5))
    this.quarters = this.quarters.map((flash, i) => (was < (i + 1) / 4 - 1e-4 && this.dust >= (i + 1) / 4 - 1e-4 ? 1 : fades(flash, dt, 0.45)))
  }

  private card(name: 'heavy' | 'cast', hero: Hero, tune: Tune, dt: number, fight: boolean) {
    const slot = this.slots[name], node = $(`#${name}`), at = CARDS[name]
    const skill: { id: SkillId; level: number } | null = name === 'heavy' ? hero.loadout.signature : hero.loadout.spell
    const costs = skill ? costOf(hero, name, tune) : 1
    const hue = skill && isSpell(skill.id) ? HUES[skill.id] : '#ffb24c'
    const ready = !!skill && stands(hero) && canPay(hero, costs)
    const now = JSON.stringify(skill)
    if (now !== this.shown[name]) {
      this.shown[name] = now
      const face = card(skill ? { ...skill, state: 'known', small: true } : { free: name === 'heavy' ? 'heavy' : 'spell' })
      node.querySelector('.face')!.replaceChildren(face, el('i', { className: 'dim' }), el('i', { className: 'shine' }))
      // What lies over a card has its outline.
      node.style.setProperty('--out', face.style.getPropertyValue('--out'))
      node.style.setProperty('--hue', hue)
      node.classList.toggle('empty', !skill)
    }
    slot.since += dt
    slot.lacks = fades(slot.lacks, dt, 0.35)
    if (ready !== slot.ready) {
      slot.ready = ready
      slot.since = 0
      node.classList.toggle('ready', ready)
      if (ready) this.motes.add(name === 'cast' ? 34 : 18, at.x + CARD / 2, at.y + CARD * 0.6, ['#ffffff', hue, hue, '#6f6684'], { speed: name === 'cast' ? 80 : 60, g: 30, life: 0.8, wide: CARD })
    }
    const says = skill ? `${skillOf(skill.id).name}, ${ready ? 'ready' : 'not enough dust'}` : 'Nothing'
    if (node.ariaLabel !== says) node.ariaLabel = says
    const up = ready ? Math.min(1, slot.since * 6) : 1 - Math.min(1, slot.since * 5), sinks = (1 - up) * SINKS
    const calm = CALM.matches, waits = slot.since % HOPS
    const hop = !calm && ready && fight && slot.since > HOPS && waits < 0.5 ? Math.abs(Math.sin(waits * 12.56)) * 6 * (1 - waits * 2) : 0
    const flash = Math.max(0, 1 - slot.since / 0.45)
    const { style } = node
    style.setProperty('--fill', `${skill ? clamp(this.dust / costs) * 100 : 0}%`)
    style.setProperty('--down', String((sinks - hop).toFixed(2)))
    style.setProperty('--aside', String(calm ? 0 : (Math.sin(slot.lacks * 40) * slot.lacks * 3).toFixed(2)))
    style.setProperty('--grown', String((1 + (calm ? 0 : flash * (ready ? 0.16 : -0.05))).toFixed(3)))
    style.setProperty('--lit', String((1 + flash * (ready || slot.since < 0.2 ? 1.1 : 0)).toFixed(2)))
    // Light licks up from a card for as long as it is ready, more of it from a spell.
    if (ready && !calm && Math.random() < dt * (name === 'cast' ? 34 : 14)) this.motes.add(1, at.x + Math.random() * CARD, at.y + (Math.random() < 0.6 ? 2 : Math.random() * CARD * 1.3), ['#ffffff', hue, hue], { speed: 4, up: 16, g: -10, life: 0.9 })
  }

  private paint(run: Run, hero: Hero, tune: Tune) {
    const { under: g, time: t, hp, ghost, dust, hurt, healed } = this
    const { action } = hero
    const up = stands(hero)
    // While they are down, what has been done to save them is where their health was.
    const saved = action.kind === 'down' ? Math.min(1, action.done / action.need) : 0
    const shares = up ? hp : saved
    const k = (t * (1.3 + 0.9 * (1 - hp / LOW))) % 1
    const beat = up && hp > 0 && hp < LOW && !CALM.matches ? Math.exp(-k * 7) + (k > 0.24 ? 0.6 * Math.exp(-(k - 0.24) * 7) : 0) : 0
    const x0 = LEFT + (CALM.matches ? 0 : Math.round(hurt * Math.sin(t * 80) * 2))
    g.clear()
    for (let i = 0; i < 10; i++) {
      const [has, had] = [shares * 10 - i, up ? ghost * 10 - i : 0]
      g.slab(x0 + i * 10, 50, 9, 16, (along, row, x, y) => (along < has ? (!up ? (row ? DUST.full : DUST.flash) : row ? shade(RED.slice(2, 5), 0.75 - row / 18 + healed * 0.5 + beat * 0.6, x, y) : RED[5]) : along < had ? '#ffe2c0' : EMPTY[row === 15 ? 1 : 0]))
    }
    for (let i = 0; i < 4; i++) {
      const has = dust * 4 - i, whole = has >= 0.999, flash = this.quarters[i] > 0.35
      g.slab(x0 - 5 + i * 25, 69, 24, 9, (along, row, x, y) => {
        if (along >= has) return row === 8 ? DUST.foot : DUST.none
        if (flash || !row) return DUST.flash
        // Dull until a quarter is whole. When all of it is, light runs along it over and over.
        const runs = dust >= 0.999 && Math.cos((t * 0.55 - (i + along) / 4) * 6.283) > 0.94
        return !whole ? shade(DUST.fills, 0.35 + 0.3 * Math.sin(t * 5 + along * 2), x, y) : runs ? DUST.flash : DUST.full
      })
    }
    // Only what the gun can spend is lit, so an empty mortar looks empty.
    const { cost } = GUNS[hero.loadout.gun]
    const shots = Math.floor(hero.ammo / cost) * cost, wide = Math.max(1, Math.round(98 / tune.ammo) - 2)
    for (let i = 0; i < tune.ammo; i++) g.slab(x0 - 9 + i * (wide + 2), 81, wide, 6, (_, row) => (i < shots ? (row ? '#ffb24c' : '#ffe3a0') : EMPTY[1]))
    if (up) g.number(Math.max(1, Math.round(hp * 100)), x0 + 53, 24 - Math.round(hurt * 3 + beat * 2), 3, (row) => (hurt > 0.5 ? '#ffffff' : healed > 0.3 ? '#e6ff9a' : hp < LOW ? RED[clamp(3 + Math.round(beat * 2) + (row < 8 ? 1 : 0), 0, 5)] : row < 9 ? '#fffaf0' : '#e6d6b4'))
    g.outline(2)
    g.show()
    const says = up || isOver(run) ? '' : `${action.kind === 'down' ? 'Down' : 'Back in'} ${Math.ceil(secondsLeft(hero, tune))}`
    const bar = $('#hp')
    if (bar.textContent !== says) bar.textContent = says
    bar.ariaValueNow = String(Math.round(shares * 100))
    $('#dust').ariaValueNow = String(Math.floor(clamp(hero.dust) * 100))
    $('#ammo').ariaValueNow = String(shots)
  }
}
