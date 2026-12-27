import { canPay, costOf } from '../sim/dust'
import { asleep } from '../sim/horde'
import { type Hero, isOver, type Run, stands } from '../sim/run'
import { isSpell, type SkillId, skillOf } from '../sim/skills'
import type { Tune } from '../sim/tune'
import { GUNS } from '../sim/weapons'
import { HUES } from '../render/spells/looks'
import { card } from './cards'
import { $, el } from './page'
import { clamp, Motes, NIGHT, shade, Sheet } from './pixels'

/**
 * Health, dust and shots, and above them the cards of the heavy attack and the spell, held as a small hand. A card waits half behind the bars and
 * fills as dust comes, and rises with a burst of light once there is enough of it. The hand spreads to let the spell out. If nobody uses a card, it hops now and then for as long as there is a fight. `watch` is the only writer of what is eased here, and
 * everything it eases follows the run, which knows nothing of it.
 */

/** Of its own pixels, which are `--k` of the page's each. */
const [WIDE, HIGH] = [130, 90]
/** Health is as high as the other two together. They are cut into parts, and this width cuts evenly into 4 and into 8 with a line between. */
const BARS = { x: 6, wide: 87, health: { y: 62, high: 8 }, dust: { y: 72, high: 4 }, shots: { y: 78, high: 4 } } as const
/** Where each card is and how many degrees it leans, in a closed hand and a spread one. */
const HAND = { heavy: { x: [10, 10], lean: [-5, -7] }, cast: { x: [25, 43], lean: [6, 7] } } as const
const [TOP, CARD] = [27, 25]
/** How far behind the bars a card waits. They hide all of it that is lower than their top. */
const SINKS = 15
/** With less of their health than this the bar beats, as the edges of the picture do. */
const LOW = 0.3
/** Seconds a card is ready before it hops, and between one hop and the next. */
const HOPS = 5

const RED = ['#2a0812', '#5c1020', '#98192a', '#d8303c', '#ff6a52', '#ffc79a']
/** The colour is `DUST` in render/dust.ts. */
const DUST = { foot: '#b9a985', full: '#f6ecd0', flash: '#ffffff' }
const EMPTY = '#1c1430'
/** Dust is cut where a quick sword's heavy attack is paid for. The gun's bar has a part for each shot it holds. */
const QUARTERS = 4
/** Whether a pixel is the line after one of `parts` equal parts. */
const cut = (along: number, parts: number) => {
  const at = Math.round(along * BARS.wide), size = (BARS.wide + 1) / parts
  return Math.floor((at + 1) / size + 1e-6) > Math.floor(at / size + 1e-6)
}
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
  /** A flash when the dust is full. */
  private full = 0
  /** How far the hand is spread, from 0 to 1. */
  private spread = 0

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

  /** They asked for more than their dust pays for. */
  lacks() { for (const slot of Object.values(this.slots)) if (!slot.ready) slot.lacks = 1 }

  draw(run: Run, hero: Hero, tune: Tune, dt: number) {
    this.time += dt
    this.watch(hero, tune, dt)
    const fight = run.foes.some((f) => !asleep(run, f))
    const { ready, since } = this.slots.cast, moves = Math.min(1, since * 5)
    // A little past where it stops, and back.
    this.spread = ready ? 1 - (1 - moves) ** 2 + 0.16 * Math.sin(moves * Math.PI) : (1 - moves) ** 2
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
      const [from, to] = [BARS.x + hp * BARS.wide, BARS.x + this.hp * BARS.wide]
      this.motes.add(Math.min(26, 4 + Math.round((to - from) * 0.8)), (from + to) / 2, BARS.health.y + 3, ['#ffffff', RED[4], RED[2]], { speed: 55, g: 150, life: 0.7, size: 2, wide: to - from })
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
    this.full = was < 1 && this.dust >= 1 ? 1 : fades(this.full, dt, 0.45)
  }

  private card(name: 'heavy' | 'cast', hero: Hero, tune: Tune, dt: number, fight: boolean) {
    const slot = this.slots[name], node = $(`#${name}`), hand = HAND[name]
    const placed = ([shut, open]: readonly [number, number]) => shut + (open - shut) * this.spread
    const x = placed(hand.x)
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
      if (ready) this.motes.add(name === 'cast' ? 34 : 18, x + CARD / 2, TOP + CARD * 0.6, ['#ffffff', hue, hue, '#6f6684'], { speed: name === 'cast' ? 80 : 60, g: 30, life: 0.8, wide: CARD })
    }
    const says = skill ? `${skillOf(skill.id).name}, ${ready ? 'ready' : 'not enough dust'}` : 'Nothing'
    if (node.ariaLabel !== says) node.ariaLabel = says
    const up = ready ? Math.min(1, slot.since * 6) : 1 - Math.min(1, slot.since * 5), sinks = (1 - up) * SINKS
    const calm = CALM.matches, waits = slot.since % HOPS
    const hop = !calm && ready && fight && slot.since > HOPS && waits < 0.5 ? Math.abs(Math.sin(waits * 12.56)) * 6 * (1 - waits * 2) : 0
    const flash = Math.max(0, 1 - slot.since / 0.45)
    const { style } = node
    style.setProperty('--x', x.toFixed(2))
    style.setProperty('--lean', `${placed(hand.lean).toFixed(2)}deg`)
    style.setProperty('--fill', `${skill ? clamp(this.dust / costs) * 100 : 0}%`)
    style.setProperty('--down', String((sinks - hop).toFixed(2)))
    style.setProperty('--aside', String(calm ? 0 : (Math.sin(slot.lacks * 40) * slot.lacks * 3).toFixed(2)))
    style.setProperty('--grown', String((1 + (calm ? 0 : flash * (ready ? 0.16 : -0.05))).toFixed(3)))
    style.setProperty('--lit', String((1 + flash * (ready || slot.since < 0.2 ? 1.1 : 0)).toFixed(2)))
    // Light licks up from a card for as long as it is ready, more of it from a spell.
    if (ready && !calm && Math.random() < dt * (name === 'cast' ? 34 : 14)) this.motes.add(1, x + Math.random() * CARD, TOP + (Math.random() < 0.6 ? 2 : Math.random() * CARD * 1.3), ['#ffffff', hue, hue], { speed: 4, up: 16, g: -10, life: 0.9 })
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
    const { x: left, wide, health, dust: gathered, shots: charge } = BARS
    const x0 = left + (CALM.matches ? 0 : Math.round(hurt * Math.sin(t * 80) * 2))
    g.clear()
    g.bar(x0, health.y, wide, health.high, (along, row, x, y) => (along < shares ? (!up ? (row ? DUST.full : DUST.flash) : row ? shade(RED.slice(2, 5), 0.75 - row / 9 + healed * 0.5 + beat * 0.6, x, y) : RED[5]) : up && along < ghost ? '#ffe2c0' : EMPTY))
    g.bar(x0, gathered.y, wide, gathered.high, (along, row) => {
      if (cut(along, QUARTERS)) return NIGHT
      if (along >= dust) return EMPTY
      // When there is no room for more, light runs along it over and over.
      return this.full > 0.35 || (dust >= 0.999 && Math.cos((t * 0.55 - along) * 6.283) > 0.94) ? DUST.flash : row === gathered.high - 1 ? DUST.foot : row ? DUST.full : DUST.flash
    })
    // Only what the gun can spend is bright, so an empty mortar looks empty.
    const { cost } = GUNS[hero.loadout.gun]
    const shots = Math.floor(hero.ammo / cost) * cost
    g.bar(x0, charge.y, wide, charge.high, (along, row) => (cut(along, tune.ammo / cost) ? NIGHT : along < shots / tune.ammo ? (row === charge.high - 1 ? '#b8742a' : row ? '#ffb24c' : '#ffe3a0') : along < hero.ammo / tune.ammo ? '#6b4526' : EMPTY))
    g.outline(1)
    g.show()
    const says = up || isOver(run) ? '' : 'Down'
    const bar = $('#hp')
    if (bar.textContent !== says) bar.textContent = says
    bar.ariaValueNow = String(Math.round(shares * 100))
    $('#dust').ariaValueNow = String(Math.floor(clamp(hero.dust) * 100))
    $('#ammo').ariaValueNow = String(shots)
  }
}
