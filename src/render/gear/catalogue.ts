import type { OffhandId, WeaponId } from '../../sim/weapons'

/** Every set of gear, built or not. The armoury and the gallery both read this, and `docs/gear-ladder.md` has the reasoning. */

export type Path = 'iron' | 'arcane' | 'edge'
export type Tier = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const PATHS: Record<Path, { name: string; idea: string }> = {
  iron: { name: 'Iron', idea: 'Heavy plate for holding your ground' },
  arcane: { name: 'Arcane', idea: 'Robes and floating instruments' },
  edge: { name: 'Edge', idea: 'Half plate, half light, for weaving blow and spell' },
}
export const TIERS = [1, 2, 3, 4, 5, 6, 7] as const satisfies readonly Tier[]

export type Entry = {
  name: string
  idea: string
  /** Where it stands on the ladder. The earlier themes are looks outside it. */
  rung: { path: Path; tier: Tier } | null
  /** The class of weapon and off-hand the set brings. */
  weapon: WeaponId
  offhand: OffhandId
  /** What this weapon and off-hand are called, once they are built. */
  weaponName?: string
  offhandName?: string
  /** Built, but still being worked on. */
  draft?: true
}
const on = (path: Path) => (tier: Tier, name: string, weapon: WeaponId, offhand: OffhandId, idea: string, made: Pick<Entry, 'weaponName' | 'offhandName' | 'draft'> = {}): Entry =>
  ({ name, idea, rung: { path, tier }, weapon, offhand, ...made })
const [iron, arcane, edge] = [on('iron'), on('arcane'), on('edge')]
const earlier = (name: string, idea: string): Entry => ({ name, idea, rung: null, weapon: 'blade', offhand: 'sidearm' })

export const CATALOGUE = {
  leather: iron(1, 'Leather', 'blade', 'sidearm', 'One black hide, boiled hard and waxed, with a war cap that hides the face.', { weaponName: 'Worn sword', offhandName: 'Old pistol', draft: true }),
  hound: iron(2, 'Hound', 'hammer', 'rifle', "A war dog's snout and collar in dark iron, with one great shoulder.", { weaponName: 'Kennel maul', offhandName: 'Long scent', draft: true }),
  drake: iron(3, 'Drake', 'polearm', 'launcher', 'The first horns and scales of a young dragon.', { weaponName: 'Hookfang', offhandName: 'Firedrake', draft: true }),
  belfry: iron(4, 'Belfry', 'hammer', 'launcher', 'Bells for a helm and shoulders, with clappers hanging inside.'),
  piston: iron(5, 'Piston', 'hammer', 'rifle', 'One huge hydraulic arm, with rams that travel as you move.'),
  monolith: iron(6, 'Monolith', 'blade', 'launcher', 'Standing stones for shoulders, taller than the head and cut with light.'),
  wyrm: iron(7, 'Wyrm', 'blade', 'sidearm', 'The lower jaw of a dragon-god still guards the throat. Its wings hang in tatters.', { weaponName: 'Oathbreaker', offhandName: 'Spur', draft: true }),

  tarpaulin: arcane(1, 'Tarpaulin', 'polearm', 'catalyst', 'A waxed sheet for a hood, and copper wire twisted into charms.'),
  inkwell: arcane(2, 'Inkwell', 'polearm', 'catalyst', "A scribe's layered coat, hung with long paper strips."),
  censer: arcane(3, 'Censer', 'polearm', 'catalyst', 'A tall split mitre, and smoking lamps that swing at the waist.'),
  astrolabe: arcane(4, 'Astrolabe', 'polearm', 'catalyst', 'A broad disc collar with sliding rules and star marks.'),
  stormglass: arcane(5, 'Stormglass', 'polearm', 'catalyst', 'Glass domes on the shoulders, with lightning trapped inside.', { weaponName: 'Groundfall', offhandName: 'Caught storm', draft: true }),
  cathode: arcane(6, 'Cathode', 'polearm', 'catalyst', 'A blank screen for a face, and veils of scanlines that weigh nothing.'),
  eventide: arcane(7, 'Eventide', 'polearm', 'catalyst', 'A dark disc that swallows light, and robes that fray into stars.'),

  splint: edge(1, 'Splint', 'blade', 'sidearm', 'One arm bound in leaf springs, the other bare.'),
  lineman: edge(2, 'Lineman', 'polearm', 'catalyst', "Cable wound round the sword arm, over a climber's harness."),
  reed: edge(3, 'Reed', 'blade', 'sidearm', 'Organ pipes stepped down one shoulder, and a narrow slit mask.'),
  shrike: edge(4, 'Shrike', 'polearm', 'catalyst', 'Hooked plates raked back along one side, over a long split tail.'),
  galvan: edge(5, 'Galvan', 'blade', 'sidearm', 'Plate on one half, a bare coil frame on the other, and sparks between.'),
  pendulum: edge(6, 'Pendulum', 'polearm', 'catalyst', 'Blades hung from a high yoke, swinging half a beat behind you.'),
  paradox: edge(7, 'Paradox', 'blade', 'sidearm', 'A plated saint on one side and a figure of pure light on the other.', { weaponName: 'Both edges', offhandName: 'The counterpart', draft: true }),

  /** Its place on the ladder went to Hound. */
  bellows: { ...iron(2, 'Bellows', 'hammer', 'launcher', 'Shoulders ribbed like a forge bellows, glowing between the ribs as they breathe.', { weaponName: 'Drop forge', offhandName: 'Clinker', draft: true }), rung: null },
  calm: { ...earlier('Drake, calmer', 'Two broad ribs a side, and plates told apart by shade.'), weapon: 'polearm', offhand: 'launcher' },
  bold: { ...earlier('Drake, bold', 'A pale belly and big plain plates.'), weapon: 'polearm', offhand: 'launcher' },
  cinder: earlier('Cinder', 'A furnace knight with fire behind every grate.'),
  reliquary: earlier('Reliquary', 'A walking shrine of spires and cold blue light.'),
  verdant: earlier('Verdant', 'Old armour the forest has taken back.'),
  null: earlier('Null', 'Smooth black ceramic with violet light in the seams.'),
  vesper: earlier('Vesper', 'A moth knight in dusty wings.'),
  fathom: earlier('Fathom', 'A deep-sea diver with a lure.'),
  warden: earlier('Warden', 'A plain knight in pale steel.'),
  courier: earlier('Courier', 'A light messenger with a long scarf.'),
  pilgrim: earlier('Pilgrim', 'A robed wanderer with a lantern.'),
} satisfies Record<string, Entry>
export type SetId = keyof typeof CATALOGUE
/** The same data, for code that only knows it has some set. */
export const entry = (id: SetId): Entry => CATALOGUE[id]
/** `vite build --mode preview` offers only the sets cut for the hero's new body, so that Aidan can judge them on their own. */
export const PREVIEW = import.meta.env.MODE === 'preview'
export const offered = (id: SetId) => !PREVIEW || ['leather', 'hound', 'drake', 'calm', 'bold', 'wyrm'].includes(id)
export const SET_IDS = (Object.keys(CATALOGUE) as SetId[]).filter((id) => offered(id) || entry(id).rung)
