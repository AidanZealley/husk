import { idOf, placeOf } from '../../../profile/items.ts'
import { specOf } from '../../../sim/foes.ts'
import { waveOf } from '../../../sim/shocks.ts'
import type { AttackId, AttacksOf, Blow, CommonKind, FoeKind, Part } from '../../../sim/run'
import { BEAT, MARCH } from '../../../sim/casting.ts'
import { cinderAt, gyreAt, type SpellId } from '../../../sim/spells.ts'
import { type GunId, type Loadout, type SignatureId, signatureOf, type WeaponId, WEAPONS } from '../../../sim/weapons.ts'
import type { Fighter, Floor, Mix, Note, Said } from '../style'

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
    // A fourth below, which goes with the drone as well as the sword's own note does.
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
  /** Stems and the wire they grew round. */
  thorn: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.32, rank: 1, many: true } },
  /** Old copper and tin, beaten thin. */
  copper: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.34, rank: 1, many: true } },
  /** Ribs over dark iron. */
  beast: { hit: { gain: 0.72, rank: 2, many: true }, end: { gain: 0.42, rank: 2, many: true } },
  /** The Iron Stag: moss and bark, and dull iron under them. A foreleg is bare iron, and rings of how little it does. Its heart is what the whole fight is for. */
  grown: { hit: { gain: 0.72, rank: 2, many: true } },
  shank: { hit: { gain: 0.6, rank: 2, many: true } },
  heart: { hit: { gain: 1.1, rank: 3, dip: 0.5, tuned: true, many: true } },
  /** The floor, when a blow ends in it. */
  stone: { hit: { gain: 1.15, rank: 3, dip: 1 } },
} satisfies Record<string, { hit: Mix; end?: Mix }>
type Body = Exclude<keyof typeof MATERIALS, 'stone' | 'shank' | 'heart'>

/** What each enemy is made of, and the only place that says so. */
export const MADE_OF: Record<FoeKind, Body> = {
  dummy: 'flesh',
  husk: 'flesh', acolyte: 'bone', mite: 'bone', bloat: 'flesh', ram: 'iron', brute: 'iron', bulwark: 'iron', choir: 'iron', doorkeeper: 'iron', stag: 'grown',
  briarling: 'thorn', doe: 'thorn', wasp: 'copper', owl: 'copper', toad: 'copper', tortoise: 'copper', hound: 'beast', boar: 'beast', bear: 'beast',
}

/** A warning is heard from the instant an attack begins. One that can be shrugged off is quiet, and one that cannot pushes the fight down under it. */
const warning = (gain: number, dip = 0): Mix => ({ gain, rank: dip ? 3 : 2, dip, lane: 'warning' })

/**
 * What each enemy does to the hero, by its kind, or by kind and attack for one that has several. `warn` is the wind-up and `strike` the
 * instant it lands or lets go: a layer of its own, or a list of others.
 */
type Attacks = CommonKind | `doorkeeper-${AttacksOf['doorkeeper']}` | `stag-${AttacksOf['stag']}`
export const ATTACKS: Record<Attacks, { warn: Mix | Note[]; /** Its warning when it comes round again, for one that does. */ again?: Mix; strike: Mix | Note[] }> = {
  husk: { warn: warning(0.72), strike: { gain: 0.16, rank: 0 } },
  mite: { warn: warning(0.62), strike: { gain: 0.1, rank: 0 } },
  acolyte: { warn: warning(0.72), strike: { gain: 0.32, rank: 1 } },
  choir: { warn: warning(0.84, 0.6), strike: { gain: 0.4, rank: 2 } },
  bulwark: { warn: warning(0.84, 0.6), strike: { gain: 0.32, rank: 2 } },
  ram: { warn: warning(1.0, 1), strike: { gain: 0.42, rank: 2 } },
  bloat: { warn: { ...warning(0.84, 1), held: true }, strike: [] },
  brute: { warn: warning(1.1, 1), strike: [{ id: 'hit-stone', pitch: 0.95 }] },
  briarling: { warn: warning(0.76), strike: { gain: 0.34, rank: 1 } },
  wasp: { warn: warning(0.68), strike: { gain: 0.18, rank: 0 } },
  // Its strike is the pod on its way, and `sprout-owl` is it landing.
  owl: { warn: warning(0.76), strike: { gain: 0.36, rank: 2, lane: 'warning' } },
  doe: { warn: warning(0.84, 0.6), strike: { gain: 0.4, rank: 2 } },
  tortoise: { warn: warning(0.88, 0.6), strike: { gain: 0.6, rank: 2 } },
  boar: { warn: warning(1.0, 1), again: warning(1.0, 1), strike: { gain: 0.46, rank: 2 } },
  toad: { warn: { ...warning(0.84, 1), held: true }, strike: [] },
  bear: { warn: warning(1.1, 1), strike: [{ id: 'hit-stone', pitch: 0.88 }, { id: 'hit-iron', loud: 0.8, pitch: 0.6 }] },
  // It leaps at a back that is turned, so this is all the warning there is. No other of its size is as loud.
  hound: { warn: warning(1.0, 1), strike: { gain: 0.34, rank: 1 } },
  'doorkeeper-knock': { warn: warning(1.3, 1), strike: [{ id: 'door-land' }, { id: 'hit-stone', pitch: 0.8 }] },
  'doorkeeper-charge': { warn: warning(1.3, 1), strike: { gain: 0.65, rank: 3, dip: 0.6 } },
  'doorkeeper-wedge': { warn: warning(1.3, 1), strike: [{ id: 'door-land', pitch: 1.15 }, { id: 'hit-iron', loud: 1.2, pitch: 0.7 }] },
  'doorkeeper-stomp': { warn: warning(1.35, 1), strike: [{ id: 'hoof' }] },
  'doorkeeper-sweep': { warn: warning(1.3, 1), strike: { gain: 0.8, rank: 3, dip: 0.5 } },
  // It breaks, the pieces fall, and it roars with its head thrown back, which `crest` puts on the pose.
  'doorkeeper-shatter': { warn: warning(1.45, 1), strike: [{ id: 'shatter' }, { id: 'rage', crest: 1 }] },
  // Without the door: the same hoof harder, and a bare post.
  'doorkeeper-stamp': { warn: warning(1.35, 1), strike: [{ id: 'hoof', loud: 1.15, pitch: 0.86 }, { id: 'hit-stone', loud: 0.6, pitch: 0.9 }] },
  'doorkeeper-cleave': { warn: warning(1.3, 1), strike: { gain: 0.75, rank: 3, dip: 0.4 } },
  'doorkeeper-backhand': { warn: warning(1.3, 1), strike: [{ id: 'strike-doorkeeper-cleave', pitch: 1.14 }] },
  'doorkeeper-quake': { warn: warning(1.4, 1), strike: { gain: 1.1, rank: 3, dip: 1 } },
  'doorkeeper-gore': { warn: warning(1.35, 1), strike: { gain: 0.75, rank: 3, dip: 0.6 } },
  // The Iron Stag. Wood, roots and moss over iron, and each warning moves its own way: what drags, what climbs, what knocks.
  'stag-rake': { warn: warning(1.3, 1), strike: { gain: 0.95, rank: 3, dip: 0.6 } },
  'stag-roots': { warn: warning(1.35, 1), strike: { gain: 1.05, rank: 3, dip: 0.8 } },
  'stag-sprouts': { warn: warning(1.3, 1), strike: [{ id: 'strike-stag-roots', loud: 0.9, pitch: 1.16 }] },
  'stag-paw': { warn: warning(1.35, 1), strike: { gain: 0.9, rank: 3, dip: 0.7 } },
  // It draws breath, and then the forest hears it, and answers.
  'stag-call': { warn: warning(1.3, 1), strike: [{ id: 'bellow', crest: 0.3 }, { id: 'answer' }] },
  'stag-uproot': { warn: warning(1.45, 1), strike: [{ id: 'uproot' }] },
  'stag-run': { warn: warning(1.35, 1), strike: { gain: 0.8, rank: 3, dip: 0.6 } },
  'stag-rear': { warn: warning(1.5, 1), strike: { gain: 1.2, rank: 3, dip: 1 } },
  'stag-toss': { warn: warning(1.3, 1), strike: { gain: 0.8, rank: 3, dip: 0.5 } },
  'stag-kick': { warn: warning(1.35, 1), strike: [{ id: 'strike-stag-paw', pitch: 1.12 }, { id: 'hit-shank', loud: 0.6, pitch: 0.8 }] },
}
/** How an enemy dies, if it leaves more than its material does. Not heard with the blow that did it. */
const DEATHS: Partial<Record<FoeKind, Note[]>> = {
  bloat: [{ id: 'boom', pitch: 1.1, loud: 0.9 }, { id: 'gore' }],
  toad: [{ id: 'kill-toad' }],
  // Only the end of it. It fell a while before, and bursts now, which `felled` and `erupt` say.
  doorkeeper: [{ id: 'kill-doorkeeper' }],
  // It lies down and stays. Its heart has stopped by now, and this is the forest coming back.
  stag: [{ id: 'kill-stag' }],
}

/**
 * What each heavy attack sounds like. `go` starts with the press and leads up to the blow, and the rest come when they are seen. They are the biggest moments of a fight, so what matters most in each pushes everything else aside.
 */
export const SIGNATURES: Record<SignatureId, { go: Mix } & Partial<Record<Part, Mix>>> = {
  /** Clean Line: a rush, a held breath, and then every cut at once. Its shadow is thinner, and the last cut is one clean stroke. */
  line: { go: { gain: 0.5, rank: 3, tuned: true }, stop: { gain: 0.3, rank: 2, dip: 0.6, tuned: true }, open: { gain: 1.15, rank: 3, dip: 1, tuned: true }, back: { gain: 0.55, rank: 3, dip: 0.3, tuned: true }, across: { gain: 0.85, rank: 3, dip: 0.6, tuned: true } },
  /** Undertow: everything is drawn back, like a wave before it breaks. */
  undertow: { go: { gain: 0.45, rank: 3, tuned: true }, pull: { gain: 0.6, rank: 3, dip: 0.4 }, rip: { gain: 1.25, rank: 3, dip: 1 } },
  /** Oathwings: a chord that opens, and wings that beat as they go. */
  wings: { go: { gain: 0.45, rank: 3, tuned: true }, fly: { gain: 1.15, rank: 3, dip: 0.8, tuned: true }, back: { gain: 0.6, rank: 3, dip: 0.3, tuned: true, rests: 0.1 } },
  /** Upheaval: a great weight goes up, comes down, and the floor answers tooth by tooth. */
  upheaval: { go: { gain: 0.45, rank: 3, tuned: true }, land: { gain: 1.15, rank: 3, dip: 1 }, ring: { gain: 0.5, rank: 2 }, after: { gain: 0.8, rank: 3, dip: 0.6 }, tooth: { gain: 0.72, rank: 3, rests: 0.01 } },
  /** Millstone: a great weight that goes round, each time lower and nearer. */
  millstone: { go: { gain: 0.4, rank: 3, tuned: true }, turn: { gain: 0.95, rank: 3, dip: 0.7 } },
  /** Headsman: a breath as they leave the floor, nothing at all, and then the hardest single blow there is. */
  headsman: { go: { gain: 0.45, rank: 3, tuned: true }, land: { gain: 1.3, rank: 3, dip: 1 }, after: { gain: 0.6, rank: 3, dip: 0.3 }, tooth: { gain: 0.5, rank: 2, rests: 0.01 } },
}

/** What each spell sounds like: what comes of it. All but what must be timed by is low or short, so that a warning is heard through it. */
export const SPELLS: Record<SpellId, Record<string, Mix>> = {
  /** Arc Lash: a crack, and a note for each it jumps to. */
  lash: {
    go: { gain: 0.6, rank: 3, dip: 0.5 },
    jump: { gain: 0.4, rank: 2, rests: 0.01, tuned: true },
    fork: { gain: 0.3, rank: 2, rests: 0.01, tuned: true },
    back: { gain: 0.32, rank: 2, rests: 0.01, tuned: true },
    stun: { gain: 0.4, rank: 2 },
  },
  /** Gyre: something heavy swung round and round, faster and closer, and hands that shut. */
  gyre: {
    pull: { gain: 0.45, rank: 3, tuned: true },
    long: { gain: 0.45, rank: 3, tuned: true },
    clap: { gain: 0.9, rank: 3, dip: 0.8 },
  },
  /** Cinderfall: a whistle that lands exactly when it does. */
  cinder: {
    go: { gain: 0.3, rank: 2 },
    fall: { gain: 0.2, rank: 3, tuned: true },
    march: { gain: 0.2, rank: 3, tuned: true },
    burst: { gain: 0.9, rank: 3, dip: 0.8, rests: 0.05 },
    burn: { gain: 0.06, rank: 0 },
  },
}
/** How high the notes of a spell that is ready are: bright for lightning and low for the whirl. */
const READY: Record<SpellId, number> = { lash: 1, gyre: 0.749, cinder: 0.891 }
/** One more heavy attack: a note higher for each there is enough for, up the drone's own E, G, B and E. */
const ENOUGH = [1, 1.189, 1.498, 2]
/** The notes lightning climbs by, from the drone's own: E, G, A, B, D and on. */
const CLIMB = [1, 1.189, 1.335, 1.498, 1.782, 2, 2.378, 2.67, 2.997, 3.564]

/** What something to wear, to hold or to pick up is made of. */
export type Matter = 'leather' | 'metal' | 'gun' | 'ore' | 'scrap' | 'core' | 'horn'
const STUFF: Partial<Record<string, Matter>> = { ore: 'ore', scrap: 'scrap', cores: 'core', splinters: 'core', trophies: 'horn' }
export const matterOf = (item: string): Matter => STUFF[item] ?? (placeOf(item) === 'gun' ? 'gun' : placeOf(item) === 'cloak' || idOf(item) === 'leather' ? 'leather' : 'metal')

/**
 * What can be found: how it `falls` to the floor, and what is heard as it is taken, `take`, which is a little of what it is and then notes.
 * A lot can come in together. One hand holds one sound of each sort at a time, so the next takes over from the last, and only the final one rings out.
 */
const FINDS: Record<Matter, { sort: 'plain' | 'gear' | 'rare'; falls: Mix; take: Mix }> = {
  leather: { sort: 'gear', falls: { gain: 0.26, rank: 1 }, take: { gain: 0.42, rank: 2, held: true, tuned: true, rests: 0.25 } },
  metal: { sort: 'gear', falls: { gain: 0.26, rank: 1 }, take: { gain: 0.42, rank: 2, held: true, tuned: true, rests: 0.25 } },
  gun: { sort: 'gear', falls: { gain: 0.26, rank: 1 }, take: { gain: 0.42, rank: 2, held: true, tuned: true, rests: 0.25 } },
  ore: { sort: 'plain', falls: { gain: 0.18, rank: 0 }, take: { gain: 0.2, rank: 1, held: true, tuned: true, rests: 0.25 } },
  scrap: { sort: 'plain', falls: { gain: 0.18, rank: 0 }, take: { gain: 0.2, rank: 1, held: true, tuned: true, rests: 0.25 } },
  // It comes along with cores, and must not cut them off.
  horn: { sort: 'gear', falls: { gain: 0.24, rank: 2 }, take: { gain: 0.36, rank: 2, held: true, tuned: true, rests: 0.25 } },
  core: { sort: 'rare', falls: { gain: 0.26, rank: 2 }, take: { gain: 0.42, rank: 3, held: true, tuned: true, rests: 0.25 } },
}

/** The screens where gear is worn, taken apart and made. Moving about in them is heard hundreds of times, also with the stick held, so it is only just there. Nothing of this has an echo but the smith's hammer. */
const SCREENS: Record<string, Mix> = {
  look: { gain: 0.075, rank: 0, lane: 'air', rests: 0.4 },
  turn: { gain: 0.085, rank: 0, lane: 'air' },
  short: { gain: 0.1, rank: 1, lane: 'air', rests: 0.4 },
  // Whoever tries on one thing after another hears the last of them.
  'don-leather': { gain: 0.26, rank: 2, lane: 'air', held: true },
  'don-metal': { gain: 0.26, rank: 2, lane: 'air', held: true },
  'don-blade': { gain: 0.26, rank: 2, lane: 'air', held: true },
  'don-gun': { gain: 0.26, rank: 2, lane: 'air', held: true },
  'doff-leather': { gain: 0.18, rank: 2, lane: 'air', held: true },
  'doff-metal': { gain: 0.18, rank: 2, lane: 'air', held: true },
  'apart-metal': { gain: 0.3, rank: 2, lane: 'air', held: true },
  'apart-gun': { gain: 0.3, rank: 2, lane: 'air', held: true },
  // A whole heap of them is one sound of its own.
  'heap-metal': { gain: 0.42, rank: 2, lane: 'air', held: true },
  'heap-gun': { gain: 0.42, rank: 2, lane: 'air', held: true },
  // Something was learned, and then what it is good for.
  learn: { gain: 0.5, rank: 3, held: true, tuned: true },
  // The show at the smith is one voice, so the next blow lets go of the one before, and what ends it lets go of everything.
  pour: { gain: 0.2, rank: 2, held: true },
  blow: { gain: 0.5, rank: 3, held: true },
  'made-2': { gain: 0.52, rank: 3, held: true, tuned: true },
  'made-3': { gain: 0.56, rank: 3, held: true, tuned: true },
  'made-4': { gain: 0.62, rank: 3, held: true, tuned: true },
  'made-5': { gain: 0.62, rank: 3, held: true, tuned: true },
  light: { gain: 0.95, rank: 3, dip: 1, held: true, tuned: true },
}

/** What belongs to no weapon, body or attack. */
const OTHERS: Record<string, Mix> = {
  shield: { gain: 0.6, rank: 2, dip: 0.2 },
  /** A tortoise's, which says that nothing came of it. */
  shell: { gain: 0.62, rank: 2, dip: 0.2 },
  /** What a sweep through a whole group leaves behind. */
  heap: { gain: 0.95, rank: 2 },
  boom: { gain: 1, rank: 3, dip: 1 },
  shards: { gain: 0.45, rank: 1 },
  gore: { gain: 0.5, rank: 2 },
  'door-land': { gain: 1.2, rank: 3, dip: 1 },
  hoof: { gain: 0.95, rank: 3, dip: 0.8 },
  shatter: { gain: 2, rank: 3, dip: 1 },
  rage: { gain: 1.05, rank: 3 },
  /** A shockwave sets off, and rolls in. What the player times a dash by, so it is kept clear of the fight like a warning. */
  'shock-doorkeeper': { gain: 0.7, rank: 3, lane: 'warning', dip: 0.7 },
  'roll-doorkeeper': { gain: 0.95, rank: 3, lane: 'warning' },
  'shock-bear': { gain: 0.6, rank: 3, lane: 'warning', dip: 0.6 },
  'roll-bear': { gain: 0.85, rank: 3, lane: 'warning' },
  /** The heart under the Works. Felt more than heard, and nothing makes way for it. */
  beat: { gain: 0.46, rank: 2, rests: 0.01 },
  /** What is heard of it as well while it lies bare, by those whose speakers have nothing low. */
  'beat-bare': { gain: 0.42, rank: 2, rests: 0.01, tuned: true },
  /** The stag. It wakes, tears loose, calls, hangs in a wall and gets free of it, goes down, and the forest comes back. */
  stirs: { gain: 1.2, rank: 3, dip: 0.6 },
  uproot: { gain: 1.5, rank: 3, dip: 1 },
  bellow: { gain: 1.05, rank: 3 },
  answer: { gain: 0.3, rank: 2 },
  hung: { gain: 1.2, rank: 3, dip: 0.8 },
  wrenched: { gain: 0.7, rank: 2 },
  'felled-stag': { gain: 1.1, rank: 3, dip: 0.8 },
  'kill-stag': { gain: 0.6, rank: 3, tuned: true },
  'step-stag': { gain: 0.34, rank: 1 },
  /** What a blow leaves on the floor, as it begins to hurt. */
  'sprout-owl': { gain: 0.5, rank: 2 },
  'sprout-toad': { gain: 0.4, rank: 2 },
  /** What it is like while it lies there: only just heard, and gone when it is. */
  'linger-owl': { gain: 0.09, rank: 0 },
  'linger-toad': { gain: 0.09, rank: 0 },
  'kill-toad': { gain: 0.8, rank: 3, dip: 0.7 },
  'kill-doorkeeper': { gain: 1, rank: 3, dip: 1 },
  felled: { gain: 1.1, rank: 3, dip: 1 },
  loosed: { gain: 0.6, rank: 2 },
  /** Its door, struck. */
  gate: { gain: 0.6, rank: 2, dip: 0.2 },
  stunned: { gain: 0.35, rank: 2 },
  snap: { gain: 0.25, rank: 1 },
  omen: { gain: 1.1, rank: 3, lane: 'warning' },
  step: { gain: 0.3, rank: 0 },
  /** Dust comes in, and there is enough of it for one more heavy attack. A whole group can fall at once, so both rest. */
  dust: { gain: 0.1, rank: 0, rests: 0.35 },
  enough: { gain: 0.22, rank: 2, tuned: true, rests: 0.5 },
  /** There is enough for a spell, which has to be heard through a crowd. Asked for too early, it only sighs. */
  ready: { gain: 0.5, rank: 3, dip: 0.4, lane: 'warning', tuned: true },
  unready: { gain: 0.16, rank: 1 },
  /** Whatever bursts, heating up before it is lit and cooling down again. Never as loud as its fuse. */
  'prime-bloat': { gain: 0.4, rank: 2, lane: 'warning', held: true },
  'cool-bloat': { gain: 0.2, rank: 1, lane: 'warning', held: true },
  'prime-toad': { gain: 0.4, rank: 2, lane: 'warning', held: true },
  'cool-toad': { gain: 0.2, rank: 1, lane: 'warning', held: true },
  /** A blow that does nothing to someone a choir protects. */
  ward: { gain: 0.34, rank: 1, rests: 0.5, tuned: true },
  /** Under a blow that lands and does not stop them. */
  resist: { gain: 0.3, rank: 0, rests: 0.3 },
  land: { gain: 0.07, rank: 0 },
  hurt: { gain: 0.95, rank: 3, dip: 1 },
  fallen: { gain: 1, rank: 3, dip: 1, shared: true },
  dash: { gain: 0.28, rank: 1, lane: 'air' },
  empty: { gain: 0.14, rank: 1 },
  spark: { gain: 0.14, rank: 0 },
  'tread-stone': { gain: 0.1, rank: 0 },
  'tread-grit': { gain: 0.08, rank: 0 },
  'tread-moss': { gain: 0.1, rank: 0 },
  /** Louder than dry ground, because whoever is in it is slow and should know. */
  'tread-bog': { gain: 0.17, rank: 0 },
  door: { gain: 0.7, rank: 3 },
  /** Finds are thrown out of a body. What they are is heard as they land. */
  toss: { gain: 0.1, rank: 1 },
  /** A prize is held up. It leads into the chord it is taken with. */
  raised: { gain: 0.45, rank: 3, tuned: true, held: true },
  smith: { gain: 0.45, rank: 2 },
  /** A fallen hero comes apart, and is put together again at home. */
  unmade: { gain: 0.6, rank: 3, tuned: true, dip: 0.6 },
  wakes: { gain: 0.6, rank: 3, tuned: true },
}

/**
 * What everything that is not a blow sounds like, by the name of its event. An event with a line here is heard without anything else
 * being done, and one for a kind of enemy, as in `felled-stag`, is heard of theirs instead. Health and prizes have none, because they keep the notes they always had.
 */
export const SAID: Record<string, Note[]> = {
  blast: [{ id: 'boom' }, { id: 'shards' }],
  erupt: [{ id: 'boom', pitch: 0.88 }, { id: 'shards', pitch: 0.8 }, { id: 'kill-iron', pitch: 0.8 }],
  crash: [{ id: 'hit-stone', loud: 0.8, pitch: 1.1 }, { id: 'hit-iron', loud: 1.2, pitch: 0.75 }, { id: 'stunned' }],
  // A whole door runs into the wall, and not only a head.
  'crash-doorkeeper': [{ id: 'door-land', loud: 0.9, pitch: 1.1 }, { id: 'stunned', pitch: 0.75 }],
  'crash-stag': [{ id: 'hung' }],
  felled: [{ id: 'felled' }],
  'felled-stag': [{ id: 'felled-stag' }],
  loosed: [{ id: 'loosed' }],
  'loosed-stag': [{ id: 'wrenched' }],
  'stirs-stag': [{ id: 'stirs' }],
  // The strike has said it already.
  cast: [],
  snap: [{ id: 'snap' }],
  omen: [{ id: 'omen' }],
  step: [{ id: 'step' }],
  'step-stag': [{ id: 'step-stag' }],
  land: [{ id: 'land' }],
  hurt: [{ id: 'hurt' }],
  dash: [{ id: 'dash' }],
  empty: [{ id: 'empty' }],
  spark: [{ id: 'spark' }],
  descend: [{ id: 'door' }],
  leave: [{ id: 'door', loud: 0.6, pitch: 1.2 }],
  drop: [{ id: 'toss' }],
  unmade: [{ id: 'unmade' }],
  wakes: [{ id: 'wakes' }],
  // The teacher, at the end of a floor.
  comes: [{ id: 'wakes', loud: 0.45, pitch: 1.335 }],
  // At work all the time, so it is only just there.
  smith: [{ id: 'smith', loud: 0.35 }],
  look: [{ id: 'look' }],
  turn: [{ id: 'turn' }],
  short: [{ id: 'short' }],
  pour: [{ id: 'pour', voice: 'smith' }],
  light: [{ id: 'light', voice: 'smith' }],
}

/** Every layer there is, by its id on the tape. */
export const MIXES: Record<string, Mix> = {
  ...OTHERS,
  ...SCREENS,
  ...Object.fromEntries(Object.entries(FINDS).flatMap(([of, { falls, take }]) => [[`falls-${of}`, falls], [`take-${of}`, take]])),
  ...Object.fromEntries(Object.entries(ARMS).flatMap(([arm, { force: _, ...layers }]) => Object.entries(layers).map(([layer, mix]) => [`${arm}-${layer}`, mix]))),
  ...Object.fromEntries(Object.entries(SIGNATURES).flatMap(([id, parts]) => Object.entries(parts).map(([part, mix]) => [`${id}-${part}`, mix]))),
  ...Object.fromEntries(Object.entries(SPELLS).flatMap(([id, parts]) => Object.entries(parts).map(([part, mix]) => [`${id}-${part}`, mix]))),
  ...Object.fromEntries(Object.entries(MATERIALS).flatMap(([of, layers]) => Object.entries(layers).map(([layer, mix]) => [`${layer === 'end' ? 'kill' : 'hit'}-${of}`, mix]))),
  ...Object.fromEntries(Object.entries(ATTACKS).flatMap(([by, { warn, again, strike }]) => [...(Array.isArray(warn) ? [] : [[`warn-${by}`, warn]]), ...(again ? [[`warn-${by}-again`, again]] : []), ...(Array.isArray(strike) ? [] : [[`strike-${by}`, strike]])])),
}

/** What a blow was struck with. The blast of another enemy was not struck with anything, a spell is not either, and a signature is heard striking already, as one of its parts. */
const armOf = (blow: Blow, { weapon, gun }: Loadout) => (blow === 'burst' || blow === 'signature' || blow === 'echo' || blow === 'zap' || blow === 'burn' ? null : blow === 'blast' ? 'mortar' : blow === 'bolt' ? gun : weapon)
/** Anything big sounds lower than something small made of the same. */
const sizeOf = (kind: FoeKind) => (specOf({ kind: 'husk' }).size / specOf({ kind }).size) ** 0.4
/** A shield sounds as it was recorded on a bulwark, and lower on anything bigger. */
const shieldOf = (kind: FoeKind) => sizeOf(kind) / sizeOf('bulwark')
/** What stands between a blow and whoever hides behind it. */
const GUARDS: Partial<Record<FoeKind, Note>> = { doorkeeper: { id: 'gate' }, tortoise: { id: 'shell' } }
/** Which line of `ATTACKS` an enemy is on. */
const attackOf = ({ foe, attack }: { foe: FoeKind; attack?: AttackId }) => (attack ? `${foe}-${attack}` : foe) as keyof typeof ATTACKS

/** How loud whoever is caught by one of these is, beside anyone struck by hand. Each has a sound of its own already. */
const CAUGHT: Partial<Record<Blow, number>> = { signature: 0.55, echo: 0.4, zap: 0.4, burn: 0.2 }
/** Seconds that dust takes to reach whoever gets it, as `render/dust.ts` draws it. */
export const ARRIVES = 0.42
/** The voice of a hero's blade, which does one thing at a time. */
const bladeOf = ({ hero = 0 }: { hero?: number }) => `blade ${hero}`
/** The voice of one enemy, if it says which it is. */
const bodyOf = ({ id }: { id?: number }) => (id === undefined ? undefined : `foe ${id}`)

/** The layers an event sets off, by the hero who did it, or null if it is not for these to play. */
export function notesOf(e: Said, { loadout, x, z }: Fighter, floor: Floor): Note[] | null {
  switch (e.type) {
    case 'swing': {
      const { time, active, ground, blow, leap } = WEAPONS[e.weapon].swings[e.n]
      const arm = ARMS[e.weapon]
      const own = leap && 'leap' in arm ? 'leap' : blow === 'back' && 'back' in arm ? 'back' : 'air'
      // Loudest at the instant it starts to hurt. Without layers of their own the return cut is a little higher, and the blow that ends in the floor lower.
      return [{ id: `${e.weapon}-${own}`, crest: time * active[0], pitch: own !== 'air' ? 1 : ground ? 0.85 : 1 + (e.n % 2) * 0.08, voice: bladeOf(e) }]
    }
    // Loudest as the first of it lands, however long that takes.
    case 'signature': { const s = signatureOf(e.signature); return [{ id: `${e.signature}-go`, crest: s.kind === 'drag' ? s.pulls : s.at, voice: bladeOf(e) }] }
    // More cuts are a bigger sound, and each tooth is bigger than the one before. A tide that comes in again is smaller.
    case 'part': {
      const again = (e.part === 'pull' || e.part === 'rip') && e.n > 0
      return [{ id: `${e.signature}-${e.part}`, loud: e.part === 'turn' ? 0.8 + 0.12 * Math.min(e.n, 3) : e.part === 'open' ? 0.85 + 0.05 * Math.min(e.n, 6) : e.part === 'tooth' ? 0.8 + 0.06 * e.n : again ? 0.65 : 1, pitch: e.part === 'turn' ? 1.12 - 0.08 * Math.min(e.n, 2) + (e.n > 2 ? 0.2 : 0) : e.part === 'tooth' ? 1.2 - 0.06 * e.n : again ? 1.12 : 1 }]
    }
    case 'down':
    case 'dead': return [{ id: 'fallen', voice: bladeOf(e) }]
    // The rush of the swing is loudest here already.
    case 'sweep': return []
    // As it is seen to arrive.
    case 'dust': return [{ id: 'dust', crest: ARRIVES, loud: Math.min(1.6, 0.7 + e.size * 9) }]
    case 'ready': return [e.spell ? { id: 'ready', crest: ARRIVES, pitch: READY[e.spell] } : { id: 'enough', crest: ARRIVES, pitch: ENOUGH[Math.min(e.n, ENOUGH.length) - 1] }]
    case 'unready': return [{ id: 'unready' }]
    case 'spell': {
      if (e.spell === 'lash') return [{ id: 'lash-go' }]
      // It tightens for exactly as long as it lasts.
      if (e.spell === 'gyre') return [{ id: gyreAt(e.level).lasts > 2 ? 'gyre-long' : 'gyre-pull' }]
      // Each whistle is loudest as what it belongs to comes down.
      const { falls } = cinderAt(e.level)
      return [{ id: 'cinder-go' }, { id: 'cinder-fall', crest: BEAT }, ...(falls > 1 ? [{ id: 'cinder-march', crest: BEAT + (falls - 1) * MARCH }] : [])]
    }
    // A note higher for each, and down the same notes on its way back.
    case 'zap': return [{ id: `lash-${e.back !== undefined ? 'back' : e.fork ? 'fork' : 'jump'}`, pitch: CLIMB[Math.min(e.back ?? e.n, CLIMB.length - 1)] }]
    case 'stun': return [{ id: 'lash-stun' }]
    case 'blast': {
      if (e.spell === 'gyre') return [{ id: 'gyre-clap', loud: (e.size / 2.2) ** 0.7, pitch: (2.2 / e.size) ** 0.4 }]
      if (e.spell !== 'cinder') return SAID.blast
      // Bigger is lower, and what goes on burning is heard from where it burns.
      return [{ id: 'cinder-burst', loud: (e.size / 2.6) ** 0.5, pitch: (2.6 / e.size) ** 0.4 }, ...(cinderAt(e.level ?? 1).burns ? [{ id: 'cinder-burn' }] : [])]
    }
    case 'shot': return [{ id: `${e.gun}-shot` }]
    case 'slam': return [...struck(loadout.weapon, 1), { id: 'hit-stone', loud: e.size, pitch: e.size ** -0.4 }]
    case 'hit':
    case 'kill': {
      const death = e.type === 'kill' && DEATHS[e.foe]
      // Its fuse goes with it.
      if (death) return death.map((note, i) => (i ? note : { ...note, voice: bodyOf(e) }))
      const arm = armOf(e.blow, loadout)
      const force = arm ? ARMS[arm].force : 0.8
      const pitch = sizeOf(e.foe)
      // Whoever a signature catches is heard under it, so that Undertow's light pull is not as big as its rip.
      const loud = CAUGHT[e.blow] ?? force ** 0.7
      // Wherever a boss is hurt most is heard whatever it was struck with, and a foreleg rings.
      const body: Note = e.rich ? { id: 'hit-heart', loud: e.blow === 'burn' ? loud : Math.max(0.7, loud) } : { id: `hit-${e.leg ? 'shank' : MADE_OF[e.foe]}`, loud, pitch: pitch * force ** -0.2 }
      return [...struck(arm, e.blow === 'back' ? 1.06 : 1), body, ...(e.type === 'kill' ? [{ id: `kill-${MADE_OF[e.foe]}`, pitch }] : [])]
    }
    // The blade meets iron and stops there, so nothing of the body is heard.
    case 'block': return [...struck(armOf(e.blow, loadout), 1).slice(0, 1).map((note) => ({ ...note, loud: e.foe === 'tortoise' ? 0.45 : 1 })), GUARDS[e.foe] ?? { id: 'shield', pitch: shieldOf(e.foe) }]
    case 'break': return [{ pitch: 0.7 * shieldOf(e.foe), ...(GUARDS[e.foe] ?? { id: 'shield' }) }, { id: `kill-${MADE_OF[e.foe]}` }]
    // It glances off, so the blade is only just heard, and nothing of the body.
    case 'ward': return [...struck(armOf(e.blow, loadout), 1.1).slice(0, 1).map((note) => ({ ...note, loud: 0.4 })), { id: 'ward' }]
    case 'resist': return [{ id: 'resist', pitch: sizeOf(e.foe) }]
    case 'prime': return [{ id: `prime-${e.foe}`, from: e.heat, voice: bodyOf(e) }]
    case 'cool': return [{ id: `cool-${e.foe}`, from: 1 - e.heat, voice: bodyOf(e) }]
    case 'windup': {
      const { warn } = ATTACKS[attackOf(e)]
      if (Array.isArray(warn)) return warn.map((note) => ({ ...note, voice: bodyOf(e) }))
      return [{ id: `warn-${attackOf(e)}${e.again ? '-again' : ''}`, voice: bodyOf(e) }]
    }
    case 'strike': {
      const { strike } = ATTACKS[attackOf(e)]
      return Array.isArray(strike) ? strike : [{ id: `strike-${attackOf(e)}` }]
    }
    // It rolls at a steady pace, so when it reaches whoever listens is known as it sets off, and it is loudest just then. For anyone inside it, it only leaves.
    case 'shock': {
      const shock = waveOf({ kind: e.foe, attack: e.attack })
      const off = Math.min(Math.hypot(e.x - x, e.z - z), shock.far) - e.from
      // Roots roll out from a stag as they do from a root bear, so whoever has learned one knows the other.
      const by = e.foe === 'stag' ? 'bear' : e.foe
      return [{ id: `shock-${by}` }, { id: `roll-${by}`, crest: Math.max(0, off / shock.speed), loud: off < 0 ? 0.5 : 1 }]
    }
    // Halved for every ten metres or so, so that whoever goes nearer knows it. A bare one calls them in.
    case 'beat': {
      const [loud, pitch] = [((e.bare ? 1.6 : 1.25) * e.power) / (1 + Math.hypot(e.x - x, e.z - z) / 10), e.power < 1 ? 1.18 : 1]
      return [{ id: 'beat', loud, pitch }, ...(e.bare ? [{ id: 'beat-bare', loud, pitch: e.power < 1 ? 1.189 : 1 }] : [])]
    }
    case 'sprout': return [{ id: `sprout-${e.foe}` }, { id: `linger-${e.foe}` }]
    // Loose grit lies on the zone's stones.
    case 'tread': return e.mire ? [{ id: 'tread-bog' }] : floor === 'moss' ? [{ id: 'tread-moss' }] : floor === 'grit' ? [{ id: 'tread-stone' }, { id: 'tread-grit', loud: 0.6 }] : [{ id: 'tread-stone' }]
    // What a dungeon was fought for keeps its chord, and is heard leading up to it while it is held up.
    case 'smash':
      if (e.material === 'bone') return [{ id: 'kill-bone', pitch: 1.16, loud: 0.8 }, { id: 'land', pitch: 1.4, loud: 0.4 }]
      if (e.material === 'wood') return [{ id: 'kill-bone', pitch: 0.78, loud: 0.75 }, { id: 'hit-iron', pitch: 1.5, loud: 0.25 }]
      if (e.material === 'clay') return [{ id: 'hit-stone', pitch: 2, loud: 0.55 }, { id: 'kill-bone', pitch: 1.65, loud: 0.6 }]
      return [{ id: 'hit-stone', pitch: 1.35 }, { id: 'shield', loud: 0.7, pitch: 0.6 }]
    // Stone gives way low and slow, and iron rings a little.
    case 'opens': return e.style === 'iron' ? [{ id: 'shell', loud: 0.5, pitch: 0.8 }] : [{ id: 'gate', loud: 0.5, pitch: e.style === 'jaw' ? 0.6 : 0.75 }]
    case 'mend': return [{ id: 'ward', pitch: 0.6 }]
    case 'fall': return [{ id: 'hit-stone', loud: 0.4 + 0.4 * e.size, pitch: 0.8 }]
    case 'drop': return e.prize ? null : SAID.drop
    case 'raised': return [{ id: 'raised', voice: `prize ${e.hero}` }]
    case 'falls': return [{ id: `falls-${matterOf(e.item)}` }]
    case 'find': {
      if (e.prize) return null
      const of = matterOf(e.item)
      return [{ id: `take-${of}`, voice: `${FINDS[of].sort} ${e.hero}` }]
    }
    case 'don': return [{ id: placeOf(e.item) === 'weapon' ? 'don-blade' : `don-${matterOf(e.item)}`, voice: 'gear' }]
    case 'doff': return [{ id: `doff-${matterOf(e.item)}`, voice: 'gear' }]
    // Guns are taken apart by the screw, and whatever else comes off is metal.
    case 'apart': {
      const guns = e.items.filter((item) => matterOf(item) === 'gun').length
      const some = (of: string, n: number): Note[] => (n ? [{ id: `${n > 1 ? 'heap' : 'apart'}-${of}`, loud: Math.min(1.25, 0.9 + n * 0.02), voice: `apart ${of}` }] : [])
      return [...some('metal', e.items.length - guns), ...some('gun', guns)]
    }
    // As once there is dust enough for it.
    case 'use': return [{ id: 'enough', voice: 'teacher' }]
    // A note higher for each level.
    case 'learn': return [{ id: 'learn', pitch: [1, 1.189, 1.335][e.level - 1], voice: 'teacher' }]
    // Each blow is a little higher, because the iron gets denser.
    case 'blow': return [{ id: 'blow', pitch: 1 + 0.04 * e.n, voice: 'smith' }]
    // Whoever did not wait for the last temper hears what it was all leading to.
    case 'made': return [{ id: e.temper === 5 && e.cut ? 'light' : `made-${e.temper}`, voice: 'smith' }]
    default: return ('foe' in e && SAID[`${e.type}-${e.foe}`]) || (SAID[e.type] ?? null)
  }
}

/** What a weapon brings to any blow that lands. */
function struck(arm: WeaponId | GunId | null, pitch: number): Note[] {
  if (!arm) return []
  const { edge, weight } = ARMS[arm]
  return [...(edge ? [{ id: `${arm}-edge`, pitch }] : []), ...(weight ? [{ id: `${arm}-weight` }] : [])]
}
