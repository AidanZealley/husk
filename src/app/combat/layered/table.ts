import type { Moment } from '../../../render/crowd'
import { specOf } from '../../../sim/foes.ts'
import type { Blow, FoeKind, RunEvent } from '../../../sim/run'
import { type GunId, type Loadout, type WeaponId, WEAPONS } from '../../../sim/weapons.ts'
import type { Fighter, Mix, Note } from '../style'

/**
 * What a fight is made of, in layers. One table says what each weapon adds, the other what each material adds. Neither knows of the
 * other, so a new weapon or enemy is one line here and is right with everything there already is. Every layer named here is a few takes
 * on the tape, under the id its place in the table gives it: `sword-air`, `hit-flesh`, `kill-flesh`.
 */

/** `force` is how hard it strikes whatever it strikes: harder is louder and lower. */
type Arm = { force: number; edge: Mix; weight?: Mix } & ({ /** The rush of a swing. All that a miss is. */ air: Mix } | { shot: Mix })

/** What the hero attacks with. One without a line here keeps its old swing or shot, and what it hits still answers. */
export const ARMS: Partial<Record<WeaponId | GunId, Arm>> = {
  sword: {
    force: 1,
    air: { gain: 0.4, rank: 1, air: true },
    edge: { gain: 0.4, rank: 2, dip: 0.3 },
    weight: { gain: 0.32, rank: 2, dip: 0.3 },
  },
  heavy: {
    force: 1.6,
    air: { gain: 0.5, rank: 1, air: true },
    edge: { gain: 0.6, rank: 3, dip: 0.8 },
    weight: { gain: 0.55, rank: 3, dip: 0.8 },
  },
  pistol: {
    force: 0.5,
    shot: { gain: 0.6, rank: 1 },
    edge: { gain: 0.25, rank: 1 },
  },
}

/** What is struck. `end` is what is left when something made of it dies. */
export const MATERIALS = {
  /** Leathery and wet under it. */
  flesh: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.3, rank: 1, many: true } },
  /** Dry and brittle: bone, shell, old cloth over both. */
  bone: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.3, rank: 1, many: true } },
  /** Plate over something heavy. */
  iron: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.45, rank: 2, many: true } },
  /** The floor, when a blow ends in it. */
  stone: { hit: { gain: 1.15, rank: 3, dip: 1 } },
} satisfies Record<string, { hit: Mix; end?: Mix }>
type Body = Exclude<keyof typeof MATERIALS, 'stone'>

/** What each enemy is made of, and the only place that says so. */
export const MADE_OF: Record<FoeKind, Body> = {
  husk: 'flesh', acolyte: 'bone', mite: 'bone', bloat: 'flesh', ram: 'iron', brute: 'iron', bulwark: 'iron', choir: 'iron', doorkeeper: 'iron',
}

/** What belongs to no weapon and no body: a raised shield, and what a sweep through a whole group leaves behind. */
const OTHERS: Record<string, Mix> = {
  shield: { gain: 0.6, rank: 2, dip: 0.2 },
  heap: { gain: 1.15, rank: 2 },
}

/** Every layer there is, by its id on the tape. */
export const MIXES: Record<string, Mix> = {
  ...OTHERS,
  ...Object.fromEntries(Object.entries(ARMS).flatMap(([arm, { force: _, ...layers }]) => Object.entries(layers).map(([layer, mix]) => [`${arm}-${layer}`, mix]))),
  ...Object.fromEntries(Object.entries(MATERIALS).flatMap(([of, layers]) => Object.entries(layers).map(([layer, mix]) => [`${layer === 'end' ? 'kill' : 'hit'}-${of}`, mix]))),
}

/** What a blow was struck with. The blast of another enemy was not struck with anything. */
const armOf = (blow: Blow, { weapon, gun }: Loadout) => (blow === 'burst' ? null : blow === 'blast' ? 'mortar' : blow === 'bolt' ? gun : weapon)
/** Anything big sounds lower than something small made of the same. */
const sizeOf = (foe: FoeKind) => (specOf({ kind: 'husk' }).size / specOf({ kind: foe }).size) ** 0.4

/** The layers an event sets off, or null if it is not for these to play. */
export function notesOf(e: RunEvent | Moment, { loadout }: Fighter): Note[] | null {
  switch (e.type) {
    case 'swing': {
      if (!ARMS[e.weapon]) return null
      const { time, active, ground } = WEAPONS[e.weapon].swings[e.n]
      // Loudest at the instant it starts to hurt. The return cut is a little higher, and the one that ends in the floor lower.
      return [{ id: `${e.weapon}-air`, crest: time * active[0], pitch: ground ? 0.85 : 1 + (e.n % 2) * 0.08 }]
    }
    // The rush of the swing is loudest here already.
    case 'sweep': return ARMS[e.weapon] ? [] : null
    case 'shot': return ARMS[e.gun] ? [{ id: `${e.gun}-shot` }] : null
    case 'slam': return [...struck(loadout.weapon, 1), { id: 'hit-stone', loud: e.size, pitch: e.size ** -0.4 }]
    case 'hit':
    case 'kill': {
      // This one's death is a blast.
      if (e.type === 'kill' && specOf({ kind: e.foe }).blast) return null
      const arm = armOf(e.blow, loadout)
      const force = (arm && ARMS[arm]?.force) ?? 0.8
      const pitch = sizeOf(e.foe)
      const body: Note = { id: `hit-${MADE_OF[e.foe]}`, loud: force ** 0.7, pitch: pitch * force ** -0.2 }
      return [...struck(arm, e.blow === 'back' ? 1.06 : 1), body, ...(e.type === 'kill' ? [{ id: `kill-${MADE_OF[e.foe]}`, pitch }] : [])]
    }
    // The blade meets iron and stops there, so nothing of the body is heard.
    case 'block': return [...struck(armOf(e.blow, loadout), 1).slice(0, 1), { id: 'shield' }]
    case 'break': return [{ id: 'shield', pitch: 0.7 }, { id: 'kill-iron' }]
    default: return null
  }
}

/** What a weapon brings to any blow that lands. */
function struck(arm: WeaponId | GunId | null, pitch: number): Note[] {
  const layers = arm && ARMS[arm]
  if (!layers) return []
  return [{ id: `${arm}-edge`, pitch }, ...(layers.weight ? [{ id: `${arm}-weight` }] : [])]
}
