import { $, el } from './page'
import type { Button } from './pad'
import type { Way } from './menu'
import type { Settings } from './settings'

/** Every control, for the screen that explains them and the short list on the title. A button that changes what it does is changed here too. */
type Device = 'pad' | 'keys'
type Row = { does: string; with: readonly string[]; more?: string }

/** Beside the picture of the controller, from the top down. `at` is where the line from it ends, on a picture of 400 by 300. */
const PAD: Record<'left' | 'right' | 'top', readonly (Row & { at: readonly [number, number] })[]> = {
  left: [
    { does: 'Dash', with: ['LT'], at: [112, 32] },
    { does: 'Spell', with: ['LB', 'RT'], more: 'Hold LB, aim with the right stick, and press RT', at: [92, 60] },
    { does: 'Move', with: ['Left stick'], at: [101, 124] },
    { does: 'Map', with: ['D-pad up'], at: [148, 157] },
    { does: 'Controls', with: ['D-pad down'], at: [150, 183] },
  ],
  right: [
    { does: 'Shoot', with: ['RT'], at: [288, 32] },
    { does: 'Attack', with: ['X', 'RB'], more: 'Either one', at: [308, 60] },
    { does: 'Heavy attack', with: ['Y'], more: 'Hold it to aim first', at: [294, 97] },
    { does: 'Talk, or drop in', with: ['B'], more: 'Hold it to go down', at: [314, 119] },
    { does: 'Dash', with: ['A'], more: 'Also calls off a heavy attack', at: [294, 140] },
    { does: 'Aim', with: ['Right stick'], at: [262, 174] },
  ],
  top: [{ does: 'Inventory', with: ['View'], at: [180, 106] }, { does: 'Pause', with: ['Menu'], at: [220, 106] }],
}
const keysFor = (scheme: Settings['scheme']): readonly (readonly Row[])[] => [
  [
    ...(scheme === 'keys' ? [{ does: 'Move', with: ['W', 'A', 'S', 'D'] }, { does: 'Attack', with: ['Left click'] }]
      : [{ does: 'Move', with: ['Left click'], more: 'On the floor' }, { does: 'Attack', with: ['Left click'], more: 'On an enemy, or hold Shift to stand still' }]),
    { does: 'Heavy attack', with: ['E'], more: 'Hold it to aim first' },
    { does: 'Shoot', with: ['Right click'], more: 'Or Q' },
    { does: 'Spell', with: ['R'], more: 'Where the pointer is' },
    { does: 'Dash', with: ['Space'], more: 'Also calls off a heavy attack' },
  ],
  [
    { does: 'Talk, or drop in', with: ['F'], more: 'Hold it to go down' },
    { does: 'Map', with: ['M'] },
    { does: 'Inventory', with: ['Tab'] },
    { does: 'Controls', with: ['C'] },
    { does: 'Pause', with: ['Esc'] },
  ],
]

const row = ({ does, with: by, more }: Row) => el('li', {}, el('span', {}, ...by.map((b) => el('kbd', { className: /^[ABXY]$/.test(b) ? b.toLowerCase() : '', textContent: b }))), el('strong', { textContent: does }), ...(more ? [el('small', { textContent: more })] : []))
const list = (rows: readonly Row[], className = '') => el('ul', { className }, ...rows.map(row))

/** Lines from the middle of each name's row to what it names. The rows share the height of the picture evenly. */
function lines() {
  const side = (rows: (typeof PAD)['left'], x: number, bend: number) => rows.map(({ at }, i) => `<path d="M${x} ${((i + 0.5) / rows.length) * 300}H${bend}L${at}"/>`).join('')
  return side(PAD.left, 0, 26) + side(PAD.right, 400, 374) + PAD.top.map(({ at }) => `<path d="M${at[0]} 0V${at[1]}"/>`).join('')
}
const PICTURE = `<svg viewBox="0 0 400 300" aria-hidden="true">
<path fill="#4b4163" d="M104 46 112 20l22-3 6 25zM296 46l-8-26-22-3-6 25z"/><path fill="#6f6684" d="M80 72 94 52l56-6v14zM320 72l-14-20-56-6v14z"/>
<path fill="#2a2140" d="M112 66h176l40 24 42 134-14 36-32 4-42-56H118l-42 56-32-4-14-36L72 90z"/>
<path fill="#3c3059" d="M112 66h176l40 24-46 8H118l-46-8z"/><path fill="#1d1630" d="m76 264-32-4-14-36 24-8zM324 264l32-4 14-36-24-8z"/>
<g fill="#120e1f"><circle cx="120" cy="124" r="25"/><circle cx="244" cy="174" r="25"/><path d="M146 146h20v14h14v20h-14v14h-20v-14h-14v-20h14z"/></g>
<g fill="#6f6684"><circle cx="120" cy="122" r="17"/><circle cx="244" cy="172" r="17"/><path d="M150 150h12v14h14v12h-14v14h-12v-14h-14v-12h14z"/><path d="M172 106h16v12h-16zM212 106h16v12h-16z"/></g>
<g fill="#8d84a3"><circle cx="120" cy="120" r="11"/><circle cx="244" cy="170" r="11"/></g>
<circle cx="284" cy="97" r="11" fill="#ffb24c"/><circle cx="263" cy="118" r="11" fill="#55a8ff"/><circle cx="305" cy="118" r="11" fill="#f0564a"/><circle cx="284" cy="139" r="11" fill="#7bd34f"/>
<g class="lines">${lines()}</g></svg>`

/** The screen with the controls. `at` is the tab that is open, and nothing else is kept here. */
export class Guide {
  private at: Device = 'pad'
  private scheme: Settings['scheme'] = 'keys'

  constructor() {
    const picture = el('figure', {}, list(PAD.top, 'top'))
    picture.insertAdjacentHTML('beforeend', PICTURE)
    $('#guide [data-tab=pad]').append(list(PAD.left, 'left'), picture, list(PAD.right))
    for (const tab of this.tabs()) tab.onclick = () => this.show(tab.dataset.of as Device)
    // Plugging one in, or losing it, is as good as asking for the other list.
    addEventListener('gamepadconnected', () => this.show('pad'))
    addEventListener('gamepaddisconnected', () => this.show('keys'))
  }
  private tabs() { return [...document.querySelectorAll<HTMLElement>('#guide [role=tab]')] }

  open(device: Device, scheme: Settings['scheme']) {
    this.scheme = scheme
    this.show(device)
  }
  private show(device: Device) {
    this.at = device
    $('#guide [data-tab=keys]').replaceChildren(...keysFor(this.scheme).map((rows) => list(rows)))
    for (const tab of this.tabs()) tab.ariaSelected = String(tab.dataset.of === device)
    for (const page of document.querySelectorAll<HTMLElement>('#guide [data-tab]')) page.hidden = page.dataset.tab !== device
  }
  go(way: Way) { if (way === 'left' || way === 'right') this.show(way === 'left' ? 'pad' : 'keys') }
  press(button: Button) { if (button === 'lb' || button === 'rb') this.show(this.at === 'pad' ? 'keys' : 'pad') }
  update() {}
  /** Nothing in it to step back from. */
  back() { return false }
  close() {}
}
