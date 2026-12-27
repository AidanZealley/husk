import { BUILD } from '../render/frame'
import type { ArenaId } from '../sim/arenas'

/** What both pages, the game and the gear gallery, are built with. */
export const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
type Props = { textContent?: string; href?: string; className?: string; type?: string; min?: string; max?: string; step?: string; onclick?: () => void }
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag)
  Object.assign(e, props)
  e.append(...kids)
  return e
}

export const ARENA_NAMES: Record<ArenaId, string> = { crypt: 'Ember Crypt', reliquary: 'Neon Reliquary', wilds: 'Titan Wilds', terrace: 'The Terrace', gallery: 'The Ash Gallery' }

/** Slides the hero's proportions from tall to stocky. Returns what puts the slider back in step with the setting. */
export function buildSlider(where: string, now: () => number, pick: (heads: number) => void) {
  const { tallest, stockiest, step } = BUILD
  const input = el('input', { type: 'range', min: String(-tallest), max: String(-stockiest), step: String(step) })
  const out = el('output')
  input.setAttribute('aria-label', 'Body, from tall to stocky')
  input.oninput = () => pick(-Number(input.value))
  $(where).append(input, out)
  const mark = () => {
    input.value = String(-now())
    out.textContent = `${now().toFixed(2)} heads`
    input.setAttribute('aria-valuetext', out.textContent)
  }
  mark()
  return mark
}

/** The page as `pnpm dev` serves it, which has what is only for working on the game. */
export const DEV = !!import.meta.env.DEV

/** The copy anyone can reach. It takes no notes and shows none of the controls that are for working on the game. */
export const PUBLIC = import.meta.env.MODE === 'public'

/** Saves a note for the next session to read, marked as a bot's if a script drives the page. False if it did not arrive. */
export const post = (body: object) =>
  PUBLIC ? Promise.resolve(false) : fetch('/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, ...(navigator.webdriver && { bot: true }), build: __VERSION__ }) }).then((r) => r.ok, () => false)

/** Whether the live build is newer than this page. */
export const stale = () =>
  fetch('/version.json', { cache: 'no-store' }).then((r) => r.json(), () => null).then((v) => !!v && v.version !== __VERSION__)
