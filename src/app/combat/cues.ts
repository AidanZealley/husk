import { ATTACKS as BLOWN, charges, FOES, isBoss, soundsAs } from '../../sim/foes.ts'
import type { AttackId, FoeKind, Role, RunEvent } from '../../sim/run'
import { WEAPONS } from '../../sim/weapons.ts'
import type { Kit, Voice } from './layers'
import type { Mix, Said } from './style'

/** A sound of combat, said once for every kit. */
export type Cue = Mix & {
  /** What it is made of, and how many seconds after the start each part comes. */
  parts: (k: Kit) => [Voice, number?][]
  /** How many versions there are, so that it does not repeat exactly. */
  takes?: number
}

/** The rush of each swing is loudest at the instant the blow starts to hurt, whatever its timing in the simulation. */
const swings = Object.fromEntries(Object.entries(WEAPONS).flatMap(([weapon, { swings }]) => swings.map(({ time, active, damage, leap }, n): [string, Cue] => {
  const crest = time * active[0]
  const big = Math.min(1, damage / 4)
  return [`swing-${weapon}-${n}`, { parts: (k) => [[k.air({ from: 330 - big * 170, to: (n % 2 ? 1750 : 1450) - big * 800, crest, tail: leap ? 0.05 : 0.035 + big * 0.05 })]], gain: 0.24 + big * 0.2, rank: 1, lane: 'air' }]
})))

export const CUES: Record<string, Cue> = {
  ...swings,
  // The return cut bites a little higher, so the two do not sound like one sample twice.
  'hit-cut': { parts: (k) => [[k.blow({ weight: 0.45, note: 148, edge: 1, rubble: 0.35 })]], gain: 0.52, rank: 2, dip: 0.3, many: true, takes: 3 },
  'hit-back': { parts: (k) => [[k.blow({ weight: 0.5, note: 174, edge: 1, rubble: 0.35 })]], gain: 0.52, rank: 2, dip: 0.3, many: true, takes: 3 },
  'hit-thrust': { parts: (k) => [[k.blow({ weight: 0.35, note: 196, edge: 1.2, rubble: 0.2 })]], gain: 0.48, rank: 2, dip: 0.3, many: true },
  'hit-slam': { parts: (k) => [[k.blow({ weight: 0.8, note: 122, edge: 0.6, rubble: 0.7 })]], gain: 0.4, rank: 2, dip: 0.8, many: true },
  'hit-heave': { parts: (k) => [[k.blow({ weight: 1, note: 104, edge: 0.8, rubble: 0.8 })]], gain: 0.95, rank: 3, dip: 0.8, many: true },
  'hit-bolt': { parts: (k) => [[k.blow({ weight: 0.12, note: 250, edge: 0.9, rubble: 0.15 })]], gain: 0.28, rank: 1, many: true, takes: 3 },
  'hit-blast': { parts: (k) => [[k.blow({ weight: 0.6, note: 130, edge: 0.3, rubble: 0.8 })]], gain: 0.3, rank: 1, many: true },
  'hit-burst': { parts: (k) => [[k.blow({ weight: 0.6, note: 130, edge: 0.3, rubble: 0.8 })]], gain: 0.3, rank: 1, many: true },
  /** What a sweep through a whole group leaves behind, as loud as the blow that did it. */
  heap: { parts: (k) => [[k.boom({ note: 108, size: 0.6, edge: 0 })]], gain: 1, rank: 2 },

  slam: { parts: (k) => [[k.boom({ note: 98, size: 1, edge: 0.8 })]], gain: 1.15, rank: 3, dip: 1 },
  quake: { parts: (k) => [[k.boom({ note: 92, size: 1.45, edge: 1 })]], gain: 1.5, rank: 3, dip: 1 },
  blast: { parts: (k) => [[k.boom({ note: 90, size: 1.3, edge: 1 })]], gain: 1.3, rank: 3, dip: 1 },
  erupt: { parts: (k) => [[k.boom({ note: 84, size: 1.5, edge: 0.6 })], [k.cry({ from: 520, to: 90, length: 0.32, rough: 0.5 })]], gain: 1, rank: 3, dip: 0.9 },
  crash: { parts: (k) => [[k.boom({ note: 105, size: 0.9, edge: 1 })], [k.metal({ notes: [410, 655], weight: 0.4, ring: 0.16 })]], gain: 0.62, rank: 2, dip: 0.7 },

  // Metal on metal, so a blocked blow never sounds like one that landed.
  block: { parts: (k) => [[k.metal({ notes: [1240, 1810, 2630], weight: 0.6, ring: 0.09 })]], gain: 0.62, rank: 2, takes: 3 },
  break: { parts: (k) => [[k.metal({ notes: [465, 700, 1130], weight: 1, ring: 0.2 })], [k.boom({ note: 118, size: 0.7, edge: 1 })]], gain: 0.85, rank: 3, dip: 0.8 },

  'shot-pistol': { parts: (k) => [[k.shot({ note: 215, weight: 0.3 })]], gain: 0.36, rank: 1, takes: 3 },
  'shot-piercer': { parts: (k) => [[k.shot({ note: 165, weight: 0.6 })]], gain: 0.44, rank: 1, takes: 3 },
  'shot-mortar': { parts: (k) => [[k.shot({ note: 105, weight: 1 })], [k.air({ from: 600, to: 1900, crest: 0.22, tail: 0.07 }), 0.08]], gain: 0.7, rank: 2, dip: 0.4 },
  empty: { parts: (k) => [[k.metal({ notes: [620], weight: 0.05, ring: 0.012 })]], gain: 0.22, rank: 1 },
  spark: { parts: (k) => [[k.metal({ notes: [2100, 3170], weight: 0, ring: 0.02 })]], gain: 0.2, rank: 0 },
  dash: { parts: (k) => [[k.air({ from: 260, to: 1100, crest: 0.05, tail: 0.05 })]], gain: 0.34, rank: 1, lane: 'air' },

  // Bodies coming apart. The blow that did it is heard as well, so these are what comes after its first instant.
  'kill-husk': { parts: (k) => [[k.cry({ from: 390, to: 120, length: 0.16, rough: 0.5 }), 0.02], [k.blow({ weight: 0.4, note: 135, edge: 0.4, rubble: 1 }), 0.035]], gain: 0.27, rank: 1, many: true, takes: 3 },
  'kill-acolyte': { parts: (k) => [[k.cry({ from: 620, to: 160, length: 0.24, rough: 0.3 }), 0.02], [k.blow({ weight: 0.4, note: 150, edge: 0.4, rubble: 0.8 }), 0.035]], gain: 0.27, rank: 1, many: true },
  'kill-mite': { parts: (k) => [[k.blow({ weight: 0.05, note: 290, edge: 0.6, rubble: 0.3 })]], gain: 0.2, rank: 0, many: true, takes: 3 },
  'kill-ram': { parts: (k) => [[k.cry({ from: 260, to: 70, length: 0.4, rough: 0.9 })], [k.boom({ note: 108, size: 0.9, edge: 0.4 }), 0.05]], gain: 0.52, rank: 2, dip: 0.6 },
  'kill-bulwark': { parts: (k) => [[k.metal({ notes: [330, 540, 870], weight: 0.6, ring: 0.17 }), 0.03], [k.boom({ note: 116, size: 0.8, edge: 0.5 }), 0.03]], gain: 0.48, rank: 2, dip: 0.6 },
  // A chord cut off sour.
  'kill-choir': { parts: (k) => [330, 466, 494].map((f, i): [Voice, number] => [k.cry({ from: f, to: f * 0.38, length: 0.6, rough: 0.2 }), i * 0.03]), gain: 0.28, rank: 2, dip: 0.6 },
  'kill-bloat': { parts: (k) => [[k.boom({ note: 95, size: 1.3, edge: 0.5 })], [k.air({ from: 700, to: 2400, crest: 0.16, tail: 0.12 }), 0.05]], gain: 1.1, rank: 3, dip: 0.9 },
  // It cracks and strains here. The blast waits for 'erupt'.
  'kill-brute': { parts: (k) => [[k.blow({ weight: 0.9, note: 110, edge: 1, rubble: 0.5 })], [k.cry({ from: 85, to: 320, length: 0.3, rough: 0.8 }), 0.04]], gain: 0.46, rank: 2, dip: 0.6 },

  'strike-husk': { parts: (k) => [[k.air({ from: 600, to: 1500, crest: 0.035, tail: 0.03 })], [k.blow({ weight: 0.1, note: 180, edge: 0.3, rubble: 0.1 }), 0.03]], gain: 0.24, rank: 0 },
  'strike-mite': { parts: (k) => [[k.air({ from: 1400, to: 2600, crest: 0.025, tail: 0.02 })]], gain: 0.16, rank: 0 },
  'strike-brute': { parts: (k) => [[k.boom({ note: 86, size: 1.15, edge: 0.7 })]], gain: 1.1, rank: 3, dip: 0.8 },
  'strike-ram': { parts: (k) => [[k.cry({ from: 160, to: 95, length: 0.5, rough: 1 })], [k.air({ from: 240, to: 800, crest: 0.3, tail: 0.13 })]], gain: 0.32, rank: 2 },
  'strike-bulwark': { parts: (k) => [[k.air({ from: 500, to: 1800, crest: 0.05, tail: 0.04 })], [k.metal({ notes: [720, 1090], weight: 0.3, ring: 0.05 }), 0.045]], gain: 0.3, rank: 2 },
  'strike-choir': { parts: (k) => [330, 415, 494].map((f): [Voice] => [k.cry({ from: f, to: f * 0.97, length: 0.45, rough: 0.15 })]).concat([[k.blow({ weight: 0.6, note: 124, edge: 0.3, rubble: 0.5 })]]), gain: 0.26, rank: 2 },
  cast: { parts: (k) => [[k.cry({ from: 240, to: 640, length: 0.2, rough: 0.4 })], [k.blow({ weight: 0.15, note: 170, edge: 0.3, rubble: 0.1 })]], gain: 0.26, rank: 1 },
  step: { parts: (k) => [[k.blow({ weight: 0.4, note: 96, edge: 0.1, rubble: 0.25 })]], gain: 0.26, rank: 0, takes: 3 },
  land: { parts: (k) => [[k.blow({ weight: 0.02, note: 210, edge: 0.35, rubble: 0.5 })]], gain: 0.12, rank: 0, takes: 3 },

  // Lower and rougher than anything the hero does, so it cannot pass for a blow of theirs.
  hurt: { parts: (k) => [[k.blow({ weight: 0.8, note: 112, edge: 0.7, rubble: 0.2 })], [k.cry({ from: 230, to: 82, length: 0.17, rough: 1 })]], gain: 0.64, rank: 3, dip: 1 },
  dead: { parts: (k) => [[k.boom({ note: 80, size: 1.6, edge: 0.8 })], [k.cry({ from: 230, to: 34, length: 1.3, rough: 1 })]], gain: 0.85, rank: 3, dip: 1 },
}
// Signatures came after these, so in them one lands like a slam.
CUES['hit-signature'] = CUES['hit-echo'] = CUES['hit-slam']
CUES['hit-zap'] = CUES['hit-burn'] = CUES['hit-bolt']
CUES.zap = CUES.spark

/** Whose sounds an enemy makes. The Doorkeeper has none of its own yet, so it borrows a ram's for its charge and a brute's for the rest. */
export const voiceOf = ({ foe, attack }: { foe: FoeKind; attack?: AttackId }) => (!isBoss({ kind: foe }) ? soundsAs(foe) as Role : attack && charges(BLOWN[attack]) ? 'ram' : 'brute')

/** Which cues an event sets off, or null if it is not combat's to play. A death is heard on top of the blow that caused it. */
export function cuesOf(e: Said): string[] | null {
  switch (e.type) {
    case 'swing': return [`swing-${e.weapon}-${e.n}`]
    // The rush of the swing already crests here.
    case 'sweep': return []
    case 'hit': return [`hit-${e.blow}`]
    case 'kill': return FOES[voiceOf(e)].blast ? [`kill-${voiceOf(e)}`] : [`hit-${e.blow}`, `kill-${voiceOf(e)}`]
    case 'slam': return [e.size > 1.2 ? 'quake' : 'slam']
    case 'shot': return [`shot-${e.gun}`]
    case 'strike': return [`strike-${voiceOf(e)}`]
    case 'down':
    case 'lost': return ['dead']
    default: return e.type in CUES ? [e.type] : null
  }
}
