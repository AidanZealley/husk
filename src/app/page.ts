import { cut } from '../render/gear/forge'
import { BUILD } from '../render/frame'
import type { ArenaId } from '../sim/arenas'

/** What both pages, the game and the gear gallery, are built with. */
export const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
type Props = { textContent?: string; className?: string; type?: string; min?: string; max?: string; step?: string; onclick?: () => void }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag)
  Object.assign(e, props)
  e.append(...kids)
  return e
}

export const ARENA_NAMES: Record<ArenaId, string> = { crypt: 'Ember Crypt', reliquary: 'Neon Reliquary', wilds: 'Titan Wilds' }

cut.sides = Number(localStorage.getItem('husk.sides') ?? 8)

/** Slides the hero's proportions from tall to stocky. Returns what puts the slider back in step with the setting. */
export function buildSlider(where: string, now: () => number, pick: (heads: number) => void) {
  const { tallest, stockiest, step } = BUILD
  const input = el('input', { type: 'range', min: String(-tallest), max: String(-stockiest), step: String(step) })
  const out = el('output')
  input.setAttribute('aria-label', 'Body, from tall to stocky')
  input.oninput = () => pick(-Number(input.value))
  // For comparing the two while Aidan chooses. Kept on this device only.
  const blocky = el('button', { type: 'button', textContent: 'Blocky', onclick: () => { cut.sides = cut.sides ? 0 : 8; localStorage.setItem('husk.sides', String(cut.sides)); pick(now()); mark() } })
  $(where).append(input, out, blocky)
  const mark = () => {
    input.value = String(-now())
    blocky.setAttribute('aria-pressed', String(!!cut.sides))
    out.textContent = `${now().toFixed(2)} heads`
    input.setAttribute('aria-valuetext', out.textContent)
  }
  mark()
  return mark
}

/** Saves a note for the next session to read. False if it did not arrive. */
export const post = (body: object) =>
  fetch('/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, sides: cut.sides, build: __VERSION__ }) }).then((r) => r.ok, () => false)

/** Whether the live build is newer than this page. */
export const stale = () =>
  fetch('/version.json', { cache: 'no-store' }).then((r) => r.json(), () => null).then((v) => !!v && v.version !== __VERSION__)
