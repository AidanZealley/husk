import type { Arms } from '../arms/catalogue'

/** Every set of gear, built or not. The profile and the gallery both read this, and `docs/gear-ladder.md` has the reasoning. */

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
  /** A weapon and a gun that go well with it. Any others may be carried instead. */
  suits?: Arms
  /** Built, but still being worked on. */
  draft?: true
  /** Leaves the back bare. */
  noCloak?: true
}
const on = (path: Path) => (tier: Tier, name: string, idea: string, made: Pick<Entry, 'suits' | 'draft' | 'noCloak'> = {}): Entry => ({ name, idea, rung: { path, tier }, ...made })
const [iron, arcane, edge] = [on('iron'), on('arcane'), on('edge')]
const earlier = (name: string, idea: string, suits?: Arms): Entry => ({ name, idea, rung: null, suits })
const own = <Id extends Arms['weapon'] & Arms['gun']>(id: Id): Arms => ({ weapon: id, gun: id })

export const CATALOGUE = {
  leather: iron(1, 'Leather', 'One hide, boiled hard and waxed, and held together by a pale strap.', { suits: { weapon: 'worn', gun: 'old' }, draft: true, noCloak: true }),
  hound: iron(2, 'Hound', "A whole wolf's head in brown iron, over tawny hide and one great shoulder.", { suits: { weapon: 'houndstooth', gun: 'scent' }, draft: true }),
  drake: iron(3, 'Drake', 'A young dragon worn whole, with its pale belly down the front.', { suits: { weapon: 'hookfang', gun: 'firedrake' }, draft: true }),
  belfry: iron(4, 'Belfry', 'Bells for a helm and shoulders, with clappers hanging inside.'),
  piston: iron(5, 'Piston', 'One huge hydraulic arm, with rams that travel as you move.'),
  monolith: iron(6, 'Monolith', 'Standing stones for shoulders, taller than the head and cut with light.'),
  wyrm: iron(7, 'Wyrm', 'The lower jaw of a dragon-god still guards the throat. Its wings hang in tatters.', { suits: { weapon: 'oathbreaker', gun: 'spur' }, draft: true }),

  tarpaulin: arcane(1, 'Tarpaulin', 'A waxed sheet for a hood, and copper wire twisted into charms.'),
  inkwell: arcane(2, 'Inkwell', "A scribe's layered coat, hung with long paper strips."),
  censer: arcane(3, 'Censer', 'A tall split mitre, and smoking lamps that swing at the waist.'),
  astrolabe: arcane(4, 'Astrolabe', 'A broad disc collar with sliding rules and star marks.'),
  stormglass: arcane(5, 'Stormglass', 'Glass domes on the shoulders, with lightning trapped inside.', { draft: true }),
  cathode: arcane(6, 'Cathode', 'A blank screen for a face, and veils of scanlines that weigh nothing.'),
  eventide: arcane(7, 'Eventide', 'A dark disc that swallows light, and robes that fray into stars.'),

  splint: edge(1, 'Splint', 'One arm bound in leaf springs, the other bare.'),
  lineman: edge(2, 'Lineman', "Cable wound round the sword arm, over a climber's harness."),
  reed: edge(3, 'Reed', 'Organ pipes stepped down one shoulder, and a narrow slit mask.'),
  shrike: edge(4, 'Shrike', 'Hooked plates raked back along one side, over a long split tail.'),
  galvan: edge(5, 'Galvan', 'Plate on one half, a bare coil frame on the other, and sparks between.'),
  pendulum: edge(6, 'Pendulum', 'Blades hung from a high yoke, swinging half a beat behind you.'),
  paradox: edge(7, 'Paradox', 'A plated saint on one side and a figure of pure light on the other.', { suits: own('paradox'), draft: true }),

  /** Its place on the ladder went to Hound. */
  bellows: { ...iron(2, 'Bellows', 'Shoulders ribbed like a forge bellows, glowing between the ribs as they breathe.', { draft: true }), rung: null },
  thorn: { ...earlier('Thorn', 'Silver plate with a swept crest, crossed leather straps and a double horn.'), noCloak: true },
  kestrel: { ...earlier('Kestrel', 'Gold blades rise from the shoulders above emerald inlays and split mail.'), noCloak: true },
  rook: { ...earlier('Rook', 'A silver mask meets crimson plate above bladed cuffs and pointed greaves.'), noCloak: true },
  cinder: earlier('Cinder', 'A furnace knight with fire behind every grate.', own('cinder')),
  reliquary: earlier('Reliquary', 'A walking shrine of spires and cold blue light.', own('reliquary')),
  verdant: earlier('Verdant', 'Old armour the forest has taken back.', own('verdant')),
  null: earlier('Null', 'Smooth black ceramic with violet light in the seams.', own('null')),
  vesper: earlier('Vesper', 'A moth knight in dusty wings.', own('vesper')),
  fathom: earlier('Fathom', 'A deep-sea diver with a lure.', own('fathom')),
  warden: earlier('Warden', 'A plain knight in pale steel.', own('warden')),
  courier: earlier('Courier', 'A light messenger with a long scarf.', own('courier')),
  pilgrim: earlier('Pilgrim', 'A robed wanderer with a lantern.', own('pilgrim')),
} satisfies Record<string, Entry>
export type SetId = keyof typeof CATALOGUE
/** The same data, for code that only knows it has some set. */
export const entry = (id: SetId): Entry => CATALOGUE[id]
/**
 * The sets that have a model in `index.ts`, which the compiler holds to these lists. Knights are cut in five pieces and a cloak, and only
 * they can be found and owned. The others are from before the split: their chest covers everything below the neck.
 */
export const KNIGHTS = ['leather', 'hound', 'drake', 'wyrm', 'thorn', 'kestrel', 'rook'] as const satisfies readonly SetId[]
const EARLIER = ['bellows', 'stormglass', 'paradox', 'cinder', 'reliquary', 'verdant', 'null', 'vesper', 'fathom', 'warden', 'courier', 'pilgrim'] as const satisfies readonly SetId[]
export type KnightId = (typeof KNIGHTS)[number]
export type BuiltId = KnightId | (typeof EARLIER)[number]
export const isKnight = (id: string): id is KnightId => (KNIGHTS as readonly string[]).includes(id)

/** `vite build --mode preview` offers only the knights, so that Aidan can judge them on their own. */
export const PREVIEW = import.meta.env?.MODE === 'preview'
export const offered = (id: string) => !PREVIEW || isKnight(id)
export const SET_IDS = (Object.keys(CATALOGUE) as SetId[]).filter((id) => offered(id) || entry(id).rung)
export const built = (id: string): id is BuiltId => (isKnight(id) || (EARLIER as readonly string[]).includes(id)) && offered(id)
export const BUILT = SET_IDS.filter(built)
