import type { Moment } from '../../../render/crowd'
import { specOf } from '../../../sim/foes.ts'
import type { AttackId, Blow, CommonKind, FoeKind, RunEvent } from '../../../sim/run'
import { type GunId, type Loadout, type WeaponId, WEAPONS } from '../../../sim/weapons.ts'
import type { Fighter, Floor, Miss, Mix, Note } from '../style'

/**
 * What the game is made of, in layers. One table says what each weapon adds to a blow, another what each material adds. Neither knows of
 * the other, so a new weapon or enemy is one line here and is right with everything there already is. Whatever is not a blow is in
 * `SAID`, by its own name. Every layer named here is a few takes on the tape, under the id its place in the table gives it: `sword-air`,
 * `hit-flesh`, `kill-flesh`, `warn-ram`.
 */

/** `force` is how hard it strikes whatever it strikes: harder is louder and lower. A mortar has no edge, because it strikes with its blast. */
type Arm = { force: number; edge?: Mix; weight?: Mix } & ({ /** The rush of a swing. All that a miss is. `back` and `leap` are for a weapon whose cut on the way back, or whose leap, has its own. */ air: Mix; back?: Mix; leap?: Mix } | { shot: Mix })

/** What the hero attacks with. */
export const ARMS: Record<WeaponId | GunId, Arm> = {
  sword: {
    force: 1,
    air: { gain: 0.4, rank: 1, lane: 'air' },
    back: { gain: 0.4, rank: 1, lane: 'air' },
    leap: { gain: 0.46, rank: 1, lane: 'air' },
    edge: { gain: 0.4, rank: 2, dip: 0.3 },
    weight: { gain: 0.32, rank: 2, dip: 0.3 },
  },
  heavy: {
    force: 1.6,
    air: { gain: 0.5, rank: 1, lane: 'air' },
    edge: { gain: 0.6, rank: 3, dip: 0.8 },
    weight: { gain: 0.55, rank: 3, dip: 0.8 },
  },
  staff: {
    force: 1.15,
    air: { gain: 0.4, rank: 1, lane: 'air' },
    edge: { gain: 0.42, rank: 2, dip: 0.3 },
    weight: { gain: 0.36, rank: 2, dip: 0.3 },
  },
  pistol: {
    force: 0.5,
    shot: { gain: 0.6, rank: 1 },
    edge: { gain: 0.25, rank: 1 },
  },
  piercer: {
    force: 0.85,
    shot: { gain: 0.75, rank: 2, dip: 0.3 },
    edge: { gain: 0.4, rank: 1 },
  },
  mortar: {
    force: 1.2,
    shot: { gain: 0.8, rank: 2, dip: 0.4 },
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

/** A warning is heard from the instant an attack begins. One that can be shrugged off is quiet, and one that cannot pushes the fight down under it. */
const warning = (gain: number, dip = 0): Mix => ({ gain, rank: dip ? 3 : 2, dip, lane: 'warning' })

/** What the Doorkeeper does that has no sounds of its own yet: the warning and the blow each borrows. Give one a line in `ATTACKS` and takes on the tape, and delete it here. */
export const BORROWED = {
  stomp: { warn: { id: 'warn-bulwark', pitch: 1 }, strike: [{ id: 'hit-stone', pitch: 0.8 }] },
  sweep: { warn: { id: 'warn-ram', pitch: 1 }, strike: [{ id: 'strike-doorkeeper-charge', pitch: 1.15 }] },
  shatter: { warn: { id: 'warn-doorkeeper-wedge', pitch: 1 }, strike: [{ id: 'door-land' }, { id: 'boom', pitch: 0.8 }, { id: 'shards', loud: 1.4 }] },
  stamp: { warn: { id: 'warn-bulwark', pitch: 1.1 }, strike: [{ id: 'hit-stone', pitch: 0.75 }] },
  cleave: { warn: { id: 'warn-bulwark', pitch: 1 }, strike: [{ id: 'strike-doorkeeper-charge', pitch: 1.3 }] },
  backhand: { warn: { id: 'warn-husk', pitch: 1 }, strike: [{ id: 'strike-doorkeeper-charge', pitch: 1.4 }] },
  quake: { warn: { id: 'warn-brute', pitch: 1 }, strike: [{ id: 'door-land', pitch: 1.1 }, { id: 'boom', loud: 0.8, pitch: 0.85 }] },
  gore: { warn: { id: 'warn-ram', pitch: 1 }, strike: [{ id: 'strike-ram', loud: 1.4 }] },
} satisfies Partial<Record<AttackId, { warn: Note; strike: Note[] }>>
const borrowed = (attack?: AttackId) => (attack && attack in BORROWED ? BORROWED[attack as keyof typeof BORROWED] : null)

/**
 * What each enemy does to the hero, by its kind, or by kind and attack for one that has several. `warn` is the wind-up and `strike` the
 * instant it lands or lets go: a layer of its own, or a list of others.
 */
export const ATTACKS: Record<CommonKind | `doorkeeper-${Exclude<AttackId, keyof typeof BORROWED>}`, { warn: Mix; strike: Mix | Note[] }> = {
  husk: { warn: warning(0.72), strike: { gain: 0.16, rank: 0 } },
  mite: { warn: warning(0.62), strike: { gain: 0.1, rank: 0 } },
  acolyte: { warn: warning(0.72), strike: { gain: 0.32, rank: 1 } },
  choir: { warn: warning(0.84, 0.6), strike: { gain: 0.4, rank: 2 } },
  bulwark: { warn: warning(0.84, 0.6), strike: { gain: 0.32, rank: 2 } },
  ram: { warn: warning(1.0, 1), strike: { gain: 0.42, rank: 2 } },
  bloat: { warn: warning(0.84, 1), strike: [] },
  brute: { warn: warning(1.1, 1), strike: [{ id: 'hit-stone', pitch: 0.95 }] },
  'doorkeeper-knock': { warn: warning(1.3, 1), strike: [{ id: 'door-land' }, { id: 'hit-stone', pitch: 0.8 }] },
  'doorkeeper-charge': { warn: warning(1.3, 1), strike: { gain: 0.65, rank: 3, dip: 0.6 } },
  'doorkeeper-wedge': { warn: warning(1.3, 1), strike: [{ id: 'door-land', pitch: 1.15 }, { id: 'hit-iron', loud: 1.2, pitch: 0.7 }] },
}
/** How an enemy dies, if it leaves more than its material does. Not heard with the blow that did it. */
const DEATHS: Partial<Record<FoeKind, Note[]>> = {
  bloat: [{ id: 'boom', pitch: 1.1, loud: 0.9 }, { id: 'gore' }],
  // Only the end of it. It fell a while before, and bursts now, which `felled` and `erupt` say.
  doorkeeper: [{ id: 'kill-doorkeeper' }],
}

/** What belongs to no weapon, body or attack. */
const OTHERS: Record<string, Mix> = {
  shield: { gain: 0.6, rank: 2, dip: 0.2 },
  /** What a sweep through a whole group leaves behind. */
  heap: { gain: 0.95, rank: 2 },
  boom: { gain: 1, rank: 3, dip: 1 },
  shards: { gain: 0.45, rank: 1 },
  gore: { gain: 0.5, rank: 2 },
  'door-land': { gain: 1.2, rank: 3, dip: 1 },
  'kill-doorkeeper': { gain: 1, rank: 3, dip: 1 },
  felled: { gain: 1.1, rank: 3, dip: 1 },
  loosed: { gain: 0.6, rank: 2 },
  /** Its door, struck. */
  gate: { gain: 0.6, rank: 2, dip: 0.2 },
  stunned: { gain: 0.35, rank: 2 },
  snap: { gain: 0.25, rank: 1 },
  omen: { gain: 1.1, rank: 3, lane: 'warning' },
  step: { gain: 0.3, rank: 0 },
  land: { gain: 0.07, rank: 0 },
  hurt: { gain: 0.95, rank: 3, dip: 1 },
  fallen: { gain: 1, rank: 3, dip: 1, shared: true },
  dash: { gain: 0.28, rank: 1, lane: 'air' },
  empty: { gain: 0.14, rank: 1 },
  spark: { gain: 0.14, rank: 0 },
  'tread-stone': { gain: 0.1, rank: 0 },
  'tread-grit': { gain: 0.08, rank: 0 },
  door: { gain: 0.7, rank: 3 },
  drop: { gain: 0.3, rank: 2 },
  ore: { gain: 0.22, rank: 2 },
  core: { gain: 0.4, rank: 3 },
  smith: { gain: 0.45, rank: 2 },
  forged: { gain: 0.45, rank: 3 },
}

/**
 * What everything that is not a blow sounds like, by the name of its event. An event with a line here is heard without anything else
 * being done. Gear, health and prizes have none, because they keep the notes they always had.
 */
export const SAID: Record<string, Note[]> = {
  blast: [{ id: 'boom' }, { id: 'shards' }],
  erupt: [{ id: 'boom', pitch: 0.88 }, { id: 'shards', pitch: 0.8 }, { id: 'kill-iron', pitch: 0.8 }],
  crash: [{ id: 'hit-stone', loud: 0.8, pitch: 1.1 }, { id: 'hit-iron', loud: 1.2, pitch: 0.75 }, { id: 'stunned' }],
  felled: [{ id: 'felled' }],
  loosed: [{ id: 'loosed' }],
  // Borrowed too.
  shock: [{ id: 'step', loud: 1.6, pitch: 0.7 }],
  // The strike has said it already.
  cast: [],
  snap: [{ id: 'snap' }],
  omen: [{ id: 'omen' }],
  step: [{ id: 'step' }],
  land: [{ id: 'land' }],
  hurt: [{ id: 'hurt' }],
  down: [{ id: 'fallen' }],
  dead: [{ id: 'fallen' }],
  lost: [{ id: 'fallen', pitch: 0.85 }],
  dash: [{ id: 'dash' }],
  empty: [{ id: 'empty' }],
  spark: [{ id: 'spark' }],
  descend: [{ id: 'door' }],
  leave: [{ id: 'door', loud: 0.6, pitch: 1.2 }],
  drop: [{ id: 'drop' }],
  // At work all the time, so it is only just there.
  smith: [{ id: 'smith', loud: 0.35 }],
  forged: [{ id: 'forged' }],
}

/** What is picked up and is not gear. */
export const TAKEN: Partial<Record<string, Note[]>> = { ore: [{ id: 'ore' }], cores: [{ id: 'core' }] }

/** The other ways for the everyday sword to miss, beside A, which is in `ARMS`. To choose one, give its recipes A's names and delete this, `Miss` and the setting. */
const MISSES = Object.fromEntries((['b', 'c', 'd'] as const).flatMap((miss) => (['air', 'back', 'leap'] as const).map((own) => [`sword-${own}-${miss}`, (ARMS.sword as Record<string, Mix | number>)[own] as Mix])))

/** Every layer there is, by its id on the tape. */
export const MIXES: Record<string, Mix> = {
  ...MISSES,
  ...OTHERS,
  ...Object.fromEntries(Object.entries(ARMS).flatMap(([arm, { force: _, ...layers }]) => Object.entries(layers).map(([layer, mix]) => [`${arm}-${layer}`, mix]))),
  ...Object.fromEntries(Object.entries(MATERIALS).flatMap(([of, layers]) => Object.entries(layers).map(([layer, mix]) => [`${layer === 'end' ? 'kill' : 'hit'}-${of}`, mix]))),
  ...Object.fromEntries(Object.entries(ATTACKS).flatMap(([by, { warn, strike }]) => [[`warn-${by}`, warn], ...(Array.isArray(strike) ? [] : [[`strike-${by}`, strike]])])),
}

/** What a blow was struck with. The blast of another enemy was not struck with anything. */
const armOf = (blow: Blow, { weapon, gun }: Loadout) => (blow === 'burst' ? null : blow === 'blast' ? 'mortar' : blow === 'bolt' ? gun : weapon)
/** Anything big sounds lower than something small made of the same. */
const sizeOf = (kind: FoeKind) => (specOf({ kind: 'husk' }).size / specOf({ kind }).size) ** 0.4
/** A shield sounds as it was recorded on a bulwark, and lower on anything bigger. */
const shieldOf = (kind: FoeKind) => sizeOf(kind) / sizeOf('bulwark')
/** Which line of `ATTACKS` an enemy is on. */
const attackOf = ({ foe, attack }: { foe: FoeKind; attack?: AttackId }) => (attack ? `${foe}-${attack}` : foe) as keyof typeof ATTACKS

/** The layers an event sets off, by the hero who did it, or null if it is not for these to play. */
export function notesOf(e: RunEvent | Moment, { loadout }: Fighter, floor: Floor, miss: Miss = 'a'): Note[] | null {
  switch (e.type) {
    case 'swing': {
      const { time, active, ground, blow, leap } = WEAPONS[e.weapon].swings[e.n]
      const arm = ARMS[e.weapon]
      const own = leap && 'leap' in arm ? 'leap' : blow === 'back' && 'back' in arm ? 'back' : 'air'
      const tried = e.weapon === 'sword' && miss !== 'a' ? `-${miss}` : ''
      // Loudest at the instant it starts to hurt. Without layers of their own the return cut is a little higher, and the blow that ends in the floor lower.
      return [{ id: `${e.weapon}-${own}${tried}`, crest: time * active[0], pitch: own !== 'air' ? 1 : ground ? 0.85 : 1 + (e.n % 2) * 0.08 }]
    }
    // The rush of the swing is loudest here already.
    case 'sweep': return []
    case 'shot': return [{ id: `${e.gun}-shot` }]
    case 'slam': return [...struck(loadout.weapon, 1), { id: 'hit-stone', loud: e.size, pitch: e.size ** -0.4 }]
    case 'hit':
    case 'kill': {
      const death = e.type === 'kill' && DEATHS[e.foe]
      if (death) return death
      const arm = armOf(e.blow, loadout)
      const force = arm ? ARMS[arm].force : 0.8
      const pitch = sizeOf(e.foe)
      const body: Note = { id: `hit-${MADE_OF[e.foe]}`, loud: force ** 0.7, pitch: pitch * force ** -0.2 }
      return [...struck(arm, e.blow === 'back' ? 1.06 : 1), body, ...(e.type === 'kill' ? [{ id: `kill-${MADE_OF[e.foe]}`, pitch }] : [])]
    }
    // The blade meets iron and stops there, so nothing of the body is heard.
    case 'block': return [...struck(armOf(e.blow, loadout), 1).slice(0, 1), e.foe === 'doorkeeper' ? { id: 'gate' } : { id: 'shield', pitch: shieldOf(e.foe) }]
    case 'break': return [{ id: 'shield', pitch: 0.7 * shieldOf(e.foe) }, { id: 'kill-iron' }]
    case 'windup': return borrowed(e.attack) ? [borrowed(e.attack)!.warn] : [{ id: `warn-${attackOf(e)}` }]
    case 'strike': {
      if (borrowed(e.attack)) return borrowed(e.attack)!.strike
      const { strike } = ATTACKS[attackOf(e)]
      return Array.isArray(strike) ? strike : [{ id: `strike-${attackOf(e)}` }]
    }
    // Loose grit lies on the zone's stones.
    case 'tread': return floor === 'earth' ? [{ id: 'tread-grit', loud: 1.3 }] : floor === 'grit' ? [{ id: 'tread-stone' }, { id: 'tread-grit', loud: 0.6 }] : [{ id: 'tread-stone' }]
    // A whole door runs into the wall, and not only a head.
    case 'crash': return e.foe === 'doorkeeper' ? [{ id: 'door-land', loud: 0.9, pitch: 1.1 }, { id: 'stunned', pitch: 0.75 }] : SAID.crash
    // What a dungeon was fought for keeps its chord.
    case 'drop':
    case 'find': return e.prize ? null : e.type === 'find' ? TAKEN[e.item] ?? null : SAID.drop
    default: return SAID[e.type] ?? null
  }
}

/** What a weapon brings to any blow that lands. */
function struck(arm: WeaponId | GunId | null, pitch: number): Note[] {
  if (!arm) return []
  const { edge, weight } = ARMS[arm]
  return [...(edge ? [{ id: `${arm}-edge`, pitch }] : []), ...(weight ? [{ id: `${arm}-weight` }] : [])]
}
